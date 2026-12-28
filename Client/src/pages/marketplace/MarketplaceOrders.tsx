import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Package, ArrowRight, Store, RotateCcw, Lock, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth, User as AuthUser } from '../../context/AuthContext.js';
import { useCart } from '../../context/CartContext.js';
import { useToast } from '../../context/ToastContext.js';
import { useLanguage } from '../../context/LanguageContext.js';

const STATUS_BADGE: Record<string, string> = {
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  ACCEPTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PREPARING: 'bg-blue-50 text-blue-700 border-blue-200',
  READY: 'bg-teal-50 text-teal-700 border-teal-200',
  OUT_FOR_DELIVERY: 'bg-purple-50 text-purple-700 border-purple-200',
  DELIVERED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const MarketplaceOrders: React.FC = () => {
  const { user, setAuthSession } = useAuth();
  const { refreshCart } = useCart();
  const { showToast } = useToast();
  const { t, tStatus, tPaymentMethod } = useLanguage();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[]>([]);
  const [sessionRestricted, setSessionRestricted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);

  const loadOrders = () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<{ orders: any[]; sessionRestricted?: boolean }>('/marketplace/orders')
      .then((res) => {
        setOrders(res.orders || []);
        setSessionRestricted(Boolean(res.sessionRestricted));
      })
      .finally(() => setLoading(false));
  };

  const handleReorder = async (e: React.MouseEvent, orderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (reorderingId) return;
    setReorderingId(orderId);
    try {
      const res = await apiRequest<{ addedCount: number; skippedItems: string[]; shopName: string }>(
        `/marketplace/orders/${orderId}/reorder`,
        { method: 'POST' }
      );
      await refreshCart();
      if (res.skippedItems?.length > 0) {
        showToast(
          `Added ${res.addedCount} item(s) to cart (${res.skippedItems.length} currently out of stock).`,
          'info'
        );
      } else {
        showToast(`Items from ${res.shopName} added to your cart!`, 'success');
      }
      navigate('/marketplace/cart');
    } catch (err: any) {
      showToast(err.message || 'Could not reorder items', 'error');
    } finally {
      setReorderingId(null);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [user]);

  // Real-time customer order status updates without page refresh
  useEffect(() => {
    const onCustomerOrderUpdated = (e: Event) => {
      const payload = (e as CustomEvent).detail;
      if (!payload?.orderId) return;
      setOrders((prev) => {
        if (!prev.some((o) => o.id === payload.orderId)) {
          loadOrders();
          return prev;
        }
        return prev.map((o) =>
          o.id === payload.orderId
            ? {
                ...o,
                status: payload.status || o.status,
                paymentStatus: payload.paymentStatus || o.paymentStatus,
                cancellationReason: payload.cancellationReason ?? o.cancellationReason,
                updatedAt: payload.updatedAt || o.updatedAt,
              }
            : o
        );
      });
    };
    window.addEventListener('dukaanos:customer-order-updated', onCustomerOrderUpdated);
    return () => window.removeEventListener('dukaanos:customer-order-updated', onCustomerOrderUpdated);
  }, [user]);

  const handleUnlockWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyingPin || !/^\d{4,6}$/.test(pinInput.trim())) return;
    setVerifyingPin(true);
    try {
      const endpoint = user?.hasSecurityPin ? '/customer-auth/verify-pin' : '/customer-auth/set-pin';
      const res = await apiRequest<{ user: AuthUser; token: string; shops?: any[] }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      setAuthSession({ user: res.user, token: res.token, shops: res.shops || [] });
      setPinInput('');
      showToast('Account verified! Full order history unlocked.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Verification failed', 'error');
    } finally {
      setVerifyingPin(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="saas-card p-8 space-y-3">
          <h2 className="text-xl font-extrabold">{t('customer.signInOrders')}</h2>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link to="/login?role=customer" className="inline-block px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">
              {t('customer.continueWithMobile')}
            </Link>
            <Link to="/register" className="inline-block px-5 py-2.5 rounded-xl border border-[#E6E8F2] dark:border-slate-700 text-xs font-bold hover:border-emerald-400">
              {t('customer.openDukaanFree')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight">{t('customer.myOrdersTitle')}</h1>
        <p className="text-xs text-slate-500">{t('customer.myOrdersSubtitle')}</p>
      </div>

      {sessionRestricted && (
        <div className="saas-card p-4 sm:p-5 border-l-4 border-l-amber-500 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
              <Lock className="w-4 h-4" />
              {user?.hasSecurityPin
                ? 'Past Order History Protected'
                : 'Privacy Protection Active (Mobile-Only Session)'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {user?.hasSecurityPin
                ? 'Orders placed in your current session appear below. Enter your 4–6 digit Security PIN to view your previous order history.'
                : 'Orders placed in this shopping session appear below. Previous orders from other sessions require verification.'}
            </p>
          </div>
          <form onSubmit={handleUnlockWithPin} className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full md:w-auto shrink-0">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={user?.hasSecurityPin ? 'Enter 4-6 digit PIN' : 'Set 4-6 digit PIN'}
              className="saas-input text-xs flex-1 min-w-0 sm:w-40 font-mono"
            />
            <button
              type="submit"
              disabled={verifyingPin || !/^\d{4,6}$/.test(pinInput.trim())}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{verifyingPin ? 'Checking...' : user?.hasSecurityPin ? 'Unlock' : 'Set PIN'}</span>
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="saas-card p-12 text-center space-y-3">
          <Package className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold">{t('customer.noOrdersTitle')}</h3>
          <p className="text-xs text-slate-500">{t('customer.noOrdersSubtitle')}</p>
          <Link to="/marketplace/shops" className="inline-block px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">
            {t('customer.exploreMarketplace')}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              to={`/marketplace/orders/${order.id}`}
              className="saas-card-interactive p-4 sm:p-5 block space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Store className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-sm">{order.shopName}</span>
                  <span className="font-mono text-xs text-slate-500">#{order.orderNumber}</span>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGE[order.status] || 'bg-slate-100'}`}>
                  {tStatus(order.status)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>
                  {order.items.length} • {tStatus(order.fulfillmentType)} • {tPaymentMethod(order.paymentMethod)} ({tStatus(order.paymentStatus)})
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={(e) => handleReorder(e, order.id)}
                    disabled={reorderingId === order.id}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 hover:bg-emerald-100 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{reorderingId === order.id ? t('customer.adding') : t('customer.reorder')}</span>
                  </button>
                  <span className="font-mono font-extrabold text-base text-[#1A1F36] dark:text-white">
                    ₹{order.totalAmount.toFixed(2)}
                  </span>
                  <span className="text-emerald-700 font-bold inline-flex items-center gap-1">
                    {t('customer.track')} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
