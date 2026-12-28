import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShoppingBag, RotateCcw, IndianRupee } from 'lucide-react';
import { founderApiRequest } from '../../services/founderApi.js';
import { useToast } from '../../context/ToastContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { useLanguage } from '../../context/LanguageContext.js';

export const FounderOrders: React.FC = () => {
  const { showToast } = useToast();
  const { t, tStatus, tPaymentMethod } = useLanguage();
  const { notifications } = useNotifications();
  const [searchParams] = useSearchParams();
  const highlightedOrderId = searchParams.get('orderId');
  const lastSeenNotifIdRef = useRef<string | null>(null);
  const [tab, setTab] = useState<'orders' | 'refunds'>('orders');
  const [orders, setOrders] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    totalGmv: 0,
    totalCommission: 0,
    totalIncoming: 0,
    pendingCount: 0,
    acceptedCount: 0,
    cancelledCount: 0,
    notificationFailedCount: 0,
  });
  const [shopActivity, setShopActivity] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordRes, refRes] = await Promise.all([
        founderApiRequest<{ items: any[]; summary: any; shopActivity?: any[] }>('/orders?limit=50'),
        founderApiRequest<{ items: any[] }>('/refunds'),
      ]);
      setOrders(ordRes.items || []);
      setSummary({
        totalGmv: ordRes.summary?.totalGmv || 0,
        totalCommission: ordRes.summary?.totalCommission || 0,
        totalIncoming: ordRes.summary?.totalIncoming || 0,
        pendingCount: ordRes.summary?.pendingCount || 0,
        acceptedCount: ordRes.summary?.acceptedCount || 0,
        cancelledCount: ordRes.summary?.cancelledCount || 0,
        notificationFailedCount: ordRes.summary?.notificationFailedCount || 0,
      });
      setShopActivity(ordRes.shopActivity || []);
      setRefunds(refRes.items || []);
    } catch (err: any) {
      showToast(err.message || 'Failed to load orders', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const onLiveOrder = () => loadData();
    window.addEventListener('dukaanos:order-created', onLiveOrder);
    window.addEventListener('dukaanos:order-updated', onLiveOrder);
    return () => {
      window.removeEventListener('dukaanos:order-created', onLiveOrder);
      window.removeEventListener('dukaanos:order-updated', onLiveOrder);
    };
  }, []);

  useEffect(() => {
    if (!highlightedOrderId || loading) return;
    const el = document.getElementById(`founder-order-${highlightedOrderId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlightedOrderId, loading, orders]);

  // Auto-refresh platform orders/refunds when a new real-time ORDER or REFUND alert arrives
  useEffect(() => {
    const latest = notifications[0];
    if (!latest || latest.id === lastSeenNotifIdRef.current) return;
    lastSeenNotifIdRef.current = latest.id;
    if (latest.type === 'ORDER' || latest.type === 'REFUND' || latest.type === 'PAYMENT') {
      loadData();
    }
  }, [notifications]);

  const handleResolveRefund = async (refundId: string, status: 'APPROVED' | 'REJECTED' | 'PROCESSED') => {
    try {
      await founderApiRequest(`/refunds/${refundId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Refund marked ${status.toLowerCase()}`, 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to update refund', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('admin.ordersTitle')}</h1>
          <p className="text-xs text-slate-500">{t('admin.ordersSubtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('orders')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'orders' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" /> {t('admin.tabOrders')} ({orders.length})
          </button>
          <button
            onClick={() => setTab('refunds')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'refunds' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" /> {t('admin.tabRefunds')} ({refunds.length})
          </button>
        </div>
      </div>

      {/* Live Order Monitoring KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] text-slate-500 font-semibold">{t('admin.totalIncomingOrders')}</p>
          <p className="text-xl font-mono font-bold text-slate-900 mt-1">{summary.totalIncoming}</p>
        </div>
        <div className="bg-white border border-amber-200 rounded-xl p-4">
          <p className="text-[11px] text-amber-700 font-semibold">{t('admin.pendingOrdersLabel')}</p>
          <p className="text-xl font-mono font-bold text-amber-700 mt-1">{summary.pendingCount}</p>
        </div>
        <div className="bg-white border border-emerald-200 rounded-xl p-4">
          <p className="text-[11px] text-emerald-700 font-semibold">{t('admin.acceptedOrdersLabel')}</p>
          <p className="text-xl font-mono font-bold text-emerald-700 mt-1">{summary.acceptedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] text-slate-500 font-semibold">{t('admin.cancelledOrdersLabel')}</p>
          <p className="text-xl font-mono font-bold text-slate-700 mt-1">{summary.cancelledCount}</p>
        </div>
        <div className={`border rounded-xl p-4 ${summary.notificationFailedCount > 0 ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-200'}`}>
          <p className={`text-[11px] font-semibold ${summary.notificationFailedCount > 0 ? 'text-rose-700' : 'text-slate-500'}`}>
            {t('admin.notifFailuresLabel')}
          </p>
          <p className={`text-xl font-mono font-bold mt-1 ${summary.notificationFailedCount > 0 ? 'text-rose-700' : 'text-slate-900'}`}>
            {summary.notificationFailedCount}
          </p>
        </div>
      </div>

      {/* Shop-Wise Order Activity */}
      {shopActivity.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-100">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">{t('admin.shopActivityTitle')}</h2>
          </div>
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="p-3">{t('admin.colStoreCustomer')}</th>
                <th className="p-3">{t('admin.colTotalOrders')}</th>
                <th className="p-3">{t('admin.colPending')}</th>
                <th className="p-3">{t('admin.colAccepted')}</th>
                <th className="p-3">{t('admin.colCancelled')}</th>
                <th className="p-3 text-right">{t('admin.colGmv')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shopActivity.map((sa) => (
                <tr key={sa.shopId}>
                  <td className="p-3 font-semibold text-slate-900">{sa.shopName}</td>
                  <td className="p-3 font-mono font-bold">{sa.totalOrders}</td>
                  <td className="p-3 font-mono text-amber-700 font-semibold">{sa.pendingOrders}</td>
                  <td className="p-3 font-mono text-emerald-700 font-semibold">{sa.acceptedOrders}</td>
                  <td className="p-3 font-mono text-slate-600">{sa.cancelledOrders}</td>
                  <td className="p-3 font-mono font-bold text-right">₹{Number(sa.gmv || 0).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* GMV & Commission Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-semibold">{t('admin.activeGmv')}</p>
            <p className="text-2xl font-mono font-bold text-slate-900">₹{summary.totalGmv.toLocaleString('en-IN')}</p>
          </div>
          <IndianRupee className="w-8 h-8 text-indigo-500 opacity-75" />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-semibold">{t('admin.platformCommission')}</p>
            <p className="text-2xl font-mono font-bold text-emerald-600">₹{summary.totalCommission.toLocaleString('en-IN')}</p>
          </div>
          <IndianRupee className="w-8 h-8 text-emerald-500 opacity-75" />
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-xl bg-slate-200 animate-pulse" />
      ) : tab === 'orders' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="p-3.5">{t('admin.colOrderNo')}</th>
                <th className="p-3.5">{t('admin.colStoreCustomer')}</th>
                <th className="p-3.5">{t('admin.colTotal')}</th>
                <th className="p-3.5">{t('admin.colCommission')}</th>
                <th className="p-3.5">{t('admin.colPayment')}</th>
                <th className="p-3.5">{t('admin.colStatus')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    {t('admin.noOrdersYet')}
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr
                    key={o.id}
                    id={`founder-order-${o.id}`}
                    className={highlightedOrderId === o.id ? 'bg-emerald-50/80 ring-2 ring-inset ring-emerald-400' : ''}
                  >
                    <td className="p-3.5 font-mono font-bold">{o.orderNumber}</td>
                    <td className="p-3.5">
                      <p className="font-semibold text-slate-900">{o.shopName}</p>
                      <p className="text-slate-500">{o.customerName}</p>
                    </td>
                    <td className="p-3.5 font-mono font-bold">₹{o.totalAmount.toFixed(2)}</td>
                    <td className="p-3.5 font-mono text-emerald-600 font-semibold">₹{o.commissionAmount.toFixed(2)}</td>
                    <td className="p-3.5">{tPaymentMethod(o.paymentMethod)} • {tStatus(o.paymentStatus)}</td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[11px]">
                        {tStatus(o.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-3">
          {refunds.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
              {t('admin.noRefunds')}
            </div>
          ) : (
            refunds.map((r) => (
              <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-bold text-slate-900">
                    #{r.orderNumber} • {r.shopName} — ₹{r.amount.toFixed(2)} ({tStatus(r.status)})
                  </p>
                  <p className="text-slate-500">{r.customerName}: {r.reason}</p>
                </div>
                {['REQUESTED', 'APPROVED'].includes(r.status) && (
                  <div className="flex flex-wrap gap-2">
                    {r.status === 'REQUESTED' && (
                      <button
                        onClick={() => handleResolveRefund(r.id, 'APPROVED')}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold"
                      >
                        {t('admin.approve')}
                      </button>
                    )}
                    <button
                      onClick={() => handleResolveRefund(r.id, 'PROCESSED')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                    >
                      {t('admin.markProcessed')}
                    </button>
                    <button
                      onClick={() => handleResolveRefund(r.id, 'REJECTED')}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 font-semibold"
                    >
                      {t('admin.reject')}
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
