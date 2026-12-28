import React, { useEffect, useState } from 'react';
import {
  Tag,
  Plus,
  Trash2,
  RefreshCw,
  AlertCircle,
  Calendar,
  Percent,
  IndianRupee,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useToast } from '../context/ToastContext.js';
import { Badge, Button, Card, EmptyState } from '../components/ui/index.js';
import { formatCurrency } from '../utils/format.js';

interface ShopCoupon {
  id: string;
  _id?: string;
  code: string;
  title: string;
  description?: string | null;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

export const Offers: React.FC = () => {
  const { activeShop, activeRole } = useAuth();
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';
  const canManage = activeRole === 'OWNER' || activeRole === 'MANAGER';

  const [coupons, setCoupons] = useState<ShopCoupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FLAT'>('PERCENT');
  const [discountValue, setDiscountValue] = useState('');
  const [minOrderAmount, setMinOrderAmount] = useState('0');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  const loadCoupons = async () => {
    if (!activeShop?.id) return;
    try {
      setLoading(true);
      setError(null);
      const res = await apiRequest<{ coupons: ShopCoupon[] }>(`/shops/${activeShop.id}/coupons`);
      setCoupons(res.coupons || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load offers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoupons();
  }, [activeShop?.id]);

  const resetForm = () => {
    setCode('');
    setTitle('');
    setDescription('');
    setDiscountType('PERCENT');
    setDiscountValue('');
    setMinOrderAmount('0');
    setMaxDiscountAmount('');
    setUsageLimit('');
    setExpiresAt('');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop?.id || saving) return;

    const val = Number(discountValue);
    if (!code.trim() || code.trim().length < 2) {
      showToast('Coupon code must be at least 2 characters', 'error');
      return;
    }
    if (!title.trim() || title.trim().length < 2) {
      showToast('Offer title is required', 'error');
      return;
    }
    if (!Number.isFinite(val) || val <= 0 || (discountType === 'PERCENT' && val > 100)) {
      showToast(
        discountType === 'PERCENT'
          ? 'Enter a valid percentage between 1 and 100'
          : 'Enter a valid discount amount > 0',
        'error'
      );
      return;
    }

    try {
      setSaving(true);
      await apiRequest(`/shops/${activeShop.id}/coupons`, {
        method: 'POST',
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          title: title.trim(),
          description: description.trim() || undefined,
          discountType,
          discountValue: val,
          minOrderAmount: Number(minOrderAmount) || 0,
          maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : undefined,
          usageLimit: usageLimit ? Number(usageLimit) : undefined,
          expiresAt: expiresAt || undefined,
        }),
      });
      showToast(isHi ? 'ऑफ़र कूपन बन गया!' : 'Offer coupon created!', 'success');
      resetForm();
      setShowForm(false);
      loadCoupons();
    } catch (err: any) {
      showToast(err?.message || 'Could not create coupon', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (couponId: string, couponCode: string) => {
    if (!activeShop?.id) return;
    if (!window.confirm(`Delete coupon "${couponCode}"?`)) return;
    try {
      await apiRequest(`/shops/${activeShop.id}/coupons/${couponId}`, { method: 'DELETE' });
      showToast(isHi ? 'कूपन हटाया गया' : 'Coupon deleted', 'success');
      loadCoupons();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete coupon', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Tag className="w-6 h-6 text-[#059669]" />
            <span>{isHi ? 'ऑफ़र और डिस्काउंट (Offers & Coupons)' : 'Offers & Discounts'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isHi
              ? 'अपने ऑनलाइन स्टोर के ग्राहकों के लिए कूपन कोड बनाएं और प्रबंधित करें'
              : 'Create and manage shop-specific discount coupons for marketplace customers'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={loadCoupons}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          {canManage && (
            <Button variant="primary" size="sm" onClick={() => setShowForm((v) => !v)}>
              <Plus className="w-4 h-4 mr-1.5" />
              <span>{isHi ? 'नया ऑफ़र बनाएं' : 'Create Offer'}</span>
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && canManage && (
        <Card className="p-5">
          <h2 className="text-sm font-extrabold text-slate-900 mb-4">
            {isHi ? 'नया कूपन जोड़ें' : 'New Discount Coupon'}
          </h2>
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Coupon Code *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. SAVE50"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase focus:outline-none focus:border-[#059669]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Offer Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Festive Discount"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:border-[#059669]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Discount Type</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-[#059669]"
              >
                <option value="PERCENT">Percentage (%)</option>
                <option value="FLAT">Flat Amount (₹)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Discount Value ({discountType === 'PERCENT' ? '%' : '₹'}) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                max={discountType === 'PERCENT' ? '100' : undefined}
                step="0.01"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Min Order Value (₹)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Discount Cap (₹, optional)</label>
              <input
                type="number"
                min="1"
                step="1"
                value={maxDiscountAmount}
                onChange={(e) => setMaxDiscountAmount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Usage Limit (optional)</label>
              <input
                type="number"
                min="1"
                step="1"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Expiry Date (optional)</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-[#059669]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Description (optional)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Valid on online orders"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:border-[#059669]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="secondary" size="sm" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={saving}>
                Save Coupon
              </Button>
            </div>
          </form>
        </Card>
      )}

      {coupons.length === 0 ? (
        <Card className="py-14">
          <EmptyState
            icon={<Tag className="w-10 h-10 text-slate-400" />}
            title={isHi ? 'अभी कोई ऑफ़र सक्रिय नहीं है' : 'No Offers Created Yet'}
            description={
              isHi
                ? 'ऑनलाइन ऑर्डर बढ़ाने के लिए अपना पहला डिस्काउंट कूपन बनाएं।'
                : 'Create your first coupon code to attract repeat marketplace buyers.'
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {coupons.map((c) => {
            const id = c.id || c._id || c.code;
            const expired = c.expiresAt ? new Date(c.expiresAt).getTime() < Date.now() : false;
            return (
              <Card key={id} className="p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-extrabold text-xs">
                      {c.discountType === 'PERCENT' ? <Percent className="w-3.5 h-3.5" /> : <IndianRupee className="w-3.5 h-3.5" />}
                      {c.code}
                    </div>
                    <Badge variant={expired ? 'danger' : c.isActive ? 'success' : 'neutral'} size="sm">
                      {expired ? 'EXPIRED' : c.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{c.title}</h3>
                    {c.description && <p className="text-xs text-slate-500 mt-0.5">{c.description}</p>}
                  </div>

                  <div className="text-xs text-slate-700 font-semibold">
                    {c.discountType === 'PERCENT'
                      ? `${c.discountValue}% OFF${c.maxDiscountAmount ? ` (up to ${formatCurrency(c.maxDiscountAmount)})` : ''}`
                      : `${formatCurrency(c.discountValue)} Flat OFF`}
                  </div>
                  <div className="text-[11px] text-slate-500 space-y-0.5">
                    <div>Min Order: {formatCurrency(c.minOrderAmount || 0)}</div>
                    <div>
                      Used: <strong>{c.usedCount || 0}</strong>
                      {c.usageLimit ? ` / ${c.usageLimit}` : ' (unlimited)'}
                    </div>
                    {c.expiresAt && (
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Expires: {new Date(c.expiresAt).toLocaleDateString('en-IN')}
                      </div>
                    )}
                  </div>
                </div>

                {canManage && (
                  <div className="pt-2 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDelete(id, c.code)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Offers;
