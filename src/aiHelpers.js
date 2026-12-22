// Real-time Spam & Deliverability Score Analyzer (Inbox Placement Guard)
const SPAM_TRIGGERS = [
  'free', 'guaranteed', 'act now', 'urgent', 'winner', 'cash bonus', 'click here',
  '100%', 'risk free', 'buy now', 'limited time', 'double your', 'no obligation',
  'make money', 'congratulations', 'dear friend', 'order now',
];

export function analyzeDeliverability(subject = '', html = '') {
  const issues = [];
  let score = 100;
  const subLower = subject.toLowerCase();
  const plain = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .toLowerCase();

  if (!subject.trim()) {
    score -= 30;
    issues.push('Subject line is empty');
  } else if (subject.length > 65) {
    score -= 8;
    issues.push('Subject > 65 chars (may truncate on mobile)');
  } else if (subject.length < 10) {
    score -= 6;
    issues.push('Subject is very short (< 10 chars)');
  }

  const exclamations = (subject.match(/!/g) || []).length;
  if (exclamations > 1) {
    score -= 12;
    issues.push(`${exclamations} exclamation marks in subject (looks spammy)`);
  }

  const upperRatio = subject.length > 5
    ? (subject.replace(/[^A-Z]/g, '').length / subject.replace(/[^a-zA-Z]/g, '').length || 0)
    : 0;
  if (upperRatio > 0.5) {
    score -= 15;
    issues.push('Too many ALL-CAPS letters in subject');
  }

  const found = SPAM_TRIGGERS.filter((w) => subLower.includes(w) || plain.includes(w));
  if (found.length) {
    const penalty = Math.min(28, found.length * 7);
    score -= penalty;
    issues.push(`Spam trigger words: ${found.slice(0, 4).join(', ')}`);
  }

  if (!plain.includes('stop') && !plain.includes('unsubscribe') && !plain.includes('opt out')) {
    score -= 6;
    issues.push('Add an opt-out line (e.g., Reply "STOP") for Gmail compliance');
  }

  score = Math.max(12, Math.min(100, score));
  const grade = score >= 85 ? 'Primary Inbox' : score >= 65 ? 'Needs Polish' : 'High Spam Risk';
  return { score, grade, issues };
}

export function classifyReplyIntent(text = '') {
  const t = text.toLowerCase();
  if (/unsubscribe|stop|remove me|don't mail|do not contact/.test(t)) return 'UNSUBSCRIBE';
  if (/price|pricing|cost|charge|kitna|rate|plan|budget/.test(t)) return 'PRICING';
  if (/demo|call|meeting|schedule|zoom|walkthrough|connect|baat/.test(t)) return 'DEMO_REQUEST';
  if (/interested|yes|tell me more|details|send|video/.test(t)) return 'HOT_LEAD';
  if (/busy|later|next month|not now|already have/.test(t)) return 'OBJECTION';
  return 'GENERAL';
}

export function generateAiReply({ message = '', fromName = 'Team', intent = 'GENERAL', config = {} }) {
  const whatsapp = config.whatsapp || '+91 93102 56515';
  const website = config.website || 'https://globalai.ayurrishi.in/';
  const product = config.productName || 'LeadPulse AI';

  if (intent === 'UNSUBSCRIBE') {
    return `Understood — we have removed you from future outreach immediately. Wishing you and your team the very best.`;
  }
  if (intent === 'DEMO_REQUEST') {
    return `Hi ${fromName},\n\nGreat to hear from you! We'd love to show you ${product} live — including AI Voice Calling, WhatsApp Automation, and Payment Recovery.\n\nShare a preferred slot today or tomorrow, or ping us directly on WhatsApp: ${whatsapp}\nWatch the quick preview: ${website}\n\nBest,\nTeam ${product}`;
  }
  if (intent === 'PRICING') {
    return `Hi ${fromName},\n\nThanks for asking! ${product} plans are tailored to your monthly lead volume so you only pay for what generates ROI — replacing manual calling, WhatsApp follow-ups, and payment chasing in one platform.\n\nReply with your approximate monthly leads (or message ${whatsapp} on WhatsApp) and I'll send you the exact plan breakdown right away.\n\nBest,\nTeam ${product}`;
  }
  if (intent === 'HOT_LEAD') {
    return `Hi ${fromName},\n\nAwesome — glad this caught your eye! Here is the fastest way to evaluate ${product}:\n• Product walkthrough: ${website}\n• Instant Q&A / Live Demo on WhatsApp: ${whatsapp}\n\nWould a quick 10-minute demo tomorrow work for your team?\n\nBest,\nTeam ${product}`;
  }
  if (intent === 'OBJECTION') {
    return `Hi ${fromName},\n\nTotally respect your timing — zero rush. Whenever follow-ups or pending payments start piling up, ${product} is ready to plug in within 24 hours.\n\nShould I check back in next month with a quick update?\n\nBest,\nTeam ${product}`;
  }
  return `Hi ${fromName},\n\nThanks for replying! Happy to share how ${product} automates lead calling, WhatsApp follow-ups, and payment reminders without extra manual work.\n\nFeel free to reply "DEMO" or message ${whatsapp} anytime.\n\nBest,\nTeam ${product}`;
}

export function resolveSpintax(text = '') {
  return String(text).replace(/\{([^{}]+)\}/g, (_, group) => {
    const options = group.split('|').map((s) => s.trim()).filter(Boolean);
    if (!options.length) return '';
    return options[Math.floor(Math.random() * options.length)];
  });
}

export function scoreSubjectLine(subject = '') {
  const s = subject.trim();
  if (!s) return { score: 0, note: 'Empty subject' };
  let score = 70;
  if (s.length >= 24 && s.length <= 52) score += 15;
  else if (s.length > 65) score -= 12;
  if (/\{\{/.test(s) || /team|you|your/i.test(s)) score += 8;
  if (/\?/.test(s)) score += 5;
  if (/!{2,}/.test(s)) score -= 15;
  if (/\b(free|urgent|act now|guaranteed|buy now|100%)\b/i.test(s)) score -= 18;
  const upper = (s.match(/[A-Z]/g) || []).length;
  const alpha = (s.match(/[a-zA-Z]/g) || []).length || 1;
  if (upper / alpha > 0.5) score -= 14;
  score = Math.max(10, Math.min(99, score));
  const note = score >= 85 ? 'High open potential' : score >= 65 ? 'Solid · can tighten' : 'Risk of spam / low open';
  return { score, note };
}

export function generateColdEmailVariants({ offer = 'LeadPulse AI', audience = 'Business Owners', pain = 'missed follow-ups & pending payments', cta = 'Reply "DEMO"' }) {
  return [
    {
      label: 'Short & Direct (Highest Reply)',
      subject: `Quick question about ${pain}`,
      body: `{Hi|Hello|Hey} Team,\n\nAre you still handling ${pain} manually for your ${audience.toLowerCase()}?\n\nWith ${offer}, teams automate AI voice calling, WhatsApp follow-ups, and payment reminders in one dashboard.\n\nWorth a 2-minute look? ${cta} and I'll send the walkthrough.\n\nBest,\nTeam ${offer}`,
    },
    {
      label: 'Value-First Executive',
      subject: `Fixing ${pain} in under 48 hours`,
      body: `{Hi|Hello} Team,\n\nMost ${audience.toLowerCase()} lose 25–35% of hot leads simply because follow-ups arrive too late.\n\n${offer} closes that gap automatically:\n• AI Voice Calling qualifies leads 24/7\n• WhatsApp Automation follows up without manual typing\n• Payment Recovery clears overdue invoices\n\nOpen to seeing it live? ${cta}.\n\nWarm regards,\nTeam ${offer}`,
    },
    {
      label: 'Break-Up High-Response',
      subject: `Should I close this loop?`,
      body: `{Hi|Hey} Team,\n\nI reached out briefly about helping with ${pain} using ${offer}.\n\nTotally fine if timing isn't right — just reply "LATER" and I won't follow up, or ${cta} if you'd like the short demo video.\n\nBest,\nTeam ${offer}`,
    },
  ];
}

