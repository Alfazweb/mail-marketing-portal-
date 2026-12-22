import express from 'express';
import cors from 'cors';
import dns from 'dns/promises';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { loadDb, saveDb, uid, addLog } from './db.js';
import { buildLeadPulseTemplateHtml, buildGeneralOutreachTemplateHtml } from './templates.js';
import { verifyGmailSender, createGmailTransporter, startCampaignWorker, stopCampaignWorker, resumeRunningCampaignsOnBoot } from './engine.js';
import { initMailMarketingDb, ensureMailMarketingDb, getDbStatus, findUserByEmail, createUser, verifyPassword, hashPassword, signToken, verifyToken, syncStateSnapshot } from './pgAuth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Lightweight .env loader (zero extra dependencies)
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const eq = trimmed.indexOf('=');
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (k && !process.env[k]) process.env[k] = v;
  }
}

const app = express();
const PORT = process.env.PORT || 3050;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Strip raw appPassword from API responses
function sanitizeSender(s) {
  const { appPassword, ...rest } = s;
  return {
    ...rest,
    hasPassword: Boolean(appPassword),
  };
}

// ---------- Auth (Isolated Supabase schema: mail_marketing.users) ----------
app.post('/api/auth/signup', async (req, res) => {
  try {
    await ensureMailMarketingDb();
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.includes('@') || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const dbStatus = getDbStatus();
    let user;
    if (dbStatus.connected) {
      const existing = await findUserByEmail(cleanEmail);
      if (existing) return res.status(409).json({ error: 'Account already exists. Please login.' });
      user = await createUser({ id: uid('usr'), name: name.trim(), email: cleanEmail, password });
    } else {
      const db = loadDb();
      if (!Array.isArray(db.users)) db.users = [];
      if (db.users.some((u) => u.email === cleanEmail)) {
        return res.status(409).json({ error: 'Account already exists. Please login.' });
      }
      user = { id: uid('usr'), name: name.trim(), email: cleanEmail, role: 'owner', password_hash: hashPassword(password), created_at: new Date().toISOString() };
      db.users.push(user);
      saveDb();
    }
    const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    const token = signToken(safeUser);
    res.status(201).json({ ok: true, token, user: safeUser, dbStatus });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureMailMarketingDb();
    const { email, password } = req.body;
    if (!email?.includes('@') || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const dbStatus = getDbStatus();
    let user = dbStatus.connected ? await findUserByEmail(cleanEmail) : null;
    if (!user) {
      const db = loadDb();
      user = (db.users || []).find((u) => u.email === cleanEmail) || null;
    }
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role || 'owner' };
    const token = signToken(safeUser);
    res.json({ ok: true, token, user: safeUser, dbStatus });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: 'Session expired. Please login again.', dbStatus: getDbStatus() });
  res.json({ ok: true, user: { id: payload.id, name: payload.name, email: payload.email, role: payload.role }, dbStatus: getDbStatus() });
});

app.post('/api/db/sync', async (req, res) => {
  const db = loadDb();
  const ok = await syncStateSnapshot({
    accounts: db.accounts,
    templates: db.templates,
    contacts: db.contacts,
    suppression: db.suppression,
    sequences: db.sequences,
    aiReplies: db.aiReplies,
  });
  res.json({ ok, dbStatus: getDbStatus() });
});

// ---------- State / Dashboard Bootstrap ----------
app.get('/api/state', async (req, res) => {
  await ensureMailMarketingDb();
  const db = loadDb();
  const totalCapacity = db.senders.reduce((sum, s) => sum + Number(s.dailyLimit || 0), 0);
  const totalSentToday = db.senders.reduce((sum, s) => sum + Number(s.sentToday || 0), 0);
  const totalSentAllTime = db.campaigns.reduce((sum, c) => sum + Number(c.stats?.sent || 0), 0);
  const totalFailed = db.campaigns.reduce((sum, c) => sum + Number(c.stats?.failed || 0), 0);
  const totalRotations = db.campaigns.reduce((sum, c) => sum + Number(c.stats?.rotations || 0), 0);
  const activeCampaigns = db.campaigns.filter((c) => c.status === 'running').length;

  // Real 7-day daily stats computed from actual campaigns & logs (zero hardcoded fakes)
  const dailySeries = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = i === 0 ? 'Today' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    let sent = 0;
    let failed = 0;
    let rotations = 0;
    for (const c of db.campaigns) {
      if (Array.isArray(c.recipients) && c.recipients.length) {
        for (const r of c.recipients) {
          const ts = r.sentAt || c.createdAt || '';
          if (ts.slice(0, 10) === key) {
            if (r.status === 'sent') sent += 1;
            if (r.status === 'failed') failed += 1;
          }
        }
      }
      if ((c.updatedAt || c.createdAt || '').slice(0, 10) === key) {
        rotations += Number(c.stats?.rotations || 0);
      }
    }
    const replies = (db.aiReplies || []).filter((r) => (r.createdAt || '').slice(0, 10) === key).length;
    dailySeries.push({ date: key, label, sent, failed, rotations, replies });
  }

  res.json({
    accounts: db.accounts,
    senders: db.senders.map(sanitizeSender),
    templates: db.templates,
    campaigns: db.campaigns.map((c) => ({
      ...c,
      recipientsPreview: c.recipients.slice(0, 50),
    })),
    logs: db.logs.slice(0, 120),
    contacts: db.contacts || [],
    suppression: db.suppression || [],
    sequences: db.sequences || [],
    aiReplies: db.aiReplies || [],
    aiConfig: db.aiConfig || {},
    dailySeries,
    dbStatus: getDbStatus(),
    metrics: {
      totalCapacity,
      totalSentToday,
      remainingToday: Math.max(0, totalCapacity - totalSentToday),
      totalSentAllTime,
      totalFailed,
      totalRotations,
      activeCampaigns,
      totalAccounts: db.accounts.length,
      totalSenders: db.senders.length,
      totalReplies: (db.aiReplies || []).length,
      totalConverted: (db.aiReplies || []).filter((r) => r.intent === 'DEMO_REQUEST' || r.intent === 'HOT_LEAD' || r.status === 'converted').length,
      totalContacts: (db.contacts || []).length,
      totalSuppressed: (db.suppression || []).length,
      activeSequences: (db.sequences || []).filter((s) => s.active).length,
      lastResetDate: db.lastResetDate,
    },
  });
});

// ---------- Accounts (Workspaces: e.g., Global AI Ayurrishi, Mango Tree) ----------
app.post('/api/accounts', (req, res) => {
  const db = loadDb();
  const { name, brandTitle, website, whatsapp, logoUrl } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Account name is required.' });

  const account = {
    id: uid('acc'),
    name: name.trim(),
    brandTitle: (brandTitle || name).trim(),
    website: (website || '').trim(),
    whatsapp: (whatsapp || '').trim(),
    logoUrl: (logoUrl || '').trim(),
    createdAt: new Date().toISOString(),
  };
  db.accounts.push(account);

  // Also create a starter template for this new account
  db.templates.push({
    id: uid('tpl'),
    accountId: account.id,
    name: `${account.name} — Production Template`,
    subject: `Exclusive opportunity for {{Company Name}} from ${account.name}`,
    html: buildGeneralOutreachTemplateHtml(),
    isDefault: true,
    updatedAt: new Date().toISOString(),
  });

  addLog(db, {
    level: 'info',
    accountId: account.id,
    message: `Created new account workspace: "${account.name}"`,
  });
  saveDb();
  res.status(201).json(account);
});

app.delete('/api/accounts/:id', (req, res) => {
  const db = loadDb();
  const idx = db.accounts.findIndex((a) => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Account not found' });
  const [removed] = db.accounts.splice(idx, 1);
  saveDb();
  res.json({ deleted: removed.id });
});

// ---------- Gmail Senders Pool ----------
app.post('/api/senders', async (req, res) => {
  const db = loadDb();
  const { accountId, email, displayName, appPassword, dailyLimit = 100, verifyNow = false, authType = 'app_password' } = req.body;
  if (!email?.trim()) return res.status(400).json({ error: 'Gmail address is required.' });

  const cleanEmail = email.trim().toLowerCase();
  let verified = false;
  let status = appPassword ? 'ready' : 'demo_ready';
  let verifyError = null;

  if (verifyNow && appPassword) {
    try {
      await verifyGmailSender({ email: cleanEmail, appPassword });
      verified = true;
      status = 'ready';
    } catch (err) {
      verified = false;
      status = 'error';
      verifyError = err.message;
    }
  }

  const sender = {
    id: uid('snd'),
    accountId: accountId || db.accounts[0]?.id || null,
    email: cleanEmail,
    displayName: (displayName || '').trim() || cleanEmail.split('@')[0],
    appPassword: (appPassword || '').trim(),
    authType,
    dailyLimit: Math.max(1, Number(dailyLimit || 100)),
    sentToday: 0,
    totalSent: 0,
    verified,
    status,
    verifyError,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.senders.push(sender);
  addLog(db, {
    level: verified ? 'success' : status === 'error' ? 'error' : 'info',
    accountId: sender.accountId,
    senderEmail: sender.email,
    message: verified
      ? `Gmail ${sender.email} verified & added (Limit: ${sender.dailyLimit}/day).`
      : status === 'error'
      ? `Gmail ${sender.email} added, verification failed: ${verifyError}`
      : `Gmail ${sender.email} added to sender pool (Limit: ${sender.dailyLimit}/day).`,
  });
  saveDb();
  res.status(201).json(sanitizeSender(sender));
});

app.post('/api/senders/:id/verify', async (req, res) => {
  const db = loadDb();
  const sender = db.senders.find((s) => s.id === req.params.id);
  if (!sender) return res.status(404).json({ error: 'Sender not found' });

  try {
    await verifyGmailSender(sender);
    sender.verified = true;
    sender.status = sender.sentToday >= sender.dailyLimit ? 'limit_reached' : 'ready';
    sender.verifyError = null;
    sender.updatedAt = new Date().toISOString();
    addLog(db, {
      level: 'success',
      accountId: sender.accountId,
      senderEmail: sender.email,
      message: `SMTP Verification PASSED for ${sender.email}`,
    });
    saveDb();
    res.json({ ok: true, sender: sanitizeSender(sender) });
  } catch (err) {
    sender.verified = false;
    sender.status = 'error';
    sender.verifyError = err.message;
    addLog(db, {
      level: 'error',
      accountId: sender.accountId,
      senderEmail: sender.email,
      message: `SMTP Verification FAILED for ${sender.email}: ${err.message}`,
    });
    saveDb();
    res.status(400).json({ ok: false, error: err.message, sender: sanitizeSender(sender) });
  }
});

app.patch('/api/senders/:id', (req, res) => {
  const db = loadDb();
  const sender = db.senders.find((s) => s.id === req.params.id);
  if (!sender) return res.status(404).json({ error: 'Sender not found' });

  const { dailyLimit, displayName, appPassword, status, resetToday } = req.body;
  if (dailyLimit !== undefined) sender.dailyLimit = Math.max(1, Number(dailyLimit));
  if (displayName !== undefined) sender.displayName = displayName.trim();
  if (appPassword !== undefined && appPassword.trim()) sender.appPassword = appPassword.trim();
  if (status !== undefined) sender.status = status;
  if (resetToday) {
    sender.sentToday = 0;
    if (sender.status === 'limit_reached') sender.status = sender.appPassword ? 'ready' : 'demo_ready';
  }
  sender.updatedAt = new Date().toISOString();
  saveDb();
  res.json(sanitizeSender(sender));
});

app.delete('/api/senders/:id', (req, res) => {
  const db = loadDb();
  const idx = db.senders.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Sender not found' });
  const [removed] = db.senders.splice(idx, 1);
  saveDb();
  res.json({ deleted: removed.id });
});

// ---------- Templates ----------
app.post('/api/templates', (req, res) => {
  const db = loadDb();
  const { accountId, name, subject, html } = req.body;
  if (!name?.trim() || !subject?.trim()) {
    return res.status(400).json({ error: 'Template name and subject are required.' });
  }
  const tpl = {
    id: uid('tpl'),
    accountId: accountId || db.accounts[0]?.id || null,
    name: name.trim(),
    subject: subject.trim(),
    html: html || buildLeadPulseTemplateHtml(),
    isDefault: false,
    updatedAt: new Date().toISOString(),
  };
  db.templates.push(tpl);
  saveDb();
  res.status(201).json(tpl);
});

app.put('/api/templates/:id', (req, res) => {
  const db = loadDb();
  const tpl = db.templates.find((t) => t.id === req.params.id);
  if (!tpl) return res.status(404).json({ error: 'Template not found' });
  if (req.body.name !== undefined) tpl.name = req.body.name;
  if (req.body.subject !== undefined) tpl.subject = req.body.subject;
  if (req.body.html !== undefined) tpl.html = req.body.html;
  tpl.updatedAt = new Date().toISOString();
  saveDb();
  res.json(tpl);
});

app.delete('/api/templates/:id', (req, res) => {
  const db = loadDb();
  const idx = db.templates.findIndex((t) => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Template not found' });
  db.templates.splice(idx, 1);
  saveDb();
  res.json({ ok: true });
});

// ---------- Direct Bulk Send (Single Email with To / CC / BCC) ----------
app.post('/api/send-direct', async (req, res) => {
  const db = loadDb();
  const {
    accountId,
    senderId,
    fromName,
    replyTo,
    to = '',
    cc = '',
    bcc = '',
    subject,
    html,
    mode = 'live',
  } = req.body;

  const parseList = (str) =>
    String(str || '')
      .split(/[,;\n\r]+/)
      .map((e) => e.trim())
      .filter((e) => e.includes('@'));

  const toList = parseList(to);
  const ccList = parseList(cc);
  const bccList = parseList(bcc);
  const totalRecipients = toList.length + ccList.length + bccList.length;

  if (totalRecipients === 0) {
    return res.status(400).json({ error: 'Enter at least one valid email in To, CC, or BCC.' });
  }
  if (!subject?.trim()) {
    return res.status(400).json({ error: 'Email Subject is required.' });
  }

  // Pick chosen sender or first available under daily limit
  let sender = db.senders.find((s) => s.id === senderId);
  if (!sender) {
    sender = db.senders.find((s) => s.sentToday < s.dailyLimit);
  }
  if (!sender) {
    return res.status(400).json({ error: 'Add a Gmail sender first (or reset daily limits).' });
  }

  const finalTo = toList.length ? toList : [sender.email];
  const emailHtml = html || buildLeadPulseTemplateHtml();

  try {
    if (mode === 'live' && sender.appPassword) {
      const transporter = createGmailTransporter(sender);
      await transporter.sendMail({
        from: `"${(fromName || sender.displayName || 'Global AI Ayurrishi').trim()}" <${sender.email}>`,
        to: finalTo.join(', '),
        cc: ccList.length ? ccList.join(', ') : undefined,
        bcc: bccList.length ? bccList.join(', ') : undefined,
        replyTo: (replyTo || sender.email).trim(),
        subject: subject.trim(),
        html: emailHtml,
      });
    } else if (mode === 'live' && !sender.appPassword) {
      return res.status(400).json({ error: `Sender ${sender.email} has no App Password. Add it in Gmail Pool or switch to Simulation Mode.` });
    }

    sender.sentToday = (sender.sentToday || 0) + 1;
    sender.totalSent = (sender.totalSent || 0) + 1;
    sender.lastSentAt = new Date().toISOString();
    if (sender.sentToday >= sender.dailyLimit) sender.status = 'limit_reached';

    const campaignRecord = {
      id: uid('cmp'),
      accountId: accountId || sender.accountId || db.accounts[0]?.id || null,
      name: `Direct CC/BCC: ${subject.trim().slice(0, 36)}`,
      fromName: fromName || sender.displayName || 'Global AI Ayurrishi',
      subject: subject.trim(),
      html: emailHtml,
      senderChain: [sender.id],
      activeSenderId: sender.id,
      activeSenderEmail: sender.email,
      mode,
      status: 'completed',
      recipients: [
        ...toList.map((e) => ({ email: e, type: 'TO', status: 'sent', sentBy: sender.email })),
        ...ccList.map((e) => ({ email: e, type: 'CC', status: 'sent', sentBy: sender.email })),
        ...bccList.map((e) => ({ email: e, type: 'BCC', status: 'sent', sentBy: sender.email })),
      ],
      stats: { total: totalRecipients, sent: totalRecipients, failed: 0, pending: 0, rotations: 0 },
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };
    db.campaigns.unshift(campaignRecord);

    addLog(db, {
      level: 'success',
      accountId: campaignRecord.accountId,
      campaignId: campaignRecord.id,
      senderEmail: sender.email,
      message: `[${mode === 'simulation' ? 'TEST' : 'LIVE'} CC/BCC] Sent 1 email (${toList.length} TO, ${ccList.length} CC, ${bccList.length} BCC) via ${sender.email}`,
    });
    saveDb();
    res.json({ ok: true, sentCount: totalRecipients, via: sender.email, mode });
  } catch (err) {
    addLog(db, {
      level: 'error',
      accountId,
      senderEmail: sender.email,
      message: `Direct CC/BCC send failed via ${sender.email}: ${err.message}`,
    });
    saveDb();
    res.status(500).json({ error: err.message });
  }
});

// ---------- Upload Custom Logo for Templates ----------
const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');
app.post('/api/upload-logo', (req, res) => {
  try {
    const { dataUrl, filename = 'logo.png' } = req.body;
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Valid image file (PNG/JPG/WebP) required.' });
    }
    const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!matches) return res.status(400).json({ error: 'Invalid base64 image.' });
    const rawExt = matches[1].toLowerCase().replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    const safeExt = ['png', 'jpg', 'webp', 'gif', 'svg'].includes(rawExt) ? rawExt : 'png';
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const safeName = `logo_${Date.now()}.${safeExt}`;
    fs.writeFileSync(path.join(uploadsDir, safeName), Buffer.from(matches[2], 'base64'));
    const url = `http://localhost:${PORT}/uploads/${safeName}`;
    res.json({ ok: true, url, path: `/uploads/${safeName}`, original: filename });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- OpenAI GPT Template Designer Chat & Smart Reply ----------
async function callOpenAi(messages, temperature = 0.5) {
  if (!OPENAI_API_KEY) throw new Error('OPENAI_API_KEY not configured in .env');
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({ model: OPENAI_MODEL, messages, temperature }),
    signal: AbortSignal.timeout(45000),
  });
  const json = await r.json();
  if (!r.ok) throw new Error(json?.error?.message || `OpenAI HTTP ${r.status}`);
  return json.choices?.[0]?.message?.content || '';
}

app.post('/api/ai/template-chat', async (req, res) => {
  try {
    const { prompt, currentHtml = '', currentSubject = '', mode = 'edit' } = req.body;
    if (!prompt?.trim()) return res.status(400).json({ error: 'Write what you want to create or change.' });

    const sys = `You are a world-class email template designer & copywriter.
Return ONLY valid JSON with keys: {"subject":"...","summary":"1 crisp line explaining what changed","html":"<!DOCTYPE html>..."}.
Rules:
- Use clean table-based email-safe HTML with inline CSS so it renders cleanly in Gmail & Outlook.
- Keep it minimal, scannable, enterprise-grade, and mobile-responsive.
- Preserve existing logo URLs and video tags unless the user explicitly asks to remove/replace them.
- Default greeting should be "Hi Team," unless the user specifies otherwise.
- Include a clear call-to-action and an opt-out note ("Reply STOP to opt out").
- Do NOT wrap the JSON in markdown fences.`;

    const userMsg = mode === 'create'
      ? `Create a brand new production-level HTML email template.\nUser request: ${prompt}\nCompany brand reference: Global AI Ayurrishi / LeadPulse AI, WhatsApp: +91 93102 56515, Website: https://globalai.ayurrishi.in/`
      : `Edit the existing email template based on this request: ${prompt}\n\nCurrent Subject: ${currentSubject}\n\nCurrent HTML:\n${currentHtml.slice(0, 12000)}`;

    const raw = await callOpenAi([{ role: 'system', content: sys }, { role: 'user', content: userMsg }], 0.45);
    const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/, '');
    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const m = cleaned.match(/\{[\s\S]*\}/);
      if (!m) throw new Error('AI returned unexpected format. Try rephrasing.');
      parsed = JSON.parse(m[0]);
    }
    if (!parsed.html) throw new Error('AI did not return HTML.');
    res.json({
      ok: true,
      subject: parsed.subject || currentSubject,
      summary: parsed.summary || 'Template updated by AI.',
      html: parsed.html,
      model: OPENAI_MODEL,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/smart-reply', async (req, res) => {
  try {
    const { incomingMessage = '', fromName = 'Team', intent = 'GENERAL', productName = 'LeadPulse AI', whatsapp = '+91 93102 56515' } = req.body;
    const raw = await callOpenAi([
      {
        role: 'system',
        content: `You are a sharp, polite B2B sales specialist for ${productName} (Global AI Ayurrishi). Write a SHORT (3–5 sentences max), natural, human-sounding email reply aimed at converting the prospect to a quick demo or WhatsApp chat (${whatsapp}). No robotic filler, no brackets. If intent is UNSUBSCRIBE, confirm immediate removal respectfully.`,
      },
      { role: 'user', content: `Lead name: ${fromName}\nDetected intent: ${intent}\nLead message: ${incomingMessage}` },
    ], 0.5);
    res.json({ ok: true, reply: raw.trim(), model: OPENAI_MODEL });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- AI Reply Agent Endpoints ----------
app.post('/api/ai/config', (req, res) => {
  const db = loadDb();
  db.aiConfig = { ...(db.aiConfig || {}), ...req.body };
  saveDb();
  res.json(db.aiConfig);
});

app.post('/api/ai/reply', (req, res) => {
  const db = loadDb();
  const { fromEmail, fromName, incomingMessage, intent, aiResponse, status = 'replied', accountId } = req.body;
  if (!incomingMessage?.trim()) return res.status(400).json({ error: 'Incoming message required.' });

  const entry = {
    id: uid('air'),
    accountId: accountId || db.accounts[0]?.id || null,
    fromEmail: (fromEmail || 'lead@company.com').trim(),
    fromName: (fromName || 'Prospect').trim(),
    incomingMessage: incomingMessage.trim(),
    intent: intent || 'GENERAL',
    aiResponse: (aiResponse || '').trim(),
    status,
    createdAt: new Date().toISOString(),
  };
  db.aiReplies.unshift(entry);

  // Auto-protect reputation: UNSUBSCRIBE adds to Suppression DNC list
  if (entry.intent === 'UNSUBSCRIBE' && entry.fromEmail.includes('@')) {
    if (!db.suppression.some((s) => s.email.toLowerCase() === entry.fromEmail.toLowerCase())) {
      db.suppression.unshift({
        id: uid('sup'),
        email: entry.fromEmail.toLowerCase(),
        reason: 'AI detected unsubscribe reply',
        createdAt: new Date().toISOString(),
      });
    }
  }

  // Auto-save hot/demo leads into Contacts CRM
  if ((entry.intent === 'DEMO_REQUEST' || entry.intent === 'HOT_LEAD' || entry.intent === 'PRICING') && entry.fromEmail.includes('@')) {
    if (!db.contacts.some((c) => c.email.toLowerCase() === entry.fromEmail.toLowerCase())) {
      db.contacts.unshift({
        id: uid('cnt'),
        email: entry.fromEmail.toLowerCase(),
        name: entry.fromName,
        company: entry.fromEmail.split('@')[1] || 'Lead',
        tag: entry.intent === 'DEMO_REQUEST' ? 'Demo Booked' : 'Hot Lead',
        createdAt: new Date().toISOString(),
      });
    }
  }

  addLog(db, {
    level: 'success',
    accountId: entry.accountId,
    message: `[AI AGENT] Classified "${entry.fromEmail}" as ${entry.intent} & generated conversion reply.`,
  });
  saveDb();
  res.status(201).json(entry);
});

app.delete('/api/ai/reply/:id', (req, res) => {
  const db = loadDb();
  db.aiReplies = (db.aiReplies || []).filter((r) => r.id !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

// ---------- Follow-Up Sequences ----------
app.post('/api/sequences', (req, res) => {
  const db = loadDb();
  const { name, accountId, steps = [] } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Sequence name required.' });
  const seq = {
    id: uid('seq'),
    accountId: accountId || db.accounts[0]?.id || null,
    name: name.trim(),
    active: true,
    steps: steps.length ? steps : [{ day: 0, label: 'Intro', subject: 'Hi Team', goal: 'Start conversation' }],
    createdAt: new Date().toISOString(),
  };
  db.sequences.unshift(seq);
  saveDb();
  res.status(201).json(seq);
});

app.patch('/api/sequences/:id', (req, res) => {
  const db = loadDb();
  const seq = (db.sequences || []).find((s) => s.id === req.params.id);
  if (!seq) return res.status(404).json({ error: 'Sequence not found' });
  if (req.body.active !== undefined) seq.active = Boolean(req.body.active);
  if (req.body.name) seq.name = req.body.name;
  saveDb();
  res.json(seq);
});

app.delete('/api/sequences/:id', (req, res) => {
  const db = loadDb();
  db.sequences = (db.sequences || []).filter((s) => s.id !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

// ---------- Contacts & Suppression (DNC) ----------
app.post('/api/contacts', (req, res) => {
  const db = loadDb();
  const { email, name, company, tag = 'Cold' } = req.body;
  if (!email?.includes('@')) return res.status(400).json({ error: 'Valid email required.' });
  const clean = email.trim().toLowerCase();
  if (db.contacts.some((c) => c.email === clean)) return res.status(409).json({ error: 'Contact already exists.' });
  const cnt = { id: uid('cnt'), email: clean, name: (name || 'Team').trim(), company: (company || '').trim(), tag, createdAt: new Date().toISOString() };
  db.contacts.unshift(cnt);
  saveDb();
  res.status(201).json(cnt);
});

app.delete('/api/contacts/:id', (req, res) => {
  const db = loadDb();
  db.contacts = (db.contacts || []).filter((c) => c.id !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

app.post('/api/suppression', (req, res) => {
  const db = loadDb();
  const { email, reason = 'Manual opt-out' } = req.body;
  if (!email?.includes('@')) return res.status(400).json({ error: 'Valid email required.' });
  const clean = email.trim().toLowerCase();
  if (db.suppression.some((s) => s.email === clean)) return res.status(409).json({ error: 'Already suppressed.' });
  const item = { id: uid('sup'), email: clean, reason: reason.trim(), createdAt: new Date().toISOString() };
  db.suppression.unshift(item);
  saveDb();
  res.status(201).json(item);
});

app.delete('/api/suppression/:id', (req, res) => {
  const db = loadDb();
  db.suppression = (db.suppression || []).filter((s) => s.id !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

// ---------- High-Demand Tools: Real Email MX Verifier & Domain DNS Health ----------
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'tempmail.com', '10minutemail.com', 'guerrillamail.com',
  'yopmail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com', 'temp-mail.org',
  'fakeinbox.com', 'dispostable.com', 'maildrop.cc',
]);

const DOMAIN_TYPOS = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmil.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmial.com': 'hotmail.com',
};

const ROLE_PREFIXES = ['info', 'support', 'sales', 'admin', 'contact', 'hello', 'noreply', 'no-reply', 'billing', 'hr'];

app.post('/api/tools/verify-emails', async (req, res) => {
  const { rawEmails = '' } = req.body;
  const emails = Array.from(
    new Set(
      String(rawEmails)
        .split(/[\s,;\n\r]+/)
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 100);

  if (!emails.length) return res.status(400).json({ error: 'Paste at least 1 email address.' });

  const mxCache = new Map();
  const checkMx = async (domain) => {
    if (mxCache.has(domain)) return mxCache.get(domain);
    try {
      const records = await Promise.race([
        dns.resolveMx(domain),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2500)),
      ]);
      if (Array.isArray(records) && records.length > 0) {
        mxCache.set(domain, true);
        return true;
      }
    } catch {
      // Fallback to Google DNS-over-HTTPS (works even behind restricted routers/ISPs)
    }
    try {
      const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`, {
        signal: AbortSignal.timeout(3500),
      });
      const json = await r.json();
      const ok = Array.isArray(json.Answer) && json.Answer.length > 0;
      mxCache.set(domain, ok);
      return ok;
    } catch {
      mxCache.set(domain, false);
      return false;
    }
  };

  const results = [];
  for (const email of emails) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      results.push({ email, status: 'invalid', reason: 'Invalid format', suggestion: null });
      continue;
    }
    const [local, domain] = email.split('@');
    if (DOMAIN_TYPOS[domain]) {
      results.push({
        email,
        status: 'typo',
        reason: `Typo in domain (${domain})`,
        suggestion: `${local}@${DOMAIN_TYPOS[domain]}`,
      });
      continue;
    }
    if (DISPOSABLE_DOMAINS.has(domain)) {
      results.push({ email, status: 'disposable', reason: 'Temporary / disposable inbox', suggestion: null });
      continue;
    }
    const hasMx = await checkMx(domain);
    if (!hasMx) {
      results.push({ email, status: 'invalid', reason: 'No mail server (MX) found', suggestion: null });
      continue;
    }
    const isRole = ROLE_PREFIXES.includes(local);
    results.push({
      email,
      status: isRole ? 'role' : 'valid',
      reason: isRole ? 'Role-based inbox (MX verified)' : 'Valid · MX verified',
      suggestion: null,
    });
  }

  const summary = {
    total: results.length,
    valid: results.filter((r) => r.status === 'valid').length,
    role: results.filter((r) => r.status === 'role').length,
    disposable: results.filter((r) => r.status === 'disposable').length,
    typo: results.filter((r) => r.status === 'typo').length,
    invalid: results.filter((r) => r.status === 'invalid').length,
  };
  res.json({ summary, results });
});

app.post('/api/tools/check-domain', async (req, res) => {
  let domain = String(req.body.domain || '').trim().toLowerCase();
  domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^.*@/, '');
  if (!domain || !domain.includes('.')) {
    return res.status(400).json({ error: 'Enter a valid domain (e.g., ayurrishi.in or gmail.com).' });
  }

  const dohQuery = async (name, type) => {
    try {
      const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, {
        signal: AbortSignal.timeout(3500),
      });
      const json = await r.json();
      return (json.Answer || []).map((a) => String(a.data || '').replace(/^"|"$/g, ''));
    } catch {
      return [];
    }
  };

  const safeResolve = async (fn, dohName, dohType) => {
    try {
      const resArr = await Promise.race([
        fn(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2500)),
      ]);
      if (Array.isArray(resArr) && resArr.length > 0) {
        return dohType === 'TXT' ? resArr.map((p) => (Array.isArray(p) ? p.join('') : p)) : resArr.map((m) => m.exchange || m);
      }
    } catch {
      // fall through to DoH
    }
    return dohQuery(dohName, dohType);
  };

  const [mxRecords, flatTxt, flatDmarc] = await Promise.all([
    safeResolve(() => dns.resolveMx(domain), domain, 'MX'),
    safeResolve(() => dns.resolveTxt(domain), domain, 'TXT'),
    safeResolve(() => dns.resolveTxt(`_dmarc.${domain}`), `_dmarc.${domain}`, 'TXT'),
  ]);

  const spfRecord = flatTxt.find((t) => t.toLowerCase().includes('v=spf1')) || null;
  const dmarcRecord = flatDmarc.find((t) => t.toLowerCase().includes('v=dmarc1')) || null;
  const hasMx = mxRecords.length > 0;

  let score = 0;
  if (hasMx) score += 35;
  if (spfRecord) score += 35;
  if (dmarcRecord) score += 30;

  res.json({
    domain,
    score,
    status: score >= 95 ? 'Excellent' : score >= 65 ? 'Good' : 'Needs Setup',
    mx: { ok: hasMx, records: mxRecords.slice(0, 4) },
    spf: {
      ok: Boolean(spfRecord),
      record: spfRecord,
      fix: `v=spf1 include:_spf.google.com ~all`,
    },
    dmarc: {
      ok: Boolean(dmarcRecord),
      record: dmarcRecord,
      fix: `v=DMARC1; p=none; rua=mailto:admin@${domain}`,
    },
  });
});

// ---------- Campaigns ----------
app.post('/api/campaigns', (req, res) => {
  const db = loadDb();
  const {
    accountId,
    name,
    fromName,
    replyTo,
    subject,
    html,
    recipients = [],
    senderChain = [],
    delaySeconds = 2,
    mode = 'simulation',
    launchNow = true,
  } = req.body;

  if (!name?.trim()) return res.status(400).json({ error: 'Campaign name is required.' });
  if (!recipients.length) return res.status(400).json({ error: 'Add at least 1 recipient.' });
  if (!senderChain.length) return res.status(400).json({ error: 'Select at least 1 Gmail sender.' });

  const normalized = recipients
    .filter((r) => r && r.email && r.email.includes('@'))
    .map((r) => ({
      email: r.email.trim(),
      companyName: (r.companyName || r.company || 'Your Company').trim(),
      firstName: (r.firstName || r.name || 'Team').trim(),
      status: 'pending',
      sentAt: null,
      sentBy: null,
      error: null,
    }));

  if (!normalized.length) {
    return res.status(400).json({ error: 'No valid email addresses found.' });
  }

  const campaign = {
    id: uid('cmp'),
    accountId: accountId || db.accounts[0]?.id || null,
    name: name.trim(),
    fromName: (fromName || 'Global AI Ayurrishi').trim(),
    replyTo: (replyTo || '').trim(),
    subject: subject || 'Automate {{Company Name}}\'s Growth with LeadPulse AI',
    html: html || buildLeadPulseTemplateHtml(),
    senderChain,
    activeSenderId: senderChain[0],
    activeSenderEmail: db.senders.find((s) => s.id === senderChain[0])?.email || '',
    delaySeconds: Number(delaySeconds || 2),
    mode,
    status: launchNow ? 'running' : 'paused',
    recipients: normalized,
    stats: {
      total: normalized.length,
      sent: 0,
      failed: 0,
      pending: normalized.length,
      rotations: 0,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    completedAt: null,
  };

  db.campaigns.unshift(campaign);
  addLog(db, {
    level: 'info',
    accountId: campaign.accountId,
    campaignId: campaign.id,
    message: `Launched campaign "${campaign.name}" (${normalized.length} recipients, ${senderChain.length} Gmail failover chain, mode: ${mode.toUpperCase()}).`,
  });
  saveDb();

  if (launchNow) {
    startCampaignWorker(campaign.id);
  }
  res.status(201).json(campaign);
});

app.post('/api/campaigns/:id/action', (req, res) => {
  const db = loadDb();
  const campaign = db.campaigns.find((c) => c.id === req.params.id);
  if (!campaign) return res.status(404).json({ error: 'Campaign not found' });

  const { action, senderChain } = req.body;
  if (senderChain && Array.isArray(senderChain) && senderChain.length > 0) {
    campaign.senderChain = senderChain;
  }

  if (action === 'pause') {
    campaign.status = 'paused';
    stopCampaignWorker(campaign.id);
    addLog(db, { level: 'info', accountId: campaign.accountId, campaignId: campaign.id, message: `Paused "${campaign.name}".` });
  } else if (action === 'resume') {
    campaign.status = 'running';
    addLog(db, { level: 'info', accountId: campaign.accountId, campaignId: campaign.id, message: `Resumed "${campaign.name}".` });
    startCampaignWorker(campaign.id);
  } else if (action === 'delete') {
    stopCampaignWorker(campaign.id);
    db.campaigns = db.campaigns.filter((c) => c.id !== req.params.id);
    saveDb();
    return res.json({ deleted: req.params.id });
  }
  saveDb();
  res.json(campaign);
});

app.get('/api/campaigns/:id', (req, res) => {
  const db = loadDb();
  const campaign = db.campaigns.find((c) => c.id === req.params.id);
  if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
  res.json(campaign);
});

// Serve static media assets (logo, generated visuals, uploaded demo video)
const publicDir = path.join(__dirname, '..', 'public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
}

// Standalone App Password Setup Help Page (opens in new tab)
app.get('/help/app-password', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Gmail App Password Guide — LeadPulse MailOps</title>
  <link rel="icon" type="image/jpeg" href="/global-ai-ayurrishi-logo.jpg" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #000000;
      color: #ffffff;
      -webkit-font-smoothing: antialiased;
      padding-bottom: 64px;
    }
    .topbar {
      background: #0a0a0a;
      color: #ffffff;
      padding: 16px 28px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #222222;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { width: 34px; height: 34px; border-radius: 8px; object-fit: cover; border: 1px solid #333333; filter: grayscale(100%) contrast(1.1); }
    .brand h1 { font-size: 15px; font-weight: 700; letter-spacing: -0.02em; }
    .brand p { font-size: 11px; color: #a1a1aa; }
    .pill {
      padding: 6px 14px;
      border-radius: 999px;
      background: #141414;
      border: 1px solid #2e2e2e;
      color: #e4e4e7;
      font-size: 12px;
      font-weight: 600;
    }
    .wrap { max-width: 820px; margin: 36px auto 0; padding: 0 20px; }
    .hero {
      background: #0a0a0a;
      border: 1px solid #222222;
      border-radius: 16px;
      padding: 32px;
      margin-bottom: 20px;
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      background: #ffffff;
      color: #000000;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      margin-bottom: 14px;
    }
    .hero h2 { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; margin-bottom: 10px; color: #ffffff; }
    .hero p { font-size: 14.5px; line-height: 1.65; color: #a1a1aa; }
    .hero strong { color: #ffffff; }
    .step {
      background: #0a0a0a;
      border: 1px solid #222222;
      border-radius: 16px;
      padding: 24px 28px;
      margin-bottom: 14px;
      display: flex;
      gap: 20px;
      align-items: flex-start;
    }
    .num {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: #ffffff;
      color: #000000;
      font-size: 15px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .step h3 { font-size: 16px; font-weight: 700; color: #ffffff; margin-bottom: 6px; letter-spacing: -0.015em; }
    .step p { font-size: 13.5px; line-height: 1.62; color: #a1a1aa; margin-bottom: 12px; }
    .step strong { color: #ffffff; }
    .note {
      background: #111111;
      border-left: 2px solid #ffffff;
      border-radius: 0 6px 6px 0;
      padding: 10px 14px;
      font-size: 12.5px;
      color: #d4d4d8;
      margin-bottom: 14px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 700;
      text-decoration: none;
      transition: opacity 0.15s ease;
    }
    .btn:hover { opacity: 0.88; }
    .btn-primary { background: #ffffff; color: #000000; }
    .btn-secondary { background: #141414; color: #ffffff; border: 1px solid #333333; margin-left: 8px; }
    .code-sample {
      display: inline-block;
      background: #141414;
      color: #ffffff;
      border: 1px solid #333333;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      padding: 6px 14px;
      border-radius: 8px;
      font-size: 14px;
      letter-spacing: 2px;
      font-weight: 700;
    }
    .faq {
      background: #0a0a0a;
      border: 1px solid #2e2e2e;
      border-radius: 14px;
      padding: 20px 24px;
      margin-top: 22px;
      font-size: 13px;
      color: #a1a1aa;
      line-height: 1.7;
    }
    .faq strong { color: #ffffff; }
  </style>
</head>
<body>
  <div class="topbar">
    <div class="brand">
      <img src="/global-ai-ayurrishi-logo.jpg" alt="LeadPulse" />
      <div>
        <h1>LeadPulse MailOps</h1>
        <p>Gmail App Password Setup Guide</p>
      </div>
    </div>
    <span class="pill">Keep this tab open while connecting Gmail</span>
  </div>

  <div class="wrap">
    <div class="hero">
      <span class="badge">2-Minute Setup</span>
      <h2>Google App Password kaise banaye aur Gmail connect kare?</h2>
      <p>
        Google security ki wajah se normal Gmail password SMTP sending me kaam nahi karta.
        Niche diye gaye direct links se <strong>16-letter App Password</strong> banayein, copy karein, aur apne pehle wale <strong>LeadPulse MailOps tab</strong> me paste kar dein.
      </p>
    </div>

    <div class="step">
      <div class="num">1</div>
      <div>
        <h3>Pehle 2-Step Verification Check Karein (ON / OFF Toggle)</h3>
        <p>
          App Password tabhi dikhta hai jab aapke Google account me <strong>2-Step Verification ON</strong> ho.
          Agar pehle se ON hai aur App Password option nahi aa raha, to ek baar <strong>OFF karke wapas ON</strong> kar lein.
        </p>
        <div class="note">
          Direct link naye tab me khulega — login karke <strong>2-Step Verification</strong> ko ON kar lein.
        </div>
        <a class="btn btn-primary" href="https://myaccount.google.com/signinoptions/two-step-verification" target="_blank" rel="noopener noreferrer">
          Open 2-Step Verification &nbsp;&#8599;
        </a>
        <a class="btn btn-secondary" href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer">
          Google Security Page &#8599;
        </a>
      </div>
    </div>

    <div class="step">
      <div class="num">2</div>
      <div>
        <h3>App Password Create Karein (Direct Link)</h3>
        <p>
          2-Step Verification ON karne ke baad niche button par click karein — sidha Google ka <strong>App Passwords</strong> page khul jayega.
        </p>
        <a class="btn btn-primary" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">
          Open App Passwords Page &nbsp;&#8599;
        </a>
      </div>
    </div>

    <div class="step">
      <div class="num">3</div>
      <div>
        <h3>App Name Likhein &amp; 16-Digit Code Copy Karein</h3>
        <p>
          "App name" box me <strong>LeadPulse MailOps</strong> likhein aur <strong>Create</strong> par click karein.
          Google ek yellow box me 16 letters ka password dikhayega — kuch is tarah:
        </p>
        <div class="code-sample">abcd efgh ijkl mnop</div>
        <p style="margin-top:10px;margin-bottom:0;font-size:13px;color:#64748b;">
          (Spaces ke sath ya bina spaces ke copy kar sakte hain — portal automatically clean kar leta hai.)
        </p>
      </div>
    </div>

    <div class="step">
      <div class="num">4</div>
      <div>
        <h3>Wapas LeadPulse MailOps Tab Me Paste Karein</h3>
        <p>
          Apne pehle wale browser tab par wapas jayein → <strong>Gmail Address</strong> dalein → copied <strong>16-letter code</strong> ko App Password box me paste karein → <strong>Add Gmail to Rotation Pool</strong> click karein.
        </p>
        <p style="margin-bottom:0;font-size:13.5px;color:#059669;font-weight:600;">
          Verified green badge dikhte hi aapka Gmail live sending aur auto-rotation ke liye ready hai!
        </p>
      </div>
    </div>

    <div class="faq">
      <strong>Agar "App passwords" page par setting unavailable dikhe to kya karein?</strong><br/>
      1. Ensure karein ki aap <strong>@gmail.com</strong> personal account use kar rahe hain (kuch office Google Workspace accounts me admin ne band rakha hota hai).<br/>
      2. Step 1 wale link par jaakar <strong>2-Step Verification ko OFF → ON</strong> karein aur 30 second baad Step 2 link dubara kholein.<br/>
      3. Har Gmail ka safe daily limit <strong>100–200 mails/day</strong> rakhein taki account spam me na jaye — baaki emails automatically next Gmail par shift ho jayenge.
    </div>
  </div>
</body>
</html>`);
});

// Hosted Video Watch Page (for email video CTA links)
app.get('/video', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LeadPulse AI — Product Walkthrough | Global AI Ayurrishi</title>
  <link rel="icon" type="image/jpeg" href="/global-ai-ayurrishi-logo.jpg" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #070b14;
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 32px 16px;
    }
    .card {
      width: 100%;
      max-width: 880px;
      background: #0b1120;
      border: 1px solid #1e293b;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 25px 60px rgba(0, 0, 0, 0.55);
    }
    .head {
      padding: 18px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #1e293b;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { width: 36px; height: 36px; border-radius: 8px; object-fit: cover; border: 1px solid #334155; }
    .brand h1 { font-size: 15px; font-weight: 700; letter-spacing: -0.02em; }
    .brand p { font-size: 11px; color: #60a5fa; text-transform: uppercase; letter-spacing: 0.08em; }
    .badge { font-size: 11px; color: #94a3b8; font-weight: 600; }
    video { width: 100%; display: block; background: #000; max-height: 68vh; }
    .foot {
      padding: 20px 24px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-top: 1px solid #1e293b;
    }
    .btns { display: flex; gap: 10px; flex-wrap: wrap; }
    .btn {
      padding: 10px 18px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
    }
    .primary { background: #022ac0; color: #fff; }
    .secondary { background: #1e293b; color: #e2e8f0; border: 1px solid #334155; }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <div class="brand">
        <img src="/global-ai-ayurrishi-logo.jpg" alt="Global AI Ayurrishi" />
        <div>
          <h1>LeadPulse AI — Product Walkthrough</h1>
          <p>Global AI Ayurrishi</p>
        </div>
      </div>
      <span class="badge">Autonomous Business Automation</span>
    </div>
    <video controls autoplay playsinline poster="/leadpulse-video-thumb.png">
      <source src="/leadpulse-demo.mp4" type="video/mp4" />
      Your browser does not support video playback.
    </video>
    <div class="foot">
      <span style="font-size:13px;color:#94a3b8;">AI Voice Calling · WhatsApp Automation · Payment Recovery · Smart Dashboard</span>
      <div class="btns">
        <a class="btn primary" href="https://wa.me/919310256515?text=DEMO%20-%20LeadPulse%20AI" target="_blank">Book DEMO on WhatsApp</a>
        <a class="btn secondary" href="https://globalai.ayurrishi.in/" target="_blank">Visit Website</a>
      </div>
    </div>
  </div>
</body>
</html>`);
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(distDir, 'index.html'));
    }
  });
}

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`LeadPulse MailOps Portal running at http://localhost:${PORT}`);
    resumeRunningCampaignsOnBoot();
    initMailMarketingDb().catch(() => {});
  });
}

export default app;
