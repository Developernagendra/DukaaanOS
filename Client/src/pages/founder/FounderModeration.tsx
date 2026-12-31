import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  Star,
  Package,
  Tag,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Image as ImageIcon,
  RefreshCw,
  Search,
  AlertTriangle,
  Activity,
  Store,
} from 'lucide-react';
import { founderApiRequest } from '../../services/founderApi.js';
import { useToast } from '../../context/ToastContext.js';
import { resolveMediaUrl } from '../../utils/imageUtils.js';
import { useLanguage } from '../../context/LanguageContext.js';

interface ModerationOverview {
  shops: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
  };
  products: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    inactive: number;
    outOfStock: number;
    missingImages: number;
  };
  recentActivity: Array<{
    id: string;
    action: string;
    entity: string;
    entityId: string;
    shopId: string;
    actorName: string;
    details: Record<string, any>;
    createdAt: string;
  }>;
}

type TabKey = 'shops' | 'products' | 'quality' | 'coupons' | 'catalogImages' | 'audit';

export const FounderModeration: React.FC = () => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = useMemo<TabKey>(() => {
    const t = searchParams.get('tab');
    if (
      t === 'products' ||
      t === 'quality' ||
      t === 'coupons' ||
      t === 'catalogImages' ||
      t === 'audit'
    ) {
      return t;
    }
    return 'shops';
  }, [searchParams]);

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [overview, setOverview] = useState<ModerationOverview | null>(null);
  const [shops, setShops] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [catalogImages, setCatalogImages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [shopSearch, setShopSearch] = useState('');
  const [shopStatusFilter, setShopStatusFilter] = useState('ALL');
  const [productSearch, setProductSearch] = useState('');
  const [productStatusFilter, setProductStatusFilter] = useState('ALL');

  const [catImgTitle, setCatImgTitle] = useState('');
  const [catImgCategory, setCatImgCategory] = useState('Kirana & Grocery');
  const [catImgUrl, setCatImgUrl] = useState('');
  const [catImgLicense, setCatImgLicense] = useState('Verified Brand / Licensed Catalogue');

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FLAT'>('PERCENT');
  const [discountValue, setDiscountValue] = useState(10);
  const [minOrderAmount, setMinOrderAmount] = useState(200);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const switchTab = (next: TabKey) => {
    setTab(next);
    setSearchParams(next === 'shops' ? {} : { tab: next });
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, shopsRes, prodRes, coupRes, catImgRes] = await Promise.all([
        founderApiRequest<ModerationOverview>('/moderation/overview'),
        founderApiRequest<{ items: any[] }>('/shops?limit=100'),
        founderApiRequest<{ items: any[] }>('/products?limit=100'),
        founderApiRequest<{ items: any[] }>('/coupons'),
        founderApiRequest<{ items: any[] }>('/catalog-images'),
      ]);
      setOverview(overviewRes);
      setShops(shopsRes.items || []);
      setProducts(prodRes.items || []);
      setCoupons(coupRes.items || []);
      setCatalogImages(catImgRes.items || []);
    } catch (err: any) {
      showToast(err.message || 'Failed to load moderation queues', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Keep verification & approval statuses synced in real time across admin views
  useEffect(() => {
    const onVerificationUpdated = () => {
      loadData();
    };
    window.addEventListener('dukaanos:shop-verification-updated', onVerificationUpdated);
    window.addEventListener('dukaanos:featured-shops-updated', onVerificationUpdated);
    return () => {
      window.removeEventListener('dukaanos:shop-verification-updated', onVerificationUpdated);
      window.removeEventListener('dukaanos:featured-shops-updated', onVerificationUpdated);
    };
  }, [loadData]);

  const handleShopVerify = async (
    shopId: string,
    verificationStatus?: string,
    isFeatured?: boolean,
    verificationNotes?: string
  ) => {
    try {
      const updated = await founderApiRequest<any>(`/shops/${shopId}/verification`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(verificationStatus !== undefined ? { verificationStatus } : {}),
          ...(isFeatured !== undefined ? { isFeatured } : {}),
          ...(verificationNotes !== undefined ? { verificationNotes } : {}),
        }),
      });
      if (updated?.id) {
        setShops((prev) =>
          prev.map((s) =>
            s.id === updated.id
              ? {
                  ...s,
                  isVerified: Boolean(updated.isVerified),
                  verificationStatus: updated.verificationStatus,
                  verifiedAt: updated.verifiedAt ?? s.verifiedAt,
                  verifiedBy: updated.verifiedBy ?? s.verifiedBy,
                  isFeatured: Boolean(updated.isFeatured),
                }
              : s
          )
        );
      }
      showToast('Shop verification status updated', 'success');
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Update failed', 'error');
    }
  };

  const handleRejectShop = async (shopId: string, shopName: string) => {
    const reason = window.prompt(`Reason for rejecting "${shopName}":`, 'Incomplete business details');
    if (reason === null) return;
    if (!reason.trim()) {
      showToast('Rejection reason is required', 'error');
      return;
    }
    await handleShopVerify(shopId, 'REJECTED', undefined, reason.trim());
  };

  const handleProductModeration = async (
    productId: string,
    moderationStatus?: string,
    isFeatured?: boolean,
    reason?: string
  ) => {
    try {
      await founderApiRequest(`/products/${productId}/moderation`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(moderationStatus !== undefined ? { moderationStatus } : {}),
          ...(isFeatured !== undefined ? { isFeatured } : {}),
          ...(reason !== undefined ? { reason } : {}),
        }),
      });
      showToast('Product moderation updated', 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Update failed', 'error');
    }
  };

  const handleRejectProduct = async (productId: string, productName: string) => {
    const reason = window.prompt(`Reason for rejecting "${productName}":`, 'Missing clear image or details');
    if (reason === null) return;
    if (!reason.trim()) {
      showToast('Rejection reason is required', 'error');
      return;
    }
    await handleProductModeration(productId, 'REJECTED', undefined, reason.trim());
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await founderApiRequest('/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          title: title.trim(),
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount),
        }),
      });
      setCode('');
      setTitle('');
      showToast('Platform coupon created', 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to create coupon', 'error');
    }
  };

  const handleDeleteCoupon = async (couponId: string) => {
    try {
      await founderApiRequest(`/coupons/${couponId}`, { method: 'DELETE' });
      showToast('Coupon deleted', 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete coupon', 'error');
    }
  };

  const handleCreateCatalogImage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await founderApiRequest('/catalog-images', {
        method: 'POST',
        body: JSON.stringify({
          title: catImgTitle.trim(),
          category: catImgCategory.trim(),
          imageUrl: catImgUrl.trim(),
          licenseSource: catImgLicense.trim(),
        }),
      });
      setCatImgTitle('');
      setCatImgUrl('');
      showToast('Approved catalogue image added', 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to add approved image', 'error');
    }
  };

  const handleDeleteCatalogImage = async (id: string) => {
    try {
      await founderApiRequest(`/catalog-images/${id}`, { method: 'DELETE' });
      showToast('Catalogue image removed', 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to remove catalogue image', 'error');
    }
  };

  const filteredShops = useMemo(() => {
    const q = shopSearch.trim().toLowerCase();
    return shops.filter((s) => {
      const matchesQ =
        !q ||
        String(s.name || '').toLowerCase().includes(q) ||
        String(s.city || '').toLowerCase().includes(q) ||
        String(s.phone || '').toLowerCase().includes(q);
      if (!matchesQ) return false;
      if (shopStatusFilter === 'ALL') return true;
      if (shopStatusFilter === 'SUSPENDED') return Boolean(s.isSuspended);
      if (shopStatusFilter === 'VERIFIED') return Boolean(s.isVerified || s.verificationStatus === 'VERIFIED');
      return s.verificationStatus === shopStatusFilter && !s.isSuspended;
    });
  }, [shops, shopSearch, shopStatusFilter]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQ =
        !q ||
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.shopName || '').toLowerCase().includes(q);
      if (!matchesQ) return false;
      if (productStatusFilter === 'ALL') return true;
      if (productStatusFilter === 'MISSING_IMAGE') return !p.imageUrl;
      if (productStatusFilter === 'OUT_OF_STOCK') return Number(p.currentStock || 0) <= 0;
      return (p.moderationStatus || 'APPROVED') === productStatusFilter;
    });
  }, [products, productSearch, productStatusFilter]);

  const qualityIssues = useMemo(() => {
    return products
      .map((p) => {
        const issues: string[] = [];
        if (!p.imageUrl) issues.push('Missing Image');
        if (Number(p.sellingPrice || 0) <= 0) issues.push('Invalid Price');
        if (Number(p.currentStock || 0) <= 0) issues.push('Out of Stock');
        return { product: p, issues };
      })
      .filter((row) => row.issues.length > 0);
  }, [products]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t('admin.moderationTitle')}</h1>
          <p className="text-xs text-slate-500">
            Verify shops, approve catalog products, audit catalog quality, and manage platform coupons &amp; approved imagery.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Real MongoDB KPI Overview */}
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Total Shops', value: overview.shops.total, cls: 'text-slate-900' },
            { label: 'Pending Shops', value: overview.shops.pending, cls: 'text-amber-600' },
            { label: 'Approved Shops', value: overview.shops.approved, cls: 'text-emerald-700' },
            { label: 'Total Products', value: overview.products.total, cls: 'text-slate-900' },
            { label: 'Pending Products', value: overview.products.pending, cls: 'text-violet-700' },
            { label: 'Missing Images', value: overview.products.missingImages, cls: 'text-rose-600' },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
              <p className="text-[11px] font-bold text-slate-500">{k.label}</p>
              <p className={`text-2xl font-extrabold mt-1 ${k.cls}`}>{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'shops' as TabKey, label: `Shop Approvals (${shops.length})`, icon: ShieldCheck },
          { key: 'products' as TabKey, label: `Product Catalog (${products.length})`, icon: Package },
          { key: 'quality' as TabKey, label: `Quality Control (${qualityIssues.length})`, icon: AlertTriangle },
          { key: 'coupons' as TabKey, label: `Coupons (${coupons.length})`, icon: Tag },
          { key: 'catalogImages' as TabKey, label: `Approved Images (${catalogImages.length})`, icon: ImageIcon },
          { key: 'audit' as TabKey, label: 'Audit History', icon: Activity },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => switchTab(t.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                tab === t.key
                  ? 'bg-violet-700 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-52 rounded-2xl bg-slate-200 animate-pulse" />
      ) : tab === 'shops' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={shopSearch}
                onChange={(e) => setShopSearch(e.target.value)}
                placeholder="Search shop name, city, phone..."
                className="pl-8 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs w-60"
              />
            </div>
            <select
              value={shopStatusFilter}
              onChange={(e) => setShopStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending Approval</option>
              <option value="VERIFIED">Approved (Verified)</option>
              <option value="REJECTED">Rejected</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="UNVERIFIED">Unverified</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="p-3.5">Shop</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Verification</th>
                  <th className="p-3.5">Featured</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredShops.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-500">
                      No shops match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredShops.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 font-extrabold flex items-center justify-center overflow-hidden shrink-0">
                            {s.logoUrl ? (
                              <img src={resolveMediaUrl(s.logoUrl, { width: 96 }) || ''} alt={s.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                            ) : (
                              <Store className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{s.name}</p>
                            <p className="text-slate-500">{s.phone} {s.city ? `• ${s.city}` : ''}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 text-slate-600">{s.category || 'General Store'}</td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                            s.isSuspended
                              ? 'bg-rose-50 text-rose-700'
                              : s.verificationStatus === 'VERIFIED' || s.isVerified
                              ? 'bg-emerald-50 text-emerald-700'
                              : s.verificationStatus === 'PENDING'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {s.isSuspended ? 'SUSPENDED' : s.isVerified ? 'VERIFIED' : s.verificationStatus || 'UNVERIFIED'}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 ${
                            s.isFeatured ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Star className="w-3 h-3" /> {s.isFeatured ? 'Featured' : 'Standard'}
                        </span>
                      </td>
                      <td className="p-3.5 text-right space-x-2">
                        {s.isSuspended ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 font-bold text-[11px]">
                            Suspended
                          </span>
                        ) : s.isVerified || s.verificationStatus === 'VERIFIED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                          </span>
                        ) : s.verificationStatus === 'REJECTED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 text-rose-600 font-bold text-[11px]">
                            Rejected
                          </span>
                        ) : s.verificationStatus === 'PENDING' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleShopVerify(s.id, 'VERIFIED')}
                              className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                            >
                              Verify / Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectShop(s.id, s.name)}
                              className="px-2.5 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-600 font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-500 font-semibold text-[11px]">
                            Awaiting Request
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'products' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search product or shop..."
                className="pl-8 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs w-60"
              />
            </div>
            <select
              value={productStatusFilter}
              onChange={(e) => setProductStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold"
            >
              <option value="ALL">All Products</option>
              <option value="PENDING">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="MISSING_IMAGE">Missing Image</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="p-3.5">Product</th>
                  <th className="p-3.5">Store</th>
                  <th className="p-3.5">Price / Stock</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-500">
                      No products match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden shrink-0">
                            {p.imageUrl ? (
                              <img src={resolveMediaUrl(p.imageUrl, { width: 120 }) || ''} alt={p.name} loading="lazy" decoding="async" className="w-full h-full object-contain" />
                            ) : (
                              <Package className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                          <span className="font-bold text-slate-900">{p.name}</span>
                        </div>
                      </td>
                      <td className="p-3.5 text-slate-600">{p.shopName}</td>
                      <td className="p-3.5 font-mono">
                        ₹{Number(p.sellingPrice || 0).toFixed(2)} • {p.currentStock} {p.unit}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                            p.moderationStatus === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : p.moderationStatus === 'PENDING'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {p.moderationStatus || 'APPROVED'}
                        </span>
                      </td>
                      <td className="p-3.5 text-right space-x-2">
                        {p.moderationStatus !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => handleProductModeration(p.id, 'APPROVED')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Approve
                          </button>
                        )}
                        {p.moderationStatus !== 'REJECTED' && (
                          <button
                            type="button"
                            onClick={() => handleRejectProduct(p.id, p.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-600 font-semibold"
                          >
                            <XCircle className="w-3 h-3" /> Reject
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'quality' ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="p-3.5">Product</th>
                <th className="p-3.5">Store</th>
                <th className="p-3.5">Quality Issues</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {qualityIssues.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-emerald-700 font-bold">
                    All catalog products pass basic quality checks!
                  </td>
                </tr>
              ) : (
                qualityIssues.map(({ product: p, issues }) => (
                  <tr key={p.id}>
                    <td className="p-3.5 font-bold text-slate-900">{p.name}</td>
                    <td className="p-3.5 text-slate-600">{p.shopName}</td>
                    <td className="p-3.5 space-x-1.5">
                      {issues.map((issue) => (
                        <span key={issue} className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold text-[10px]">
                          {issue}
                        </span>
                      ))}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleRejectProduct(p.id, p.name)}
                        className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-600 font-semibold hover:bg-rose-100"
                      >
                        Request Correction
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : tab === 'coupons' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateCoupon} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 h-fit">
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-violet-600" /> Create Platform Coupon
            </h3>
            <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (e.g. SAVE50)" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono uppercase" />
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Offer title" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <select value={discountType} onChange={(e) => setDiscountType(e.target.value as any)} className="px-3 py-2 border border-slate-200 rounded-lg text-xs">
                <option value="PERCENT">Percent %</option>
                <option value="FLAT">Flat ₹</option>
              </select>
              <input type="number" min={1} value={discountValue} onChange={(e) => setDiscountValue(Number(e.target.value))} className="px-3 py-2 border border-slate-200 rounded-lg text-xs" />
            </div>
            <input type="number" min={0} value={minOrderAmount} onChange={(e) => setMinOrderAmount(Number(e.target.value))} placeholder="Min Order ₹" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-violet-700 text-white text-xs font-bold hover:bg-violet-800">
              Publish Coupon
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {coupons.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No coupons created yet.</p>
            ) : (
              coupons.map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-mono font-bold text-violet-700">{c.code}</p>
                    <p className="font-semibold text-slate-900">{c.title}</p>
                    <p className="text-slate-500">
                      {c.discountType === 'PERCENT' ? `${c.discountValue}% off` : `₹${c.discountValue} off`} • Min ₹{c.minOrderAmount} • {c.scope}
                    </p>
                  </div>
                  <button type="button" onClick={() => handleDeleteCoupon(c.id)} className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : tab === 'catalogImages' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateCatalogImage} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 h-fit">
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-emerald-700" /> Add Approved Catalogue Image
            </h3>
            <input required value={catImgTitle} onChange={(e) => setCatImgTitle(e.target.value)} placeholder="Title" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs" />
            <input required value={catImgCategory} onChange={(e) => setCatImgCategory(e.target.value)} placeholder="Category" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs" />
            <input required type="url" value={catImgUrl} onChange={(e) => setCatImgUrl(e.target.value)} placeholder="https://... image URL" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs" />
            <input value={catImgLicense} onChange={(e) => setCatImgLicense(e.target.value)} placeholder="License / Source" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold">
              Add to Library
            </button>
          </form>

          <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4">
            {catalogImages.map((img) => (
              <div key={img.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className="aspect-square bg-slate-50 flex items-center justify-center p-2">
                  <img src={resolveMediaUrl(img.imageUrl, { width: 240 }) || ''} alt={img.title} loading="lazy" decoding="async" className="w-full h-full object-contain" />
                </div>
                <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{img.title}</p>
                    <p className="text-[10px] text-slate-500 truncate">{img.category}</p>
                  </div>
                  <button type="button" onClick={() => handleDeleteCatalogImage(img.id)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {!overview?.recentActivity.length ? (
            <p className="p-8 text-center text-xs text-slate-500">No approval or moderation audit records yet.</p>
          ) : (
            overview.recentActivity.map((log) => (
              <div key={log.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 font-bold text-[10px] mr-2">
                    {log.action}
                  </span>
                  <span className="font-semibold text-slate-900">{log.entity}</span>
                  <span className="text-slate-500 ml-1">by {log.actorName}</span>
                </div>
                <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
export default FounderModeration;
