import nodemailer from 'nodemailer';
import { loadDb, saveDb, addLog } from './db.js';
import { renderVariables } from './templates.js';

const activeTimers = new Map();
const transporterCache = new Map();

export function createGmailTransporter(sender) {
  const key = `${sender.id}:${sender.updatedAt || ''}`;
  if (transporterCache.has(key)) return transporterCache.get(key);

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: sender.email,
      pass: sender.appPassword.replace(/\s+/g, ''),
    },
  });
  transporterCache.set(key, transporter);
  return transporter;
}

export async function verifyGmailSender(sender) {
  if (!sender.email || !sender.appPassword) {
    throw new Error('Gmail address and App Password are required.');
  }
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: sender.email,
      pass: sender.appPassword.replace(/\s+/g, ''),
    },
  });
  await transporter.verify();
  return true;
}

function pickAvailableSender(db, campaign) {
  const chain = campaign.senderChain || [];
  for (let i = 0; i < chain.length; i++) {
    const sid = chain[i];
    const sender = db.senders.find((s) => s.id === sid);
    if (!sender) continue;
    if (sender.status === 'paused' || sender.status === 'error') continue;
    if (sender.sentToday < sender.dailyLimit) {
      return { sender, index: i };
    }
    if (sender.status !== 'limit_reached') {
      sender.status = 'limit_reached';
    }
  }
  return null;
}

export function startCampaignWorker(campaignId) {
  if (activeTimers.has(campaignId)) return;

  const scheduleNext = (ms) => {
    const timer = setTimeout(() => {
      activeTimers.delete(campaignId);
      runStep(campaignId, scheduleNext);
    }, ms);
    activeTimers.set(campaignId, timer);
  };

  scheduleNext(150);
}

export function stopCampaignWorker(campaignId) {
  const timer = activeTimers.get(campaignId);
  if (timer) {
    clearTimeout(timer);
    activeTimers.delete(campaignId);
  }
}

async function runStep(campaignId, scheduleNext) {
  const db = loadDb();
  const campaign = db.campaigns.find((c) => c.id === campaignId);
  if (!campaign) return;
  if (campaign.status !== 'running') return;

  const nextLead = campaign.recipients.find((r) => r.status === 'pending');
  if (!nextLead) {
    campaign.status = 'completed';
    campaign.completedAt = new Date().toISOString();
    addLog(db, {
      level: 'success',
      accountId: campaign.accountId,
      campaignId: campaign.id,
      message: `Campaign "${campaign.name}" completed! Sent ${campaign.stats.sent}/${campaign.stats.total} emails.`,
    });
    saveDb();
    return;
  }

  const chosen = pickAvailableSender(db, campaign);
  if (!chosen) {
    campaign.status = 'paused_limit';
    addLog(db, {
      level: 'warn',
      accountId: campaign.accountId,
      campaignId: campaign.id,
      message: `All ${campaign.senderChain.length} Gmail senders reached their daily limit. Add another Gmail to resume "${campaign.name}".`,
    });
    saveDb();
    return;
  }

  const { sender } = chosen;

  // Detect automatic failover rotation
  if (campaign.activeSenderId && campaign.activeSenderId !== sender.id) {
    const prev = db.senders.find((s) => s.id === campaign.activeSenderId);
    campaign.stats.rotations = (campaign.stats.rotations || 0) + 1;
    addLog(db, {
      level: 'info',
      accountId: campaign.accountId,
      campaignId: campaign.id,
      senderEmail: sender.email,
      message: `Auto-shifted sender: ${prev?.email || 'previous'} reached limit → switched to ${sender.email} (${sender.sentToday}/${sender.dailyLimit}).`,
    });
  }
  campaign.activeSenderId = sender.id;
  campaign.activeSenderEmail = sender.email;

  const subject = renderVariables(campaign.subject, nextLead);
  const html = renderVariables(campaign.html, nextLead);

  try {
    if (campaign.mode === 'simulation' || !sender.appPassword) {
      // Safe dry-run simulation mode
      await new Promise((r) => setTimeout(r, 200));
    } else {
      const transporter = createGmailTransporter(sender);
      await transporter.sendMail({
        from: `"${sender.displayName || campaign.fromName || 'Global AI Ayurrishi'}" <${sender.email}>`,
        to: nextLead.email,
        replyTo: campaign.replyTo || sender.email,
        subject,
        html,
      });
    }

    nextLead.status = 'sent';
    nextLead.sentAt = new Date().toISOString();
    nextLead.sentBy = sender.email;
    nextLead.error = null;

    sender.sentToday = (sender.sentToday || 0) + 1;
    sender.totalSent = (sender.totalSent || 0) + 1;
    sender.lastSentAt = new Date().toISOString();
    if (sender.sentToday >= sender.dailyLimit) {
      sender.status = 'limit_reached';
      addLog(db, {
        level: 'warn',
        accountId: campaign.accountId,
        campaignId: campaign.id,
        senderEmail: sender.email,
        message: `${sender.email} reached daily limit (${sender.sentToday}/${sender.dailyLimit}). Next email will shift to fallback Gmail.`,
      });
    }

    campaign.stats.sent += 1;
    addLog(db, {
      level: 'success',
      accountId: campaign.accountId,
      campaignId: campaign.id,
      senderEmail: sender.email,
      message: `[${campaign.mode === 'simulation' ? 'TEST' : 'LIVE'}] Sent to ${nextLead.email} (${nextLead.companyName || 'Company'}) via ${sender.email}`,
    });
  } catch (err) {
    nextLead.status = 'failed';
    nextLead.error = err.message || 'SMTP send error';
    campaign.stats.failed += 1;
    addLog(db, {
      level: 'error',
      accountId: campaign.accountId,
      campaignId: campaign.id,
      senderEmail: sender.email,
      message: `Failed sending to ${nextLead.email} via ${sender.email}: ${nextLead.error}`,
    });
  }

  campaign.stats.pending = campaign.recipients.filter((r) => r.status === 'pending').length;
  campaign.updatedAt = new Date().toISOString();
  saveDb();

  const delayMs = campaign.mode === 'simulation'
    ? Math.max(350, Number(campaign.delaySeconds || 1) * 350)
    : Math.max(1000, Number(campaign.delaySeconds || 3) * 1000);

  if (campaign.status === 'running') {
    scheduleNext(delayMs);
  }
}

export function resumeRunningCampaignsOnBoot() {
  const db = loadDb();
  for (const c of db.campaigns) {
    if (c.status === 'running') {
      startCampaignWorker(c.id);
    }
  }
}
