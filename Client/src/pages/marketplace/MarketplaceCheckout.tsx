import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Truck, ShoppingBag, CreditCard, Tag, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useToast } from '../../context/ToastContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { apiRequest } from '../../services/api.js';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const MarketplaceCheckout: React.FC = () => {
  const { user } = useAuth();
  const { groups, refreshCart } = useCart();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const requestedShopId = searchParams.get('shopId');
  const activeGroup = groups.find((g) => g.shop.id === requestedShopId) || groups[0];

  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'UPI' | 'RAZORPAY'>('COD');
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);

  const [name, setName] = useState(
    user?.name && user.name !== 'Guest Shopper' ? user.name : ''
  );
  const [phone, setPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [notes, setNotes] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number; title: string } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const idempotencyRef = useRef<{ sig: string; key: string } | null>(null);

  useEffect(() => {
    apiRequest<{ configured: boolean }>('/marketplace/payments/razorpay/config')
      .then((res) => setRazorpayConfigured(Boolean(res.configured)))
      .catch(() => setRazorpayConfigured(false));

    if (user) {
      apiRequest<{ user: any }>('/marketplace/account')
        .then((res) => {
          const addrs = res.user?.savedAddresses || [];
          setSavedAddresses(addrs);
          const def = addrs.find((a: any) => a.isDefault) || addrs[0];
          if (def) {
            setLine1(def.line1 || '');
            setLocality(def.locality || '');
            setCity(def.city || '');
            setState(def.state || '');
            setPincode(def.pincode || '');
            if (def.phone) setPhone(def.phone);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (activeGroup) {
      if (!activeGroup.shop.supportsDelivery && activeGroup.shop.supportsPickup) {
        setFulfillmentType('PICKUP');
      }
    }
  }, [activeGroup]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="saas-card p-8 space-y-4">
          <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto" />
          <h2 className="text-xl font-extrabold">{t('customer.signInToCheckout')}</h2>
          <p className="text-xs text-slate-500">{t('customer.signInCartPreserved')}</p>
          <Link
            to="/login?role=customer"
            state={{ from: { pathname: '/marketplace/checkout', search: searchParams.toString() ? `?${searchParams.toString()}` : '' } }}
            className="inline-block px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            {t('customer.continueWithMobile')}
          </Link>
        </div>
      </div>
    );
  }

  if (!activeGroup) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="saas-card p-8 space-y-3">
          <h2 className="text-lg font-bold">{t('customer.noItemsForCheckout')}</h2>
          <Link to="/marketplace/shops" className="inline-block px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
            {t('customer.browseShops')}
          </Link>
        </div>
      </div>
    );
  }

  const deliveryFee = fulfillmentType === 'DELIVERY' ? activeGroup.shop.deliveryFee : 0;
  const discount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const grandTotal = Math.max(0, activeGroup.subtotal - discount + deliveryFee);

  const handleApplyCoupon = async () => {
    setCouponError(null);
    if (!couponInput.trim()) return;
    try {
      const res = await apiRequest<{ code: string; discountAmount: number; title: string }>(
        '/marketplace/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({
            code: couponInput.trim(),
            shopId: activeGroup.shop.id,
            subtotal: activeGroup.subtotal,
          }),
        }
      );
      setAppliedCoupon(res);
      showToast(`Coupon ${res.code} applied (-₹${res.discountAmount.toFixed(2)})`, 'success');
    } catch (err: any) {
      setAppliedCoupon(null);
      setCouponError(err.message || 'Invalid coupon');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (fulfillmentType === 'DELIVERY' && (!name.trim() || !phone.trim() || !line1.trim() || !city.trim() || !pincode.trim())) {
      showToast('Please fill in your complete delivery address and phone number.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const checkoutSig = JSON.stringify({
        shopId: activeGroup.shop.id,
        items: activeGroup.items.map((i) => [i.productId, i.variantId || '', i.quantity]),
        fulfillmentType,
        paymentMethod,
        coupon: appliedCoupon?.code || '',
      });
      if (!idempotencyRef.current || idempotencyRef.current.sig !== checkoutSig) {
        idempotencyRef.current = {
          sig: checkoutSig,
          key: `mkt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
        };
      }
      const idempotencyKey = idempotencyRef.current.key;
      const createdOrder = await apiRequest<any>('/marketplace/orders', {
        method: 'POST',
        headers: { 'x-idempotency-key': idempotencyKey },
        body: JSON.stringify({
          shopId: activeGroup.shop.id,
          items: activeGroup.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            variantId: i.variantId || null,
            size: i.size || null,
            colour: i.colour || null,
          })),
          fulfillmentType,
          paymentMethod,
          couponCode: appliedCoupon?.code || null,
          customerNotes: notes.trim() || null,
          deliveryAddress:
            fulfillmentType === 'DELIVERY'
              ? {
                  name: name.trim(),
                  phone: phone.trim(),
                  line1: line1.trim(),
                  locality: locality.trim() || null,
                  city: city.trim(),
                  state: state.trim(),
                  pincode: pincode.trim(),
                }
              : null,
          idempotencyKey,
        }),
      });

      if (paymentMethod === 'RAZORPAY') {
        const loaded = await loadRazorpayScript();
        if (!loaded) {
          showToast('Order placed! Online checkout script failed to load; you can retry payment on the order page.', 'info');
          await refreshCart();
          navigate(`/marketplace/orders/${createdOrder.id}`);
          return;
        }
        const rzpData = await apiRequest<{ razorpayOrderId: string; amount: number; currency: string; keyId: string }>(
          '/marketplace/payments/razorpay/order',
          { method: 'POST', body: JSON.stringify({ orderId: createdOrder.id }) }
        );

        const rzp = new window.Razorpay({
          key: rzpData.keyId,
          amount: rzpData.amount,
          currency: rzpData.currency,
          name: activeGroup.shop.name,
          description: `Order ${createdOrder.orderNumber}`,
          order_id: rzpData.razorpayOrderId,
          handler: async (resp: any) => {
            try {
              await apiRequest('/marketplace/payments/razorpay/verify', {
                method: 'POST',
                body: JSON.stringify({
                  orderId: createdOrder.id,
                  razorpayOrderId: resp.razorpay_order_id,
                  razorpayPaymentId: resp.razorpay_payment_id,
                  razorpaySignature: resp.razorpay_signature,
                }),
              });
              showToast('Payment verified & order confirmed!', 'success');
            } catch (err: any) {
              showToast(err.message || 'Payment verification failed', 'error');
            } finally {
              await refreshCart();
              navigate(`/marketplace/orders/${createdOrder.id}`);
            }
          },
        });
        rzp.open();
        setSubmitting(false);
        return;
      }

      idempotencyRef.current = null;
      await refreshCart();
      showToast(`Order ${createdOrder.orderNumber} placed successfully!`, 'success');
      navigate(`/marketplace/orders/${createdOrder.id}`);
    } catch (err: any) {
      showToast(err.message || 'Checkout failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-8">
      <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight mb-4 sm:mb-6 break-words">
        {t('customer.checkoutTitle', { shop: activeGroup.shop.name })}
      </h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-start">
        <div className="lg:col-span-7 space-y-4 sm:space-y-6">
          {/* Fulfillment Selector */}
          <div className="saas-card p-4 sm:p-5 space-y-3.5 sm:space-y-4">
            <h2 className="font-bold text-base">{t('customer.stepFulfillment')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeGroup.shop.supportsDelivery && (
                <button
                  type="button"
                  onClick={() => setFulfillmentType('DELIVERY')}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    fulfillmentType === 'DELIVERY'
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/50'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Truck className="w-4 h-4 text-emerald-600" /> {t('marketplace.homeDelivery')}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {activeGroup.shop.deliveryFee > 0 ? `Fee ₹${activeGroup.shop.deliveryFee}` : 'Free delivery'}
                  </p>
                </button>
              )}
              {activeGroup.shop.supportsPickup && (
                <button
                  type="button"
                  onClick={() => setFulfillmentType('PICKUP')}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    fulfillmentType === 'PICKUP'
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/50'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <ShoppingBag className="w-4 h-4 text-emerald-600" /> {t('marketplace.storePickup')}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">No delivery fee</p>
                </button>
              )}
            </div>
          </div>

          {/* Address Form */}
          {fulfillmentType === 'DELIVERY' && (
            <div className="saas-card p-4 sm:p-5 space-y-3.5 sm:space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-base">{t('customer.stepAddress')}</h2>
                {savedAddresses.length > 0 && (
                  <select
                    onChange={(e) => {
                      const found = savedAddresses.find((a) => a.id === e.target.value);
                      if (found) {
                        setLine1(found.line1 || '');
                        setLocality(found.locality || '');
                        setCity(found.city || '');
                        setState(found.state || '');
                        setPincode(found.pincode || '');
                        if (found.phone) setPhone(found.phone);
                      }
                    }}
                    className="saas-input text-xs py-1.5 w-full sm:w-auto"
                  >
                    <option value="">Use Saved Address...</option>
                    {savedAddresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.city}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Recipient Full Name *"
                  className="saas-input"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Mobile Number *"
                  className="saas-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House / Flat / Street Address *"
                  className="saas-input w-full"
                />
                <input
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="Locality / Landmark"
                  className="saas-input w-full"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City *"
                  className="saas-input"
                />
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="State"
                  className="saas-input"
                />
                <input
                  type="text"
                  required
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="Pincode *"
                  className="saas-input"
                />
              </div>
            </div>
          )}

          {/* Payment Method */}
          <div className="saas-card p-5 space-y-4">
            <h2 className="font-bold text-base">{t('customer.stepPayment')}</h2>
            <div className="space-y-2.5 text-sm">
              <label className="flex items-center gap-3 p-3 rounded-xl border border-[#E6E8F2] dark:border-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="pm"
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                />
                <div>
                  <p className="font-bold text-xs sm:text-sm">{t('customer.codTitle')}</p>
                  <p className="text-[11px] text-slate-500">{t('customer.codDesc')}</p>
                </div>
              </label>
              <label className="flex items-center gap-3 p-3 rounded-xl border border-[#E6E8F2] dark:border-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="pm"
                  checked={paymentMethod === 'UPI'}
                  onChange={() => setPaymentMethod('UPI')}
                />
                <div>
                  <p className="font-bold text-xs sm:text-sm">{t('customer.upiTitle')}</p>
                  <p className="text-[11px] text-slate-500">{t('customer.upiDesc')}</p>
                </div>
              </label>
              {razorpayConfigured && (
                <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="pm"
                    checked={paymentMethod === 'RAZORPAY'}
                    onChange={() => setPaymentMethod('RAZORPAY')}
                  />
                  <div className="flex-1">
                    <p className="font-bold text-xs sm:text-sm flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-emerald-600" /> Online Payment (Razorpay)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Pay securely via Cards, Netbanking, or UPI.
                    </p>
                  </div>
                </label>
              )}
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery instructions or notes for the store (optional)..."
              className="saas-input w-full text-xs"
            />
          </div>
        </div>

        {/* Summary */}
        <div className="lg:col-span-5 saas-card p-4 sm:p-5 space-y-4 sm:space-y-5 lg:sticky lg:top-24">
          <h2 className="font-bold text-base">{t('customer.orderSummary')}</h2>
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {activeGroup.items.map((item) => (
              <div key={`${item.productId}__${item.variantId || 'base'}`} className="flex justify-between gap-3 text-xs">
                <span className="min-w-0 break-words">
                  {item.quantity}x {item.name}
                </span>
                <span className="font-mono font-semibold shrink-0">₹{item.lineTotal.toFixed(2)}</span>
              </div>
            ))}
          </div>

          {/* Coupon Box */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="COUPON CODE"
                  className="saas-input w-full pl-8 py-2 text-xs font-mono uppercase"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-4 py-2 rounded-lg bg-[#151B35] text-white text-xs font-bold shrink-0"
              >
                Apply
              </button>
            </div>
            {couponError && (
              <p className="text-[11px] text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {couponError}
              </p>
            )}
            {appliedCoupon && (
              <p className="text-[11px] text-emerald-600 flex items-center gap-1 font-semibold">
                <CheckCircle2 className="w-3 h-3" /> {appliedCoupon.code} applied (-₹{appliedCoupon.discountAmount.toFixed(2)})
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">{t('customer.itemsSubtotal')}</span>
              <span className="font-mono">₹{activeGroup.subtotal.toFixed(2)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-600 font-semibold">
                <span>{t('customer.couponDiscount')}</span>
                <span className="font-mono">-₹{discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">{t('customer.deliveryCharge')}</span>
              <span className="font-mono">{deliveryFee > 0 ? `₹${deliveryFee.toFixed(2)}` : t('customer.free')}</span>
            </div>
            <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>{t('customer.totalPayable')}</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400">₹{grandTotal.toFixed(2)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold shadow-md shadow-emerald-600/20 transition-all"
          >
            {submitting ? t('customer.placingOrder') : `${t('customer.placeOrder')} (₹${grandTotal.toFixed(2)})`}
          </button>
        </div>
      </form>
    </div>
  );
};
