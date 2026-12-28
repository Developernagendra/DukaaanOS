import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Store,
  ShieldAlert,
  ShieldCheck,
  Eye,
  X,
  AlertTriangle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Filter,
} from 'lucide-react';
import {
  founderApiRequest,
  ShopSummaryItem,
} from '../../services/founderApi.js';
import { StatusBadge } from '../../components/founder/StatusBadge.js';
import { formatCurrency } from '../../utils/format.js';
import { useLanguage } from '../../context/LanguageContext.js';

export const FounderShops: React.FC = () => {
  const { t, tStatus } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialStatusParam = searchParams.get('status');
  const initialStatus =
    initialStatusParam === 'active' ||
    initialStatusParam === 'inactive' ||
    initialStatusParam === 'suspended'
      ? initialStatusParam
      : 'all';
  const dateFilterParam = searchParams.get('filter') || '';
  const shopIdParam = searchParams.get('id') || '';

  const [shops, setShops] = useState<ShopSummaryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'suspended'>(initialStatus);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail Modal State
  const [selectedShop, setSelectedShop] = useState<ShopSummaryItem | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Suspension / Reinstatement Modal State
  const [actionShop, setActionShop] = useState<ShopSummaryItem | null>(null);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchShops = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const query = new URLSearchParams({
        page: String(page),
        limit: '15',
        status: statusFilter,
        ...(dateFilterParam ? { filter: dateFilterParam } : {}),
        ...(shopIdParam ? { id: shopIdParam } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });

      const res = await founderApiRequest<{
        shops: ShopSummaryItem[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>(`/shops?${query.toString()}`);

      setShops(res.shops);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
      if (shopIdParam && res.shops.length === 1 && !isDetailOpen) {
        setSelectedShop(res.shops[0]);
        setIsDetailOpen(true);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load shops');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, search, dateFilterParam, shopIdParam]);

  useEffect(() => {
    fetchShops();
  }, [fetchShops]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchShops();
  };

  const handleToggleStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionShop) return;

    if (!actionShop.isSuspended && !suspensionReason.trim()) {
      setActionError('A mandatory reason is required to suspend a shop tenant.');
      return;
    }

    try {
      setIsSubmittingAction(true);
      setActionError(null);

      const targetSuspended = !actionShop.isSuspended;
      await founderApiRequest(`/shops/${actionShop.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          isSuspended: targetSuspended,
          reason: targetSuspended ? suspensionReason.trim() : 'Reinstated by platform administrator',
        }),
      });

      setActionShop(null);
      setSuspensionReason('');
      fetchShops();
    } catch (err: any) {
      setActionError(err.message || 'Failed to update shop status');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('admin.shopsTitle')}</h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              Retail Stores
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Global directory of all provisioned Kirana and retail stores across the DukaanOS multi-tenant infrastructure.
          </p>
        </div>

        <button
          onClick={fetchShops}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by shop name or contact phone..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </form>

        <div className="flex items-center gap-2 min-w-0 max-w-full">
          <Filter className="w-4 h-4 text-slate-400 hidden sm:block shrink-0" />
          <div className="flex p-1 bg-slate-100 rounded-lg text-xs overflow-x-auto max-w-full scrollbar-none">
            {(['all', 'active', 'inactive', 'suspended'] as const).map((st) => (
              <button
                key={st}
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md capitalize font-semibold text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${statusFilter === st
                    ? 'bg-white text-indigo-700 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                {st === 'all' ? t('admin.filterAll') : tStatus(st)}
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

      {/* Shops Table & Mobile Card Stack */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
        {/* Desktop / Tablet Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Shop Name & ID</th>
                <th className="py-3 px-4 font-semibold">Contact</th>
                <th className="py-3 px-4 font-semibold">Subscription</th>
                <th className="py-3 px-4 font-semibold">Volume (Revenue)</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Registered</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && shops.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading shop records...
                  </td>
                </tr>
              ) : shops.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No shops match the search or filter criteria.
                  </td>
                </tr>
              ) : (
                shops.map((shop) => (
                  <tr key={shop.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <Store className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{shop.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">ID: {shop.id.slice(0, 10)}...</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="font-mono text-[11px]">{shop.phone}</div>
                      {shop.email && <div className="text-[10px] text-slate-400">{shop.email}</div>}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                        {shop.subscription?.planName || 'TRIAL'}
                      </span>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Cycle: <span className="font-semibold text-slate-600 uppercase">{shop.subscription?.status || 'TRIAL'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="font-bold text-slate-900">{formatCurrency(shop.stats.grossSalesRevenue)}</div>
                      <div className="text-[10px] text-slate-400">
                        {shop.stats.totalSales} orders • {shop.stats.totalProducts} items
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={shop.isSuspended ? 'SUSPENDED' : 'ACTIVE'} />
                      {shop.isSuspended && shop.suspensionReason && (
                        <p className="text-[10px] text-rose-600 mt-1 max-w-xs truncate" title={shop.suspensionReason}>
                          {shop.suspensionReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      {new Date(shop.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => { setSelectedShop(shop); setIsDetailOpen(true); }}
                          className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                          title="View complete shop details"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                        <button
                          onClick={() => { setActionShop(shop); setSuspensionReason(''); setActionError(null); }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${shop.isSuspended
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                            }`}
                        >
                          {shop.isSuspended ? 'Reinstate' : 'Suspend'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card Stack */}
        <div className="md:hidden divide-y divide-slate-100">
          {isLoading && shops.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              Loading shop records...
            </div>
          ) : shops.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No shops match search or filter criteria.
            </div>
          ) : (
            shops.map((shop) => (
              <div key={shop.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <Store className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{shop.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{shop.phone}</div>
                    </div>
                  </div>
                  <StatusBadge status={shop.isSuspended ? 'SUSPENDED' : 'ACTIVE'} />
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                  <div>
                    <span className="text-slate-400">Sales Volume: </span>
                    <span className="font-bold text-slate-900">{formatCurrency(shop.stats.grossSalesRevenue)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Plan: </span>
                    <span className="font-bold text-indigo-700 uppercase">{shop.subscription?.planName || 'TRIAL'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => { setSelectedShop(shop); setIsDetailOpen(true); }}
                    className="flex-1 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Details</span>
                  </button>
                  <button
                    onClick={() => { setActionShop(shop); setSuspensionReason(''); setActionError(null); }}
                    className={`px-3 py-2 rounded-lg font-semibold text-xs transition-colors cursor-pointer ${shop.isSuspended
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                  >
                    {shop.isSuspended ? 'Reinstate' : 'Suspend'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination Footer */}
        {total > 0 && (
          <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
            <span>
              Showing page <strong className="text-slate-900">{page}</strong> of <strong className="text-slate-900">{totalPages}</strong> ({total} total shops)
            </span>
            <div className="flex items-center gap-2 self-center sm:self-auto">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Shop Detail Modal */}
      {isDetailOpen && selectedShop && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setIsDetailOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 font-bold">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">{selectedShop.name}</h2>
                <p className="text-xs text-slate-400 font-mono">Tenant ID: {selectedShop.id}</p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <div>
                  <span className="text-slate-500">Registered Phone:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedShop.phone}</p>
                </div>
                <div>
                  <span className="text-slate-500">Email:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedShop.email || 'None'}</p>
                </div>
                <div>
                  <span className="text-slate-500">GST Number:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedShop.gstNumber || 'Unregistered'}</p>
                </div>
                <div>
                  <span className="text-slate-500">Onboarding Date:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {new Date(selectedShop.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              {selectedShop.address && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                  <span className="text-slate-500">Physical Address:</span>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedShop.address}</p>
                </div>
              )}

              {/* Statistics */}
              <div>
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Live Shop Volume & Entitlements
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-slate-500 text-[10px]">Gross Sales Volume</span>
                    <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                      {formatCurrency(selectedShop.stats.grossSalesRevenue)}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-slate-500 text-[10px]">Completed Sales</span>
                    <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                      {selectedShop.stats.totalSales}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-slate-500 text-[10px]">Catalog Products</span>
                    <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                      {selectedShop.stats.totalProducts}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-slate-500 text-[10px]">Staff Members</span>
                    <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                      {selectedShop.stats.totalStaff}
                    </p>
                  </div>
                </div>
              </div>

              {/* Status Section */}
              {selectedShop.isSuspended && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700">
                  <span className="font-bold block mb-1">Suspended Tenant Note:</span>
                  <p>{selectedShop.suspensionReason}</p>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setIsDetailOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close Summary
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suspension / Reinstatement Confirmation Dialog */}
      {actionShop && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${actionShop.isSuspended ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                }`}>
                {actionShop.isSuspended ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {actionShop.isSuspended ? 'Reinstate Shop Tenant' : 'Suspend Shop Tenant'}
                </h2>
                <p className="text-xs text-slate-500">{actionShop.name}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              {actionShop.isSuspended
                ? 'Reinstating will restore store operations, cashier logins, and POS access for this tenant.'
                : 'Suspension will immediately block POS logins, sales operations, and shop access for all staff members of this tenant.'}
            </p>

            {actionError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
                {actionError}
              </div>
            )}

            <form onSubmit={handleToggleStatus} className="space-y-4">
              {!actionShop.isSuspended && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mandatory Reason for Suspension *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={suspensionReason}
                    onChange={(e) => setSuspensionReason(e.target.value)}
                    placeholder="e.g. Violation of terms, fraudulent chargeback inquiry, requested account hold..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    This reason will be recorded in the security audit logs alongside your administrator identity.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActionShop(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAction}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors cursor-pointer ${actionShop.isSuspended
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                >
                  {isSubmittingAction
                    ? 'Recording...'
                    : actionShop.isSuspended
                      ? 'Confirm Reinstatement'
                      : 'Confirm Suspension'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default FounderShops;
