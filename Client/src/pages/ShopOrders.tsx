import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShoppingBag,
  Tag,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Truck,
  Package,
  MessageCircle,
  Search,
  Printer,
  Volume2,
  VolumeX,
  Bell,
  Clock,
  Eye,
  X,
  MapPin,
  Phone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from '../context/ToastContext.js';
import { useNotifications } from '../context/NotificationContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';
import { resolveMediaUrl } from '../utils/imageUtils.js';

const ORDER_TABS = [
  { key: 'NEW,PENDING', labelKey: 'shopkeeper.ordersPage.tabNew', countKey: 'NEW_COMBINED' },
  { key: 'ACCEPTED', labelKey: 'shopkeeper.ordersPage.tabAccepted', countKey: 'ACCEPTED' },
  { key: 'PREPARING', labelKey: 'shopkeeper.ordersPage.tabPreparing', countKey: 'PREPARING' },
  { key: 'READY', labelKey: 'shopkeeper.ordersPage.tabReady', countKey: 'READY' },
  { key: 'OUT_FOR_DELIVERY', labelKey: 'shopkeeper.ordersPage.tabOutForDelivery', countKey: 'OUT_FOR_DELIVERY' },
  { key: 'DELIVERED', labelKey: 'shopkeeper.ordersPage.tabDelivered', countKey: 'DELIVERED' },
  { key: 'CANCELLED,REJECTED', labelKey: 'shopkeeper.ordersPage.tabCancelledRejected', countKey: 'CANCELLED_REJECTED' },
  { key: 'ALL', labelKey: 'common.all', countKey: '' },
];

const STATUS_PILL_STYLE: Record<string, string> = {
  NEW: 'bg-amber-100 text-amber-800 border-amber-200',
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  PAYMENT_PENDING: 'bg-orange-100 text-orange-800 border-orange-200',
  PAYMENT_FAILED: 'bg-rose-100 text-rose-800 border-rose-200',
  ACCEPTED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PREPARING: 'bg-blue-100 text-blue-800 border-blue-200',
  READY: 'bg-teal-100 text-teal-800 border-teal-200',
  OUT_FOR_DELIVERY: 'bg-purple-100 text-purple-800 border-purple-200',
  DELIVERED: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
};

export const ShopOrders: React.FC = () => {
  const { activeShop } = useAuth();
  const { showToast } = useToast();
  const { t, tStatus, tPaymentMethod } = useLanguage();
  const {
    notifications,
    connected,
    soundPrefs,
    audioReady,
    pushPermission,
    enableSound,
    updateSoundPrefs,
    requestPushPermission,
    refreshPendingOrders,
  } = useNotifications();
  const [searchParams, setSearchParams] = useSearchParams();
  const highlightedOrderId = searchParams.get('orderId');
  const lastSeenNotifIdRef = useRef<string | null>(null);

  const [tab, setTab] = useState<'orders' | 'coupons' | 'refunds'>('orders');
  const [statusFilter, setStatusFilter] = useState('NEW,PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [countsByStatus, setCountsByStatus] = useState<Record<string, number>>({});
  const [coupons, setCoupons] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerOrder, setDrawerOrder] = useState<any | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // New Coupon state
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FLAT'>('PERCENT');
  const [discountValue, setDiscountValue] = useState(10);
  const [minOrderAmount, setMinOrderAmount] = useState(100);

  const loadAll = useCallback(async (opts?: { silent?: boolean }) => {
    if (!activeShop) return;
    if (!opts?.silent) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      params.set('limit', '50');
      const qs = params.toString() ? `?${params.toString()}` : '';
      const [ordRes, coupRes, refRes] = await Promise.all([
        apiRequest<{ items: any[]; countsByStatus?: Record<string, number> }>(`/shops/${activeShop.id}/orders${qs}`),
        apiRequest<{ coupons: any[] }>(`/shops/${activeShop.id}/coupons`),
        apiRequest<{ refunds: any[] }>(`/shops/${activeShop.id}/refunds`),
      ]);
      setOrders(ordRes.items || []);
      setCountsByStatus(ordRes.countsByStatus || {});
      setCoupons(coupRes.coupons || []);
      setRefunds(refRes.refunds || []);
      setDrawerOrder((prev: any) => {
        if (!prev) return null;
        return (ordRes.items || []).find((o: any) => o.id === prev.id) || prev;
      });
    } catch (err: any) {
      if (!opts?.silent) showToast(err.message || 'Failed to load shop marketplace data', 'error');
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [activeShop, statusFilter, searchQuery, dateFrom, dateTo, showToast]);

  useEffect(() => {
    loadAll();
  }, [activeShop, statusFilter, dateFrom, dateTo]);

  // Open specific order drawer when deep-linked from alert/notification (?orderId=...)
  useEffect(() => {
    if (!highlightedOrderId || !activeShop) return;
    const match = orders.find((o) => o.id === highlightedOrderId);
    if (match) {
      setDrawerOrder(match);
      const el = document.getElementById(`order-${highlightedOrderId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    apiRequest<{ order: any }>(`/shops/${activeShop.id}/orders/${highlightedOrderId}`)
      .then((res) => {
        if (res.order) {
          setDrawerOrder(res.order);
        }
      })
      .catch(() => {});
  }, [highlightedOrderId, activeShop, orders]);

  // Real-time Socket.IO event listeners (via NotificationContext — zero duplicate sockets)
  useEffect(() => {
    const onOrderEvent = () => {
      loadAll({ silent: true });
    };
    window.addEventListener('dukaanos:order-created', onOrderEvent);
    window.addEventListener('dukaanos:order-updated', onOrderEvent);
    return () => {
      window.removeEventListener('dukaanos:order-created', onOrderEvent);
      window.removeEventListener('dukaanos:order-updated', onOrderEvent);
    };
  }, [loadAll]);

  // Also refresh on real-time ORDER/REFUND/PAYMENT notification
  useEffect(() => {
    const latest = notifications[0];
    if (!latest || latest.id === lastSeenNotifIdRef.current) return;
    lastSeenNotifIdRef.current = latest.id;
    if (latest.type === 'ORDER' || latest.type === 'REFUND' || latest.type === 'PAYMENT') {
      loadAll({ silent: true });
    }
  }, [notifications, loadAll]);

  const handleToggleSound = async () => {
    if (!soundPrefs.enabled) {
      await enableSound();
      updateSoundPrefs({ enabled: true });
    } else {
      updateSoundPrefs({ enabled: false });
    }
  };

  const handleStatusUpdate = async (orderId: string, status: string, note?: string) => {
    if (!activeShop || updatingOrderId) return;
    setUpdatingOrderId(orderId);
    try {
      const res = await apiRequest<{ order: any }>(`/shops/${activeShop.id}/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...(note ? { note } : {}) }),
      });
      showToast(`Order marked ${tStatus(status)}`, 'success');
      if (drawerOrder?.id === orderId && res.order) {
        setDrawerOrder(res.order);
      }
      refreshPendingOrders();
      loadAll({ silent: true });
    } catch (err: any) {
      showToast(err.message || 'Could not update order status', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleRejectWithReason = async (orderId: string, orderNumber: string) => {
    const reason = window.prompt(`Reason for rejecting order #${orderNumber} (optional):`, 'Item out of stock');
    if (reason === null) return;
    await handleStatusUpdate(orderId, 'REJECTED', reason.trim() || 'Rejected by store');
  };

  const handlePrintOrder = (ord: any) => {
    const win = window.open('', '_blank', 'width=420,height=680');
    if (!win) {
      showToast('Please allow popups to print receipts', 'info');
      return;
    }
    const esc = (v: unknown) => String(v ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rows = (ord.items || [])
      .map((it: any) => {
        const variant = [it.size, it.colour].filter(Boolean).join(', ');
        return `<tr><td style="padding:5px 0;">${it.quantity}× ${esc(it.productName)}${variant ? ` <span style="color:#64748b;font-size:11px;">(${esc(variant)})</span>` : ''}</td><td style="text-align:right;padding:5px 0;font-family:monospace;">₹${Number(it.lineTotal || 0).toFixed(2)}</td></tr>`;
      })
      .join('');
    const addr = ord.deliveryAddress
      ? [ord.deliveryAddress.line1, ord.deliveryAddress.locality, ord.deliveryAddress.city, ord.deliveryAddress.pincode]
          .filter(Boolean)
          .join(', ')
      : '';
    win.document.write(`
      <html><head><title>Order #${esc(ord.orderNumber)}</title>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&display=swap" rel="stylesheet"/>
      </head>
      <body style="font-family:'Noto Sans Devanagari',system-ui,sans-serif;padding:18px;color:#0f172a;font-size:13px;">
        <h2 style="margin:0 0 4px;">${esc(activeShop?.name || 'DukaanOS Store')}</h2>
        <p style="margin:0 0 10px;color:#475569;font-size:12px;">Order #${esc(ord.orderNumber)} • ${esc(new Date(ord.createdAt).toLocaleString())}</p>
        <p style="margin:0 0 4px;"><strong>Customer:</strong> ${esc(ord.customerName)} (${esc(ord.customerPhone)})</p>
        ${addr ? `<p style="margin:0 0 8px;color:#475569;font-size:12px;"><strong>Address:</strong> ${esc(addr)}</p>` : ''}
        <hr style="border:none;border-top:1px dashed #cbd5e1;margin:10px 0;" />
        <table style="width:100%;border-collapse:collapse;">${rows}</table>
        <hr style="border:none;border-top:1px dashed #cbd5e1;margin:10px 0;" />
        <div style="font-size:12px;color:#334155;">
          <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>₹${Number(ord.subtotal || 0).toFixed(2)}</span></div>
          ${ord.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;color:#047857;"><span>Discount</span><span>-₹${Number(ord.discountAmount).toFixed(2)}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between;"><span>Delivery Fee</span><span>₹${Number(ord.deliveryFee || 0).toFixed(2)}</span></div>
        </div>
        <p style="display:flex;justify-content:space-between;font-weight:800;font-size:15px;margin:8px 0 4px;"><span>Total</span><span>₹${Number(ord.totalAmount || 0).toFixed(2)}</span></p>
        <p style="color:#475569;font-size:12px;margin:0;">Payment: ${esc(ord.paymentMethod)} (${esc(ord.paymentStatus)}) • ${esc(ord.fulfillmentType)}</p>
        <script>window.onload=function(){window.print();}</script>
      </body></html>
    `);
    win.document.close();
  };

  const totalCountAll = useMemo(() => {
    return Object.entries(countsByStatus)
      .filter(([k]) => !['NEW_COMBINED', 'CANCELLED_REJECTED'].includes(k))
      .reduce((acc, [, v]) => acc + (Number(v) || 0), 0);
  }, [countsByStatus]);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop) return;
    try {
      await apiRequest(`/shops/${activeShop.id}/coupons`, {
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
      showToast('Store coupon created!', 'success');
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Failed to create coupon', 'error');
    }
  };

  const handleDeleteCoupon = async (couponId: string) => {
    if (!activeShop) return;
    try {
      await apiRequest(`/shops/${activeShop.id}/coupons/${couponId}`, { method: 'DELETE' });
      showToast('Coupon removed', 'success');
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete coupon', 'error');
    }
  };

  const handleRefundAction = async (refundId: string, status: 'APPROVED' | 'REJECTED' | 'PROCESSED') => {
    if (!activeShop) return;
    try {
      await apiRequest(`/shops/${activeShop.id}/refunds/${refundId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Refund marked ${status.toLowerCase()}`, 'success');
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Failed to update refund', 'error');
    }
  };

  const renderOrderActions = (ord: any) => (
    <>
      {['PENDING', 'NEW', 'PAYMENT_PENDING'].includes(ord.status) && (
        <>
          <button
            type="button"
            disabled={updatingOrderId === ord.id}
            onClick={() => handleStatusUpdate(ord.id, 'ACCEPTED')}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> {t('shopkeeper.acceptOrder')}
          </button>
          <button
            type="button"
            disabled={updatingOrderId === ord.id}
            onClick={() => handleRejectWithReason(ord.id, ord.orderNumber)}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5"
          >
            <XCircle className="w-3.5 h-3.5" /> {t('shopkeeper.rejectOrder')}
          </button>
        </>
      )}
      {ord.status === 'ACCEPTED' && (
        <>
          <button
            type="button"
            disabled={updatingOrderId === ord.id}
            onClick={() => handleStatusUpdate(ord.id, 'PREPARING')}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold"
          >
            {t('shopkeeper.markPreparing')}
          </button>
          <button
            type="button"
            disabled={updatingOrderId === ord.id}
            onClick={() => handleStatusUpdate(ord.id, 'READY')}
            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold"
          >
            {t('shopkeeper.markReady')}
          </button>
          <button
            type="button"
            disabled={updatingOrderId === ord.id}
            onClick={() => handleRejectWithReason(ord.id, ord.orderNumber)}
            className="px-3 py-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold"
          >
            {t('shopkeeper.rejectOrder')}
          </button>
        </>
      )}
      {ord.status === 'PREPARING' && (
        <button
          type="button"
          disabled={updatingOrderId === ord.id}
          onClick={() => handleStatusUpdate(ord.id, 'READY')}
          className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold"
        >
          {t('shopkeeper.markReady')}
        </button>
      )}
      {ord.status === 'READY' && ord.fulfillmentType === 'DELIVERY' && (
        <button
          type="button"
          disabled={updatingOrderId === ord.id}
          onClick={() => handleStatusUpdate(ord.id, 'OUT_FOR_DELIVERY')}
          className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Truck className="w-3.5 h-3.5" /> {t('shopkeeper.outForDelivery')}
        </button>
      )}
      {(ord.status === 'OUT_FOR_DELIVERY' || (ord.status === 'READY' && ord.fulfillmentType === 'PICKUP')) && (
        <button
          type="button"
          disabled={updatingOrderId === ord.id}
          onClick={() => handleStatusUpdate(ord.id, 'DELIVERED')}
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> {t('shopkeeper.markDelivered')}
        </button>
      )}
    </>
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header + Live Status & Sound Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {t('shopkeeper.ordersPage.title')}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                connected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {connected
                ? t('shopkeeper.ordersPage.liveActive')
                : t('shopkeeper.ordersPage.reconnecting')}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{t('shopkeeper.ordersPage.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!audioReady && soundPrefs.enabled && (
            <button
              type="button"
              onClick={() => enableSound()}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Volume2 className="w-3.5 h-3.5" /> {t('shopkeeper.ordersPage.enableSound')}
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleSound}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
              soundPrefs.enabled
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {soundPrefs.enabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundPrefs.enabled
              ? t('shopkeeper.ordersPage.soundEnabled')
              : t('shopkeeper.ordersPage.soundMuted')}
          </button>
          {pushPermission === 'default' && (
            <button
              type="button"
              onClick={() => requestPushPermission()}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 hover:border-emerald-300"
            >
              <Bell className="w-3.5 h-3.5 text-emerald-600" /> {t('shopkeeper.ordersPage.browserAlerts')}
            </button>
          )}

          <div className="flex gap-1.5">
            <button
              onClick={() => setTab('orders')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                tab === 'orders' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" /> {t('shopkeeper.ordersPage.tabOrders')} ({totalCountAll})
            </button>
            <button
              onClick={() => setTab('coupons')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                tab === 'coupons' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <Tag className="w-3.5 h-3.5" /> {t('shopkeeper.ordersPage.tabCoupons')} ({coupons.length})
            </button>
            <button
              onClick={() => setTab('refunds')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                tab === 'refunds' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" /> {t('shopkeeper.ordersPage.tabRefunds')} ({refunds.length})
            </button>
          </div>
        </div>
      </div>

      {tab === 'orders' && (
        <div className="space-y-4">
          {/* Workflow Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {ORDER_TABS.map((ot) => {
              const count = ot.countKey ? countsByStatus[ot.countKey] || 0 : totalCountAll;
              const isSelected = statusFilter === ot.key;
              return (
                <button
                  key={ot.key}
                  type="button"
                  onClick={() => setStatusFilter(ot.key)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-all ${
                    isSelected
                      ? 'bg-[#064E3B] text-white border-[#064E3B] shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                  }`}
                >
                  <span>{t(ot.labelKey)}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : ot.key === 'NEW,PENDING' && count > 0
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Date Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadAll();
              }}
              className="flex flex-1 items-center gap-2 min-w-0"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('shopkeeper.ordersPage.searchPlaceholder')}
                  className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
              >
                {t('common.search')}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 text-slate-500">
                <span>{t('shopkeeper.ordersPage.dateFrom')}</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 text-slate-500">
                <span>{t('shopkeeper.ordersPage.dateTo')}</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
              </label>
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-rose-600 bg-rose-50 font-bold"
                >
                  {t('shopkeeper.ordersPage.clearDates')}
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="saas-card p-10 text-center space-y-2">
              <Package className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-bold text-sm">{t('shopkeeper.ordersPage.noOrdersTitle')}</p>
              <p className="text-xs text-slate-500">{t('shopkeeper.ordersPage.noOrdersHint')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  id={`order-${ord.id}`}
                  className={`saas-card p-4 sm:p-5 space-y-4 transition-all ${
                    highlightedOrderId === ord.id ? 'ring-2 ring-emerald-500 border-emerald-400 shadow-lg' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-sm">#{ord.orderNumber}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                            STATUS_PILL_STYLE[ord.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {tStatus(ord.status)}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {tStatus(ord.fulfillmentType)} • {tPaymentMethod(ord.paymentMethod)} ({tStatus(ord.paymentStatus)})
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
                        <strong>{ord.customerName}</strong>
                        {ord.customerPhone ? ` (${ord.customerPhone})` : ''}
                        {' • '}
                        {new Date(ord.createdAt).toLocaleString()}
                      </p>
                      {ord.deliveryAddress && (
                        <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>
                            {[ord.deliveryAddress.line1, ord.deliveryAddress.locality, ord.deliveryAddress.city, ord.deliveryAddress.pincode]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-extrabold text-lg">₹{Number(ord.totalAmount || 0).toFixed(2)}</p>
                      <p className="text-[11px] text-emerald-600 font-semibold">
                        {t('shopkeeper.ordersPage.yourPayout')}: ₹{Number(ord.netShopPayout || 0).toFixed(2)} ({t('shopkeeper.ordersPage.platformFeeLabel')}: ₹{Number(ord.commissionAmount || 0).toFixed(2)})
                      </p>
                    </div>
                  </div>

                  {/* Items with product photos & variants */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl">
                    {(ord.items || []).map((it: any, idx: number) => {
                      const imgSrc = resolveMediaUrl(it.imageUrl);
                      return (
                        <div key={`${it.productId}-${it.variantId || idx}`} className="flex items-center gap-2.5 text-xs">
                          <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
                            {imgSrc ? (
                              <img src={imgSrc} alt={it.productName} loading="lazy" decoding="async" className="w-full h-full object-contain p-0.5" />
                            ) : (
                              <Package className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                              {it.quantity}× {it.productName}
                            </p>
                            {(it.size || it.colour) && (
                              <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                                {[it.size, it.colour].filter(Boolean).join(' • ')}
                              </p>
                            )}
                          </div>
                          <span className="font-mono font-bold shrink-0">₹{Number(it.lineTotal || 0).toFixed(2)}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {renderOrderActions(ord)}
                    <button
                      type="button"
                      onClick={() => setDrawerOrder(ord)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" /> {t('shopkeeper.ordersPage.viewDetails')}
                    </button>
                    {ord.customerPhone && (
                      <a
                        href={`https://wa.me/91${String(ord.customerPhone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
                          `Hello ${ord.customerName || 'Customer'}, update for your order #${ord.orderNumber} (₹${Number(ord.totalAmount || 0).toFixed(2)}) from ${activeShop?.name || 'our store'}: status is currently ${tStatus(ord.status)}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> {t('shopkeeper.ordersPage.whatsappCustomer')}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handlePrintOrder(ord)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> {t('shopkeeper.ordersPage.printReceipt')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Slide-Over Order Details Drawer */}
      {drawerOrder && (
        <div
          className="fixed inset-0 z-[75] flex justify-end bg-slate-950/60 backdrop-blur-xs"
          onClick={() => {
            setDrawerOrder(null);
            if (highlightedOrderId) {
              searchParams.delete('orderId');
              setSearchParams(searchParams, { replace: true });
            }
          }}
        >
          <div
            className="w-full max-w-md h-[100dvh] bg-white dark:bg-slate-900 shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">{t('shopkeeper.ordersPage.detailsTitle')}</h3>
                <p className="text-xs font-mono text-slate-500">#{drawerOrder.orderNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOrder(null)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              <div className="flex items-center justify-between">
                <span
                  className={`px-3 py-1 rounded-full border text-xs font-bold ${
                    STATUS_PILL_STYLE[drawerOrder.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {tStatus(drawerOrder.status)}
                </span>
                <span className="font-semibold text-slate-500">
                  {tStatus(drawerOrder.fulfillmentType)}
                </span>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-1.5">
                <p className="font-bold text-sm">{drawerOrder.customerName}</p>
                {drawerOrder.customerPhone && (
                  <a href={`tel:${drawerOrder.customerPhone}`} className="inline-flex items-center gap-1.5 text-emerald-700 font-mono font-bold">
                    <Phone className="w-3.5 h-3.5" /> {drawerOrder.customerPhone}
                  </a>
                )}
                {drawerOrder.deliveryAddress && (
                  <p className="text-slate-600 dark:text-slate-300">
                    {[drawerOrder.deliveryAddress.line1, drawerOrder.deliveryAddress.locality, drawerOrder.deliveryAddress.city, drawerOrder.deliveryAddress.state, drawerOrder.deliveryAddress.pincode]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                {(drawerOrder.items || []).map((it: any, idx: number) => {
                  const imgSrc = resolveMediaUrl(it.imageUrl);
                  return (
                    <div key={`${it.productId}-${it.variantId || idx}`} className="flex items-center gap-3 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
                      <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                        {imgSrc ? (
                          <img src={imgSrc} alt={it.productName} loading="lazy" decoding="async" className="w-full h-full object-contain p-0.5" />
                        ) : (
                          <Package className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold truncate">{it.productName}</p>
                        <p className="text-slate-500">
                          {it.quantity} × ₹{Number(it.unitPrice || 0).toFixed(2)}
                          {it.size ? ` • ${it.size}` : ''}
                          {it.colour ? ` • ${it.colour}` : ''}
                        </p>
                      </div>
                      <span className="font-mono font-bold">₹{Number(it.lineTotal || 0).toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800 p-3.5 space-y-1.5">
                <div className="flex justify-between"><span>{t('shopkeeper.ordersAlert.itemTotal')}</span><span className="font-mono">₹{Number(drawerOrder.subtotal || 0).toFixed(2)}</span></div>
                {drawerOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700"><span>{t('shopkeeper.ordersAlert.discount')}</span><span className="font-mono">-₹{Number(drawerOrder.discountAmount).toFixed(2)}</span></div>
                )}
                <div className="flex justify-between"><span>{t('shopkeeper.ordersAlert.deliveryFee')}</span><span className="font-mono">₹{Number(drawerOrder.deliveryFee || 0).toFixed(2)}</span></div>
                <div className="flex justify-between text-sm font-extrabold pt-2 border-t border-emerald-200 dark:border-emerald-800">
                  <span>{t('shopkeeper.ordersAlert.finalAmount')}</span>
                  <span className="font-mono text-emerald-700">₹{Number(drawerOrder.totalAmount || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[11px] pt-1">
                  <span>{t('shopkeeper.ordersAlert.payment')}</span>
                  <span className="font-bold">{tPaymentMethod(drawerOrder.paymentMethod)} • {tStatus(drawerOrder.paymentStatus)}</span>
                </div>
              </div>

              {/* Status Timeline */}
              <div className="space-y-2.5">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  {t('shopkeeper.ordersPage.statusTimeline')}
                </h4>
                <div className="space-y-2.5 border-l-2 border-emerald-200 dark:border-emerald-800 pl-3.5">
                  {(drawerOrder.statusHistory || []).map((ev: any, idx: number) => (
                    <div key={idx} className="relative">
                      <Clock className="w-3.5 h-3.5 text-emerald-600 absolute -left-[22px] top-0.5 bg-white dark:bg-slate-900" />
                      <p className="font-bold">{tStatus(ev.status)}</p>
                      {ev.note && <p className="text-slate-500">{ev.note}</p>}
                      <p className="text-[10px] text-slate-400">{new Date(ev.timestamp || ev.updatedAt).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
              {renderOrderActions(drawerOrder)}
              <button
                type="button"
                onClick={() => handlePrintOrder(drawerOrder)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> {t('shopkeeper.ordersPage.printReceipt')}
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateCoupon} className="saas-card p-5 space-y-3 h-fit">
            <h2 className="font-bold text-base flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#625BF6]" /> Create Store Coupon
            </h2>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Code (e.g. SAVE10)"
              className="saas-input w-full text-xs font-mono uppercase"
            />
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Offer title (e.g. 10% off weekend special)"
              className="saas-input w-full text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as any)}
                className="saas-input text-xs"
              >
                <option value="PERCENT">Percent (%)</option>
                <option value="FLAT">Flat (₹)</option>
              </select>
              <input
                type="number"
                min={1}
                value={discountValue}
                onChange={(e) => setDiscountValue(Number(e.target.value))}
                placeholder="Value"
                className="saas-input text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold block mb-1">Minimum Order Amount (₹)</label>
              <input
                type="number"
                min={0}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                className="saas-input w-full text-xs"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#625BF6] text-white text-xs font-bold">
              Create Coupon
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {coupons.length === 0 ? (
              <div className="saas-card p-8 text-center text-xs text-slate-500">No store coupons created yet.</div>
            ) : (
              coupons.map((c) => (
                <div key={c.id} className="saas-card p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#625BF6]">{c.code}</span>
                      <span className="text-xs font-bold">
                        {c.discountType === 'PERCENT' ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{c.title} • Min ₹{c.minOrderAmount} • Used {c.usedCount} times</p>
                  </div>
                  <button onClick={() => handleDeleteCoupon(c.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'refunds' && (
        <div className="space-y-3">
          {refunds.length === 0 ? (
            <div className="saas-card p-8 text-center text-xs text-slate-500">No customer refund requests for your store.</div>
          ) : (
            refunds.map((r) => (
              <div key={r.id} className="saas-card p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <p className="font-bold">
                    Order #{r.orderNumber} — ₹{r.amount.toFixed(2)} ({r.status})
                  </p>
                  <p className="text-slate-500">Customer: {r.customerName} • Reason: {r.reason}</p>
                </div>
                {r.status === 'REQUESTED' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRefundAction(r.id, 'APPROVED')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleRefundAction(r.id, 'REJECTED')}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
