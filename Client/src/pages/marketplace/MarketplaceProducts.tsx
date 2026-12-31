import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Package, Filter, RotateCcw, MapPin, SlidersHorizontal, X } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { SHOP_CATEGORIES } from '../../constants/shopCategories.js';
import { MarketplaceProductCard, MarketplaceProductItem } from '../../components/marketplace/MarketplaceProductCard.js';

export const MarketplaceProducts: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [inStockOnly, setInStockOnly] = useState(true);
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount =
    (city.trim() ? 1 : 0) +
    (category.trim() ? 1 : 0) +
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (!inStockOnly ? 1 : 0) +
    (sort && sort !== 'featured' ? 1 : 0);

  const [categories, setCategories] = useState<Array<{ name: string; count: number }>>([]);
  const [items, setItems] = useState<MarketplaceProductItem[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const { showToast } = useToast();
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
    setCategory(searchParams.get('category') || '');
    setMinPrice(searchParams.get('minPrice') || '');
    setMaxPrice(searchParams.get('maxPrice') || '');
    setSort(searchParams.get('sort') || 'featured');
  }, [searchParams]);

  const fetchProducts = async (targetPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (city.trim()) params.set('city', city.trim());
      if (category.trim()) params.set('category', category.trim());
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (inStockOnly) params.set('inStockOnly', 'true');
      if (sort) params.set('sort', sort);
      params.set('page', String(targetPage));

      const res = await apiRequest<{ items: MarketplaceProductItem[]; pagination: any }>(
        `/marketplace/products?${params.toString()}`
      );
      setItems(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err: any) {
      showToast(err.message || 'Failed to load products', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts(page);
  }, [page, inStockOnly, sort, category, searchParams]);

  useEffect(() => {
    if (!filtersOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [filtersOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setFiltersOpen(false);
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    if (city.trim()) next.set('city', city.trim());
    if (category.trim()) next.set('category', category.trim());
    if (minPrice) next.set('minPrice', minPrice);
    if (maxPrice) next.set('maxPrice', maxPrice);
    if (sort && sort !== 'featured') next.set('sort', sort);
    setSearchParams(next);
  };

  const reset = () => {
    setQ('');
    setCity('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(true);
    setSort('featured');
    setPage(1);
    setFiltersOpen(false);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-tight">{t('marketplace.catalogTitle')}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t('marketplace.catalogSubtitle')}
          </p>
        </div>
        <span className="text-xs font-bold px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 shrink-0">
          {t('marketplace.productsFound', { count: pagination.total })}
        </span>
      </div>

      {/* Compact Mobile Search + Filter Drawer Trigger */}
      <div className="md:hidden space-y-2.5">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('marketplace.searchProductsPlaceholder')}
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
            aria-label="Sort products"
            className="saas-input py-1.5 text-xs flex-1 min-w-0"
          >
            <option value="featured">{t('marketplace.sortFeatured')}</option>
            <option value="rating">{t('marketplace.sortRating')}</option>
            <option value="price_asc">{t('marketplace.sortPriceAsc')}</option>
            <option value="price_desc">{t('marketplace.sortPriceDesc')}</option>
            <option value="newest">{t('marketplace.sortNewest')}</option>
          </select>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 text-emerald-700 font-bold shrink-0 px-2 py-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear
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
          aria-label="Filter products"
          onClick={() => setFiltersOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 max-h-[85dvh] flex flex-col pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold">Filter Products</h2>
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
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">City / Location</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-emerald-600 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City / Location"
                    className="saas-input w-full pl-9"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => {
                    setPage(1);
                    setCategory(e.target.value);
                  }}
                  className="saas-input w-full text-sm"
                >
                  <option value="">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.name} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">Min Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    placeholder="0"
                    className="saas-input w-full"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">Max Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="Any"
                    className="saas-input w-full"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => {
                    setPage(1);
                    setInStockOnly(e.target.checked);
                  }}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                />
                Show In Stock Products Only
              </label>
            </div>
            <div className="p-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={reset}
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

      {/* Desktop Filter Bar */}
      <form onSubmit={handleSubmit} className="hidden md:block saas-card p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search products across all local shops..."
              className="saas-input w-full pl-9"
            />
          </div>
          <div className="relative">
            <MapPin className="w-4 h-4 text-emerald-600 absolute left-3 top-3" />
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City / Location"
              className="saas-input w-full pl-9"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setPage(1);
              setCategory(e.target.value);
            }}
            className="saas-input w-full text-xs"
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.name} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min ₹"
            className="saas-input w-full"
          />
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ₹"
            className="saas-input w-full"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Filter className="w-4 h-4" /> Apply
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setPage(1);
                  setInStockOnly(e.target.checked);
                }}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              In Stock Only
            </label>
            <select
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value);
              }}
              className="saas-input py-1.5 text-xs"
            >
              <option value="featured">Sort: Featured</option>
              <option value="rating">Popularity &amp; Rating</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Arrivals</option>
            </select>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-emerald-700 font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {t('marketplace.clearFilters')}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-56 sm:h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="saas-card p-8 sm:p-12 text-center space-y-3">
          <Package className="w-12 h-12 text-emerald-500/50 mx-auto" />
          <h3 className="text-lg font-bold">{t('marketplace.noProductsFound')}</h3>
          <p className="text-xs text-slate-500">{t('marketplace.noProductsHint')}</p>
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            {t('marketplace.clearFilters')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
          {items.map((p) => (
            <MarketplaceProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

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
