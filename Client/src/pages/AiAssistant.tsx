import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Send,
  Plus,
  Trash2,
  History,
  X,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  TrendingUp,
  IndianRupee,
  Package,
  Clock,
  Info,
  Copy,
  Check,
  ArrowUpRight,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from '../context/ToastContext.js';

type AiLanguage = 'en' | 'hi' | 'hinglish';
type ReportingPeriod =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  mode?: 'LLM_GROUNDED' | 'VERIFIED_ANALYTICS_FALLBACK' | 'GUARDRAIL_BLOCKED';
  dataPeriod?: string;
  actions?: Array<{ label: string; to: string }>;
  generatedAt?: string;
  createdAt: string;
}

interface ConversationSummary {
  id: string;
  title: string;
  language: AiLanguage;
  messageCount: number;
  lastMessageAt: string;
}

const PERIOD_OPTIONS: Array<{ value: ReportingPeriod; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'last_30_days', label: 'Last 30 Days' },
];

/**
 * Safe inline formatter (bold **text** and italic _text_) without dangerouslySetInnerHTML.
 */
function renderSafeLine(line: string, lineIdx: number) {
  const parts = line.split(/(\*\*.*?\*\*|_[^_]+_)/g);
  return (
    <p key={lineIdx} className="leading-relaxed whitespace-pre-wrap break-words">
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className="font-bold">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
          return (
            <em key={i} className="italic opacity-80 text-[11px]">
              {part.slice(1, -1)}
            </em>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </p>
  );
}

function fmtInr(v: number | undefined): string {
  return `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export const AiAssistant: React.FC = () => {
  const { activeShop } = useAuth();
  const { showToast } = useToast();

  const [language, setLanguage] = useState<AiLanguage>('hinglish');
  const [period, setPeriod] = useState<ReportingPeriod>('last_30_days');
  const [status, setStatus] = useState<any>(null);
  const [insights, setInsights] = useState<any>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvoId, setActiveConvoId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingInsights, setLoadingInsights] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const loadInitial = useCallback(() => {
    Promise.all([
      apiRequest('/ai-assistant/status').catch(() => null),
      apiRequest<ConversationSummary[]>('/ai-assistant/conversations').catch(() => []),
    ]).then(([st, convos]) => {
      if (st) setStatus(st);
      setConversations(Array.isArray(convos) ? convos : []);
    });
  }, []);

  const loadInsights = useCallback((p: ReportingPeriod) => {
    setLoadingInsights(true);
    apiRequest(`/ai-assistant/insights?period=${encodeURIComponent(p)}`)
      .then((res) => setInsights(res))
      .catch(() => setInsights(null))
      .finally(() => setLoadingInsights(false));
  }, []);

  useEffect(() => {
    setActiveConvoId(null);
    setMessages([]);
    loadInitial();
  }, [activeShop?.id, loadInitial]);

  useEffect(() => {
    loadInsights(period);
  }, [activeShop?.id, period, loadInsights]);

  const openConversation = async (id: string) => {
    try {
      const res = await apiRequest<{ id: string; messages: ChatMessage[]; language: AiLanguage }>(
        `/ai-assistant/conversations/${encodeURIComponent(id)}`
      );
      setActiveConvoId(res.id);
      setMessages(res.messages || []);
      if (res.language) setLanguage(res.language);
      setHistoryOpen(false);
      setError(null);
    } catch (err: any) {
      showToast(err.message || 'Could not load conversation', 'error');
    }
  };

  const startNewChat = () => {
    setActiveConvoId(null);
    setMessages([]);
    setHistoryOpen(false);
    setError(null);
  };

  const deleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Delete this conversation permanently?')) return;
    try {
      await apiRequest(`/ai-assistant/conversations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvoId === id) {
        setActiveConvoId(null);
        setMessages([]);
      }
      showToast('Chat deleted', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete chat', 'error');
    }
  };

  const copyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1800);
      showToast('Response copied', 'success');
    } catch {
      showToast('Could not copy response', 'error');
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    setInput('');
    setError(null);
    setLastFailedMessage(null);
    setSending(true);

    const tempUserMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await apiRequest<{
        conversationId: string;
        reply: ChatMessage;
        provider: any;
        usage?: any;
        providerWarning?: string | null;
      }>('/ai-assistant/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          conversationId: activeConvoId,
          language,
          period,
        }),
      });

      setActiveConvoId(res.conversationId);
      setMessages((prev) => [...prev, res.reply]);
      if (res.provider || res.usage) {
        setStatus((prev: any) => ({
          ...prev,
          ...(res.provider ? { provider: res.provider } : {}),
          ...(res.usage ? { usage: res.usage } : {}),
        }));
      }
      // Refresh sidebar history silently
      apiRequest<ConversationSummary[]>('/ai-assistant/conversations')
        .then((list) => setConversations(Array.isArray(list) ? list : []))
        .catch(() => {});
    } catch (err: any) {
      setError(err.message || 'Could not reach AI Assistant. Please try again.');
      setLastFailedMessage(text);
      showToast(err.message || 'Request failed', 'error');
    } finally {
      setSending(false);
    }
  };

  const suggested: string[] = status?.suggestedQuestions?.[language] || [
    'Aaj ki bikri aur profit batao',
    'Kaunsa stock kam hai?',
    'Customers par kitna udhaar baaki hai?',
  ];

  const isLlmActive = Boolean(status?.provider?.available);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#0F766E] text-white p-5 sm:p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-emerald-200" />
              AI Dukaan Assistant
            </span>
            {isLlmActive ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-100 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                {status?.provider?.displayName} Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-100 text-[10px] font-bold">
                <ShieldCheck className="w-3 h-3" />
                Verified Local Analytics
              </span>
            )}
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight truncate">
            {activeShop?.name || 'Your Shop'} — AI Business Copilot
          </h1>
          <p className="text-xs text-emerald-50/90 max-w-2xl">
            Ask in Hindi, English, or Hinglish using your real, read-only shop database records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as AiLanguage)}
            aria-label="Assistant language"
            className="px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-bold outline-none [&>option]:text-slate-900"
          >
            <option value="hinglish">Hinglish</option>
            <option value="hi">हिन्दी</option>
            <option value="en">English</option>
          </select>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as ReportingPeriod)}
            aria-label="Reporting period"
            className="px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-bold outline-none [&>option]:text-slate-900"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-bold"
          >
            <History className="w-3.5 h-3.5" />
            <span>History</span>
          </button>
        </div>
      </div>

      {/* Honest Provider Notice when no LLM key is configured */}
      {!isLlmActive && status && (
        <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 px-4 py-2.5 flex items-start gap-2.5 text-xs text-sky-900 dark:text-sky-200">
          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <p>
            <strong>Honest Mode:</strong> {status.provider?.message}
          </p>
        </div>
      )}

      {/* Verified KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: `Sales (${insights?.period?.label || period})`,
            value: fmtInr(insights?.sales?.totalRevenue),
            sub: `${insights?.sales?.invoiceCount ?? 0} invoice(s)`,
            icon: IndianRupee,
            cls: 'text-emerald-700 dark:text-emerald-400',
          },
          {
            label: `Gross Profit (${insights?.profitability?.grossProfitLabel || 'EXACT'})`,
            value: fmtInr(insights?.profitability?.grossProfit),
            sub: `Expenses: ${fmtInr(insights?.profitability?.totalExpenses)}`,
            icon: TrendingUp,
            cls: 'text-sky-700 dark:text-sky-400',
          },
          {
            label: 'Net Profit',
            value: fmtInr(insights?.profitability?.netProfit),
            sub: `Margin: ${insights?.profitability?.netProfitMarginPercent ?? 0}%`,
            icon: Sparkles,
            cls:
              (insights?.profitability?.netProfit ?? 0) >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600',
          },
          {
            label: 'Khata Due / Stock Alerts',
            value: fmtInr(insights?.khataAndPayments?.totalCustomerDue),
            sub: `${insights?.inventory?.lowStockCount ?? 0} low stock`,
            icon: Package,
            cls: 'text-amber-700 dark:text-amber-400',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 shadow-xs space-y-1 min-w-0"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                <span className="truncate">{card.label}</span>
                <Icon className="w-3.5 h-3.5 shrink-0 opacity-75" />
              </div>
              <p className={`font-mono text-lg sm:text-xl font-extrabold truncate ${card.cls}`}>
                {loadingInsights ? '—' : card.value}
              </p>
              <p className="text-[10px] text-slate-500 truncate">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Desktop History Sidebar */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden max-h-[620px]">
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-emerald-600" />
              Chat History
            </span>
            <button
              type="button"
              onClick={startNewChat}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
            >
              <Plus className="w-3 h-3" /> New
            </button>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {conversations.length === 0 ? (
              <p className="p-4 text-xs text-slate-400 text-center">No chats yet.</p>
            ) : (
              conversations.map((c) => (
                <div
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openConversation(c.id)}
                  onKeyDown={(e) => e.key === 'Enter' && openConversation(c.id)}
                  className={`p-3 cursor-pointer hover:bg-emerald-50/70 dark:hover:bg-slate-800 flex items-start justify-between gap-2 transition-colors ${
                    activeConvoId === c.id ? 'bg-emerald-50 dark:bg-emerald-950/40' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {c.title}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {c.messageCount} msgs • {new Date(c.lastMessageAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => deleteConversation(c.id, e)}
                    aria-label="Delete conversation"
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Chat Panel */}
        <section className="lg:col-span-9 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col h-[calc(100dvh-22rem)] min-h-[420px] max-h-[620px] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              Last updated:{' '}
              {insights?.generatedAt ? new Date(insights.generatedAt).toLocaleTimeString('en-IN') : '—'}
              {status?.usage && (
                <span className="ml-2 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-300">
                  {status.usage.usedRequests}/{status.usage.monthlyLimit} ({status.usage.planCode})
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => loadInsights(period)}
              className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold hover:underline shrink-0"
            >
              <RefreshCw className={`w-3 h-3 ${loadingInsights ? 'animate-spin' : ''}`} />
              Refresh Data
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-6">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Ask anything about {activeShop?.name || 'your shop'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    All figures are read-only calculations strictly from your own shop records.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-xl">
                  {suggested.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-xs sm:text-sm space-y-1 shadow-xs ${
                      m.role === 'user'
                        ? 'bg-emerald-700 text-white rounded-br-md'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-md border border-slate-200/70 dark:border-slate-700'
                    }`}
                  >
                    {m.content.split('\n').map((line, i) => renderSafeLine(line, i))}
                    {m.role === 'assistant' && m.actions && m.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2">
                        {m.actions.map((act) => (
                          <Link
                            key={`${m.id}-${act.to}`}
                            to={act.to}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition-colors"
                          >
                            <span>{act.label}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        ))}
                      </div>
                    )}
                    {m.role === 'assistant' && (
                      <div className="pt-1.5 mt-1.5 border-t border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                        <span className="flex flex-wrap items-center gap-2">
                          {m.dataPeriod && <span>Period: {m.dataPeriod}</span>}
                          {m.dataPeriod && <span>•</span>}
                          <span>
                            {m.mode === 'LLM_GROUNDED'
                              ? 'LLM Grounded'
                              : m.mode === 'GUARDRAIL_BLOCKED'
                                ? 'Security Guardrail'
                                : 'Verified DB Engine'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => copyMessage(m)}
                          className="inline-flex items-center gap-1 font-bold hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                          aria-label="Copy response"
                        >
                          {copiedId === m.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedId === m.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-500 flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                  Analyzing your verified shop records...
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="truncate">{error}</span>
                </span>
                {lastFailedMessage && (
                  <button
                    type="button"
                    onClick={() => sendMessage(lastFailedMessage)}
                    className="font-bold underline shrink-0"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              placeholder={
                language === 'hi'
                  ? 'अपनी दुकान के बारे में पूछें...'
                  : language === 'hinglish'
                    ? 'Apni dukaan ke baare mein poochhein...'
                    : 'Ask about your sales, profit, stock, or Khata...'
              }
              className="saas-input flex-1 text-sm py-2.5"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>

      {/* Mobile History Drawer */}
      {historyOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="w-full max-h-[75dvh] rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="font-display font-extrabold text-sm">Chat History</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={startNewChat}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                >
                  + New
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500"
                  aria-label="Close history"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto overscroll-contain divide-y divide-slate-100 dark:divide-slate-800">
              {conversations.length === 0 ? (
                <p className="p-6 text-xs text-slate-400 text-center">No previous chats.</p>
              ) : (
                conversations.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => openConversation(c.id)}
                    className="p-4 flex items-center justify-between gap-2 active:bg-slate-50 dark:active:bg-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{c.title}</p>
                      <p className="text-[10px] text-slate-500">{c.messageCount} messages</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => deleteConversation(c.id, e)}
                      className="p-2 text-rose-500"
                      aria-label="Delete chat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AiAssistant;
