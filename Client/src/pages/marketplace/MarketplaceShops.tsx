import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Store, Search, MapPin, Filter, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { SHOP_CATEGORIES } from '../../constants/shopCategories.js';
import { MarketplaceShopCard } from '../../components/marketplace/MarketplaceShopCard.js';

export const MarketplaceShops: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [pincode, setPincode] = useState(searchParams.get('pincode') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(searchParams.get('verifiedOnly') === 'true');
  const [openOnly, setOpenOnly] = useState(searchParams.get('openOnly') === 'true');
  const [fulfillment, setFulfillment] = useState(searchParams.get('fulfillment') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount =
    (city.trim() ? 1 : 0) +
    (pincode.trim() ? 1 : 0) +
    (category && category !== 'ALL' ? 1 : 0) +
    (verifiedOnly ? 1 : 0) +
    (openOnly ? 1 : 0) +
    (fulfillment ? 1 : 0) +
    (sort && sort !== 'featured' ? 1 : 0);

  const [categories, setCategories] = useState<Array<{ name: string; count: number }>>([]);
  const [items, setItems] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { t } = useLanguage();

  useEffect(() => {
    apiRequest<{ categories?: Array<{ name: string; count: number }> }>('/marketplace/home')
      .then((res) => {
        const dynamic = res?.categories || [];
        const seen = new Set(dynamic.map((c) => c.name.toLowerCase()));
        const merged = [
          ...dynamic,
          ...SHOP_CATEGORIES.filter((sc) => !seen.has(sc.value.toLowerCase())).map((sc) => ({
            name: sc.value,
            count: 0,
          })),
        ];
        setCategories(merged);
      })
      .catch(() =>
        setCategories(SHOP_CATEGORIES.map((sc) => ({ name: sc.value, count: 0 })))
      );
  }, []);

  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCity(searchParams.get('city') || '');
    setPincode(searchParams.get('pincode') || '');
    setCategory(searchParams.get('category') || 'ALL');
  }, [searchParams]);

  const fetchShops = async (targetPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (city.trim()) params.set('city', city.trim());
      if (pincode.trim()) params.set('pincode', pincode.trim());
      if (category && category !== 'ALL') params.set('category', category);
      if (verifiedOnly) params.set('verifiedOnly', 'true');
      if (openOnly) params.set('openOnly', 'true');
      if (fulfillment) params.set('fulfillment', fulfillment);
      if (sort) params.set('sort', sort);
      params.set('page', String(targetPage));

      const res = await apiRequest<{ items: any[]; pagination: any }>(`/marketplace/shops?${params.toString()}`);
      setItems(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load shops');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShops(page);
  }, [page, verifiedOnly, openOnly, fulfillment, sort, category, searchParams]);

  useEffect(() => {
    if (!filtersOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [filtersOpen]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setFiltersOpen(false);
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    if (city.trim()) next.set('city', city.trim());
    if (pincode.trim()) next.set('pincode', pincode.trim());
    if (category && category !== 'ALL') next.set('category', category);
    setSearchParams(next);
  };

  const resetFilters = () => {
    setQ('');
    setCity('');
    setPincode('');
    setCategory('ALL');
    setVerifiedOnly(false);
    setOpenOnly(false);
    setFulfillment('');
    setSort('featured');
    setPage(1);
    setFiltersOpen(false);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-tight">{t('marketplace.discoverShopsTitle')}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t('marketplace.discoverShopsSubtitle')}
          </p>
        </div>
        <span className="text-xs font-bold px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 shrink-0">
          {t('marketplace.shopsFound', { count: pagination.total })}
        </span>
      </div>

      {/* Compact Mobile Search + Filter Drawer Trigger */}
      <div className="md:hidden space-y-2.5">
        <form onSubmit={handleFilterSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('marketplace.searchShopsPlaceholder')}
              className="saas-input w-full pl-9 py-2.5 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="relative px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 hover:border-emerald-400"
          >
            <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
            <span>{t('common.filters')}</span>
            {activeFilterCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </form>
        <div className="flex items-center justify-between gap-2 text-xs">
          <select
            value={sort}
            onChange={(e) => {
              setPage(1);
              setSort(e.target.value);
            }}
            aria-label="Sort shops"
            className="saas-input py-1.5 text-xs flex-1 min-w-0"
          >
            <option value="featured">Sort: Featured</option>
            <option value="rating">Sort: Popular &amp; Rated</option>
            <option value="newest">Sort: Newest</option>
          </select>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-emerald-700 font-bold shrink-0 px-2 py-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {filtersOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Filter shops"
          onClick={() => setFiltersOpen(false)}
        >
          <form
            onSubmit={handleFilterSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 max-h-[85dvh] flex flex-col pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold">Filter Local Shops</h2>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close filters"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-3.5 overflow-y-auto overscroll-contain">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="saas-input w-full"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">PIN Code</label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="PIN Code"
                    className="saas-input w-full"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">Shop Category</label>
                <select
                  value={category}
                  onChange={(e) => {
                    setPage(1);
                    setCategory(e.target.value);
                  }}
                  className="saas-input w-full text-sm"
                >
                  <option value="ALL">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.name} value={cat.name}>
                      {cat.name} ({cat.count})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">Fulfillment</label>
                <select
                  value={fulfillment}
                  onChange={(e) => {
                    setPage(1);
                    setFulfillment(e.target.value);
                  }}
                  className="saas-input w-full text-sm"
                >
                  <option value="">Any Delivery / Pickup</option>
                  <option value="delivery">Home Delivery</option>
                  <option value="pickup">Store Pickup</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(e) => {
                      setPage(1);
                      setVerifiedOnly(e.target.checked);
                    }}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  Verified Only
                </label>
                <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={openOnly}
                    onChange={(e) => {
                      setPage(1);
                      setOpenOnly(e.target.checked);
                    }}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  Open Now
                </label>
              </div>
            </div>
            <div className="p-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Reset All
              </button>
              <button
                type="submit"
                className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Apply Filters
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Desktop Filters Panel */}
      <form onSubmit={handleFilterSubmit} className="hidden md:block saas-card p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search shop name or category..."
              className="saas-input w-full pl-9"
            />
          </div>
          <div className="relative">
            <MapPin className="w-4 h-4 text-emerald-600 absolute left-3 top-3" />
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City (e.g. Jaipur)"
              className="saas-input w-full pl-9"
            />
          </div>
          <input
            type="text"
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
            placeholder="PIN Code"
            className="saas-input w-full"
          />
          <select
            value={category}
            onChange={(e) => {
              setPage(1);
              setCategory(e.target.value);
            }}
            className="saas-input w-full text-xs"
            aria-label="Filter by shop category"
          >
            <option value="ALL">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.name} value={cat.name}>
                {cat.name} ({cat.count})
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <Filter className="w-4 h-4" /> Apply Filters
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => {
                  setPage(1);
                  setVerifiedOnly(e.target.checked);
                }}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              Verified Only
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => {
                  setPage(1);
                  setOpenOnly(e.target.checked);
                }}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              Open Now
            </label>
            <select
              value={fulfillment}
              onChange={(e) => {
                setPage(1);
                setFulfillment(e.target.value);
              }}
              className="saas-input py-1.5 text-xs"
            >
              <option value="">Any Delivery / Pickup</option>
              <option value="delivery">Home Delivery</option>
              <option value="pickup">Store Pickup</option>
            </select>
            <select
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value);
              }}
              className="saas-input py-1.5 text-xs"
            >
              <option value="featured">Sort: Featured</option>
              <option value="rating">Sort: Popular &amp; Rated</option>
              <option value="newest">Sort: Newest</option>
            </select>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-emerald-700 font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
          </button>
        </div>
      </form>

      {/* Shops Grid */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 sm:h-48 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="saas-card p-8 text-center text-rose-600 font-semibold">{error}</div>
      ) : items.length === 0 ? (
        <div className="saas-card p-8 sm:p-12 text-center space-y-3">
          <Store className="w-12 h-12 text-emerald-500/60 mx-auto" />
          <h3 className="text-lg font-bold">{t('marketplace.noShopsFound')}</h3>
          <p className="text-xs text-slate-500">{t('marketplace.noShopsHint')}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            {t('marketplace.showAllShops')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-5">
          {items.map((shop) => (
            <MarketplaceShopCard key={shop.id} shop={shop} showDescription />
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs font-semibold">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};
