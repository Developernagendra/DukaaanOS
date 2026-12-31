import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Trash2, Store, ArrowRight, Package, Plus, Minus, ArrowLeft } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { useToast } from '../../context/ToastContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { formatReceiptCurrency } from '../../utils/format.js';
import { resolveMediaUrl } from '../../utils/imageUtils.js';

export const MarketplaceCart: React.FC = () => {
  const { groups, itemCount, grandSubtotal, loading, setItemQuantity, clearCart } = useCart();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const handleQtyChange = async (item: any, nextQty: number) => {
    try {
      await setItemQuantity(item.productId, nextQty, item);
    } catch (err: any) {
      showToast(err.message || 'Could not update quantity', 'error');
    }
  };

  if (loading && groups.length === 0) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="saas-card p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center mx-auto">
            <ShoppingCart className="w-8 h-8" />
          </div>
          <h1 className="font-display text-2xl font-extrabold">{t('customer.cartEmptyTitle')}</h1>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {t('customer.cartEmptySubtitle')}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/marketplace/shops"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              {t('customer.exploreLocalShops')}
            </Link>
            <Link
              to="/marketplace/products"
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-emerald-300"
            >
              {t('customer.continueShopping')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const totalDeliveryEstimate = groups.reduce(
    (sum, g) => sum + (g.shop.supportsDelivery ? Number(g.shop.deliveryFee || 0) : 0),
    0
  );
  const combinedPayableEstimate = grandSubtotal + totalDeliveryEstimate;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-tight">
            {t('customer.cartTitle', { count: itemCount })}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {groups.length > 1 ? t('customer.multiStoreNotice') : t('customer.singleStoreNotice')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/marketplace/products"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-emerald-300"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {t('customer.continueShopping')}
          </Link>
          <button
            type="button"
            onClick={() => clearCart()}
            className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" /> {t('common.clearAll')}
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {groups.map((group) => {
          const storeDeliveryFee = group.shop.supportsDelivery ? Number(group.shop.deliveryFee || 0) : 0;
          const storePayable = group.subtotal + storeDeliveryFee;

          return (
            <div key={group.shop.id} className="saas-card overflow-hidden">
              <div className="p-4 sm:p-5 bg-emerald-50/60 dark:bg-slate-800/60 border-b border-emerald-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Store className="w-4 h-4 text-emerald-600" />
                  <Link to={`/marketplace/shops/${group.shop.id}`} className="font-bold text-base hover:text-emerald-700">
                    {group.shop.name}
                  </Link>
                  {group.shop.city && <span className="text-xs text-slate-500">• {group.shop.city}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/marketplace/checkout?shopId=${encodeURIComponent(group.shop.id)}`)}
                  className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <span>{t('customer.proceedToCheckout')} ({formatReceiptCurrency(storePayable)})</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {group.items.map((item) => (
                  <div
                    key={`${item.productId}__${item.variantId || 'base'}`}
                    className="p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-14 h-14 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                        {item.imageUrl ? (
                          <img
                            src={resolveMediaUrl(item.imageUrl, { width: 120 }) || ''}
                            alt={item.name}
                            width={56}
                            height={56}
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                            className="w-full h-full object-contain p-1"
                          />
                        ) : (
                          <Package className="w-6 h-6 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link to={`/marketplace/products/${item.productId}`} className="font-bold text-sm hover:text-emerald-700 break-words line-clamp-2">
                          {item.name}
                        </Link>
                        {(item.size || item.colour) && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {item.size && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                                Size: {item.size}
                              </span>
                            )}
                            {item.colour && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                                Colour: {item.colour}
                              </span>
                            )}
                          </div>
                        )}
                        <p className="text-xs text-slate-500 mt-0.5">
                          {formatReceiptCurrency(item.unitPrice)} / {item.unit}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4">
                      <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                        <button
                          type="button"
                          onClick={() => handleQtyChange(item, item.quantity - 1)}
                          className="p-2.5 sm:px-2.5 sm:py-1.5 text-sm font-bold hover:bg-emerald-50 dark:hover:bg-slate-800"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 py-1 text-xs font-mono font-bold min-w-[32px] text-center">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => handleQtyChange(item, item.quantity + 1)}
                          className="p-2.5 sm:px-2.5 sm:py-1.5 text-sm font-bold hover:bg-emerald-50 dark:hover:bg-slate-800"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-mono font-bold text-sm sm:w-24 text-right shrink-0">
                        {formatReceiptCurrency(item.lineTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQtyChange(item, 0)}
                        className="p-2 text-slate-400 hover:text-rose-600 shrink-0"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Per-shop price summary */}
              <div className="px-3.5 sm:px-5 py-3.5 bg-slate-50/70 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">{t('customer.itemsSubtotal')}</span>
                  <p className="font-mono font-bold text-slate-900 dark:text-white">
                    {formatReceiptCurrency(group.subtotal)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">{t('customer.deliveryCharge')}</span>
                  <p className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {group.shop.supportsDelivery
                      ? storeDeliveryFee > 0
                        ? formatReceiptCurrency(storeDeliveryFee)
                        : t('customer.free')
                      : t('customer.pickupOnly')}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">{t('customer.applicableTaxes')}</span>
                  <p className="font-semibold text-slate-700 dark:text-slate-300">{t('customer.includedInMrp')}</p>
                </div>
                <div className="sm:text-right">
                  <span className="text-slate-500">{t('customer.estimatedTotal')}</span>
                  <p className="font-mono font-extrabold text-sm text-emerald-700 dark:text-emerald-400">
                    {formatReceiptCurrency(storePayable)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Combined Summary Footer */}
      <div className="saas-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 font-semibold">
            Combined Basket ({groups.length} {groups.length === 1 ? 'Store' : 'Stores'})
          </p>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-2xl font-mono font-extrabold text-slate-900 dark:text-white">
              {formatReceiptCurrency(combinedPayableEstimate)}
            </span>
            <span className="text-xs text-slate-500">
              (Subtotal {formatReceiptCurrency(grandSubtotal)} + Delivery {formatReceiptCurrency(totalDeliveryEstimate)})
            </span>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <Link
            to="/marketplace/products"
            className="text-center px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-emerald-300"
          >
            {t('customer.continueShopping')}
          </Link>
          {groups.length === 1 && (
            <button
              type="button"
              onClick={() => navigate(`/marketplace/checkout?shopId=${encodeURIComponent(groups[0].shop.id)}`)}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20"
            >
              <span>{t('customer.proceedToCheckout')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
