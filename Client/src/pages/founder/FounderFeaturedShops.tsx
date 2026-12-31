import React, { useCallback, useEffect, useState } from 'react';
import {
  Star,
  Store,
  Search,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  MapPin,
  RefreshCw,
  Trash2,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Clock,
  User,
} from 'lucide-react';
import { founderApiRequest } from '../../services/founderApi.js';
import { useToast } from '../../context/ToastContext.js';
import { resolveMediaUrl } from '../../utils/imageUtils.js';
import { useLanguage } from '../../context/LanguageContext.js';

interface FeaturedShopRow {
  id: string;
  slug?: string;
  name: string;
  category: string;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  logoUrl?: string | null;
  isVerified: boolean;
  verificationStatus: string;
  isSuspended: boolean;
  isOpen: boolean;
  isFeatured: boolean;
  featuredOrder: number;
  featuredAt?: string | null;
  featuredByName?: string | null;
  canFeature?: boolean;
  createdAt: string;
}

interface FeaturedAdminResponse {
  featuredShops: FeaturedShopRow[];
  featuredCount: number;
  maxLimit: number;
  categories: string[];
  shops: FeaturedShopRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export const FounderFeaturedShops: React.FC = () => {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [data, setData] = useState<FeaturedAdminResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  const [searchQ, setSearchQ] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '15',
      });
      if (searchQ.trim()) params.set('q', searchQ.trim());
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
      if (cityFilter.trim()) params.set('city', cityFilter.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await founderApiRequest<FeaturedAdminResponse>(
        `/featured-shops?${params.toString()}`
      );
      setData(res);
    } catch (err: any) {
      showToast(err.message || 'Failed to load featured shops', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, searchQ, categoryFilter, cityFilter, statusFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time sync when featured shops change from any admin session
  useEffect(() => {
    const onUpdated = () => {
      loadData();
    };
    window.addEventListener('dukaanos:featured-shops-updated', onUpdated);
    return () => window.removeEventListener('dukaanos:featured-shops-updated', onUpdated);
  }, [loadData]);

  const handleFeature = async (shop: FeaturedShopRow) => {
    setBusyId(shop.id);
    try {
      await founderApiRequest(`/shops/${shop.id}/feature`, {
        method: 'PATCH',
      });
      showToast(`"${shop.name}" added to Featured Local Shops!`, 'success');
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Could not feature shop', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleUnfeature = async (shop: FeaturedShopRow) => {
    const confirmed = window.confirm(
      `Remove "${shop.name}" from Featured Local Shops on the homepage?`
    );
    if (!confirmed) return;

    setBusyId(shop.id);
    try {
      await founderApiRequest(`/shops/${shop.id}/unfeature`, {
        method: 'PATCH',
      });
      showToast(`"${shop.name}" removed from Featured Local Shops.`, 'info');
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Could not unfeature shop', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (!data) return;
    const list = [...data.featuredShops];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;

    const [moved] = list.splice(index, 1);
    list.splice(targetIdx, 0, moved);

    setReordering(true);
    try {
      await founderApiRequest('/featured-shops/reorder', {
        method: 'PATCH',
        body: JSON.stringify({
          orderedShopIds: list.map((s) => s.id),
        }),
      });
      showToast('Featured shop display order updated!', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to reorder featured shops', 'error');
    } finally {
      setReordering(false);
    }
  };

  const featuredCount = data?.featuredCount || 0;
  const maxLimit = data?.maxLimit || 10;
  const isFull = featuredCount >= maxLimit;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-md">
            <Star className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              {t('admin.featuredShopsTitle')}
            </h1>
            <p className="text-xs text-slate-500">
              Select and prioritize up to {maxLimit} approved local shops displayed on the marketplace homepage.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-700 shadow-xs text-xs font-extrabold">
            <span className="text-slate-500 mr-1.5">Featured:</span>
            <span className={isFull ? 'text-amber-600' : 'text-emerald-700'}>
              {featuredCount} / {maxLimit}
            </span>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Currently Featured Shops (Ordered Preview & Reorder Controls) */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Currently Featured on Homepage ({featuredCount}/{maxLimit})
            </h2>
            <p className="text-xs text-slate-500">
              Shops appear on the customer homepage in this exact order.
            </p>
          </div>
          <div className="w-40 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${isFull ? 'bg-amber-500' : 'bg-emerald-600'}`}
              style={{ width: `${Math.min(100, (featuredCount / maxLimit) * 100)}%` }}
            />
          </div>
        </div>

        {loading && !data ? (
          <div className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : !data?.featuredShops.length ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-1.5">
            <Store className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
              No shops featured yet
            </p>
            <p className="text-xs text-slate-500">
              Click "Feature Shop" on any approved active shop below to display it on the homepage.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.featuredShops.map((shop, idx) => {
              const logo = resolveMediaUrl(shop.logoUrl, { width: 120 });
              return (
                <div
                  key={shop.id}
                  className="p-3.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-center gap-3"
                >
                  <span className="w-7 h-7 rounded-lg bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    #{idx + 1}
                  </span>

                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0 font-extrabold text-emerald-700">
                    {logo ? (
                      <img src={logo} alt={shop.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    ) : (
                      shop.name.slice(0, 1).toUpperCase()
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {shop.name}
                      </p>
                      {shop.isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {shop.category} {shop.city ? `• ${shop.city}` : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                      {shop.featuredAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(shop.featuredAt).toLocaleDateString()}
                        </span>
                      )}
                      {shop.featuredByName && (
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {shop.featuredByName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0 || reordering}
                      onClick={() => handleMove(idx, -1)}
                      title="Move up"
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 hover:text-emerald-700 disabled:opacity-40"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === data.featuredShops.length - 1 || reordering}
                      onClick={() => handleMove(idx, 1)}
                      title="Move down"
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 hover:text-emerald-700 disabled:opacity-40"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === shop.id}
                      onClick={() => handleUnfeature(shop)}
                      title="Remove from featured"
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* All Registered Shops Directory */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            All Registered Shops
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => {
                  setSearchQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search shop name..."
                className="pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <input
              type="text"
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setPage(1);
              }}
              placeholder="City / locality..."
              className="px-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-emerald-500 w-32"
            />

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="ALL">All Categories</option>
              {(data?.categories || []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="FEATURED">Featured Only</option>
              <option value="VERIFIED">Approved (Verified)</option>
              <option value="PENDING">Pending Approval</option>
              <option value="UNVERIFIED">Unverified</option>
              <option value="REJECTED">Rejected</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 pr-3 font-bold">Shop</th>
                <th className="py-2.5 px-3 font-bold">Category</th>
                <th className="py-2.5 px-3 font-bold">Location</th>
                <th className="py-2.5 px-3 font-bold">Status</th>
                <th className="py-2.5 pl-3 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.shops || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No shops match your current filters.
                  </td>
                </tr>
              ) : (
                (data?.shops || []).map((shop) => {
                  const logo = resolveMediaUrl(shop.logoUrl, { width: 120 });
                  const eligible = Boolean(shop.canFeature);
                  return (
                    <tr key={shop.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 font-extrabold flex items-center justify-center overflow-hidden shrink-0">
                            {logo ? (
                              <img src={logo} alt={shop.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                            ) : (
                              shop.name.slice(0, 1).toUpperCase()
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">{shop.name}</p>
                            {shop.isFeatured && (
                              <span className="text-[10px] font-bold text-amber-600 inline-flex items-center gap-0.5">
                                <Star className="w-3 h-3 fill-current" /> Featured #{shop.featuredOrder}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{shop.category}</td>
                      <td className="py-3 px-3 text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-emerald-600" />
                          {[shop.city, shop.pincode].filter(Boolean).join(', ') || '—'}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {shop.isSuspended ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold text-[10px]">
                            Suspended
                          </span>
                        ) : shop.verificationStatus === 'VERIFIED' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                            <CheckCircle2 className="w-3 h-3" /> Approved
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[10px]">
                            <AlertTriangle className="w-3 h-3" /> {shop.verificationStatus}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {shop.isFeatured ? (
                          <button
                            type="button"
                            disabled={busyId === shop.id}
                            onClick={() => handleUnfeature(shop)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 font-bold disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove Featured
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!eligible || isFull || busyId === shop.id}
                            title={
                              !eligible
                                ? 'Only approved & active shops can be featured'
                                : isFull
                                ? `Maximum of ${maxLimit} featured shops reached`
                                : 'Feature this shop on the homepage'
                            }
                            onClick={() => handleFeature(shop)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-bold disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <Plus className="w-3.5 h-3.5" /> Feature Shop
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} shops)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
export default FounderFeaturedShops;
