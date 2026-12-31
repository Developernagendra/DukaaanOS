import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BellRing,
  CheckCircle2,
  XCircle,
  MapPin,
  Phone,
  Volume2,
  VolumeX,
  Package,
  Clock,
  Eye,
  X,
  Truck,
  Store,
  Bell,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { useToast } from '../../context/ToastContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { apiRequest } from '../../services/api.js';
import { resolveMediaUrl } from '../../utils/imageUtils.js';

const ACK_WINDOW_SECONDS = 300; // 5-minute informational acknowledgement countdown (never auto-rejects)

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const IncomingOrderAlertModal: React.FC = () => {
  const navigate = useNavigate();
  const { activeShop } = useAuth();
  const { showToast } = useToast();
  const { t, tStatus, tPaymentMethod } = useLanguage();
  const {
    incomingOrderAlerts,
    dismissOrderAlert,
    removeOrderAlertLocal,
    refreshPendingOrders,
    soundPrefs,
    audioReady,
    pushPermission,
    enableSound,
    updateSoundPrefs,
    requestPushPermission,
  } = useNotifications();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [submittingAction, setSubmittingAction] = useState<'ACCEPT' | 'REJECT' | null>(null);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const alert = incomingOrderAlerts[0] || null;

  useEffect(() => {
    if (!alert) {
      setShowRejectBox(false);
      setRejectReason('');
      return;
    }
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [alert?.orderId]);

  const timingInfo = useMemo(() => {
    if (!alert) return { remaining: ACK_WINDOW_SECONDS, elapsed: 0, overdue: false };
    const createdMs = new Date(alert.createdAt).getTime();
    const baseMs = Number.isFinite(createdMs) ? createdMs : alert.receivedAtClientMs || nowMs;
    const elapsed = Math.max(0, Math.floor((nowMs - baseMs) / 1000));
    const remaining = Math.max(0, ACK_WINDOW_SECONDS - elapsed);
    return { remaining, elapsed, overdue: elapsed >= ACK_WINDOW_SECONDS };
  }, [alert, nowMs]);

  if (!alert || !activeShop || alert.shopId !== activeShop.id) return null;

  const handleToggleSound = async () => {
    if (!soundPrefs.enabled) {
      await enableSound();
      updateSoundPrefs({ enabled: true });
    } else {
      updateSoundPrefs({ enabled: false });
    }
  };

  const handleAccept = async () => {
    if (submittingAction) return;
    setSubmittingAction('ACCEPT');
    try {
      await apiRequest(`/shops/${activeShop.id}/orders/${alert.orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'ACCEPTED', note: 'Accepted from live order alert' }),
      });
      removeOrderAlertLocal(alert.orderId);
      showToast(`Order #${alert.orderNumber} accepted!`, 'success');
      refreshPendingOrders();
      window.dispatchEvent(
        new CustomEvent('dukaanos:order-updated', {
          detail: { orderId: alert.orderId, shopId: activeShop.id, status: 'ACCEPTED' },
        })
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to accept order', 'error');
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleConfirmReject = async () => {
    if (submittingAction) return;
    setSubmittingAction('REJECT');
    try {
      await apiRequest(`/shops/${activeShop.id}/orders/${alert.orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'REJECTED',
          note: rejectReason.trim() || 'Rejected by store',
        }),
      });
      removeOrderAlertLocal(alert.orderId);
      setShowRejectBox(false);
      setRejectReason('');
      showToast(`Order #${alert.orderNumber} rejected and stock restored.`, 'info');
      refreshPendingOrders();
      window.dispatchEvent(
        new CustomEvent('dukaanos:order-updated', {
          detail: { orderId: alert.orderId, shopId: activeShop.id, status: 'REJECTED' },
        })
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to reject order', 'error');
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleViewDetails = () => {
    const orderId = alert.orderId;
    dismissOrderAlert(orderId, true);
    navigate(`/shop/orders?orderId=${encodeURIComponent(orderId)}`);
  };

  const isDelivery = alert.fulfillmentType === 'DELIVERY';
  const addr = alert.deliveryAddress;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('shopkeeper.ordersAlert.newOrderReceived')}
      className="fixed inset-0 z-[9990] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-xs"
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-emerald-500 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Swiggy-Style Pulsing Emerald Header */}
        <div className="bg-gradient-to-r from-[#064E3B] via-[#059669] to-[#0F766E] text-white px-4 sm:px-5 py-3.5 sm:py-4 flex-shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 animate-pulse">
                <BellRing className="w-6 h-6 text-[#D1FAE5]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center flex-wrap gap-1.5">
                  <span className="text-sm sm:text-base font-extrabold tracking-tight">
                    {t('shopkeeper.ordersAlert.newOrderReceived')}
                  </span>
                  {incomingOrderAlerts.length > 1 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                      {t('shopkeeper.ordersAlert.queueCount', {
                        current: 1,
                        total: incomingOrderAlerts.length,
                      })}
                    </span>
                  )}
                </div>
                <p className="text-xs text-emerald-100 font-mono font-bold mt-0.5 truncate">
                  {t('shopkeeper.ordersAlert.orderNumber', { number: alert.orderNumber })}
                  {' • '}
                  {t('shopkeeper.ordersAlert.placedAt', {
                    time: new Date(alert.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  })}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => dismissOrderAlert(alert.orderId, true)}
              title={t('shopkeeper.ordersAlert.acknowledgeClose')}
              aria-label={t('shopkeeper.ordersAlert.acknowledgeClose')}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Countdown + Audio / Browser Alert Controls */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/20 font-bold">
              <Clock className={`w-3.5 h-3.5 ${timingInfo.overdue ? 'text-amber-300' : 'text-[#D1FAE5]'}`} />
              <span>
                {timingInfo.overdue
                  ? t('shopkeeper.ordersAlert.elapsedLabel', { time: formatClock(timingInfo.elapsed) })
                  : t('shopkeeper.ordersAlert.ackWindow', { time: formatClock(timingInfo.remaining) })}
              </span>
              <span className="hidden sm:inline text-emerald-100/80 font-normal">
                • {t('shopkeeper.ordersAlert.noAutoReject')}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {!audioReady && soundPrefs.enabled && (
                <button
                  type="button"
                  onClick={() => enableSound()}
                  className="px-2 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold inline-flex items-center gap-1"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>{t('shopkeeper.ordersAlert.enableSound')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleSound}
                className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-semibold inline-flex items-center gap-1"
              >
                {soundPrefs.enabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                <span>
                  {soundPrefs.enabled
                    ? t('shopkeeper.ordersAlert.soundOn')
                    : t('shopkeeper.ordersAlert.soundMuted')}
                </span>
              </button>
              {pushPermission === 'default' && (
                <button
                  type="button"
                  onClick={() => requestPushPermission()}
                  className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-semibold inline-flex items-center gap-1"
                >
                  <Bell className="w-3 h-3" />
                  <span className="hidden sm:inline">{t('shopkeeper.ordersAlert.enableBrowserAlerts')}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Order Details Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Customer & Fulfillment Card */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                  {t('shopkeeper.ordersAlert.customer')}
                </p>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {alert.customerName}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  isDelivery
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                }`}
              >
                {isDelivery ? <Truck className="w-3.5 h-3.5" /> : <Store className="w-3.5 h-3.5" />}
                {isDelivery
                  ? t('shopkeeper.ordersAlert.deliveryOrder')
                  : t('shopkeeper.ordersAlert.pickupOrder')}
              </span>
            </div>

            {alert.customerPhone && (
              <a
                href={`tel:${alert.customerPhone}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                <Phone className="w-3.5 h-3.5" />
                <span className="font-mono">{alert.customerPhone}</span>
              </a>
            )}

            {isDelivery && addr && (
              <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/70 dark:border-slate-700">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {[addr.line1, addr.locality, addr.city, addr.state, addr.pincode]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </div>
            )}

            {alert.customerNotes && (
              <p className="text-xs italic text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-lg px-2.5 py-1.5 border border-amber-200/70 dark:border-amber-800">
                {t('shopkeeper.ordersAlert.notes')}: {alert.customerNotes}
              </p>
            )}
          </div>

          {/* Items List with Product Photos & Variants */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {t('shopkeeper.ordersAlert.itemsHeading', { count: alert.items.length })}
            </h4>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
              {alert.items.map((it, idx) => {
                const imgSrc = resolveMediaUrl(it.imageUrl, { width: 96 });
                return (
                  <div key={`${it.productId}-${it.variantId || idx}`} className="p-2.5 sm:p-3 flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
                      {imgSrc ? (
                        <img src={imgSrc} alt={it.productName} loading="lazy" decoding="async" className="w-full h-full object-contain p-0.5" />
                      ) : (
                        <Package className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {it.productName}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {it.quantity} × ₹{Number(it.unitPrice || 0).toFixed(2)}
                        </span>
                        {it.unit && <span>({it.unit})</span>}
                        {(it.size || it.colour) && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold">
                            {[
                              it.size ? `${t('shopkeeper.ordersAlert.size')}: ${it.size}` : '',
                              it.colour ? `${t('shopkeeper.ordersAlert.colour')}: ${it.colour}` : '',
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="font-mono font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white shrink-0">
                      ₹{Number(it.lineTotal || 0).toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Price Breakdown & Payment Status */}
          <div className="rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/70 p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">{t('shopkeeper.ordersAlert.itemTotal')}</span>
              <span className="font-mono font-semibold">₹{Number(alert.subtotal || 0).toFixed(2)}</span>
            </div>
            {alert.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>
                  {t('shopkeeper.ordersAlert.discount')}
                  {alert.couponCode ? ` (${alert.couponCode})` : ''}
                </span>
                <span className="font-mono font-semibold">-₹{Number(alert.discountAmount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-300">{t('shopkeeper.ordersAlert.deliveryFee')}</span>
              <span className="font-mono font-semibold">₹{Number(alert.deliveryFee || 0).toFixed(2)}</span>
            </div>
            {Boolean(alert.platformFee && alert.platformFee > 0) && (
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">{t('shopkeeper.ordersAlert.platformFee')}</span>
                <span className="font-mono font-semibold">₹{Number(alert.platformFee).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-2 mt-1 border-t border-emerald-200 dark:border-emerald-800 text-sm font-extrabold text-slate-900 dark:text-white">
              <span>{t('shopkeeper.ordersAlert.finalAmount')}</span>
              <span className="font-mono text-lg text-emerald-700 dark:text-emerald-400">
                ₹{Number(alert.totalAmount || 0).toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1.5 text-[11px] font-bold">
              <span className="text-slate-500">{t('shopkeeper.ordersAlert.payment')}</span>
              <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                {tPaymentMethod(alert.paymentMethod)} • {tStatus(alert.paymentStatus)}
              </span>
            </div>
          </div>

          {/* Inline Reject Reason Confirmation */}
          {showRejectBox && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 space-y-2.5">
              <label className="block text-xs font-bold text-rose-800 dark:text-rose-200">
                {t('shopkeeper.ordersAlert.rejectReasonLabel')}
              </label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t('shopkeeper.ordersAlert.rejectReasonPlaceholder')}
                className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-rose-500"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submittingAction !== null}
                  onClick={handleConfirmReject}
                  className="flex-1 min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-extrabold"
                >
                  {submittingAction === 'REJECT'
                    ? t('shopkeeper.ordersAlert.processing')
                    : t('shopkeeper.ordersAlert.confirmReject')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRejectBox(false)}
                  className="px-4 min-h-[40px] rounded-xl border border-slate-200 bg-white dark:bg-slate-800 text-xs font-bold"
                >
                  {t('shopkeeper.ordersAlert.cancel')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Action Footer */}
        <div className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-2 flex-shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={submittingAction !== null}
            onClick={handleAccept}
            className="flex-1 min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {submittingAction === 'ACCEPT'
                ? t('shopkeeper.ordersAlert.processing')
                : t('shopkeeper.ordersAlert.acceptOrder')}
            </span>
          </button>

          <button
            type="button"
            disabled={submittingAction !== null}
            onClick={() => setShowRejectBox((v) => !v)}
            className="min-h-[46px] px-4 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <XCircle className="w-4 h-4" />
            <span>{t('shopkeeper.ordersAlert.rejectOrder')}</span>
          </button>

          <button
            type="button"
            onClick={handleViewDetails}
            className="min-h-[46px] px-4 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Eye className="w-4 h-4" />
            <span>{t('shopkeeper.ordersAlert.viewDetails')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
