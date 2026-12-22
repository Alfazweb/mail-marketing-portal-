import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Bot,
  GitBranch,
  Mail,
  Users,
  FileCode2,
  Send,
  Activity,
  Plus,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Pause,
  Play,
  Trash2,
  RefreshCw,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  Monitor,
  Upload,
  HelpCircle,
  ExternalLink,
  Search,
  KeyRound,
  X,
  Inbox,
  Ban,
  Sparkles,
  Copy,
} from 'lucide-react';
import { api, renderTemplateVars, getAuthToken, setAuthToken } from './api.js';
import { analyzeDeliverability, classifyReplyIntent, generateAiReply, resolveSpintax, scoreSubjectLine, generateColdEmailVariants } from './aiHelpers.js';

const LOGO_LOCAL = '/global-ai-ayurrishi-logo.jpg';

const SAMPLE_LEADS = `rahul@mangotree.in, Mango Tree, Rahul
founder@apexhealth.in, Apex Healthcare, Dr. Mehta
sales@urbansolar.in, Urban Solar Tech, Priya
hello@brightedtech.in, Bright EdTech, Amit
growth@velvetretail.in, Velvet Retail, Neha`;

export default function App() {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [tab, setTab] = useState('dashboard');
  const [activeAccountId, setActiveAccountId] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  // Auth Gate (Isolated Supabase mail_marketing.users)
  const [authUser, setAuthUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Modals
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accountForm, setAccountForm] = useState({ name: '', brandTitle: '' });
  const [showSenderModal, setShowSenderModal] = useState(false);
  const [senderForm, setSenderForm] = useState({
    email: '',
    displayName: 'Global AI Ayurrishi',
    appPassword: '',
    dailyLimit: 100,
    verifyNow: true,
  });
  const [senderBusy, setSenderBusy] = useState(false);

  // Templates
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [tplDraft, setTplDraft] = useState({ name: '', subject: '', html: '' });
  const [aiChatPrompt, setAiChatPrompt] = useState('');
  const [aiChatMode, setAiChatMode] = useState('edit'); // 'edit' | 'create'
  const [aiChatBusy, setAiChatBusy] = useState(false);
  const [aiChatHistory, setAiChatHistory] = useState([]);
  const [logoBusy, setLogoBusy] = useState(false);

  // Send / Campaign
  const [cmpForm, setCmpForm] = useState({
    name: '',
    accountId: '',
    templateId: '',
    fromName: 'Global AI Ayurrishi',
    replyTo: '',
    subject: '',
    html: '',
    sendType: 'cc_bcc',
    toEmails: '',
    ccEmails: '',
    bccEmails: '',
    rawLeads: SAMPLE_LEADS,
    senderChain: [],
    delaySeconds: 2,
    mode: 'simulation',
  });
  const [launching, setLaunching] = useState(false);

  // AI Inbox Agent
  const [aiLeadForm, setAiLeadForm] = useState({
    fromEmail: 'founder@mangotree.in',
    fromName: 'Rahul',
    incomingMessage: 'Hi, how much does LeadPulse AI cost? Can we schedule a DEMO?',
  });
  const [selectedReply, setSelectedReply] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);

  // Contacts & Suppression
  const [contactForm, setContactForm] = useState({ email: '', name: '', company: '', tag: 'Hot Lead' });
  const [suppressForm, setSuppressForm] = useState({ email: '', reason: 'Manual unsubscribe' });
  const [seqName, setSeqName] = useState('');

  // High-Demand Tools: Verifier, Domain DNS Health, AI Copy Lab, ROI Calc
  const [verifyInput, setVerifyInput] = useState('rahul@gmail.com\ninfo@ayurrishi.in\nbad@gmial.com\ntest@mailinator.com\ndead@no-such-mx-domain-xyz123.com');
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const [domainInput, setDomainInput] = useState('ayurrishi.in');
  const [domainResult, setDomainResult] = useState(null);
  const [domainBusy, setDomainBusy] = useState(false);

  const [copyForm, setCopyForm] = useState({
    offer: 'LeadPulse AI',
    audience: 'Indian SMEs & Agencies',
    pain: 'missed follow-ups & pending payments',
    cta: 'Reply "DEMO"',
  });
  const [subjectA, setSubjectA] = useState('Quick question about missed follow-ups');
  const [subjectB, setSubjectB] = useState('FREE!!! GUARANTEED 100% MORE SALES NOW!!!');
  const [roi, setRoi] = useState({ dailyEmails: 500, replyRate: 6, closeRate: 20, dealValue: 15000 });

  const notify = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const refresh = useCallback(async (showSpinner = false) => {
    if (showSpinner) setSyncing(true);
    try {
      const data = await api.getState();
      setState(data);
      if (!selectedTemplateId && data.templates.length) {
        const first = data.templates[0];
        setSelectedTemplateId(first.id);
        setTplDraft({ name: first.name, subject: first.subject, html: first.html });
      }
      setCmpForm((prev) => {
        if (prev.accountId) return prev;
        const acc = data.accounts[0];
        const tpl = data.templates[0];
        return {
          ...prev,
          accountId: acc?.id || '',
          templateId: tpl?.id || '',
          subject: tpl?.subject || '',
          html: tpl?.html || '',
          senderChain: data.senders.map((s) => s.id),
        };
      });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, [notify, selectedTemplateId]);

  useEffect(() => {
    // Parallel boot: verify session token & fetch portal state simultaneously!
    const token = getAuthToken();
    Promise.all([
      token
        ? api.me().then((r) => setAuthUser(r.user)).catch(() => { setAuthToken(''); setAuthUser(null); })
        : Promise.resolve(),
      refresh(false),
    ]).finally(() => setAuthChecked(true));
  }, [refresh]);

  // Smart adaptive polling: fast (2.5s) ONLY while a campaign is actively running, calm (15s) when idle
  useEffect(() => {
    const running = (state?.metrics?.activeCampaigns || 0) > 0;
    const ms = running ? 2500 : 15000;
    const id = setInterval(() => refresh(false), ms);
    return () => clearInterval(id);
  }, [state?.metrics?.activeCampaigns, refresh]);

  const accounts = state?.accounts || [];
  const allSenders = state?.senders || [];
  const allTemplates = state?.templates || [];
  const allCampaigns = state?.campaigns || [];
  const allLogs = state?.logs || [];
  const contacts = state?.contacts || [];
  const suppression = state?.suppression || [];
  const sequences = state?.sequences || [];
  const aiReplies = state?.aiReplies || [];
  const aiConfig = state?.aiConfig || {};
  const dailySeries = state?.dailySeries || [];
  const metrics = state?.metrics || {};

  const filteredSenders = useMemo(() => {
    let list = activeAccountId === 'all' ? allSenders : allSenders.filter((s) => s.accountId === activeAccountId);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((s) => s.email.toLowerCase().includes(q) || (s.displayName || '').toLowerCase().includes(q));
    }
    return list;
  }, [allSenders, activeAccountId, searchQuery]);

  const filteredCampaigns = useMemo(() => {
    let list = activeAccountId === 'all' ? allCampaigns : allCampaigns.filter((c) => c.accountId === activeAccountId);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(q) || (c.subject || '').toLowerCase().includes(q));
    }
    return list;
  }, [allCampaigns, activeAccountId, searchQuery]);

  const filteredLogs = useMemo(() => {
    let list = activeAccountId === 'all' ? allLogs : allLogs.filter((l) => !l.accountId || l.accountId === activeAccountId);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((l) => l.message.toLowerCase().includes(q));
    }
    return list;
  }, [allLogs, activeAccountId, searchQuery]);

  const deliverability = useMemo(
    () => analyzeDeliverability(tplDraft.subject, tplDraft.html),
    [tplDraft.subject, tplDraft.html]
  );

  const parsedLeads = useMemo(() => {
    return cmpForm.rawLeads
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/[,\t;]/).map((p) => p.trim());
        return { email: parts[0] || '', companyName: parts[1] || 'Your Company', firstName: parts[2] || 'Team' };
      })
      .filter((r) => r.email.includes('@'));
  }, [cmpForm.rawLeads]);

  const countEmails = (str) =>
    String(str || '').split(/[,;\n\r]+/).map((x) => x.trim()).filter((x) => x.includes('@')).length;

  const openLaunchWithTemplate = (tpl) => {
    const chosen = tpl || allTemplates.find((t) => t.accountId === activeAccountId) || allTemplates[0];
    if (chosen) {
      setCmpForm((prev) => ({
        ...prev,
        accountId: activeAccountId === 'all' ? accounts[0]?.id : activeAccountId,
        templateId: chosen.id,
        subject: chosen.subject,
        html: chosen.html,
        senderChain: prev.senderChain.length ? prev.senderChain : allSenders.map((s) => s.id),
      }));
    }
    setTab('launch');
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    try {
      const acc = await api.createAccount(accountForm);
      setShowAccountModal(false);
      setAccountForm({ name: '', brandTitle: '' });
      setActiveAccountId(acc.id);
      notify(`Workspace "${acc.name}" created.`);
      refresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleAddSender = async (e) => {
    e.preventDefault();
    setSenderBusy(true);
    try {
      const targetAccount = activeAccountId === 'all' ? accounts[0]?.id : activeAccountId;
      const s = await api.addSender({ ...senderForm, accountId: targetAccount });
      setShowSenderModal(false);
      setSenderForm({ email: '', displayName: 'Global AI Ayurrishi', appPassword: '', dailyLimit: 100, verifyNow: true });
      setCmpForm((prev) => ({
        ...prev,
        senderChain: prev.senderChain.includes(s.id) ? prev.senderChain : [...prev.senderChain, s.id],
      }));
      notify(s.verified ? `${s.email} verified & ready.` : s.verifyError ? `Warning: ${s.verifyError}` : `${s.email} added.`, s.verifyError ? 'error' : 'success');
      refresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSenderBusy(false);
    }
  };

  const handleLaunchCampaign = async (e) => {
    e.preventDefault();
    if (!cmpForm.senderChain.length) return notify('Add & select at least 1 Gmail sender.', 'error');
    setLaunching(true);
    try {
      if (cmpForm.sendType === 'cc_bcc') {
        const total = countEmails(cmpForm.toEmails) + countEmails(cmpForm.ccEmails) + countEmails(cmpForm.bccEmails);
        if (total === 0) {
          setLaunching(false);
          return notify('Enter at least 1 email in To, CC, or BCC.', 'error');
        }
        const res = await api.sendDirect({
          accountId: cmpForm.accountId || accounts[0]?.id,
          senderId: cmpForm.senderChain[0],
          fromName: cmpForm.fromName,
          replyTo: cmpForm.replyTo,
          to: cmpForm.toEmails,
          cc: cmpForm.ccEmails,
          bcc: cmpForm.bccEmails,
          subject: cmpForm.subject,
          html: cmpForm.html,
          mode: cmpForm.mode,
        });
        notify(`Dispatched to ${res.sentCount} recipient(s) via ${res.via}.`);
        setCmpForm((prev) => ({ ...prev, toEmails: '', ccEmails: '', bccEmails: '' }));
      } else {
        if (!parsedLeads.length) {
          setLaunching(false);
          return notify('Add at least 1 valid email lead.', 'error');
        }
        await api.createCampaign({
          accountId: cmpForm.accountId || accounts[0]?.id,
          name: cmpForm.name || `Batch ${new Date().toLocaleDateString()}`,
          fromName: cmpForm.fromName,
          replyTo: cmpForm.replyTo,
          subject: cmpForm.subject,
          html: cmpForm.html,
          recipients: parsedLeads,
          senderChain: cmpForm.senderChain,
          delaySeconds: Number(cmpForm.delaySeconds || 2),
          mode: cmpForm.mode,
          launchNow: true,
        });
        notify(`Campaign live: ${parsedLeads.length} leads across ${cmpForm.senderChain.length} Gmail(s).`);
        setCmpForm((prev) => ({ ...prev, name: '' }));
      }
      setTab('dashboard');
      refresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLaunching(false);
    }
  };

  const handleRunAiReply = async (e) => {
    e.preventDefault();
    if (!aiLeadForm.incomingMessage.trim()) return;
    setAiBusy(true);
    try {
      const intent = classifyReplyIntent(aiLeadForm.incomingMessage);
      let aiResponse;
      try {
        const smart = await api.aiSmartReply({
          incomingMessage: aiLeadForm.incomingMessage,
          fromName: aiLeadForm.fromName,
          intent,
          productName: aiConfig.productName || 'LeadPulse AI',
          whatsapp: aiConfig.whatsapp || '+91 93102 56515',
        });
        aiResponse = smart.reply;
      } catch {
        aiResponse = generateAiReply({
          message: aiLeadForm.incomingMessage,
          fromName: aiLeadForm.fromName,
          intent,
          config: aiConfig,
        });
      }
      const entry = await api.createAiReply({
        accountId: activeAccountId === 'all' ? accounts[0]?.id : activeAccountId,
        fromEmail: aiLeadForm.fromEmail,
        fromName: aiLeadForm.fromName,
        incomingMessage: aiLeadForm.incomingMessage,
        intent,
        aiResponse,
        status: intent === 'DEMO_REQUEST' || intent === 'HOT_LEAD' ? 'converted' : intent === 'UNSUBSCRIBE' ? 'suppressed' : 'replied',
      });
      setSelectedReply(entry);
      setAiLeadForm((p) => ({ ...p, incomingMessage: '' }));
      notify(intent === 'UNSUBSCRIBE' ? 'Auto-added to Suppression DNC list.' : `AI classified as ${intent} & drafted reply.`);
      refresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const activeAccount = accounts.find((a) => a.id === activeAccountId);
  const deliveryRate = (metrics.totalSentAllTime || 0) + (metrics.totalFailed || 0) > 0
    ? (((metrics.totalSentAllTime || 0) / ((metrics.totalSentAllTime || 0) + (metrics.totalFailed || 0))) * 100).toFixed(1)
    : '0.0';

  if (loading || !authChecked) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="flex items-center gap-3 text-zinc-200 border border-zinc-800 bg-[#0a0a0a] px-6 py-4 rounded-xl">
          <RefreshCw className="w-4 h-4 animate-spin text-white" />
          <span className="text-sm font-semibold">Loading LeadPulse AI MailOps…</span>
        </div>
      </div>
    );
  }

  // Sleek Dark Black & White Login / Signup Gate
  if (!authUser) {
    const dbStatus = state?.dbStatus;
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bw-card p-8 space-y-6 animate-page-in">
          <div className="flex items-center gap-3">
            <img src={LOGO_LOCAL} alt="LeadPulse" className="w-10 h-10 rounded-xl object-cover border border-zinc-800 grayscale contrast-125" />
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">LeadPulse AI MailOps</h1>
              <p className="text-xs text-zinc-500">Global AI Ayurrishi · Production Portal</p>
            </div>
          </div>

          <div className="flex bg-[#111111] border border-zinc-800 rounded-lg p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => { setAuthMode('login'); setAuthError(''); }}
              className={`btn-press flex-1 py-2 rounded-md ${authMode === 'login' ? 'bg-white text-black' : 'text-zinc-400'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('signup'); setAuthError(''); }}
              className={`btn-press flex-1 py-2 rounded-md ${authMode === 'signup' ? 'bg-white text-black' : 'text-zinc-400'}`}
            >
              Create Account
            </button>
          </div>

          <form
            className="space-y-3.5"
            onSubmit={async (e) => {
              e.preventDefault();
              setAuthBusy(true);
              setAuthError('');
              try {
                const res = authMode === 'login'
                  ? await api.login({ email: authForm.email, password: authForm.password })
                  : await api.signup(authForm);
                setAuthToken(res.token);
                setAuthUser(res.user);
                notify(`Welcome, ${res.user.name}!`);
                refresh(true);
              } catch (err) {
                setAuthError(err.message);
              } finally {
                setAuthBusy(false);
              }
            }}
          >
            {authMode === 'signup' && (
              <div>
                <label className="text-xs text-zinc-400 font-medium">Full Name</label>
                <input
                  required
                  value={authForm.name}
                  onChange={(e) => setAuthForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Alfaz Khan"
                  className="mt-1 w-full bg-black border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
                />
              </div>
            )}
            <div>
              <label className="text-xs text-zinc-400 font-medium">Email Address</label>
              <input
                required
                type="email"
                value={authForm.email}
                onChange={(e) => setAuthForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="you@company.com"
                className="mt-1 w-full bg-black border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-400 font-medium">Password</label>
              <input
                required
                type="password"
                minLength={6}
                value={authForm.password}
                onChange={(e) => setAuthForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Min 6 characters"
                className="mt-1 w-full bg-black border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white"
              />
            </div>
            {authError && (
              <div className="p-3 rounded-lg bg-zinc-950 border border-white/40 text-xs text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {authError}
              </div>
            )}
            <button type="submit" disabled={authBusy} className="btn-press bw-btn-primary w-full py-3 rounded-lg text-sm flex items-center justify-center gap-2">
              {authBusy && <RefreshCw className="w-4 h-4 animate-spin" />}
              {authBusy ? 'Please wait…' : authMode === 'login' ? 'Sign In to Portal' : 'Create Account & Enter'}
            </button>
          </form>

          <div className="pt-3 border-t border-zinc-900 flex items-center justify-between text-[11px] text-zinc-500">
            <span>DB: {dbStatus?.connected ? 'Supabase (mail_marketing)' : 'Local Fallback'}</span>
            <a href="/help/app-password" target="_blank" rel="noopener noreferrer" className="text-zinc-300 hover:text-white underline">
              App Password Help ↗
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex">
      {/* Global Top Loading Progress Bar */}
      {syncing && (
        <div className="fixed top-0 left-0 right-0 h-0.5 bg-zinc-900 z-50 overflow-hidden">
          <div className="h-full w-1/3 bg-white animate-pulse" />
        </div>
      )}
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl border text-xs font-bold flex items-center gap-2.5 shadow-2xl animate-page-in ${
            toast.type === 'error' ? 'bg-zinc-950 border-white/50 text-white' : 'bg-white border-white text-black'
          }`}
        >
          {toast.type === 'error' ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Sidebar */}
      <aside className="w-64 shrink-0 bg-[#050505] border-r border-zinc-900 flex flex-col justify-between p-4 sticky top-0 h-screen overflow-y-auto">
        <div className="space-y-5">
          {/* Brand */}
          <div className="flex items-center gap-3 px-1.5 pt-1">
            <img src={LOGO_LOCAL} alt="LeadPulse" className="w-9 h-9 rounded-lg object-cover border border-zinc-800 grayscale contrast-125" />
            <div className="min-w-0">
              <div className="text-[15px] font-extrabold tracking-tight text-white truncate leading-tight">LeadPulse AI</div>
              <div className="text-[11px] text-zinc-500 truncate">Revenue Mail Engine</div>
            </div>
          </div>

          {/* Workspace */}
          <div className="space-y-1.5">
            <div className="px-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              <span>Workspace</span>
              <button onClick={() => setShowAccountModal(true)} className="btn-press text-white hover:underline flex items-center gap-0.5">
                <Plus className="w-3 h-3" /> New
              </button>
            </div>
            <select
              value={activeAccountId}
              onChange={(e) => setActiveAccountId(e.target.value)}
              className="btn-press w-full bg-[#0f0f0f] border border-zinc-800 hover:border-zinc-600 rounded-lg px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-white"
            >
              <option value="all">All Workspaces ({accounts.length})</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>

          {/* Core Menu */}
          <nav className="space-y-1">
            <div className="px-1.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-zinc-600">Command</div>
            <NavBtn active={tab === 'dashboard'} icon={LayoutDashboard} label="Overview" onClick={() => setTab('dashboard')} />
            <NavBtn active={tab === 'analytics'} icon={BarChart3} label="Analytics" onClick={() => setTab('analytics')} />
            <NavBtn active={tab === 'ai_inbox'} icon={Bot} label="AI Reply Agent" badge={aiReplies.length} onClick={() => setTab('ai_inbox')} />
            <NavBtn active={tab === 'sequences'} icon={GitBranch} label="Follow-Up Drips" badge={sequences.filter((s) => s.active).length} onClick={() => setTab('sequences')} />

            <div className="px-1.5 pt-4 pb-1 text-[10px] font-bold uppercase tracking-widest text-zinc-600">Pro Growth Tools</div>
            <NavBtn active={tab === 'verifier'} icon={ShieldCheck} label="MX List Verifier" onClick={() => setTab('verifier')} />
            <NavBtn active={tab === 'dns'} icon={ShieldAlert} label="Domain Health DNS" onClick={() => setTab('dns')} />
            <NavBtn active={tab === 'copy_lab'} icon={Sparkles} label="AI Copy & A/B Lab" onClick={() => setTab('copy_lab')} />

            <div className="px-1.5 pt-4 pb-1 text-[10px] font-bold uppercase tracking-widest text-zinc-600">Operations</div>
            <NavBtn active={tab === 'launch'} icon={Send} label="Send / Campaigns" dot={metrics.activeCampaigns > 0} onClick={() => setTab('launch')} />
            <NavBtn active={tab === 'senders'} icon={Mail} label="Gmail Pool (10+)" badge={allSenders.length} onClick={() => setTab('senders')} />
            <NavBtn active={tab === 'templates'} icon={FileCode2} label="Templates & Spam AI" onClick={() => setTab('templates')} />
            <NavBtn active={tab === 'contacts'} icon={Users} label="Contacts & DNC" badge={contacts.length} onClick={() => setTab('contacts')} />
            <NavBtn active={tab === 'logs'} icon={Activity} label="Activity Log" onClick={() => setTab('logs')} />
          </nav>

          {/* Guides */}
          <div className="space-y-1 pt-2 border-t border-zinc-900">
            <a href="/help/app-password" target="_blank" rel="noopener noreferrer" className="btn-press w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-zinc-900">
              <KeyRound className="w-4 h-4" />
              <span className="flex-1">App Password Help</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
            <a href="/video" target="_blank" rel="noopener noreferrer" className="btn-press w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-zinc-900">
              <Play className="w-4 h-4" />
              <span className="flex-1">Demo Video Page</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
          </div>
        </div>

        {/* Bottom Pool Meter + Signed-in User */}
        <div className="pt-4 mt-4 border-t border-zinc-900 space-y-3">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-zinc-500 font-medium">Daily Pool</span>
              <span className="font-mono font-bold text-white">{metrics.totalSentToday || 0} / {metrics.totalCapacity || 0}</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-zinc-900 overflow-hidden">
              <div className="h-full bg-white transition-all duration-500" style={{ width: `${metrics.totalCapacity ? Math.min(100, ((metrics.totalSentToday || 0) / metrics.totalCapacity) * 100) : 0}%` }} />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="min-w-0">
              <div className="font-semibold text-white truncate">{authUser.name}</div>
              <div className="text-zinc-500 truncate">{state?.dbStatus?.connected ? 'Supabase · isolated' : 'Local mode'}</div>
            </div>
            <button
              onClick={() => { setAuthToken(''); setAuthUser(null); }}
              className="btn-press bw-btn-ghost px-2.5 py-1 rounded-md text-[10px] shrink-0"
            >
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="h-16 px-7 border-b border-zinc-900 bg-black/95 backdrop-blur flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-sm font-bold text-white truncate">{activeAccount ? activeAccount.name : 'All Workspaces'}</span>
            <span className="text-zinc-700">/</span>
            <span className="text-sm text-zinc-400 capitalize">{tab.replace('_', ' ')}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden lg:flex items-center bg-[#0a0a0a] border border-zinc-800 focus-within:border-zinc-500 rounded-lg px-3 py-2 w-72 transition">
              <Search className="w-3.5 h-3.5 text-zinc-500 mr-2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search campaigns, senders, logs…"
                className="bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none flex-1"
              />
            </div>
            <button onClick={() => setShowSenderModal(true)} className="btn-press bw-btn-ghost px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Add Gmail
            </button>
            <button onClick={() => openLaunchWithTemplate()} className="btn-press bw-btn-primary px-4 py-2 rounded-lg text-xs flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5" /> Compose Mail
            </button>
          </div>
        </header>

        {/* Full-bleed comfortable workspace (looks sharp at 100% zoom!) */}
        <main className="p-7 w-full max-w-[1440px] mx-auto space-y-6 animate-page-in" key={tab}>
          {/* ---------- OVERVIEW ---------- */}
          {tab === 'dashboard' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <MetricTile label="Sent Today" value={metrics.totalSentToday || 0} sub={`All-time: ${metrics.totalSentAllTime || 0}`} />
                <MetricTile label="Remaining Quota" value={metrics.remainingToday || 0} sub={`${metrics.totalSenders || 0} Gmail(s) in rotation`} />
                <MetricTile label="AI Replies & Demos" value={metrics.totalReplies || 0} sub={`${metrics.totalConverted || 0} hot / converted`} />
                <MetricTile label="Delivery Rate" value={`${deliveryRate}%`} sub={`${metrics.totalRotations || 0} auto-shifts`} />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-8 bw-card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <div>
                      <h2 className="text-base font-bold text-white">7-Day Delivery &amp; AI Reply Activity</h2>
                      <p className="text-xs text-zinc-500 mt-0.5">Live counts directly from sent emails, failures &amp; AI agent replies</p>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-medium text-zinc-400">
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-white" /> Sent</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-zinc-500" /> AI Replies</span>
                      <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-zinc-800 border border-zinc-600" /> Failed</span>
                    </div>
                  </div>
                  <LiveBarChart series={dailySeries} />
                </div>

                <div className="xl:col-span-4 bw-card p-6 flex flex-col justify-between">
                  <div>
                    <h2 className="text-base font-bold text-white">Sales Conversion Funnel</h2>
                    <p className="text-xs text-zinc-500 mt-0.5 mb-5">Real pipeline from outreach to demo</p>
                    <div className="space-y-4">
                      <QuotaBar label="Emails Sent" value={metrics.totalSentAllTime || 0} max={Math.max(metrics.totalSentAllTime || 1, 1)} />
                      <QuotaBar label="AI Handled Replies" value={metrics.totalReplies || 0} max={Math.max(metrics.totalSentAllTime || metrics.totalReplies || 1, 1)} />
                      <QuotaBar label="Hot Leads / Demos" value={metrics.totalConverted || 0} max={Math.max(metrics.totalReplies || 1, 1)} />
                      <QuotaBar label="Suppressed (DNC)" value={metrics.totalSuppressed || 0} max={Math.max(metrics.totalSentAllTime || metrics.totalSuppressed || 1, 1)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 mt-6">
                    <button onClick={() => setTab('ai_inbox')} className="btn-press bw-btn-primary py-2.5 rounded-lg text-xs">
                      Open AI Agent
                    </button>
                    <button onClick={() => setTab('analytics')} className="btn-press bw-btn-ghost py-2.5 rounded-lg text-xs">
                      Full Analytics
                    </button>
                  </div>
                </div>
              </div>

              {/* Campaigns */}
              <div className="bw-card overflow-hidden">
                <div className="px-6 py-4 border-b border-zinc-900 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">Campaigns &amp; Direct Sends</h2>
                  <button onClick={() => openLaunchWithTemplate()} className="btn-press text-xs text-zinc-300 hover:text-white font-semibold flex items-center gap-1">
                    Compose new <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {filteredCampaigns.length === 0 ? (
                  <div className="p-12 text-center">
                    <Inbox className="w-9 h-9 text-zinc-600 mx-auto mb-3" />
                    <div className="text-sm font-bold text-white mb-1">No campaigns launched yet</div>
                    <p className="text-xs text-zinc-500 mb-5">Connect Gmail, test the AI Reply Agent, or dispatch your first template via CC/BCC or 10-Gmail rotation.</p>
                    <div className="flex justify-center gap-2.5">
                      <button onClick={() => setShowSenderModal(true)} className="btn-press bw-btn-ghost px-4 py-2 rounded-lg text-xs">+ Add Gmail</button>
                      <button onClick={() => openLaunchWithTemplate()} className="btn-press bw-btn-primary px-4 py-2 rounded-lg text-xs">Compose Mail</button>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-900">
                    {filteredCampaigns.map((c) => {
                      const pct = c.stats.total ? Math.round(((c.stats.sent + c.stats.failed) / c.stats.total) * 100) : 0;
                      return (
                        <div key={c.id} className="px-6 py-4 flex flex-col lg:flex-row lg:items-center gap-4 hover:bg-zinc-950 transition">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className="font-bold text-white text-sm truncate">{c.name}</span>
                              <StatusPill status={c.status} />
                            </div>
                            <div className="text-xs text-zinc-500 flex items-center gap-4 flex-wrap">
                              <span>Sender: <strong className="text-zinc-200">{c.activeSenderEmail || '—'}</strong></span>
                              <span>{c.stats.sent} / {c.stats.total} sent</span>
                              <span>Rotations: {c.stats.rotations || 0}</span>
                            </div>
                            <div className="mt-2 h-1.5 rounded-full bg-zinc-900 overflow-hidden max-w-md">
                              <div className="h-full bg-white transition-all" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {c.status === 'running' ? (
                              <button onClick={() => api.campaignAction(c.id, { action: 'pause' }).then(refresh)} className="btn-press bw-btn-ghost px-3 py-1.5 rounded-lg text-xs flex items-center gap-1">
                                <Pause className="w-3.5 h-3.5" /> Pause
                              </button>
                            ) : c.status !== 'completed' ? (
                              <button onClick={() => api.campaignAction(c.id, { action: 'resume' }).then(refresh)} className="btn-press bw-btn-primary px-3 py-1.5 rounded-lg text-xs flex items-center gap-1">
                                <Play className="w-3.5 h-3.5" /> Resume
                              </button>
                            ) : null}
                            <button onClick={() => api.campaignAction(c.id, { action: 'delete' }).then(refresh)} className="btn-press bw-btn-ghost p-2 rounded-lg text-zinc-400 hover:text-white">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ---------- ANALYTICS ---------- */}
          {tab === 'analytics' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricTile label="Inbox Score" value={`${deliverability.score}/100`} sub={deliverability.grade} />
                <MetricTile label="Daily Capacity" value={metrics.totalCapacity || 0} sub={`${allSenders.length} sender(s)`} />
                <MetricTile label="Active Drips" value={metrics.activeSequences || 0} sub={`${sequences.length} sequences`} />
                <MetricTile label="Protected (DNC)" value={metrics.totalSuppressed || 0} sub="Auto-blocked bounces/stops" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bw-card p-6">
                  <h2 className="text-base font-bold text-white mb-1">Daily Volume Trend</h2>
                  <p className="text-xs text-zinc-500 mb-5">Real-time sent, failed &amp; AI reply activity (last 7 days)</p>
                  <LiveBarChart series={dailySeries} />
                </div>
                <div className="lg:col-span-5 bw-card p-6">
                  <h2 className="text-base font-bold text-white mb-1">Why Buyers Love This Portal</h2>
                  <p className="text-xs text-zinc-500 mb-4">Deliverability &amp; conversion safeguards active right now</p>
                  <div className="space-y-2.5 text-xs">
                    {[
                      '10+ Gmail Auto-Rotation prevents hitting daily caps',
                      'AI Reply Agent classifies intent & drafts instant responses',
                      'Built-in Spam-Word Scanner protects Primary Inbox placement',
                      'Automatic Suppression (DNC) stops emails after "STOP"',
                      'Multi-step Follow-Up Drip Sequences recover silent leads',
                      'Bulk CC/BCC & 1-by-1 Personalization in one workspace',
                    ].map((item) => (
                      <div key={item} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#111111] border border-zinc-800">
                        <CheckCircle2 className="w-4 h-4 text-white shrink-0 mt-0.5" />
                        <span className="text-zinc-300">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ---------- AI REPLY AGENT (AUTONOMOUS CONVERSION INBOX) ---------- */}
          {tab === 'ai_inbox' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              <div className="xl:col-span-5 space-y-4">
                <div className="bw-card p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Bot className="w-5 h-5 text-white" />
                      <div>
                        <h2 className="text-base font-bold text-white">AI Sales Reply Agent</h2>
                        <p className="text-xs text-zinc-500">Reads customer replies, detects intent &amp; converts to demo</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white text-black text-[10px] font-extrabold uppercase">Active</span>
                  </div>

                  <form onSubmit={handleRunAiReply} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-zinc-400 font-medium">Lead Email</label>
                        <input
                          value={aiLeadForm.fromEmail}
                          onChange={(e) => setAiLeadForm((p) => ({ ...p, fromEmail: e.target.value }))}
                          className="mt-1 w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-white"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-zinc-400 font-medium">Lead Name</label>
                        <input
                          value={aiLeadForm.fromName}
                          onChange={(e) => setAiLeadForm((p) => ({ ...p, fromName: e.target.value }))}
                          className="mt-1 w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-zinc-400 font-medium">Customer Reply Message (Test any message!)</label>
                      <textarea
                        value={aiLeadForm.incomingMessage}
                        onChange={(e) => setAiLeadForm((p) => ({ ...p, incomingMessage: e.target.value }))}
                        rows={4}
                        placeholder='e.g. "DEMO please" or "What is the price?" or "STOP"'
                        className="mt-1 w-full bg-black border border-zinc-800 rounded-lg p-3 text-xs text-white focus:outline-none focus:border-white"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'DEMO please',
                        'What is the pricing?',
                        'Not interested, STOP mailing',
                        'Send me more details & video',
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setAiLeadForm((p) => ({ ...p, incomingMessage: chip }))}
                          className="btn-press px-2.5 py-1 rounded-md bg-zinc-900 border border-zinc-800 hover:border-zinc-500 text-[11px] text-zinc-300"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                    <button type="submit" disabled={aiBusy} className="btn-press bw-btn-primary w-full py-2.5 rounded-lg text-xs flex items-center justify-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      {aiBusy ? 'AI Thinking…' : 'Classify Intent & Generate AI Reply'}
                    </button>
                  </form>
                </div>

                {/* Agent Config */}
                <div className="bw-card p-5 space-y-2.5 text-xs">
                  <div className="font-bold text-white">Agent Offer Context</div>
                  <div className="flex justify-between text-zinc-400"><span>Product</span><span className="text-white font-semibold">{aiConfig.productName || 'LeadPulse AI'}</span></div>
                  <div className="flex justify-between text-zinc-400"><span>WhatsApp CTA</span><span className="text-white font-mono">{aiConfig.whatsapp || '+91 93102 56515'}</span></div>
                  <div className="flex justify-between text-zinc-400"><span>Goal</span><span className="text-white">Book Demo / WhatsApp</span></div>
                </div>
              </div>

              {/* Conversation Thread List */}
              <div className="xl:col-span-7 bw-card overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-zinc-900 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">AI Handled Conversations ({aiReplies.length})</h2>
                  <span className="text-[11px] text-zinc-500">Hot leads auto-save to Contacts · STOPs auto-block</span>
                </div>
                <div className="divide-y divide-zinc-900 max-h-[600px] overflow-y-auto">
                  {aiReplies.length === 0 ? (
                    <div className="p-14 text-center text-xs text-zinc-500">
                      Test a customer reply on the left to watch the AI classify intent, generate a closing reply, and update Contacts / DNC automatically.
                    </div>
                  ) : (
                    aiReplies.map((r) => (
                      <div key={r.id} className="p-5 space-y-3 hover:bg-zinc-950 transition">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="text-xs">
                            <span className="font-bold text-white">{r.fromName}</span>
                            <span className="text-zinc-500 ml-2">{r.fromEmail}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-white text-black text-[10px] font-extrabold uppercase">{r.intent}</span>
                            <button
                              onClick={() => { navigator.clipboard.writeText(r.aiResponse); notify('AI reply copied.'); }}
                              className="btn-press p-1 rounded border border-zinc-800 text-zinc-400 hover:text-white"
                              title="Copy AI reply"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => api.deleteAiReply(r.id).then(refresh)}
                              className="btn-press p-1 rounded border border-zinc-800 text-zinc-500 hover:text-white"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#111111] border border-zinc-800 text-xs text-zinc-300">
                          <span className="text-[10px] uppercase font-bold text-zinc-500 block mb-1">Lead Said</span>
                          {r.incomingMessage}
                        </div>
                        <div className="p-3 rounded-lg bg-black border border-white/25 text-xs text-white whitespace-pre-line">
                          <span className="text-[10px] uppercase font-bold text-zinc-400 block mb-1">AI Reply Draft</span>
                          {r.aiResponse}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ---------- FOLLOW-UP DRIP SEQUENCES ---------- */}
          {tab === 'sequences' && (
            <div className="space-y-5">
              <div className="bw-card p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2"><GitBranch className="w-4 h-4" /> Automated Follow-Up Drip Sequences</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">80% of sales happen between follow-up #2 and #5. Build multi-day conversion sequences.</p>
                </div>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!seqName.trim()) return;
                    api.createSequence({ name: seqName, accountId: activeAccountId === 'all' ? accounts[0]?.id : activeAccountId }).then(() => {
                      setSeqName('');
                      notify('Sequence created.');
                      refresh();
                    });
                  }}
                >
                  <input value={seqName} onChange={(e) => setSeqName(e.target.value)} placeholder="New sequence name…" className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white w-56 focus:outline-none focus:border-white" />
                  <button type="submit" className="btn-press bw-btn-primary px-4 py-2 rounded-lg text-xs">+ Create</button>
                </form>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {sequences.map((seq) => (
                  <div key={seq.id} className="bw-card p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-white text-sm">{seq.name}</h3>
                        <p className="text-xs text-zinc-500 mt-0.5">{seq.steps.length} automated touchpoints</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => api.toggleSequence(seq.id, !seq.active).then(refresh)}
                          className={`btn-press px-3 py-1 rounded-full text-[10px] font-extrabold uppercase border ${
                            seq.active ? 'bg-white text-black border-white' : 'bg-zinc-900 text-zinc-400 border-zinc-700'
                          }`}
                        >
                          {seq.active ? 'Active' : 'Paused'}
                        </button>
                        <button onClick={() => api.deleteSequence(seq.id).then(refresh)} className="btn-press p-1.5 rounded-lg border border-zinc-800 text-zinc-500 hover:text-white">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      {seq.steps.map((st, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-[#111111] border border-zinc-800">
                          <span className="px-2 py-0.5 rounded bg-white text-black font-mono text-[10px] font-extrabold shrink-0">D+{st.day}</span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white">{st.label}</div>
                            <div className="text-[11px] text-zinc-400 truncate">{st.subject}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ---------- GMAIL POOL (10+) ---------- */}
          {tab === 'senders' && (
            <div className="space-y-5">
              <div className="bw-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Gmail Rotation Pool (10+ Senders)</h2>
                  <p className="text-xs text-zinc-400 mt-1">Daily quota caps (100/200) protect deliverability. Overflow shifts automatically to the next Gmail.</p>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <a href="/help/app-password" target="_blank" rel="noopener noreferrer" className="btn-press bw-btn-ghost px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5" /> App Password Help <ExternalLink className="w-3 h-3" />
                  </a>
                  <button onClick={() => setShowSenderModal(true)} className="btn-press bw-btn-primary px-4 py-2 rounded-lg text-xs flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" /> Connect Gmail
                  </button>
                </div>
              </div>

              {filteredSenders.length === 0 ? (
                <div className="bw-card border-dashed border-zinc-800 p-14 text-center">
                  <Mail className="w-9 h-9 text-zinc-600 mx-auto mb-3" />
                  <div className="text-sm font-bold text-white mb-1">No Gmail senders connected</div>
                  <p className="text-xs text-zinc-500 mb-5">Open the step-by-step App Password Guide in a new tab while connecting your Gmail here.</p>
                  <div className="flex justify-center gap-2.5">
                    <a href="/help/app-password" target="_blank" rel="noopener noreferrer" className="btn-press bw-btn-ghost px-4 py-2 rounded-lg text-xs inline-flex items-center gap-1.5">
                      Open Guide <ExternalLink className="w-3 h-3" />
                    </a>
                    <button onClick={() => setShowSenderModal(true)} className="btn-press bw-btn-primary px-4 py-2 rounded-lg text-xs">+ Add Gmail</button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredSenders.map((s) => {
                    const pct = Math.min(100, Math.round((s.sentToday / s.dailyLimit) * 100));
                    return (
                      <div key={s.id} className="bw-card bw-card-hover p-5 flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-white text-sm truncate">{s.email}</div>
                            <div className="text-xs text-zinc-500">{s.displayName}</div>
                          </div>
                          <StatusPill status={s.status} />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-zinc-500">Daily Limit</span>
                            <span className="font-mono text-white">{s.sentToday} / {s.dailyLimit}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                            <div className="h-full bg-white transition-all" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                        {s.verifyError && <div className="text-[11px] bg-zinc-950 border border-zinc-700 text-zinc-300 rounded-lg p-2">{s.verifyError}</div>}
                        <div className="flex items-center gap-2 pt-1 mt-auto">
                          {s.hasPassword && (
                            <button onClick={() => api.verifySender(s.id).then(() => { notify('Verified!'); refresh(); }).catch((e) => { notify(e.message, 'error'); refresh(); })} className="btn-press bw-btn-primary px-2.5 py-1 rounded-md text-[11px]">
                              Verify
                            </button>
                          )}
                          <button onClick={() => api.updateSender(s.id, { resetToday: true }).then(() => { notify('Reset done.'); refresh(); })} className="btn-press bw-btn-ghost px-2.5 py-1 rounded-md text-[11px]">
                            Reset
                          </button>
                          <button onClick={() => api.deleteSender(s.id).then(() => { notify('Removed.'); refresh(); })} className="btn-press bw-btn-ghost ml-auto p-1.5 rounded-md text-zinc-500 hover:text-white">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ---------- TEMPLATES & SPAM AI ---------- */}
          {tab === 'templates' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              <div className="xl:col-span-5 space-y-4">
                {/* Spam AI Score Card */}
                <div className="bw-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {deliverability.score >= 85 ? <ShieldCheck className="w-4 h-4 text-white" /> : <ShieldAlert className="w-4 h-4 text-zinc-300" />}
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">Inbox Deliverability Check</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white text-black text-xs font-extrabold font-mono">{deliverability.score}/100</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                    <div className="h-full bg-white transition-all" style={{ width: `${deliverability.score}%` }} />
                  </div>
                  <div className="text-xs text-zinc-400">
                    Status: <strong className="text-white">{deliverability.grade}</strong>
                  </div>
                  {deliverability.issues.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-zinc-400 list-disc pl-4">
                      {deliverability.issues.map((iss, i) => <li key={i}>{iss}</li>)}
                    </ul>
                  )}
                </div>

                {/* AI Template Designer Chat (OpenAI GPT-4o-mini) */}
                <div className="bw-card p-5 space-y-3 border-zinc-700">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-white" />
                      <span className="text-xs font-bold uppercase tracking-wider text-white">AI Template Designer</span>
                    </div>
                    <div className="flex bg-black border border-zinc-800 rounded-md p-0.5 text-[10px] font-bold">
                      <button type="button" onClick={() => setAiChatMode('edit')} className={`btn-press px-2 py-0.5 rounded ${aiChatMode === 'edit' ? 'bg-white text-black' : 'text-zinc-400'}`}>Edit Current</button>
                      <button type="button" onClick={() => setAiChatMode('create')} className={`btn-press px-2 py-0.5 rounded ${aiChatMode === 'create' ? 'bg-white text-black' : 'text-zinc-400'}`}>Create New</button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={aiChatPrompt}
                      onChange={(e) => setAiChatPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          document.getElementById('ai-tpl-go-btn')?.click();
                        }
                      }}
                      placeholder={aiChatMode === 'create' ? 'e.g., Festive Diwali offer email bana do...' : 'e.g., Make headline shorter & button black...'}
                      className="flex-1 bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-white"
                    />
                    <button
                      id="ai-tpl-go-btn"
                      type="button"
                      disabled={aiChatBusy || !aiChatPrompt.trim()}
                      onClick={async () => {
                        setAiChatBusy(true);
                        const promptText = aiChatPrompt.trim();
                        try {
                          const res = await api.aiTemplateChat({
                            prompt: promptText,
                            currentHtml: tplDraft.html,
                            currentSubject: tplDraft.subject,
                            mode: aiChatMode,
                          });
                          if (aiChatMode === 'create') {
                            const created = await api.createTemplate({
                              accountId: activeAccountId === 'all' ? accounts[0]?.id : activeAccountId,
                              name: `AI: ${promptText.slice(0, 28)}`,
                              subject: res.subject,
                              html: res.html,
                            });
                            setSelectedTemplateId(created.id);
                            setTplDraft({ name: created.name, subject: created.subject, html: created.html });
                            refresh();
                          } else {
                            setTplDraft((p) => ({ ...p, subject: res.subject, html: res.html }));
                          }
                          setAiChatHistory((h) => [{ prompt: promptText, summary: res.summary }, ...h].slice(0, 4));
                          setAiChatPrompt('');
                          notify(res.summary || 'AI updated template!');
                        } catch (err) {
                          notify(`AI error: ${err.message}`, 'error');
                        } finally {
                          setAiChatBusy(false);
                        }
                      }}
                      className="btn-press bw-btn-primary px-3.5 py-2 rounded-lg text-xs shrink-0"
                    >
                      {aiChatBusy ? 'Designing…' : 'Ask AI'}
                    </button>
                  </div>
                  {aiChatHistory.length > 0 && (
                    <div className="space-y-1.5 pt-1 max-h-24 overflow-y-auto">
                      {aiChatHistory.map((item, i) => (
                        <div key={i} className="text-[11px] bg-black border border-zinc-800 rounded-md px-2.5 py-1.5 text-zinc-300">
                          <span className="text-zinc-500">You:</span> {item.prompt} → <span className="text-white font-semibold">{item.summary}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Upload Custom Logo + Edit Controls */}
                <div className="bw-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Template Library ({allTemplates.length})</label>
                    <label className="btn-press bw-btn-ghost px-2.5 py-1 rounded-md text-[11px] flex items-center gap-1.5">
                      <Upload className="w-3 h-3" /> {logoBusy ? 'Uploading…' : 'Change Logo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setLogoBusy(true);
                          const reader = new FileReader();
                          reader.onload = async () => {
                            try {
                              const up = await api.uploadLogo(String(reader.result), file.name);
                              const replaced = tplDraft.html.replace(
                                /https:\/\/globalai\.ayurrishi\.in\/global-ai-ayurrishi-logo\.jpg|http:\/\/localhost:\d+\/uploads\/logo_[^\s"'<>]+/g,
                                up.url
                              );
                              setTplDraft((p) => ({ ...p, html: replaced }));
                              notify('Logo updated! Click Save Template to keep it.');
                            } catch (err) {
                              notify(err.message, 'error');
                            } finally {
                              setLogoBusy(false);
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                  </div>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => {
                      const t = allTemplates.find((x) => x.id === e.target.value);
                      if (t) { setSelectedTemplateId(t.id); setTplDraft({ name: t.name, subject: t.subject, html: t.html }); }
                    }}
                    className="w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    {allTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                  <div>
                    <label className="text-xs text-zinc-400">Template Name</label>
                    <input value={tplDraft.name} onChange={(e) => setTplDraft((p) => ({ ...p, name: e.target.value }))} className="mt-1 w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white" />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400">Subject Line</label>
                    <input value={tplDraft.subject} onChange={(e) => setTplDraft((p) => ({ ...p, subject: e.target.value }))} className="mt-1 w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white" />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400">Edit Text / HTML Source</label>
                    <textarea value={tplDraft.html} onChange={(e) => setTplDraft((p) => ({ ...p, html: e.target.value }))} rows={10} className="mt-1 w-full bg-black border border-zinc-800 rounded-lg p-3 text-xs font-mono text-zinc-200 focus:outline-none focus:border-white" />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => api.updateTemplate(selectedTemplateId, tplDraft).then(() => { notify('Saved!'); refresh(); })} className="btn-press bw-btn-ghost flex-1 py-2.5 rounded-lg text-xs">
                      Save Template
                    </button>
                    <button onClick={() => openLaunchWithTemplate({ id: selectedTemplateId, subject: tplDraft.subject, html: tplDraft.html })} className="btn-press bw-btn-primary px-5 py-2.5 rounded-lg text-xs">
                      Use &amp; Send →
                    </button>
                  </div>
                </div>
              </div>

              <div className="xl:col-span-7 bw-card overflow-hidden flex flex-col">
                <div className="px-5 py-3 border-b border-zinc-900 flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-300">Live Preview</span>
                  <div className="flex bg-zinc-950 rounded-lg p-0.5 border border-zinc-800">
                    <button onClick={() => setPreviewDevice('desktop')} className={`btn-press p-1.5 rounded ${previewDevice === 'desktop' ? 'bg-white text-black' : 'text-zinc-500'}`}>
                      <Monitor className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => setPreviewDevice('mobile')} className={`btn-press p-1.5 rounded ${previewDevice === 'mobile' ? 'bg-white text-black' : 'text-zinc-500'}`}>
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="px-5 py-2 bg-[#050505] border-b border-zinc-900 text-xs">
                  <span className="text-zinc-500">Subject: </span>
                  <span className="text-white font-semibold">{renderTemplateVars(tplDraft.subject)}</span>
                </div>
                <div className="p-4 bg-zinc-950 flex-1 flex justify-center overflow-auto min-h-[600px]">
                  <iframe
                    title="Email Preview"
                    srcDoc={renderTemplateVars(tplDraft.html)}
                    className={`bg-white rounded-lg border border-zinc-800 transition-all h-[740px] ${previewDevice === 'mobile' ? 'w-[375px]' : 'w-full max-w-[680px]'}`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ---------- CONTACTS & SUPPRESSION (DNC) ---------- */}
          {tab === 'contacts' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bw-card p-6 space-y-4">
                <h2 className="text-base font-bold text-white flex items-center gap-2"><Users className="w-4 h-4" /> Contacts &amp; Qualified Leads ({contacts.length})</h2>
                <form
                  className="grid grid-cols-1 sm:grid-cols-4 gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    api.addContact(contactForm).then(() => {
                      setContactForm({ email: '', name: '', company: '', tag: 'Hot Lead' });
                      notify('Contact saved.');
                      refresh();
                    }).catch((err) => notify(err.message, 'error'));
                  }}
                >
                  <input required type="email" value={contactForm.email} onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))} placeholder="email@company.com" className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white" />
                  <input value={contactForm.name} onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))} placeholder="Name" className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white" />
                  <input value={contactForm.company} onChange={(e) => setContactForm((p) => ({ ...p, company: e.target.value }))} placeholder="Company" className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white" />
                  <button type="submit" className="btn-press bw-btn-primary rounded-lg text-xs py-2">+ Add</button>
                </form>
                <div className="divide-y divide-zinc-900 border-t border-zinc-900">
                  {contacts.length === 0 ? (
                    <div className="py-10 text-center text-xs text-zinc-500">No contacts yet — AI hot leads also appear here automatically.</div>
                  ) : (
                    contacts.map((c) => (
                      <div key={c.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-white">{c.email}</div>
                          <div className="text-zinc-500">{c.name} {c.company ? `· ${c.company}` : ''}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-white text-black text-[10px] font-bold">{c.tag}</span>
                          <button onClick={() => api.deleteContact(c.id).then(refresh)} className="btn-press p-1 text-zinc-500 hover:text-white"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 bw-card p-6 space-y-4">
                <h2 className="text-base font-bold text-white flex items-center gap-2"><Ban className="w-4 h-4" /> Suppression / DNC List ({suppression.length})</h2>
                <p className="text-xs text-zinc-500">Blocked addresses never get emailed again — protects Gmail reputation.</p>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    api.addSuppression(suppressForm).then(() => {
                      setSuppressForm({ email: '', reason: 'Manual unsubscribe' });
                      notify('Added to DNC.');
                      refresh();
                    }).catch((err) => notify(err.message, 'error'));
                  }}
                >
                  <input required type="email" value={suppressForm.email} onChange={(e) => setSuppressForm((p) => ({ ...p, email: e.target.value }))} placeholder="stop@domain.com" className="flex-1 bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white" />
                  <button type="submit" className="btn-press bw-btn-ghost px-3 py-2 rounded-lg text-xs">Block</button>
                </form>
                <div className="divide-y divide-zinc-900 border-t border-zinc-900">
                  {suppression.length === 0 ? (
                    <div className="py-8 text-center text-xs text-zinc-500">Zero suppressed emails.</div>
                  ) : (
                    suppression.map((s) => (
                      <div key={s.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-semibold text-white">{s.email}</div>
                          <div className="text-zinc-500">{s.reason}</div>
                        </div>
                        <button onClick={() => api.deleteSuppression(s.id).then(refresh)} className="btn-press p-1 text-zinc-500 hover:text-white"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ---------- SEND MAIL / CAMPAIGNS ---------- */}
          {tab === 'launch' && (
            <form onSubmit={handleLaunchCampaign} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 space-y-4">
                <div className="bw-card p-6 space-y-3.5">
                  <h2 className="text-sm font-bold text-white">1. Template &amp; Subject</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-zinc-400">Template</label>
                      <select
                        value={cmpForm.templateId}
                        onChange={(e) => {
                          const tpl = allTemplates.find((t) => t.id === e.target.value);
                          if (tpl) setCmpForm((p) => ({ ...p, templateId: tpl.id, subject: tpl.subject, html: tpl.html }));
                        }}
                        className="mt-1 w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
                      >
                        {allTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-zinc-400">From Name</label>
                      <input value={cmpForm.fromName} onChange={(e) => setCmpForm((p) => ({ ...p, fromName: e.target.value }))} className="mt-1 w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400">Subject</label>
                    <input value={cmpForm.subject} onChange={(e) => setCmpForm((p) => ({ ...p, subject: e.target.value }))} className="mt-1 w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-white" />
                  </div>
                </div>

                <div className="bw-card p-6 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h2 className="text-sm font-bold text-white">2. Recipients</h2>
                    <div className="flex bg-black border border-zinc-800 rounded-lg p-0.5 text-xs font-semibold">
                      <button type="button" onClick={() => setCmpForm((p) => ({ ...p, sendType: 'cc_bcc' }))} className={`btn-press px-3 py-1.5 rounded-md ${cmpForm.sendType === 'cc_bcc' ? 'bg-white text-black' : 'text-zinc-400'}`}>
                        Single Mail (To / CC / BCC)
                      </button>
                      <button type="button" onClick={() => setCmpForm((p) => ({ ...p, sendType: 'rotation' }))} className={`btn-press px-3 py-1.5 rounded-md ${cmpForm.sendType === 'rotation' ? 'bg-white text-black' : 'text-zinc-400'}`}>
                        1-by-1 Rotation
                      </button>
                    </div>
                  </div>

                  {cmpForm.sendType === 'cc_bcc' ? (
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs text-zinc-400 flex justify-between"><span>To (optional)</span><span className="font-mono text-white">{countEmails(cmpForm.toEmails)}</span></label>
                        <input value={cmpForm.toEmails} onChange={(e) => setCmpForm((p) => ({ ...p, toEmails: e.target.value }))} placeholder="client@company.com" className="mt-1 w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white" />
                      </div>
                      <div>
                        <label className="text-xs text-zinc-400 flex justify-between"><span>CC</span><span className="font-mono text-white">{countEmails(cmpForm.ccEmails)}</span></label>
                        <textarea value={cmpForm.ccEmails} onChange={(e) => setCmpForm((p) => ({ ...p, ccEmails: e.target.value }))} rows={2} placeholder="a@company.com, b@company.com" className="mt-1 w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-200" />
                      </div>
                      <div>
                        <label className="text-xs text-zinc-400 flex justify-between"><span>BCC (private bulk recipients)</span><span className="font-mono text-white">{countEmails(cmpForm.bccEmails)}</span></label>
                        <textarea value={cmpForm.bccEmails} onChange={(e) => setCmpForm((p) => ({ ...p, bccEmails: e.target.value }))} rows={4} placeholder="lead1@gmail.com, lead2@company.com" className="mt-1 w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-200" />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>email, Company Name, First Name ({parsedLeads.length} valid)</span>
                        <label className="btn-press bw-btn-ghost px-2.5 py-1 rounded-md flex items-center gap-1">
                          <Upload className="w-3 h-3" /> CSV
                          <input type="file" accept=".csv,.txt" onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const r = new FileReader();
                            r.onload = () => {
                              const lines = String(r.result || '').split(/\r?\n/).filter((l) => l.includes('@'));
                              setCmpForm((p) => ({ ...p, rawLeads: lines.join('\n') }));
                              notify(`Loaded ${lines.length} leads.`);
                            };
                            r.readAsText(f);
                          }} className="hidden" />
                        </label>
                      </div>
                      <textarea value={cmpForm.rawLeads} onChange={(e) => setCmpForm((p) => ({ ...p, rawLeads: e.target.value }))} rows={6} className="w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg p-3 text-xs font-mono text-zinc-200" />
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="bw-card p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-white">3. Sender Chain</h2>
                    <button type="button" onClick={() => setShowSenderModal(true)} className="btn-press text-xs font-semibold text-zinc-300 hover:text-white">+ Add Gmail</button>
                  </div>
                  {allSenders.length === 0 ? (
                    <div className="p-4 rounded-lg bg-[#0f0f0f] border border-zinc-800 text-xs text-zinc-400 space-y-2">
                      <div>Connect at least 1 Gmail sender first.</div>
                      <a href="/help/app-password" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-white font-semibold underline">
                        App Password Guide <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cmpForm.senderChain.map((sid, idx) => {
                        const s = allSenders.find((x) => x.id === sid);
                        if (!s) return null;
                        return (
                          <div key={sid} className="flex items-center gap-2 p-2.5 rounded-lg bg-[#111111] border border-zinc-700">
                            <span className="w-5 h-5 rounded bg-white text-black text-[10px] font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-white truncate">{s.email}</div>
                              <div className="text-[11px] text-zinc-500 font-mono">{s.sentToday}/{s.dailyLimit}</div>
                            </div>
                            <button type="button" onClick={() => setCmpForm((p) => { const a = [...p.senderChain]; if (idx > 0) [a[idx], a[idx - 1]] = [a[idx - 1], a[idx]]; return { ...p, senderChain: a }; })} className="btn-press p-1 text-zinc-500 hover:text-white"><ArrowUp className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => setCmpForm((p) => { const a = [...p.senderChain]; if (idx < a.length - 1) [a[idx], a[idx + 1]] = [a[idx + 1], a[idx]]; return { ...p, senderChain: a }; })} className="btn-press p-1 text-zinc-500 hover:text-white"><ArrowDown className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => setCmpForm((p) => ({ ...p, senderChain: p.senderChain.filter((x) => x !== sid) }))} className="btn-press p-1 text-zinc-500 hover:text-white"><X className="w-3.5 h-3.5" /></button>
                          </div>
                        );
                      })}
                      {allSenders.filter((s) => !cmpForm.senderChain.includes(s.id)).map((s) => (
                        <button key={s.id} type="button" onClick={() => setCmpForm((p) => ({ ...p, senderChain: [...p.senderChain, s.id] }))} className="btn-press w-full flex items-center justify-between p-2.5 rounded-lg bg-black border border-zinc-800 hover:border-zinc-500 text-xs">
                          <span className="text-zinc-400 truncate">{s.email}</span>
                          <span className="text-white font-semibold">+ Add</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bw-card p-6 space-y-4">
                  <h2 className="text-sm font-bold text-white">4. Send Mode</h2>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button type="button" onClick={() => setCmpForm((p) => ({ ...p, mode: 'simulation' }))} className={`btn-press p-3 rounded-lg border text-left text-xs ${cmpForm.mode === 'simulation' ? 'bg-white text-black border-white font-bold' : 'bg-[#0f0f0f] border-zinc-800 text-zinc-400'}`}>
                      <div>Simulation</div><div className="text-[11px] opacity-70">Test safely</div>
                    </button>
                    <button type="button" onClick={() => setCmpForm((p) => ({ ...p, mode: 'live' }))} className={`btn-press p-3 rounded-lg border text-left text-xs ${cmpForm.mode === 'live' ? 'bg-white text-black border-white font-bold' : 'bg-[#0f0f0f] border-zinc-800 text-zinc-400'}`}>
                      <div>Live SMTP</div><div className="text-[11px] opacity-70">Real Gmail send</div>
                    </button>
                  </div>
                  <button type="submit" disabled={launching || !allSenders.length} className="btn-press bw-btn-primary w-full py-3.5 rounded-lg text-sm flex items-center justify-center gap-2">
                    <Send className="w-4 h-4" />
                    {launching
                      ? 'Sending…'
                      : cmpForm.sendType === 'cc_bcc'
                      ? `Send Bulk Mail (${countEmails(cmpForm.toEmails) + countEmails(cmpForm.ccEmails) + countEmails(cmpForm.bccEmails)})`
                      : `Launch (${parsedLeads.length} Leads)`}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* ---------- MX EMAIL LIST VERIFIER (REAL DNS) ---------- */}
          {tab === 'verifier' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 bw-card p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> Real MX Email Verifier &amp; Bounce Shield</h2>
                  <p className="text-xs text-zinc-500 mt-1">Checks live DNS MX mail servers, detects typos (<code>gmial.com → gmail.com</code>), blocks disposable/temp inboxes &amp; flags role accounts before you burn your Gmail reputation.</p>
                </div>
                <textarea
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  rows={10}
                  placeholder="Paste up to 100 emails (one per line or comma separated)…"
                  className="w-full bg-black border border-zinc-800 rounded-lg p-3 text-xs font-mono text-zinc-200 focus:outline-none focus:border-white"
                />
                <button
                  disabled={verifyBusy}
                  onClick={async () => {
                    setVerifyBusy(true);
                    try {
                      const data = await api.verifyEmails(verifyInput);
                      setVerifyResult(data);
                      notify(`Verified ${data.summary.total} emails: ${data.summary.valid} clean.`);
                    } catch (err) {
                      notify(err.message, 'error');
                    } finally {
                      setVerifyBusy(false);
                    }
                  }}
                  className="btn-press bw-btn-primary w-full py-3 rounded-lg text-xs"
                >
                  {verifyBusy ? 'Checking Live DNS MX Records…' : 'Verify Email List (Live DNS)'}
                </button>
              </div>

              <div className="lg:col-span-7 bw-card p-6 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-base font-bold text-white">Verification Report</h2>
                  {verifyResult && (
                    <button
                      onClick={() => {
                        const clean = verifyResult.results
                          .filter((r) => r.status === 'valid' || r.status === 'role')
                          .map((r) => r.email)
                          .join('\n');
                        navigator.clipboard.writeText(clean);
                        notify('Clean emails copied to clipboard!');
                      }}
                      className="btn-press bw-btn-primary px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Clean List
                    </button>
                  )}
                </div>

                {!verifyResult ? (
                  <div className="py-16 text-center text-xs text-zinc-500">Click <strong>Verify Email List</strong> to run real live DNS MX checks on every address.</div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                      {[
                        ['Total', verifyResult.summary.total],
                        ['Valid', verifyResult.summary.valid],
                        ['Role', verifyResult.summary.role],
                        ['Typo', verifyResult.summary.typo],
                        ['Temp', verifyResult.summary.disposable],
                        ['Dead', verifyResult.summary.invalid],
                      ].map(([k, v]) => (
                        <div key={k} className="p-2.5 rounded-lg bg-[#111111] border border-zinc-800">
                          <div className="text-[10px] text-zinc-500 uppercase">{k}</div>
                          <div className="text-lg font-extrabold text-white font-mono">{v}</div>
                        </div>
                      ))}
                    </div>
                    <div className="divide-y divide-zinc-900 max-h-[380px] overflow-y-auto border-t border-zinc-900">
                      {verifyResult.results.map((r) => (
                        <div key={r.email} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-mono text-white truncate">{r.email}</div>
                            <div className="text-[11px] text-zinc-500">{r.reason}{r.suggestion ? ` → Fix: ${r.suggestion}` : ''}</div>
                          </div>
                          <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border shrink-0 ${
                            r.status === 'valid' ? 'bg-white text-black border-white' : 'bg-zinc-900 text-zinc-400 border-zinc-700'
                          }`}>
                            {r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ---------- DOMAIN HEALTH CHECKER (SPF / DMARC / MX) ---------- */}
          {tab === 'dns' && (
            <div className="space-y-5">
              <div className="bw-card p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2"><ShieldAlert className="w-4 h-4" /> Domain Health Checker (SPF · DMARC · MX)</h2>
                  <p className="text-xs text-zinc-500 mt-1">Verify your sending domain DNS records live so emails land in <strong>Primary Inbox</strong> instead of Spam.</p>
                </div>
                <form
                  className="flex flex-wrap gap-2.5"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setDomainBusy(true);
                    try {
                      const data = await api.checkDomain(domainInput);
                      setDomainResult(data);
                      notify(`Scanned ${data.domain} — Health ${data.score}/100`);
                    } catch (err) {
                      notify(err.message, 'error');
                    } finally {
                      setDomainBusy(false);
                    }
                  }}
                >
                  <input value={domainInput} onChange={(e) => setDomainInput(e.target.value)} placeholder="ayurrishi.in or gmail.com" className="flex-1 min-w-[240px] bg-black border border-zinc-800 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-white" />
                  <button type="submit" disabled={domainBusy} className="btn-press bw-btn-primary px-6 py-2.5 rounded-lg text-xs">
                    {domainBusy ? 'Scanning DNS…' : 'Check Domain DNS'}
                  </button>
                </form>
              </div>

              {domainResult && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {[
                    { title: 'MX Mail Servers', ok: domainResult.mx.ok, val: domainResult.mx.records.join(', ') || 'No MX records found', fix: 'Add Google Workspace / host MX records' },
                    { title: 'SPF Record', ok: domainResult.spf.ok, val: domainResult.spf.record || 'Missing SPF TXT record', fix: domainResult.spf.fix },
                    { title: 'DMARC Record', ok: domainResult.dmarc.ok, val: domainResult.dmarc.record || 'Missing _dmarc TXT record', fix: domainResult.dmarc.fix },
                  ].map((item) => (
                    <div key={item.title} className="bw-card p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-white text-sm">{item.title}</div>
                        <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border ${item.ok ? 'bg-white text-black border-white' : 'bg-zinc-900 text-zinc-400 border-zinc-700'}`}>
                          {item.ok ? 'PASS' : 'MISSING'}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-black border border-zinc-800 text-[11px] font-mono text-zinc-300 break-all">{item.val}</div>
                      {!item.ok && (
                        <div className="space-y-1.5">
                          <div className="text-[10px] uppercase font-bold text-zinc-500">Recommended Fix (Add TXT Record)</div>
                          <div className="p-2.5 rounded-lg bg-[#111111] border border-zinc-700 text-[11px] font-mono text-white break-all">{item.fix}</div>
                        </div>
                      )}
                    </div>
                  ))}
                  <div className="lg:col-span-3 bw-card p-5 flex items-center justify-between">
                    <div>
                      <div className="text-xs text-zinc-500 uppercase font-bold">Overall Domain Score for {domainResult.domain}</div>
                      <div className="text-2xl font-extrabold text-white font-mono mt-1">{domainResult.score} / 100 — {domainResult.status}</div>
                    </div>
                    <div className="w-48 h-2 rounded-full bg-zinc-900 overflow-hidden">
                      <div className="h-full bg-white transition-all" style={{ width: `${domainResult.score}%` }} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------- AI COPY LAB, SPINTAX, A/B SUBJECT & ROI ---------- */}
          {tab === 'copy_lab' && (
            <div className="space-y-5">
              {/* A/B Subject Line Battle */}
              <div className="bw-card p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-white">A/B Subject Line Winner Predictor</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">Test 2 subject lines before sending — flags spam words, length &amp; personalization.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { label: 'Variant A', val: subjectA, set: setSubjectA, sc: scoreSubjectLine(subjectA) },
                    { label: 'Variant B', val: subjectB, set: setSubjectB, sc: scoreSubjectLine(subjectB) },
                  ].map((v) => {
                    const winner = scoreSubjectLine(subjectA).score >= scoreSubjectLine(subjectB).score ? 'Variant A' : 'Variant B';
                    return (
                      <div key={v.label} className={`p-4 rounded-xl bg-black border space-y-2.5 ${winner === v.label ? 'border-white' : 'border-zinc-800'}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">{v.label} {winner === v.label ? '· WINNER' : ''}</span>
                          <span className="font-mono text-sm font-extrabold text-white">{v.sc.score}/100</span>
                        </div>
                        <input value={v.val} onChange={(e) => v.set(e.target.value)} className="w-full bg-[#0f0f0f] border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-white" />
                        <div className="text-[11px] text-zinc-400">{v.sc.note}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3-Variant Cold Email Generator with Spintax */}
              <div className="bw-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2"><Sparkles className="w-4 h-4" /> AI Spintax Cold Email Generator</h2>
                    <p className="text-xs text-zinc-500 mt-0.5">Spintax (`{'{Hi|Hello|Hey}'}`) makes every sent email unique so Gmail doesn&apos;t flag bulk duplicates.</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input value={copyForm.offer} onChange={(e) => setCopyForm((p) => ({ ...p, offer: e.target.value }))} placeholder="Product / Offer" className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white" />
                  <input value={copyForm.audience} onChange={(e) => setCopyForm((p) => ({ ...p, audience: e.target.value }))} placeholder="Audience" className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white" />
                  <input value={copyForm.pain} onChange={(e) => setCopyForm((p) => ({ ...p, pain: e.target.value }))} placeholder="Pain point" className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white" />
                  <input value={copyForm.cta} onChange={(e) => setCopyForm((p) => ({ ...p, cta: e.target.value }))} placeholder="CTA" className="bg-black border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {generateColdEmailVariants(copyForm).map((v) => (
                    <div key={v.label} className="p-4 rounded-xl bg-black border border-zinc-800 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{v.label}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white text-black font-bold">{scoreSubjectLine(v.subject).score}/100</span>
                      </div>
                      <div className="text-[11px] text-zinc-400">Subject: <strong className="text-white">{v.subject}</strong></div>
                      <pre className="text-[11px] text-zinc-300 whitespace-pre-wrap font-sans flex-1 bg-[#0a0a0a] p-3 rounded-lg border border-zinc-900">{resolveSpintax(v.body)}</pre>
                      <button
                        onClick={() => { navigator.clipboard.writeText(`Subject: ${v.subject}\n\n${resolveSpintax(v.body)}`); notify('Spun variant copied!'); }}
                        className="btn-press bw-btn-primary py-2 rounded-lg text-xs"
                      >
                        Copy Unique Variant
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Revenue ROI Calculator */}
              <div className="bw-card p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-white">Projected Revenue ROI Calculator</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">See what 10 rotated Gmail accounts generating replies every day are worth.</p>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    ['Daily Emails', 'dailyEmails'],
                    ['Reply Rate (%)', 'replyRate'],
                    ['Close Rate (%)', 'closeRate'],
                    ['Avg Deal (₹)', 'dealValue'],
                  ].map(([lbl, key]) => (
                    <div key={key}>
                      <label className="text-xs text-zinc-400">{lbl}</label>
                      <input type="number" value={roi[key]} onChange={(e) => setRoi((p) => ({ ...p, [key]: Number(e.target.value) || 0 }))} className="mt-1 w-full bg-black border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono text-white" />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <MetricTile label="Monthly Emails" value={(roi.dailyEmails * 26).toLocaleString()} sub="26 business days" />
                  <MetricTile label="Monthly Replies" value={Math.round(roi.dailyEmails * 26 * (roi.replyRate / 100)).toLocaleString()} sub={`${roi.replyRate}% reply rate`} />
                  <MetricTile label="Projected Revenue" value={`₹${Math.round(roi.dailyEmails * 26 * (roi.replyRate / 100) * (roi.closeRate / 100) * roi.dealValue).toLocaleString()}`} sub="Estimated monthly value" />
                </div>
              </div>
            </div>
          )}

          {/* ---------- ACTIVITY LOG ---------- */}
          {tab === 'logs' && (
            <div className="bw-card overflow-hidden">
              <div className="px-6 py-4 border-b border-zinc-900 flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Live Activity Log</h2>
                <button onClick={refresh} className="btn-press bw-btn-ghost px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>
              <div className="divide-y divide-zinc-900 max-h-[650px] overflow-y-auto">
                {filteredLogs.map((log) => (
                  <div key={log.id} className="px-6 py-3 flex items-start gap-3 text-xs hover:bg-zinc-950">
                    {log.level === 'success' ? <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-white shrink-0" /> :
                     log.level === 'error' ? <XCircle className="w-3.5 h-3.5 mt-0.5 text-zinc-300 shrink-0" /> :
                     log.level === 'warn' ? <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-zinc-400 shrink-0" /> :
                     <Activity className="w-3.5 h-3.5 mt-0.5 text-zinc-500 shrink-0" />}
                    <span className="text-zinc-600 font-mono shrink-0">{new Date(log.timestamp).toLocaleTimeString()}</span>
                    <span className="text-zinc-300 flex-1">{log.message}</span>
                  </div>
                ))}
                {filteredLogs.length === 0 && <div className="p-10 text-center text-xs text-zinc-500">No activity yet.</div>}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      {showAccountModal && (
        <Modal title="Create New Workspace" onClose={() => setShowAccountModal(false)}>
          <form onSubmit={handleCreateAccount} className="space-y-3">
            <input required value={accountForm.name} onChange={(e) => setAccountForm((p) => ({ ...p, name: e.target.value }))} placeholder="Account / Company Name (e.g., Mango Tree)" className="w-full bg-black border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white" />
            <input value={accountForm.brandTitle} onChange={(e) => setAccountForm((p) => ({ ...p, brandTitle: e.target.value }))} placeholder="Brand Title (optional)" className="w-full bg-black border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white" />
            <button type="submit" className="btn-press bw-btn-primary w-full py-2.5 rounded-lg text-sm">Create Workspace</button>
          </form>
        </Modal>
      )}

      {showSenderModal && (
        <Modal title="Connect Gmail Sender" onClose={() => setShowSenderModal(false)}>
          <form onSubmit={handleAddSender} className="space-y-3">
            <input required type="email" value={senderForm.email} onChange={(e) => setSenderForm((p) => ({ ...p, email: e.target.value }))} placeholder="sender1@gmail.com" className="w-full bg-black border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white" />
            <input value={senderForm.displayName} onChange={(e) => setSenderForm((p) => ({ ...p, displayName: e.target.value }))} placeholder="Display Name" className="w-full bg-black border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white" />
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-zinc-400">App Password (16-letter)</label>
                <a href="/help/app-password" target="_blank" rel="noopener noreferrer" className="btn-press text-[11px] font-bold text-white hover:underline inline-flex items-center gap-1">
                  <HelpCircle className="w-3 h-3" /> Help (New tab) <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
              <input type="password" value={senderForm.appPassword} onChange={(e) => setSenderForm((p) => ({ ...p, appPassword: e.target.value }))} placeholder="xxxx xxxx xxxx xxxx" className="w-full bg-black border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white" />
            </div>
            <div>
              <label className="text-xs text-zinc-400">Daily Limit</label>
              <input type="number" min="1" max="500" value={senderForm.dailyLimit} onChange={(e) => setSenderForm((p) => ({ ...p, dailyLimit: Number(e.target.value) }))} className="mt-1 w-full bg-black border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white" />
            </div>
            <label className="flex items-center gap-2 text-xs text-zinc-400">
              <input type="checkbox" checked={senderForm.verifyNow} onChange={(e) => setSenderForm((p) => ({ ...p, verifyNow: e.target.checked }))} className="accent-white" />
              Verify SMTP login immediately
            </label>
            <button type="submit" disabled={senderBusy} className="btn-press bw-btn-primary w-full py-2.5 rounded-lg text-sm">
              {senderBusy ? 'Verifying…' : 'Connect Gmail'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function NavBtn({ active, icon: Icon, label, badge, dot, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`btn-press w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold ${
        active ? 'bg-white text-black shadow-sm' : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
      }`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span className="flex-1 text-left truncate">{label}</span>
      {badge !== undefined && (
        <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${active ? 'bg-black text-white' : 'bg-zinc-900 text-zinc-400'}`}>
          {badge}
        </span>
      )}
      {dot && <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${active ? 'bg-black' : 'bg-white'}`} />}
    </button>
  );
}

function MetricTile({ label, value, sub }) {
  return (
    <div className="bw-card bw-card-hover p-5">
      <div className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">{label}</div>
      <div className="text-3xl font-extrabold text-white tracking-tight mt-2 font-mono">{value}</div>
      <div className="text-xs text-zinc-500 mt-1.5">{sub}</div>
    </div>
  );
}

function QuotaBar({ label, value, max }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-zinc-400">{label}</span>
        <span className="font-mono font-bold text-white">{value}</span>
      </div>
      <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
        <div className="h-full bg-white transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function LiveBarChart({ series = [] }) {
  const totalAny = series.reduce((s, d) => s + d.sent + d.failed + (d.replies || 0), 0);
  const maxVal = Math.max(1, ...series.map((d) => Math.max(d.sent, d.failed, d.replies || 0)));

  return (
    <div>
      <div className="h-52 flex items-end justify-between gap-3 pt-4 border-b border-zinc-900 pb-2">
        {series.map((d) => {
          const sentH = d.sent > 0 ? Math.max(8, Math.round((d.sent / maxVal) * 100)) : 3;
          const repH = (d.replies || 0) > 0 ? Math.max(8, Math.round(((d.replies || 0) / maxVal) * 100)) : 0;
          const failH = d.failed > 0 ? Math.max(8, Math.round((d.failed / maxVal) * 100)) : 0;
          return (
            <div key={d.date} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <div className="text-[10px] font-mono text-zinc-400">{d.sent > 0 ? d.sent : ''}</div>
              <div className="w-full flex items-end justify-center gap-1 h-full">
                <div title={`${d.label}: ${d.sent} sent`} className={`w-full max-w-[22px] rounded-t transition-all duration-500 ${d.sent > 0 ? 'bg-white' : 'bg-zinc-900'}`} style={{ height: `${sentH}%` }} />
                {repH > 0 && <div title={`${d.label}: ${d.replies} replies`} className="w-full max-w-[14px] rounded-t bg-zinc-400 transition-all duration-500" style={{ height: `${repH}%` }} />}
                {failH > 0 && <div title={`${d.label}: ${d.failed} failed`} className="w-full max-w-[10px] rounded-t bg-zinc-700 transition-all duration-500" style={{ height: `${failH}%` }} />}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between gap-3 pt-2">
        {series.map((d) => (
          <div key={d.date} className="flex-1 text-center text-[11px] text-zinc-500 font-medium truncate">{d.label}</div>
        ))}
      </div>
      {totalAny === 0 && (
        <div className="mt-3 text-center text-xs text-zinc-500">
          Live data mode — bars rise automatically as you send emails or test the AI Reply Agent.
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }) {
  const filled = status === 'running' || status === 'ready' || status === 'completed';
  return (
    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
      filled ? 'bg-white text-black border-white' : 'bg-zinc-900 text-zinc-400 border-zinc-700'
    }`}>
      {(status || 'unknown').replace('_', ' ')}
    </span>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-page-in">
      <div className="w-full max-w-md bg-[#0a0a0a] border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-900 flex items-center justify-between">
          <h3 className="font-bold text-white text-sm">{title}</h3>
          <button onClick={onClose} className="btn-press text-zinc-500 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
