import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Package, Heart, Plus, Minus, ShoppingCart, Store, Images, Eye, X, Star, ArrowRight } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useToast } from '../../context/ToastContext.js';
import { apiRequest } from '../../services/api.js';
import { formatReceiptCurrency } from '../../utils/format.js';
import { resolveMediaUrl } from '../../utils/imageUtils.js';

export interface MarketplaceProductItem {
  id: string;
  shopId: string;
  name: string;
  unit: string;
  sellingPrice: number;
  mrp?: number | null;
  discountPercent?: number;
  currentStock: number;
  inStock: boolean;
  imageUrl?: string | null;
  images?: string[];
  categoryName?: string | null;
  ratingAvg?: number;
  variants?: Array<{
    id: string;
    size?: string | null;
    colour?: string | null;
    priceOverride?: number | null;
    stock: number;
    isAvailable: boolean;
  }>;
  shop?: {
    id: string;
    name: string;
    category?: string | null;
    city?: string | null;
    isOpen?: boolean;
  } | null;
}

interface MarketplaceProductCardProps {
  product: MarketplaceProductItem;
  shopOverride?: { id: string; name: string; isOpen?: boolean };
  initiallyWishlisted?: boolean;
}

export const MarketplaceProductCard: React.FC<MarketplaceProductCardProps> = ({
  product,
  shopOverride,
  initiallyWishlisted = false,
}) => {
  const { items, setItemQuantity } = useCart();
  const { user } = useAuth();
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';
  const [wishlisted, setWishlisted] = useState(initiallyWishlisted);
  const [updatingCart, setUpdatingCart] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quickViewOpen, setQuickViewOpen] = useState(false);

  const primaryRawUrl = product.imageUrl || (Array.isArray(product.images) ? product.images[0] : null) || null;
  const resolvedImg = !imgBroken ? resolveMediaUrl(primaryRawUrl, { width: 400 }) : null;
  const totalPhotos = Array.from(
    new Set([product.imageUrl, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean))
  ).length;

  useEffect(() => {
    setImgBroken(false);
  }, [primaryRawUrl]);

  const shopId = shopOverride?.id || product.shop?.id || product.shopId;
  const shopName = shopOverride?.name || product.shop?.name || 'Local Store';
  const isShopOpen = shopOverride?.isOpen ?? product.shop?.isOpen ?? true;

  const variantsList = Array.isArray(product.variants) ? product.variants : [];
  const availableVariants = variantsList.filter((v) => v.isAvailable !== false && Number(v.stock) > 0);
  const hasVariants = variantsList.length > 0;
  const selectedVariant = selectedVariantId
    ? variantsList.find((v) => v.id === selectedVariantId) || null
    : null;

  const cartItem = hasVariants
    ? items.find((i) => i.productId === product.id && (i.variantId || null) === (selectedVariant?.id || null))
    : items.find((i) => i.productId === product.id);
  const currentQty = cartItem?.quantity || 0;

  const handleQty = async (nextQty: number) => {
    if (updatingCart) return;
    if (hasVariants && !selectedVariant) {
      showToast(isHi ? 'कृपया पहले अपना साइज़ चुनें।' : 'Please select your size first.', 'error');
      return;
    }
    setUpdatingCart(true);
    try {
      const effectivePrice =
        selectedVariant && typeof selectedVariant.priceOverride === 'number'
          ? selectedVariant.priceOverride
          : product.sellingPrice;
      const effectiveStock = selectedVariant ? Number(selectedVariant.stock) : product.currentStock;
      const variantLabel = selectedVariant
        ? ` (${[selectedVariant.size, selectedVariant.colour].filter(Boolean).join(', ')})`
        : '';

      await setItemQuantity(product.id, nextQty, {
        productId: product.id,
        shopId,
        shopName,
        name: `${product.name}${variantLabel}`,
        unit: product.unit,
        imageUrl: product.imageUrl || null,
        unitPrice: effectivePrice,
        availableStock: effectiveStock,
        variantId: selectedVariant?.id || null,
        size: selectedVariant?.size || null,
        colour: selectedVariant?.colour || null,
      });
      if (nextQty === 1 && currentQty === 0) {
        showToast(`${product.name}${variantLabel} added to cart`, 'success');
      }
    } catch (err: any) {
      showToast(err?.message || 'Could not update cart', 'error');
    } finally {
      setUpdatingCart(false);
    }
  };

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      showToast('Sign in to save items to your wishlist', 'info');
      return;
    }
    if (user.authScope === 'MOBILE_GUEST') {
      showToast('Verify your Security PIN in Account to save wishlist items', 'info');
      return;
    }
    try {
      const res = await apiRequest<{ wishlisted: boolean }>('/marketplace/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id }),
      });
      setWishlisted(res.wishlisted);
      showToast(res.wishlisted ? 'Saved to wishlist' : 'Removed from wishlist', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Wishlist update failed', 'error');
    }
  };

  const hasDiscount =
    typeof product.mrp === 'number' &&
    product.mrp > product.sellingPrice &&
    (product.discountPercent || 0) > 0;

  const lowStock = product.inStock && product.currentStock <= 5;

  return (
    <div className="group h-full rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 sm:p-4 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700 hover:shadow-[0_14px_30px_-10px_rgba(6,95,70,0.16)] transition-all duration-200 flex flex-col justify-between gap-2 sm:gap-3">
      <div>
        {/* Product Image Container (object-fit: contain preserves full packaging) */}
        <div className="relative aspect-[4/3] rounded-xl bg-white dark:bg-slate-800/90 overflow-hidden border border-slate-100 dark:border-slate-800 flex items-center justify-center">
          <Link to={`/marketplace/products/${product.id}`} className="w-full h-full flex items-center justify-center p-2.5">
            {resolvedImg ? (
              <img
                src={resolvedImg}
                alt={product.name}
                width={400}
                height={300}
                loading="lazy"
                decoding="async"
                onError={() => setImgBroken(true)}
                className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-1 text-emerald-700/35 dark:text-slate-500">
                <Package className="w-9 h-9" />
                <span className="text-[10px] font-semibold tracking-wide">No Photo</span>
              </div>
            )}
          </Link>

          {totalPhotos > 1 && resolvedImg && (
            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-bold inline-flex items-center gap-1 backdrop-blur-xs">
              <Images className="w-3 h-3" />
              {totalPhotos}
            </span>
          )}

          {hasDiscount && (
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold shadow-sm">
              {product.discountPercent}% OFF
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setQuickViewOpen(true);
            }}
            aria-label={isHi ? 'जल्दी देखें' : 'Quick view'}
            title={isHi ? 'जल्दी देखें' : 'Quick View'}
            className="absolute top-11 right-1.5 sm:right-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center backdrop-blur-sm border bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 hover:text-emerald-700 hover:border-emerald-300 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all shadow-xs"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center backdrop-blur-sm border transition-all ${
              wishlisted
                ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                : 'bg-white/90 dark:bg-slate-900/90 text-slate-500 border-slate-200/80 dark:border-slate-700 hover:text-rose-500 hover:border-rose-300'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${wishlisted ? 'fill-current' : ''}`} />
          </button>

          <span
            className={`absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 px-1.5 sm:px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold backdrop-blur-sm max-w-[85%] truncate ${
              !product.inStock
                ? 'bg-rose-600/90 text-white'
                : lowStock
                ? 'bg-amber-500/90 text-white'
                : 'bg-white/90 dark:bg-slate-900/90 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800'
            }`}
          >
            {!product.inStock
              ? 'Out of Stock'
              : lowStock
              ? `Only ${product.currentStock} left`
              : `In Stock (${product.currentStock})`}
          </span>
        </div>

        {/* Product Info */}
        <div className="mt-3 space-y-1">
          <Link
            to={`/marketplace/shops/${shopId}`}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline max-w-full"
          >
            <Store className="w-3 h-3 shrink-0" />
            <span className="truncate">{shopName}</span>
          </Link>

          <Link to={`/marketplace/products/${product.id}`} className="block">
            <h3 className="font-display font-bold text-xs sm:text-sm text-slate-900 dark:text-white line-clamp-2 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors leading-snug min-h-[2.1rem] sm:min-h-[2.4rem]">
              {product.name}
            </h3>
          </Link>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
            <span>{product.categoryName ? `${product.categoryName} • ` : ''}Per {product.unit}</span>
            {typeof product.ratingAvg === 'number' && product.ratingAvg > 0 && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                <Star className="w-2.5 h-2.5 fill-current" />
                {product.ratingAvg.toFixed(1)}
              </span>
            )}
          </p>

          {/* Inline Flipkart-style Size Selector on Variant Cards */}
          {hasVariants && availableVariants.length > 0 && (
            <div className="pt-1.5 space-y-1">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                {isHi ? 'साइज़ चुनें:' : 'Select Size:'}
              </span>
              <div className="flex flex-wrap gap-1">
                {availableVariants.slice(0, 5).map((v) => {
                  const isSel = selectedVariantId === v.id;
                  const label = v.size || v.colour || 'Option';
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(isSel ? '' : v.id)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                        isSel
                          ? 'bg-[#059669] text-white border-[#059669]'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Price & Cart Controls */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1 sm:gap-1.5 flex-wrap">
            <span className="font-mono font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
              {formatReceiptCurrency(
                selectedVariant && typeof selectedVariant.priceOverride === 'number'
                  ? selectedVariant.priceOverride
                  : product.sellingPrice
              )}
            </span>
            {hasDiscount && (
              <span className="text-[11px] text-slate-400 line-through font-mono">
                {formatReceiptCurrency(product.mrp)}
              </span>
            )}
          </div>
        </div>

        {!isShopOpen ? (
          <span className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 text-[11px] font-bold">
            Shop Closed
          </span>
        ) : !product.inStock || (hasVariants && availableVariants.length === 0) ? (
          <button
            type="button"
            disabled
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 text-xs font-bold cursor-not-allowed"
          >
            Out of Stock
          </button>
        ) : currentQty > 0 ? (
          <div className="inline-flex items-center rounded-xl bg-emerald-600 text-white shadow-sm overflow-hidden">
            <button
              type="button"
              disabled={updatingCart}
              onClick={() => handleQty(currentQty - 1)}
              className="px-2 py-1.5 hover:bg-emerald-700 transition-colors disabled:opacity-50"
              aria-label="Decrease quantity"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-mono font-bold min-w-[24px] text-center">
              {currentQty}
            </span>
            <button
              type="button"
              disabled={updatingCart || currentQty >= product.currentStock}
              onClick={() => handleQty(currentQty + 1)}
              className="px-2 py-1.5 hover:bg-emerald-700 transition-colors disabled:opacity-40"
              aria-label="Increase quantity"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={updatingCart}
            onClick={() => handleQty(1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 transition-all disabled:opacity-50"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        )}
      </div>

      {/* Quick View Modal */}
      {quickViewOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Quick view ${product.name}`}
          onClick={() => setQuickViewOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto overscroll-contain p-4 sm:p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">{shopName}</p>
                <h3 className="font-display font-extrabold text-base text-slate-900 dark:text-white leading-snug">
                  {product.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuickViewOpen(false)}
                aria-label="Close quick view"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-[4/3] rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center overflow-hidden p-4 border border-slate-100 dark:border-slate-700">
              {resolvedImg ? (
                <img src={resolvedImg} alt={product.name} loading="lazy" decoding="async" className="w-full h-full object-contain" />
              ) : (
                <Package className="w-12 h-12 text-slate-400" />
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span className="font-mono font-extrabold text-xl text-slate-900 dark:text-white">
                  {formatReceiptCurrency(
                    selectedVariant && typeof selectedVariant.priceOverride === 'number'
                      ? selectedVariant.priceOverride
                      : product.sellingPrice
                  )}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-xs text-slate-400 line-through font-mono">
                      {formatReceiptCurrency(product.mrp)}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700">{product.discountPercent}% OFF</span>
                  </>
                )}
              </div>
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {!product.inStock ? 'Out of Stock' : `${product.currentStock} available`}
              </span>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={updatingCart || !isShopOpen || !product.inStock}
                onClick={async () => {
                  await handleQty(currentQty > 0 ? currentQty + 1 : 1);
                  setQuickViewOpen(false);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{isHi ? 'कार्ट में जोड़ें' : 'Add to Cart'}</span>
              </button>
              <Link
                to={`/marketplace/products/${product.id}`}
                onClick={() => setQuickViewOpen(false)}
                className="inline-flex items-center justify-center gap-1 py-2.5 px-4 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-50"
              >
                <span>{isHi ? 'पूरी जानकारी' : 'Full Details'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
