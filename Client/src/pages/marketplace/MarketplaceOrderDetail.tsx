import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, XCircle, RotateCcw, Star, ShoppingBag } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useCart } from '../../context/CartContext.js';
import { useToast } from '../../context/ToastContext.js';
import { useLanguage } from '../../context/LanguageContext.js';

export const MarketplaceOrderDetail: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const { refreshCart } = useCart();
  const { showToast } = useToast();
  const { t, tStatus, tPaymentMethod } = useLanguage();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [showRefundForm, setShowRefundForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reordering, setReordering] = useState(false);

  const handleReorder = async () => {
    if (!orderId || reordering) return;
    setReordering(true);
    try {
      const res = await apiRequest<{ addedCount: number; skippedItems: string[] }>(
        `/marketplace/orders/${orderId}/reorder`,
        { method: 'POST' }
      );
      await refreshCart();
      if (res.skippedItems?.length > 0) {
        showToast(`Added ${res.addedCount} item(s). ${res.skippedItems.length} item(s) out of stock.`, 'info');
      } else {
        showToast('Previous order items added to your cart!', 'success');
      }
      navigate('/marketplace/cart');
    } catch (err: any) {
      showToast(err.message || 'Could not reorder items', 'error');
    } finally {
      setReordering(false);
    }
  };

  const loadOrder = async () => {
    if (!orderId) return;
    setLoading(true);
    try {
      const res = await apiRequest(`/marketplace/orders/${orderId}`);
      setDetail(res);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Order not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  // Real-time customer order progress updates via Socket.IO
  useEffect(() => {
    if (!orderId) return;
    const onCustomerOrderUpdated = (e: Event) => {
      const payload = (e as CustomEvent).detail;
      if (!payload || payload.orderId !== orderId) return;
      setDetail((prev: any) => {
        if (!prev?.order) return prev;
        return {
          ...prev,
          order: {
            ...prev.order,
            status: payload.status || prev.order.status,
            paymentStatus: payload.paymentStatus || prev.order.paymentStatus,
            cancellationReason: payload.cancellationReason ?? prev.order.cancellationReason,
            statusHistory: Array.isArray(payload.statusHistory) && payload.statusHistory.length > 0
              ? payload.statusHistory
              : prev.order.statusHistory,
            updatedAt: payload.updatedAt || prev.order.updatedAt,
          },
        };
      });
    };
    window.addEventListener('dukaanos:customer-order-updated', onCustomerOrderUpdated);
    return () => window.removeEventListener('dukaanos:customer-order-updated', onCustomerOrderUpdated);
  }, [orderId]);

  const handleCancel = async () => {
    try {
      await apiRequest(`/marketplace/orders/${orderId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by customer' }),
      });
      showToast('Order cancelled and stock restored', 'success');
      loadOrder();
    } catch (err: any) {
      showToast(err.message || 'Could not cancel order', 'error');
    }
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/marketplace/orders/${orderId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: refundReason }),
      });
      showToast('Refund request submitted', 'success');
      setShowRefundForm(false);
      setRefundReason('');
      loadOrder();
    } catch (err: any) {
      showToast(err.message || 'Refund submission failed', 'error');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    try {
      await apiRequest('/marketplace/reviews', {
        method: 'POST',
        body: JSON.stringify({
          shopId: detail.order.shopId,
          orderId: detail.order.id,
          rating: reviewRating,
          comment: reviewComment.trim() || null,
        }),
      });
      showToast('Verified review submitted!', 'success');
      setReviewComment('');
    } catch (err: any) {
      showToast(err.message || 'Failed to submit review', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <h2 className="text-xl font-bold">{error || 'Order not found'}</h2>
        <Link to="/marketplace/orders" className="inline-block px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
          Back to Orders
        </Link>
      </div>
    );
  }

  const { order, refundRequest } = detail;
  const canCancel = ['PENDING', 'ACCEPTED'].includes(order.status);
  const canRefund = ['DELIVERED', 'CANCELLED'].includes(order.status) && !refundRequest;
  const progressSteps =
    order.fulfillmentType === 'PICKUP'
      ? ['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'DELIVERED']
      : ['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED'];
  const currentStepIdx = progressSteps.indexOf(order.status === 'NEW' ? 'PENDING' : order.status);
  const isTerminated = ['CANCELLED', 'REJECTED', 'PAYMENT_FAILED'].includes(order.status);

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <Link to="/marketplace/orders" className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> {t('customer.backToOrders')}
      </Link>

      <div className="saas-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-slate-500">{t('customer.orderNumber', { number: order.orderNumber })}</p>
            <h1 className="text-2xl font-extrabold">{order.shopName}</h1>
            <p className="text-xs text-slate-500 mt-1">
              {t('customer.placedOn', { date: new Date(order.createdAt).toLocaleString() })} • {tStatus(order.fulfillmentType)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
              {tStatus(order.status)}
            </span>
            <button
              type="button"
              onClick={handleReorder}
              disabled={reordering}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
            >
              <ShoppingBag className="w-3.5 h-3.5" /> {reordering ? t('customer.adding') : t('customer.reorder')}
            </button>
            {canCancel && (
              <button
                onClick={handleCancel}
                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center gap-1"
              >
                <XCircle className="w-3.5 h-3.5" /> {t('customer.cancelOrder')}
              </button>
            )}
            {canRefund && (
              <button
                onClick={() => setShowRefundForm((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-bold flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> {t('customer.requestRefund')}
              </button>
            )}
          </div>
        </div>

        {/* Live Swiggy-Style Order Progress Stepper */}
        {isTerminated ? (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
            <p className="font-bold">{tStatus(order.status)}</p>
            {order.cancellationReason && (
              <p className="mt-0.5 text-rose-700 dark:text-rose-300">{order.cancellationReason}</p>
            )}
          </div>
        ) : (
          <div className="pt-2 overflow-x-auto">
            <div className="flex items-center min-w-[420px] justify-between gap-2">
              {progressSteps.map((step, idx) => {
                const done = currentStepIdx >= idx;
                return (
                  <div key={step} className="flex-1 flex flex-col items-center text-center relative">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold border-2 transition-all ${
                        done
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                    </div>
                    <span className={`mt-1.5 text-[10px] font-bold leading-tight ${done ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}`}>
                      {tStatus(step)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Refund Request Form */}
        {showRefundForm && (
          <form onSubmit={handleRefundSubmit} className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 space-y-3">
            <label className="block text-xs font-bold">Reason for Refund</label>
            <textarea
              required
              minLength={5}
              rows={2}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Describe damaged/missing items or payment issue..."
              className="saas-input w-full text-xs"
            />
            <div className="flex gap-2">
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                Submit Request
              </button>
              <button type="button" onClick={() => setShowRefundForm(false)} className="px-4 py-1.5 rounded-lg text-xs font-semibold">
                Cancel
              </button>
            </div>
          </form>
        )}

        {refundRequest && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
            <p className="font-bold">Refund Status: {refundRequest.status} (₹{refundRequest.amount.toFixed(2)})</p>
            <p className="text-slate-500">Reason: {refundRequest.reason}</p>
            {refundRequest.resolutionNote && <p className="text-emerald-600 font-semibold">Note: {refundRequest.resolutionNote}</p>}
          </div>
        )}

        {/* Items */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2.5">
          {order.items.map((it: any, idx: number) => (
            <div key={idx} className="flex justify-between text-xs sm:text-sm">
              <span>
                {it.quantity}x <strong>{it.productName}</strong> ({it.unit})
              </span>
              <span className="font-mono font-semibold">₹{it.lineTotal.toFixed(2)}</span>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Subtotal</span>
            <span className="font-mono">₹{order.subtotal.toFixed(2)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Discount ({order.couponCode})</span>
              <span className="font-mono">-₹{order.discountAmount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-slate-500">Delivery Fee</span>
            <span className="font-mono">₹{order.deliveryFee.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-100 dark:border-slate-800">
            <span>{t('common.total')} ({tPaymentMethod(order.paymentMethod)} • {tStatus(order.paymentStatus)})</span>
            <span className="font-mono text-emerald-700">₹{order.totalAmount.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Status Timeline */}
      <div className="saas-card p-6 space-y-4">
        <h2 className="font-bold text-base">{t('customer.orderTimeline')}</h2>
        <div className="space-y-3">
          {(order.statusHistory || []).map((ev: any, idx: number) => (
            <div key={idx} className="flex items-start gap-3 text-xs">
              {ev.status === 'DELIVERED' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
              ) : (
                <Clock className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
              )}
              <div>
                <p className="font-bold">{tStatus(ev.status)}</p>
                {ev.note && <p className="text-slate-500">{ev.note}</p>}
                <p className="text-[11px] text-slate-400">{new Date(ev.timestamp || ev.updatedAt).toLocaleString()}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Leave a Verified Review if Delivered */}
      {order.status === 'DELIVERED' && (
        <form onSubmit={handleReviewSubmit} className="saas-card p-4 sm:p-6 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500" /> Rate Your Experience with {order.shopName}
          </h2>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
            <select
              value={reviewRating}
              onChange={(e) => setReviewRating(Number(e.target.value))}
              className="saas-input text-xs sm:w-32"
            >
              <option value={5}>5 Stars</option>
              <option value={4}>4 Stars</option>
              <option value={3}>3 Stars</option>
              <option value={2}>2 Stars</option>
              <option value={1}>1 Star</option>
            </select>
            <input
              type="text"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Write a quick review..."
              className="saas-input flex-1 min-w-0 text-xs"
            />
            <button type="submit" className="px-4 py-2.5 sm:py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold shrink-0">
              Post Review
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
