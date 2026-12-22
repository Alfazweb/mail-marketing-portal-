const BASE = '/api';

export function getAuthToken() {
  try { return localStorage.getItem('lp_mail_token') || ''; } catch { return ''; }
}
export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem('lp_mail_token', token);
    else localStorage.removeItem('lp_mail_token');
  } catch {}
}

async function req(path, options = {}) {
  const token = getAuthToken();
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  signup: (body) => req('/auth/signup', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => req('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => req('/auth/me'),
  syncDb: () => req('/db/sync', { method: 'POST' }),
  getState: () => req('/state'),
  createAccount: (body) => req('/accounts', { method: 'POST', body: JSON.stringify(body) }),
  deleteAccount: (id) => req(`/accounts/${id}`, { method: 'DELETE' }),
  addSender: (body) => req('/senders', { method: 'POST', body: JSON.stringify(body) }),
  verifySender: (id) => req(`/senders/${id}/verify`, { method: 'POST' }),
  updateSender: (id, body) => req(`/senders/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteSender: (id) => req(`/senders/${id}`, { method: 'DELETE' }),
  createTemplate: (body) => req('/templates', { method: 'POST', body: JSON.stringify(body) }),
  updateTemplate: (id, body) => req(`/templates/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTemplate: (id) => req(`/templates/${id}`, { method: 'DELETE' }),
  createCampaign: (body) => req('/campaigns', { method: 'POST', body: JSON.stringify(body) }),
  sendDirect: (body) => req('/send-direct', { method: 'POST', body: JSON.stringify(body) }),
  campaignAction: (id, body) => req(`/campaigns/${id}/action`, { method: 'POST', body: JSON.stringify(body) }),
  saveAiConfig: (body) => req('/ai/config', { method: 'POST', body: JSON.stringify(body) }),
  createAiReply: (body) => req('/ai/reply', { method: 'POST', body: JSON.stringify(body) }),
  deleteAiReply: (id) => req(`/ai/reply/${id}`, { method: 'DELETE' }),
  createSequence: (body) => req('/sequences', { method: 'POST', body: JSON.stringify(body) }),
  toggleSequence: (id, active) => req(`/sequences/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) }),
  deleteSequence: (id) => req(`/sequences/${id}`, { method: 'DELETE' }),
  addContact: (body) => req('/contacts', { method: 'POST', body: JSON.stringify(body) }),
  deleteContact: (id) => req(`/contacts/${id}`, { method: 'DELETE' }),
  addSuppression: (body) => req('/suppression', { method: 'POST', body: JSON.stringify(body) }),
  deleteSuppression: (id) => req(`/suppression/${id}`, { method: 'DELETE' }),
  verifyEmails: (rawEmails) => req('/tools/verify-emails', { method: 'POST', body: JSON.stringify({ rawEmails }) }),
  checkDomain: (domain) => req('/tools/check-domain', { method: 'POST', body: JSON.stringify({ domain }) }),
  uploadLogo: (dataUrl, filename) => req('/upload-logo', { method: 'POST', body: JSON.stringify({ dataUrl, filename }) }),
  aiTemplateChat: (body) => req('/ai/template-chat', { method: 'POST', body: JSON.stringify(body) }),
  aiSmartReply: (body) => req('/ai/smart-reply', { method: 'POST', body: JSON.stringify(body) }),
};

export function renderTemplateVars(str, vars = {}) {
  if (!str) return '';
  return str
    .replace(/\{\{\s*Company Name\s*\}\}/gi, vars.companyName || 'Your Company')
    .replace(/\{\{\s*First Name\s*\}\}/gi, vars.firstName || 'Team')
    .replace(/\{\{\s*Email\s*\}\}/gi, vars.email || 'hello@company.com');
}
