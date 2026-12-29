import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../context/LanguageContext.js';
import {
  ShieldCheck,
  Search,
  RefreshCw,
  AlertTriangle,
  Activity,
  Lock,
  ChevronLeft,
  ChevronRight,
  X,
  Code,
  Download,
} from 'lucide-react';
import {
  founderApiRequest,
  SecurityAuditLog,
} from '../../services/founderApi.js';

export const FounderSecurity: React.FC = () => {
  const { t } = useLanguage();
  const [logs, setLogs] = useState<SecurityAuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected Log Drawer / JSON Inspector
  const [selectedLog, setSelectedLog] = useState<SecurityAuditLog | null>(null);

  const fetchLogs = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const q = new URLSearchParams({
        page: String(page),
        limit: '20',
        ...(actionFilter.trim() ? { action: actionFilter.trim() } : {}),
        ...(entityFilter.trim() ? { entity: entityFilter.trim() } : {}),
      });

      const res = await founderApiRequest<{
        logs: SecurityAuditLog[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>(`/security/logs?${q.toString()}`);

      setLogs(res.logs);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      setError(err.message || 'Failed to load security audit logs');
    } finally {
      setIsLoading(false);
    }
  }, [page, actionFilter, entityFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleExportLogsCsv = () => {
    if (!logs.length) return;
    const rows = [
      ['Timestamp', 'Action', 'Entity', 'Entity ID', 'Shop ID', 'Actor'],
      ...logs.map((l) => [
        new Date(l.createdAt).toISOString(),
        l.action || '',
        l.entity || '',
        l.entityId || '',
        l.shopId || '',
        (l as any).actorName || (l as any).userId || 'System',
      ]),
    ];
    const csv = rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dukaanos-audit-logs-p${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('admin.securityTitle')}</h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/80">
              Immutable Trail
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time forensic stream of sensitive administrative events, privilege checks, shop suspensions, and plan changes.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleExportLogsCsv}
            disabled={!logs.length}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={fetchLogs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Sync Audit Stream</span>
          </button>
        </div>
      </div>

      {/* Security Health Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-slate-900">Role-Based Access Control</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Strict backend <code className="text-indigo-600 font-mono bg-indigo-50 px-1 py-0.5 rounded">requireSuperAdmin</code> gate enforces founder separation.
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-slate-900">Session Isolation</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Dedicated founder auth cookie & distinct tokens prevent shopkeeper session overlap.
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-violet-50 border border-violet-200 text-violet-700 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-slate-900">Audit Trail Logging</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Every sensitive action is written with actor ID, IP address, user-agent, and metadata.
            </p>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Filter by action (e.g. SUSPEND_SHOP, PLAN_UPDATE, INITIAL_FOUNDER_SETUP)..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </div>

        <div className="w-full sm:w-48">
          <input
            type="text"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            placeholder="Entity (e.g. Shop, Plan)..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Audit Logs Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Entity</th>
                <th className="py-3 px-4 font-semibold">Actor User</th>
                <th className="py-3 px-4 font-semibold">Target Shop</th>
                <th className="py-3 px-4 font-semibold">Network / IP</th>
                <th className="py-3 px-4 font-semibold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {isLoading && logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-sans">
                    Loading audit stream...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-sans">
                    Zero security audit logs found matching criteria.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 text-slate-500 text-[11px] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          log.action.includes('SUSPEND') || log.action.includes('FAIL')
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : log.action.includes('PAYMENT') || log.action.includes('ACTIVATE')
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-sans font-semibold">
                      {log.entity}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-sans">
                      <div className="font-semibold text-slate-900">{log.userId?.name || 'System / Unauth'}</div>
                      <div className="text-[10px] text-slate-400">{log.userId?.phone || log.userId?.email}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-sans">
                      {log.shopId?.name || '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[10px]">
                      {log.ipAddress || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-sans">
                      <button
                        onClick={() => setSelectedLog(log)}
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

        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500 font-sans">
            <span>
              Page {page} of {totalPages} ({total} audit events)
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

      {/* JSON Payload Inspector Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 shadow-2xl relative max-h-[90dvh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setSelectedLog(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
                <Code className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">{selectedLog.action}</h2>
                <p className="text-xs text-slate-400">Audit Log Record ID: {selectedLog.id}</p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-500">Timestamp:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {new Date(selectedLog.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">IP Address:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedLog.ipAddress || 'Internal'}</p>
                </div>
                <div>
                  <span className="text-slate-500">Target Entity:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedLog.entity} ({selectedLog.entityId || '-'})</p>
                </div>
                <div>
                  <span className="text-slate-500">Actor User:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedLog.userId?.name || 'System'}</p>
                </div>
              </div>

              <div>
                <span className="block font-semibold text-slate-700 mb-1">
                  JSON Event Payload / Request Metadata:
                </span>
                <pre className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-indigo-900 font-mono text-[11px] overflow-x-auto max-h-60 leading-relaxed">
                  {JSON.stringify(selectedLog.details || {}, null, 2)}
                </pre>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default FounderSecurity;
