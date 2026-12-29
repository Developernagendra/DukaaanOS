import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Lock,
  Send,
  RefreshCw,
  AlertTriangle,
  X,
  Filter,
  ChevronLeft,
  ChevronRight,
  Mail,
  MessageCircle,
  Search,
  Paperclip,
  ExternalLink,
  History,
} from 'lucide-react';
import {
  founderApiRequest,
  SupportTicketDetail,
} from '../../services/founderApi.js';
import { StatusBadge } from '../../components/founder/StatusBadge.js';
import { SUPPORT_CONFIG, SUPPORT_TICKET_CATEGORIES, getTicketCategoryLabel } from '../../config/support.js';
import { resolveMediaUrl } from '../../utils/imageUtils.js';
import { useLanguage } from '../../context/LanguageContext.js';

export const FounderSupport: React.FC = () => {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialStatusParam = searchParams.get('status') || 'all';

  const [tickets, setTickets] = useState<SupportTicketDetail[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState(initialStatusParam);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [counts, setCounts] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    waiting: 0,
    resolved: 0,
    closed: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected Ticket Drawer / Modal
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketDetail | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<string>('');
  const [updatePriority, setUpdatePriority] = useState<string>('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const fetchTickets = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const q = new URLSearchParams({
        page: String(page),
        limit: '15',
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        ...(priorityFilter !== 'all' ? { priority: priorityFilter } : {}),
        ...(categoryFilter !== 'all' ? { category: categoryFilter } : {}),
        ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
      });

      const res = await founderApiRequest<{
        tickets: SupportTicketDetail[];
        counts?: {
          total: number;
          open: number;
          inProgress: number;
          waiting: number;
          resolved: number;
          closed: number;
        };
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>(`/support/tickets?${q.toString()}`);

      setTickets(res.tickets);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
      if (res.counts) setCounts(res.counts);
    } catch (err: any) {
      setError(err.message || 'Failed to load support tickets');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, priorityFilter, categoryFilter, searchQuery]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const openTicketDetail = async (ticket: SupportTicketDetail) => {
    try {
      const res = await founderApiRequest<{ ticket: SupportTicketDetail }>(`/support/tickets/${ticket.id}`);
      setSelectedTicket(res.ticket);
      setUpdateStatus(res.ticket.status);
      setUpdatePriority(res.ticket.priority);
      setReplyText('');
      setIsInternalNote(false);
    } catch {
      setSelectedTicket(ticket);
      setUpdateStatus(ticket.status);
      setUpdatePriority(ticket.priority);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    try {
      setIsSendingReply(true);
      setError(null);
      const res = await founderApiRequest<{ ticket?: SupportTicketDetail }>(
        `/support/tickets/${selectedTicket.id}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({
            text: replyText.trim(),
            isInternalNote,
          }),
        }
      );
      if (res.ticket) {
        setSelectedTicket(res.ticket);
      }
      setReplyText('');
      fetchTickets();
    } catch (err: any) {
      setError(err.message || 'Failed to submit response');
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleUpdateStatusAndPriority = async () => {
    if (!selectedTicket) return;
    try {
      setIsUpdatingStatus(true);
      setError(null);
      const res = await founderApiRequest<{ ticket?: SupportTicketDetail }>(
        `/support/tickets/${selectedTicket.id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: updateStatus,
            priority: updatePriority,
          }),
        }
      );
      if (res.ticket) {
        setSelectedTicket(res.ticket);
      }
      fetchTickets();
    } catch (err: any) {
      setError(err.message || 'Failed to update ticket status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('admin.supportTitle')}</h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              {total} Total Tickets
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Resolve shopkeeper queries, investigate operational inquiries, and collaborate via confidential internal notes.
          </p>
        </div>

        <button
          onClick={fetchTickets}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Official Support Contact Reference */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-4 py-3 text-xs">
        <span className="font-semibold text-emerald-950">Official DukaanOS Support Channels</span>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={SUPPORT_CONFIG.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp: {SUPPORT_CONFIG.whatsappDisplayNumber}</span>
          </a>
          <a
            href={SUPPORT_CONFIG.mailtoUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-50 font-semibold transition-colors"
          >
            <Mail className="w-3.5 h-3.5 text-emerald-600" />
            <span>{SUPPORT_CONFIG.email}</span>
          </a>
        </div>
      </div>

      {/* Real Ticket Count Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total', value: counts.total, color: 'text-slate-900 bg-white border-slate-200' },
          { label: 'Open', value: counts.open, color: 'text-sky-700 bg-sky-50 border-sky-200' },
          { label: 'In Progress', value: counts.inProgress, color: 'text-amber-700 bg-amber-50 border-amber-200' },
          { label: 'Waiting', value: counts.waiting, color: 'text-purple-700 bg-purple-50 border-purple-200' },
          { label: 'Resolved', value: counts.resolved, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
          { label: 'Closed', value: counts.closed, color: 'text-slate-600 bg-slate-50 border-slate-200' },
        ].map((stat) => (
          <div key={stat.label} className={`rounded-xl border p-3 shadow-xs ${stat.color}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">{stat.label}</p>
            <p className="text-xl font-extrabold mt-0.5 tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              placeholder="Search by ticket ID, name, phone, email, or subject..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              <option value="all">All Categories</option>
              {SUPPORT_TICKET_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.en}</option>
              ))}
              <option value="MARKETPLACE">Marketplace</option>
              <option value="HARDWARE">Hardware / Printer</option>
              <option value="FEATURE_REQUEST">Feature Request</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            >
              <option value="all">All Priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <div className="flex p-1 bg-slate-100 rounded-lg text-xs overflow-x-auto w-full">
            {['all', 'pending', 'OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED'].map((st) => (
              <button
                key={st}
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`px-3 py-1.5 rounded-md uppercase text-[10px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Tickets Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Ticket #</th>
                <th className="py-3 px-4 font-semibold">Subject & Category</th>
                <th className="py-3 px-4 font-semibold">Tenant Shop</th>
                <th className="py-3 px-4 font-semibold">Priority</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Messages</th>
                <th className="py-3 px-4 font-semibold">Created</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && tickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading support tickets...
                  </td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Zero tickets found matching criteria.
                  </td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-indigo-700">
                      {t.ticketNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 max-w-xs truncate">{t.subject}</div>
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">{t.category}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="font-semibold text-slate-900">{t.shopId?.name || 'General Tenant'}</div>
                      <div className="text-[10px] text-slate-400">{t.createdByUserId?.name || t.shopId?.phone}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={t.priority} />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-700">
                      {t.messages?.length || 0}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      {new Date(t.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => openTicketDetail(t)}
                        className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-slate-100">
          {isLoading && tickets.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              Loading support tickets...
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              Zero tickets found matching criteria.
            </div>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-xs text-indigo-700">{t.ticketNumber}</span>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={t.priority} />
                    <StatusBadge status={t.status} />
                  </div>
                </div>
                <div className="font-bold text-sm text-slate-900">{t.subject}</div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{t.shopId?.name || 'General Tenant'}</span>
                  <span className="text-[10px] uppercase bg-slate-100 px-2 py-0.5 rounded">{t.category}</span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{new Date(t.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}</span>
                  <button
                    onClick={() => openTicketDetail(t)}
                    className="px-3 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs cursor-pointer"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} ({total} tickets)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Ticket Detail & Reply Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-2xl relative flex flex-col max-h-[90dvh] animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setSelectedTicket(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="border-b border-slate-100 pb-3 pr-8">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                  {selectedTicket.ticketNumber}
                </span>
                <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                  {selectedTicket.category}
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-900">{selectedTicket.subject}</h2>
              <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>Shop: <strong className="text-slate-700">{selectedTicket.shopId?.name || 'General Tenant'}</strong></span>
                <span>• Category: <strong className="text-slate-700">{getTicketCategoryLabel(selectedTicket.category)}</strong></span>
                {((selectedTicket as any).contactPhone || selectedTicket.shopId?.phone) && (
                  <span>• Phone: <strong className="text-slate-700">{(selectedTicket as any).contactPhone || selectedTicket.shopId?.phone}</strong></span>
                )}
                {(selectedTicket as any).contactEmail && (
                  <span>• Email: <strong className="text-slate-700">{(selectedTicket as any).contactEmail}</strong></span>
                )}
              </div>
              {(selectedTicket as any).attachmentUrl && (
                <a
                  href={resolveMediaUrl((selectedTicket as any).attachmentUrl) || (selectedTicket as any).attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700 hover:underline"
                >
                  <Paperclip className="w-3 h-3" />
                  <span>{(selectedTicket as any).attachmentName || 'View Attachment'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Status & Priority Controls */}
            <div className="py-2.5 px-3.5 bg-slate-50 rounded-xl border border-slate-200 my-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Status:</span>
                <select
                  value={updateStatus}
                  onChange={(e) => setUpdateStatus(e.target.value)}
                  className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="WAITING_ON_CUSTOMER">WAITING_ON_CUSTOMER</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-slate-500">Priority:</span>
                <select
                  value={updatePriority}
                  onChange={(e) => setUpdatePriority(e.target.value)}
                  className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>

              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={handleUpdateStatusAndPriority}
                className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg text-xs cursor-pointer shadow-xs"
              >
                {isUpdatingStatus ? 'Updating...' : 'Save Status'}
              </button>
            </div>

            {/* Conversation Messages & Activity History */}
            <div className="flex-1 overflow-y-auto space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-200 my-2">
              {!selectedTicket.messages || selectedTicket.messages.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Zero messages in this support thread.
                </div>
              ) : (
                selectedTicket.messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl text-xs space-y-1 ${
                      m.isInternalNote
                        ? 'bg-amber-50 border border-amber-200 text-amber-900'
                        : m.senderType === 'FOUNDER'
                        ? 'bg-indigo-50 border border-indigo-200 text-slate-900 ml-6'
                        : 'bg-white border border-slate-200 text-slate-900 mr-6 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span className="font-bold flex items-center gap-1">
                        {m.isInternalNote && <Lock className="w-3 h-3 text-amber-600" />}
                        <span className={m.isInternalNote ? 'text-amber-700' : 'text-slate-700'}>
                          {m.isInternalNote ? 'CONFIDENTIAL INTERNAL NOTE' : m.senderUserId?.name || m.senderType}
                        </span>
                      </span>
                      <span>{new Date(m.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="leading-relaxed whitespace-pre-wrap">{m.message}</p>
                  </div>
                ))
              )}

              {Array.isArray((selectedTicket as any).activityLog) && (selectedTicket as any).activityLog.length > 0 && (
                <div className="pt-3 mt-2 border-t border-slate-200 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <History className="w-3 h-3" /> Activity History
                  </p>
                  {(selectedTicket as any).activityLog.map((act: any, i: number) => (
                    <div key={act._id || i} className="flex items-center justify-between gap-2 text-[11px] text-slate-600 bg-white border border-slate-100 rounded-lg px-2.5 py-1.5">
                      <span>
                        <strong className="text-slate-800">{act.actorName}</strong>: {act.note || act.action}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {new Date(act.createdAt).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Message / Internal Note Form */}
            <form onSubmit={handleSendReply} className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-slate-600 hover:text-slate-900">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(e) => setIsInternalNote(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-600 border-slate-300"
                  />
                  <span className="font-semibold text-amber-700 flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    Internal Team Note (Hidden from Shopkeeper)
                  </span>
                </label>
              </div>

              <div className="flex gap-2">
                <textarea
                  rows={2}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={
                    isInternalNote
                      ? 'Add private note for founder & support team...'
                      : 'Type response visible to the shopkeeper...'
                  }
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={isSendingReply || !replyText.trim()}
                  className="px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default FounderSupport;
