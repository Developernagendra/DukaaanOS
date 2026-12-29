import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext.js';
import {
  Activity,
  Search,
  RefreshCw,
  Users,
  CreditCard,
  IndianRupee,
  ShieldAlert,
  LifeBuoy,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  getPlatformActivityFeed,
  PlatformActivityResponse,
  ActivityItem,
} from '../../services/founderApi.js';

export const FounderActivity: React.FC = () => {
  const { t } = useLanguage();
  const [data, setData] = useState<PlatformActivityResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [timeframe, setTimeframe] = useState<'today' | '7d' | '30d' | '90d' | 'custom'>('7d');
  const [category, setCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(25);

  // Selected Log for details modal
  const [selectedLog, setSelectedLog] = useState<ActivityItem | null>(null);

  const fetchActivity = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await getPlatformActivityFeed({
        timeframe,
        category: category !== 'all' ? category : undefined,
        search: search.trim() || undefined,
        startDate: timeframe === 'custom' && startDate ? startDate : undefined,
        endDate: timeframe === 'custom' && endDate ? endDate : undefined,
        page,
        limit,
      });
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch platform operations feed');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchActivity();
  }, [timeframe, category, page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchActivity();
  };

  const getCategoryMeta = (cat: string) => {
    switch (cat) {
      case 'registrations':
        return { label: 'Registration', color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200/80', icon: Users };
      case 'commerce':
        return { label: 'Commerce', color: 'text-violet-700', bg: 'bg-violet-50', border: 'border-violet-200/80', icon: ShoppingBag };
      case 'subscriptions':
        return { label: 'Subscription', color: 'text-sky-700', bg: 'bg-sky-50', border: 'border-sky-200/80', icon: CreditCard };
      case 'payments':
        return { label: 'Payment', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200/80', icon: IndianRupee };
      case 'security':
        return { label: 'Security', color: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200/80', icon: ShieldAlert };
      case 'support':
        return { label: 'Support', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200/80', icon: LifeBuoy };
      default:
        return { label: 'Operation', color: 'text-slate-700', bg: 'bg-slate-100', border: 'border-slate-200', icon: Activity };
    }
  };

  const formatActionName = (action: string) => {
    return action
      .toLowerCase()
      .split('_')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('admin.activityTitle')}</h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Audit Stream
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Complete audit trail of tenant registrations, commerce transactions, payments, subscriptions, and security events.
          </p>
        </div>

        <button
          onClick={fetchActivity}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Sync Events</span>
        </button>
      </div>

      {/* Timeframe Summary KPIs */}
      {data?.summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Events</span>
            <p className="text-xl font-black text-slate-900 mt-0.5">{data.summary.totalTimeframeEvents}</p>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">Registrations</span>
            <p className="text-xl font-black text-slate-900 mt-0.5">{data.summary.registrations}</p>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-violet-700 uppercase tracking-wider">Commerce</span>
            <p className="text-xl font-black text-slate-900 mt-0.5">{data.summary.commerce}</p>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-sky-700 uppercase tracking-wider">Subscriptions</span>
            <p className="text-xl font-black text-slate-900 mt-0.5">{data.summary.subscriptions}</p>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Payments</span>
            <p className="text-xl font-black text-slate-900 mt-0.5">{data.summary.payments}</p>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-sm">
            <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider">Security Logs</span>
            <p className="text-xl font-black text-slate-900 mt-0.5">{data.summary.security}</p>
          </div>
        </div>
      )}

      {/* Filter Bar: Timeframe & Category Selectors */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Timeframe Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto text-xs">
            {[
              { id: 'today', label: 'Today' },
              { id: '7d', label: 'Last 7 Days' },
              { id: '30d', label: 'Last 30 Days' },
              { id: '90d', label: 'Last 90 Days' },
              { id: 'custom', label: 'Custom' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTimeframe(t.id as any);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md font-semibold text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                  timeframe === t.id
                    ? 'bg-white text-indigo-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <form onSubmit={handleSearchSubmit} className="relative max-w-md w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by action, shop, user, or details..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
          </form>
        </div>

        {/* Custom Date Range if active */}
        {timeframe === 'custom' && (
          <div className="flex items-center gap-2 text-xs pt-2 border-t border-slate-100 flex-wrap">
            <span className="text-slate-500">Date Range:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-900 text-xs"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-900 text-xs"
            />
            <button
              onClick={() => {
                setPage(1);
                fetchActivity();
              }}
              className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 shadow-xs cursor-pointer"
            >
              Apply Filter
            </button>
          </div>
        )}

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          {[
            { id: 'all', label: 'All Domains' },
            { id: 'registrations', label: 'Registrations' },
            { id: 'commerce', label: 'Commerce' },
            { id: 'subscriptions', label: 'Subscriptions' },
            { id: 'payments', label: 'Payments' },
            { id: 'security', label: 'Security' },
            { id: 'support', label: 'Support' },
          ].map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setCategory(c.id);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                category === c.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <span>{error}</span>
          </div>
          <button onClick={fetchActivity} className="underline font-semibold hover:text-rose-900 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Main Activity Timeline Feed */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
        {isLoading && (!data || !data.items) ? (
          <div className="p-8 space-y-4 animate-pulse">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-16 bg-slate-50 rounded-xl border border-slate-100" />
            ))}
          </div>
        ) : !data || !data.items || data.items.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs">
            <Activity className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-700">No operational events found in this timeframe</p>
            <p className="text-[11px] mt-1 text-slate-400">Events are recorded continuously during platform operations.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.items.map((item) => {
              const meta = getCategoryMeta(item.category);
              const Icon = meta.icon;

              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedLog(item)}
                  className="p-4 hover:bg-slate-50/80 transition-colors flex items-start justify-between gap-4 cursor-pointer group"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl ${meta.bg} ${meta.border} border ${meta.color} flex items-center justify-center shrink-0 mt-0.5`}>
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-xs text-slate-900 group-hover:text-indigo-600 transition-colors">
                          {formatActionName(item.action)}
                        </span>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${meta.bg} ${meta.color} border ${meta.border}`}>
                          {meta.label}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                        {item.shop && (
                          <span>
                            Shop: <strong className="text-slate-800">{item.shop.name}</strong>
                          </span>
                        )}
                        {item.user && (
                          <span>
                            • By: <strong className="text-slate-800">{item.user.name}</strong>
                          </span>
                        )}
                        {item.details && typeof item.details === 'object' && (
                          <span className="text-slate-400 truncate max-w-md font-mono text-[10px]">
                            • {JSON.stringify(item.details).slice(0, 60)}...
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-[11px] text-slate-400 font-medium">
                      {new Date(item.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <div className="text-[10px] text-slate-400">
                      {new Date(item.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Footer */}
        {data && data.total > 0 && (
          <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              Showing <span className="text-slate-900 font-semibold">{(page - 1) * limit + 1}</span> to{' '}
              <span className="text-slate-900 font-semibold">{Math.min(page * limit, data.total)}</span> of{' '}
              <span className="text-slate-900 font-semibold">{data.total}</span> activity events
            </div>

            <div className="flex items-center gap-2 self-center sm:self-auto">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
                aria-label="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700">
                Page {page} of {data.totalPages}
              </span>
              <button
                disabled={page >= data.totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
                aria-label="Next Page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Event Details Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">{formatActionName(selectedLog.action)}</h3>
                <p className="text-xs text-slate-400">Event Domain: {selectedLog.category}</p>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close Modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-slate-500">Timestamp:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {new Date(selectedLog.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">IP Address:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedLog.ipAddress || 'Internal/System'}</p>
                </div>
              </div>

              {selectedLog.shop && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500">Associated Shop:</span>
                  <p className="font-bold text-indigo-700 mt-0.5">{selectedLog.shop.name}</p>
                </div>
              )}

              {selectedLog.user && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500">Initiator User:</span>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {selectedLog.user.name} {selectedLog.user.phone ? `(${selectedLog.user.phone})` : ''}
                  </p>
                </div>
              )}

              <div className="space-y-1">
                <span className="text-slate-700 font-semibold">Event Payload / Audit Details:</span>
                <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-indigo-900 font-mono overflow-x-auto max-h-48">
                  {JSON.stringify(selectedLog.details || {}, null, 2)}
                </pre>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default FounderActivity;
