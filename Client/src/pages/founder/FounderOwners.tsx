import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  Search,
  RefreshCw,
  Store,
  CheckCircle2,
  AlertOctagon,
  Eye,
  X,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Phone,
  Mail,
  Receipt,
  ShieldAlert,
} from 'lucide-react';
import {
  getShopOwners,
  getShopOwnerDetail,
  updateShopOwnerStatus,
  ShopOwnerItem,
  OwnerDetailResponse,
} from '../../services/founderApi.js';
import { StatusBadge } from '../../components/founder/StatusBadge.js';
import { formatCurrency } from '../../utils/format.js';
import { useLanguage } from '../../context/LanguageContext.js';

export const FounderOwners: React.FC = () => {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';

  const [owners, setOwners] = useState<ShopOwnerItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  // Selected Owner for Details Drawer
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<OwnerDetailResponse | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Suspend / Reactivate Confirmation Dialog
  const [actionTarget, setActionTarget] = useState<{ id: string; name: string; isSuspended: boolean } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchOwners = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await getShopOwners({
        page,
        limit,
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      setOwners(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      setError(err.message || 'Failed to load shop owners');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const paramSearch = searchParams.get('search') || '';
    if (paramSearch !== search) {
      setSearch(paramSearch);
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOwners();
    }, 200);
    return () => clearTimeout(timer);
  }, [page, limit, statusFilter, search]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchOwners();
  };

  const handleOpenDetail = async (ownerId: string) => {
    setSelectedOwnerId(ownerId);
    try {
      setIsDetailLoading(true);
      setDetailError(null);
      const res = await getShopOwnerDetail(ownerId);
      setDetailData(res);
    } catch (err: any) {
      setDetailError(err.message || 'Failed to load owner details');
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!actionTarget) return;
    if (!actionReason.trim() || actionReason.trim().length < 3) {
      setActionError('A clear administrative reason of at least 3 characters is mandatory.');
      return;
    }

    try {
      setIsSubmittingAction(true);
      setActionError(null);
      await updateShopOwnerStatus(actionTarget.id, {
        isSuspended: !actionTarget.isSuspended,
        reason: actionReason.trim(),
      });

      // Close modal and refresh data
      setActionTarget(null);
      setActionReason('');
      fetchOwners();

      // Refresh detail view if currently open
      if (selectedOwnerId === actionTarget.id) {
        handleOpenDetail(actionTarget.id);
      }
    } catch (err: any) {
      setActionError(err.message || 'Failed to update owner status');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('admin.ownersTitle')}</h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              Multi-Shop RBAC
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Monitor, inspect, and manage independent shop owners, their provisioned shops, subscriptions, and administrative status.
          </p>
        </div>

        <button
          onClick={fetchOwners}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh List</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by owner name, phone, email, or shop name..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </form>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs self-start sm:self-auto">
          {(['all', 'active', 'suspended'] as const).map((s) => (
            <button
              key={s}
              onClick={() => {
                setStatusFilter(s);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-md font-semibold uppercase text-[10px] transition-colors ${
                statusFilter === s
                  ? 'bg-white text-indigo-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <span>{error}</span>
          </div>
          <button
            onClick={fetchOwners}
            className="underline font-semibold hover:text-rose-900 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Owners Table (Desktop/Tablet) & Card Stack (Mobile) */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
        {isLoading && owners.length === 0 ? (
          <div className="p-8 space-y-4 animate-pulse">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-16 bg-slate-50 rounded-lg border border-slate-100" />
            ))}
          </div>
        ) : owners.length === 0 ? (
          <div className="py-16 text-center text-slate-500 text-xs">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="font-semibold text-slate-700">No shop owners found matching query</p>
            <p className="text-[11px] text-slate-400 mt-1">Try adjusting your search criteria or status filter.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                    <th className="py-3.5 px-4 font-semibold">Owner Profile</th>
                    <th className="py-3.5 px-4 font-semibold">Contact Info</th>
                    <th className="py-3.5 px-4 font-semibold">Shops Owned</th>
                    <th className="py-3.5 px-4 font-semibold">Subscription</th>
                    <th className="py-3.5 px-4 font-semibold">Total Paid</th>
                    <th className="py-3.5 px-4 font-semibold">Account Status</th>
                    <th className="py-3.5 px-4 font-semibold">Registered</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {owners.map((owner) => (
                    <tr key={owner.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Name & Avatar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200/80 flex items-center justify-center font-bold text-indigo-700 text-xs shrink-0">
                            {owner.name.charAt(0)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{owner.name}</div>
                            <div className="text-[10px] text-slate-400">ID: {owner.id.slice(0, 8)}...</div>
                          </div>
                        </div>
                      </td>

                      {/* Contact Info */}
                      <td className="py-3.5 px-4 text-slate-600">
                        <div className="font-mono text-[11px]">{owner.phone}</div>
                        {owner.email && <div className="text-[10px] text-slate-400 truncate max-w-[140px]">{owner.email}</div>}
                      </td>

                      {/* Shops Owned */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-slate-900 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-[11px]">
                            {owner.shopsCount} {owner.shopsCount === 1 ? 'shop' : 'shops'}
                          </span>
                        </div>
                        {owner.shops && owner.shops.length > 0 && (
                          <div className="text-[10px] text-slate-500 mt-1 truncate max-w-[150px]">
                            {owner.shops.map((s) => s.name).join(', ')}
                          </div>
                        )}
                      </td>

                      {/* Subscription */}
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                          {owner.subscription.planCode}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-0.5 uppercase">{owner.subscription.status}</div>
                      </td>

                      {/* Total Paid */}
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {formatCurrency(owner.totalPayments)}
                      </td>

                      {/* Account Status Badge */}
                      <td className="py-3.5 px-4">
                        <StatusBadge status={owner.isSuspended ? 'SUSPENDED' : 'ACTIVE'} />
                      </td>

                      {/* Registered Date */}
                      <td className="py-3.5 px-4 text-slate-500">
                        {new Date(owner.createdAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>

                      {/* Action Buttons */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenDetail(owner.id)}
                            className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                            title="Inspect complete owner profile, shops and payments"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Inspect</span>
                          </button>

                          <button
                            onClick={() =>
                              setActionTarget({
                                id: owner.id,
                                name: owner.name,
                                isSuspended: owner.isSuspended,
                              })
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              owner.isSuspended
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                            }`}
                          >
                            {owner.isSuspended ? 'Reactivate' : 'Suspend'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Stack */}
            <div className="md:hidden divide-y divide-slate-100">
              {owners.map((owner) => (
                <div key={owner.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-xs flex items-center justify-center">
                        {owner.name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{owner.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{owner.phone}</div>
                      </div>
                    </div>
                    <StatusBadge status={owner.isSuspended ? 'SUSPENDED' : 'ACTIVE'} />
                  </div>

                  {/* Key Stats Row */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                    <div>
                      <span className="text-slate-500">Plan: </span>
                      <span className="font-bold text-indigo-700 uppercase">{owner.subscription.planCode}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Total Paid: </span>
                      <span className="font-bold text-slate-900">{formatCurrency(owner.totalPayments)}</span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleOpenDetail(owner.id)}
                      className="flex-1 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect Details</span>
                    </button>
                    <button
                      onClick={() =>
                        setActionTarget({
                          id: owner.id,
                          name: owner.name,
                          isSuspended: owner.isSuspended,
                        })
                      }
                      className={`px-3 py-2 rounded-lg font-semibold text-xs transition-colors cursor-pointer ${
                        owner.isSuspended
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {owner.isSuspended ? 'Reactivate' : 'Suspend'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Pagination Footer */}
        {total > 0 && (
          <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              Showing <span className="text-slate-900 font-semibold">{(page - 1) * limit + 1}</span> to{' '}
              <span className="text-slate-900 font-semibold">{Math.min(page * limit, total)}</span> of{' '}
              <span className="text-slate-900 font-semibold">{total}</span> registered shop owners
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
                Page {page} of {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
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

      {/* Owner Details Slide-over / Modal */}
      {selectedOwnerId && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-end">
          <div className="w-full max-w-2xl h-full bg-white border-l border-slate-200 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-300 shadow-2xl">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold text-base">
                  {detailData?.owner?.name?.charAt(0) || 'O'}
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">{detailData?.owner?.name || 'Owner Profile'}</h2>
                  <p className="text-xs text-slate-400">Shop Owner SaaS Record & Tenancy</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedOwnerId(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close Drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-6 flex-1">
              {isDetailLoading ? (
                <div className="space-y-4 animate-pulse">
                  <div className="h-28 bg-slate-100 rounded-xl" />
                  <div className="h-40 bg-slate-100 rounded-xl" />
                  <div className="h-32 bg-slate-100 rounded-xl" />
                </div>
              ) : detailError ? (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {detailError}
                </div>
              ) : detailData ? (
                <>
                  {/* Account Status Card & Quick Action */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500">Account Status:</span>
                        <StatusBadge status={detailData.owner.isSuspended ? 'SUSPENDED' : 'ACTIVE'} />
                      </div>
                      {detailData.owner.isSuspended && detailData.owner.suspensionReason && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          Reason: {detailData.owner.suspensionReason}
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() =>
                        setActionTarget({
                          id: detailData.owner.id,
                          name: detailData.owner.name,
                          isSuspended: detailData.owner.isSuspended,
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        detailData.owner.isSuspended
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                      }`}
                    >
                      {detailData.owner.isSuspended ? 'Reactivate Account' : 'Suspend Account'}
                    </button>
                  </div>

                  {/* Profile Metadata */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl border border-slate-200 bg-white shadow-xs">
                      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                        <Phone className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-semibold uppercase">Phone Number</span>
                      </div>
                      <div className="font-bold text-slate-900 font-mono">{detailData.owner.phone}</div>
                    </div>

                    <div className="p-3 rounded-xl border border-slate-200 bg-white shadow-xs">
                      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                        <Mail className="w-3.5 h-3.5" />
                        <span className="text-[10px] font-semibold uppercase">Email Address</span>
                      </div>
                      <div className="font-bold text-slate-900 truncate">
                        {detailData.owner.email || 'None Provided'}
                      </div>
                    </div>
                  </div>

                  {/* Owned Retail Shops Section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Owned Retail Shops ({detailData.shops.length})</span>
                      </h3>
                    </div>

                    <div className="space-y-2.5">
                      {detailData.shops.map((shop) => (
                        <div
                          key={shop.id}
                          className="p-4 rounded-xl border border-slate-200 bg-white shadow-xs space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-sm text-slate-900">{shop.name}</span>
                            <StatusBadge status={shop.isSuspended ? 'SUSPENDED' : 'ACTIVE'} />
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[10px] py-2 bg-slate-50 rounded-lg border border-slate-100">
                            <div>
                              <div className="text-slate-400">Products</div>
                              <div className="font-bold text-slate-900 text-xs mt-0.5">{shop.stats?.totalProducts || 0}</div>
                            </div>
                            <div>
                              <div className="text-slate-400">Sales</div>
                              <div className="font-bold text-slate-900 text-xs mt-0.5">{shop.stats?.totalSales || 0}</div>
                            </div>
                            <div>
                              <div className="text-slate-400">Revenue</div>
                              <div className="font-bold text-emerald-600 text-xs mt-0.5">{formatCurrency(shop.stats?.totalSalesRevenue || 0)}</div>
                            </div>
                            <div>
                              <div className="text-slate-400">Customers</div>
                              <div className="font-bold text-slate-900 text-xs mt-0.5">{shop.stats?.totalCustomers || 0}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Payment History */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Payment History ({detailData.payments.length})</span>
                    </h3>

                    {detailData.payments.length === 0 ? (
                      <div className="p-4 rounded-xl border border-slate-200 text-center text-xs text-slate-400">
                        Zero payments recorded yet for this owner.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                        {detailData.payments.map((p) => (
                          <div key={p.id} className="p-3 flex items-center justify-between text-xs bg-white">
                            <div>
                              <span className="font-mono font-bold text-slate-900">{p.invoiceNumber}</span>
                              <span className="text-[10px] text-slate-400 ml-2">{p.paymentGateway}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">{formatCurrency(p.amount)}</span>
                              <StatusBadge status={p.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Audit Trail */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                      <span>Security & Audit Trail</span>
                    </h3>

                    {detailData.auditLogs.length === 0 ? (
                      <div className="p-4 rounded-xl border border-slate-200 text-center text-xs text-slate-400">
                        Zero audit logs recorded for this account.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {detailData.auditLogs.map((log) => (
                          <div key={log.id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] space-y-1">
                            <div className="flex items-center justify-between font-bold text-slate-900">
                              <span>{log.action}</span>
                              <span className="text-slate-400 font-normal">
                                {new Date(log.createdAt).toLocaleString('en-IN')}
                              </span>
                            </div>
                            {log.details && (
                              <div className="text-slate-600 text-[10px] font-mono">
                                {JSON.stringify(log.details)}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end">
              <button
                onClick={() => setSelectedOwnerId(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
              >
                Close Drawer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suspend / Reactivate Confirmation Dialog */}
      {actionTarget && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  actionTarget.isSuspended ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                }`}
              >
                {actionTarget.isSuspended ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <AlertOctagon className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {actionTarget.isSuspended ? 'Reactivate Owner Account' : 'Suspend Owner Account'}
                </h3>
                <p className="text-xs text-slate-500">Target: {actionTarget.name}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {actionTarget.isSuspended
                ? 'Reactivating this owner will restore their login access and reactivate all retail shops associated with their account.'
                : 'Suspending this owner will immediately terminate active sessions, block further logins, and cascade suspension to all retail shops owned by them.'}
            </p>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                Administrative Reason (Mandatory)
              </label>
              <textarea
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                rows={3}
                placeholder="Specify the reason for this administrative status change..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            {actionError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {actionError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setActionTarget(null);
                  setActionReason('');
                  setActionError(null);
                }}
                disabled={isSubmittingAction}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmStatusChange}
                disabled={isSubmittingAction}
                className={`px-4 py-2 rounded-lg text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer ${
                  actionTarget.isSuspended
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-sm'
                    : 'bg-rose-600 hover:bg-rose-700 shadow-sm'
                }`}
              >
                {isSubmittingAction && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{actionTarget.isSuspended ? 'Confirm Reactivation' : 'Confirm Suspension'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default FounderOwners;
