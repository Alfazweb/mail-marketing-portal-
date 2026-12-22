import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  buildLeadPulseTemplateHtml,
  buildGeneralOutreachTemplateHtml,
  buildExecutiveCaseStudyTemplateHtml,
  buildShortFounderTemplateHtml,
  buildMinimalExecutiveTemplateHtml,
} from './templates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.VERCEL ? '/tmp/leadpulse-data' : path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

export function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function defaultSeed() {
  const now = new Date().toISOString();
  const today = todayKey();
  return {
    lastResetDate: today,
    accounts: [
      {
        id: 'acc_global_ai',
        name: 'Global AI Ayurrishi',
        brandTitle: 'LeadPulse AI',
        website: 'https://globalai.ayurrishi.in/',
        whatsapp: '+91 93102 56515',
        logoUrl: 'https://globalai.ayurrishi.in/global-ai-ayurrishi-logo.jpg',
        createdAt: now,
      },
      {
        id: 'acc_mango_tree',
        name: 'Mango Tree',
        brandTitle: 'Mango Tree Outreach',
        website: 'https://mangotree.example.com',
        whatsapp: '+91 93102 56515',
        logoUrl: '',
        createdAt: now,
      },
    ],
    senders: [],
    templates: [
      {
        id: 'tpl_leadpulse_pro',
        accountId: 'acc_global_ai',
        name: 'LeadPulse AI — Enterprise Launch',
        subject: 'LeadPulse AI: Voice, WhatsApp & Payment Automation',
        html: buildLeadPulseTemplateHtml(),
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl_case_study_dark',
        accountId: 'acc_global_ai',
        name: 'LeadPulse AI — Dark Case Study',
        subject: '3x faster follow-ups with AI Voice & WhatsApp',
        html: buildExecutiveCaseStudyTemplateHtml(),
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl_short_founder',
        accountId: 'acc_global_ai',
        name: 'Short Founder Note (High Reply)',
        subject: 'Quick question on your lead follow-ups',
        html: buildShortFounderTemplateHtml(),
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl_minimal_exec',
        accountId: 'acc_global_ai',
        name: 'Minimal Executive Briefing',
        subject: 'Automating follow-ups & payment recovery',
        html: buildMinimalExecutiveTemplateHtml(),
        isDefault: true,
        updatedAt: now,
      },
      {
        id: 'tpl_mango_outreach',
        accountId: 'acc_mango_tree',
        name: 'Executive Partnership Outreach',
        subject: 'A quick growth idea for {{Company Name}}',
        html: buildGeneralOutreachTemplateHtml(),
        isDefault: true,
        updatedAt: now,
      },
    ],
    campaigns: [],
    logs: [],
    contacts: [],
    suppression: [],
    sequences: [
      {
        id: 'seq_leadpulse_4step',
        accountId: 'acc_global_ai',
        name: 'LeadPulse AI — 4-Step Conversion Sequence',
        active: true,
        steps: [
          { day: 0, label: 'Initial Outreach', subject: 'LeadPulse AI — AI Voice, WhatsApp & Payment Automation', goal: 'Introduce platform + demo video' },
          { day: 2, label: 'Value Follow-Up', subject: 'Quick follow-up on automating missed leads', goal: 'Highlight 24/7 response speed' },
          { day: 5, label: 'Case Study Bump', subject: 'How teams recover overdue invoices automatically', goal: 'Build proof & reply DEMO' },
          { day: 7, label: 'Break-Up Note', subject: 'Should I close this loop?', goal: 'Last-chance high-reply prompt' },
        ],
        createdAt: now,
      },
    ],
    aiReplies: [],
    aiConfig: {
      autoReplyEnabled: true,
      productName: 'LeadPulse AI',
      tone: 'Consultative',
      whatsapp: '+91 93102 56515',
      website: 'https://globalai.ayurrishi.in/',
      goal: 'Book live demo or capture WhatsApp confirmation',
    },
  };
}

let memoryDb = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb() {
  if (memoryDb) {
    checkDailyReset(memoryDb);
    return memoryDb;
  }
  ensureDir();
  if (!fs.existsSync(DB_PATH)) {
    memoryDb = defaultSeed();
    saveDb();
    return memoryDb;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    memoryDb = JSON.parse(raw);
    // Keep default built-in template synced if user hasn't added custom one
    const defaultTpl = memoryDb.templates?.find((t) => t.id === 'tpl_leadpulse_pro');
    if (defaultTpl) {
      defaultTpl.subject = 'LeadPulse AI — AI Voice, WhatsApp & Payment Automation';
      defaultTpl.html = buildLeadPulseTemplateHtml();
      defaultTpl.updatedAt = new Date().toISOString();
    }
    const mangoTpl = memoryDb.templates?.find((t) => t.id === 'tpl_mango_outreach');
    if (mangoTpl) {
      mangoTpl.subject = 'A quick growth idea for {{Company Name}}';
      mangoTpl.html = buildGeneralOutreachTemplateHtml();
      mangoTpl.updatedAt = new Date().toISOString();
    }
    const extraTemplates = [
      {
        id: 'tpl_case_study_dark',
        accountId: 'acc_global_ai',
        name: 'LeadPulse AI — Dark Case Study',
        subject: '3x faster follow-ups with AI Voice & WhatsApp',
        html: buildExecutiveCaseStudyTemplateHtml(),
        isDefault: true,
      },
      {
        id: 'tpl_short_founder',
        accountId: 'acc_global_ai',
        name: 'Short Founder Note (High Reply)',
        subject: 'Quick question on your lead follow-ups',
        html: buildShortFounderTemplateHtml(),
        isDefault: true,
      },
      {
        id: 'tpl_minimal_exec',
        accountId: 'acc_global_ai',
        name: 'Minimal Executive Briefing',
        subject: 'Automating follow-ups & payment recovery',
        html: buildMinimalExecutiveTemplateHtml(),
        isDefault: true,
      },
    ];
    for (const et of extraTemplates) {
      if (!memoryDb.templates.some((t) => t.id === et.id)) {
        memoryDb.templates.push({ ...et, updatedAt: new Date().toISOString() });
      }
    }
    if (!Array.isArray(memoryDb.contacts)) memoryDb.contacts = [];
    if (!Array.isArray(memoryDb.suppression)) memoryDb.suppression = [];
    if (!Array.isArray(memoryDb.aiReplies)) memoryDb.aiReplies = [];
    if (!Array.isArray(memoryDb.sequences)) {
      memoryDb.sequences = [
        {
          id: 'seq_leadpulse_4step',
          accountId: 'acc_global_ai',
          name: 'LeadPulse AI — 4-Step Conversion Sequence',
          active: true,
          steps: [
            { day: 0, label: 'Initial Outreach', subject: 'LeadPulse AI — AI Voice, WhatsApp & Payment Automation', goal: 'Introduce platform + demo video' },
            { day: 2, label: 'Value Follow-Up', subject: 'Quick follow-up on automating missed leads', goal: 'Highlight 24/7 response speed' },
            { day: 5, label: 'Case Study Bump', subject: 'How teams recover overdue invoices automatically', goal: 'Build proof & reply DEMO' },
            { day: 7, label: 'Break-Up Note', subject: 'Should I close this loop?', goal: 'Last-chance high-reply prompt' },
          ],
          createdAt: new Date().toISOString(),
        },
      ];
    }
    if (!memoryDb.aiConfig) {
      memoryDb.aiConfig = {
        autoReplyEnabled: true,
        productName: 'LeadPulse AI',
        tone: 'Consultative',
        whatsapp: '+91 93102 56515',
        website: 'https://globalai.ayurrishi.in/',
        goal: 'Book live demo or capture WhatsApp confirmation',
      };
    }
    saveDb();
  } catch {
    memoryDb = defaultSeed();
    saveDb();
  }
  checkDailyReset(memoryDb);
  return memoryDb;
}

export function saveDb() {
  ensureDir();
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(memoryDb, null, 2), 'utf8');
  fs.renameSync(tmp, DB_PATH);
}

function checkDailyReset(db) {
  const today = todayKey();
  if (db.lastResetDate !== today) {
    for (const s of db.senders) {
      s.sentToday = 0;
      if (s.status === 'limit_reached') {
        s.status = s.verified ? 'ready' : 'unverified';
      }
    }
    db.lastResetDate = today;
    saveDb();
  }
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function addLog(db, { level = 'info', accountId = null, campaignId = null, senderEmail = null, message }) {
  const entry = {
    id: uid('log'),
    timestamp: new Date().toISOString(),
    level,
    accountId,
    campaignId,
    senderEmail,
    message,
  };
  db.logs.unshift(entry);
  if (db.logs.length > 500) {
    db.logs.length = 500;
  }
  return entry;
}
