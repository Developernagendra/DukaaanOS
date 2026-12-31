import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Package,
  Store,
  ShieldCheck,
  Star,
  Heart,
  ShoppingCart,
  Truck,
  ArrowLeft,
  Zap,
  ShoppingBag,
  ZoomIn,
  X,
  ChevronLeft,
  ChevronRight,
  Ruler,
} from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useToast } from '../../context/ToastContext.js';
import { formatReceiptCurrency } from '../../utils/format.js';
import { resolveMediaUrl } from '../../utils/imageUtils.js';
import { MarketplaceProductCard } from '../../components/marketplace/MarketplaceProductCard.js';

export const MarketplaceProductDetail: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { language } = useLanguage();
  const { setItemQuantity } = useCart();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [wishlisted, setWishlisted] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [isHoverZoom, setIsHoverZoom] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColour, setSelectedColour] = useState<string>('');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    setActiveImageIdx(0);
    setBrokenImages({});
    setIsZoomOpen(false);
    setQty(1);
    setSelectedSize('');
    setSelectedColour('');
    setSizeGuideOpen(false);
    apiRequest(`/marketplace/products/${productId}`)
      .then((res: any) => {
        setDetail(res);
        const vars = Array.isArray(res?.product?.variants) ? res.product.variants : [];
        const uniqueColours = Array.from(new Set(vars.map((v: any) => v.colour).filter(Boolean))) as string[];
        const uniqueSizes = Array.from(new Set(vars.map((v: any) => v.size).filter(Boolean))) as string[];
        // Preselect colour if there is only one; require explicit size selection if sizes exist!
        if (uniqueColours.length === 1) {
          setSelectedColour(uniqueColours[0]);
        }
        if (uniqueSizes.length === 1) {
          setSelectedSize(uniqueSizes[0]);
        }
        setError(null);
      })
      .catch((err) => setError(err.message || 'Product not found'))
      .finally(() => setLoading(false));
  }, [productId]);

  const addProductQuantity = async () => {
    if (!detail) return false;
    const { product, shop } = detail;
    const vars = Array.isArray(product.variants) ? product.variants : [];
    const activeVariant =
      vars.length > 0
        ? vars.find(
            (v: any) =>
              (v.size || '') === selectedSize &&
              (v.colour || '') === selectedColour
          )
        : null;

    if (vars.length > 0) {
      const hasSizes = vars.some((v: any) => Boolean(v.size));
      if (hasSizes && !selectedSize) {
        showToast(isHi ? 'कृपया पहले अपना साइज़ चुनें।' : 'Please select your size first.', 'error');
        return false;
      }
      if (!activeVariant) {
        showToast(
          isHi ? 'कृपया उपलब्ध साइज़ और रंग चुनें।' : 'Please select an available size and colour.',
          'error'
        );
        return false;
      }
      if (!activeVariant.isAvailable || Number(activeVariant.stock) <= 0) {
        showToast(
          isHi ? 'चुना गया साइज़/रंग अभी स्टॉक में नहीं है।' : 'Selected size/colour is currently out of stock.',
          'error'
        );
        return false;
      }
    }

    const effectivePrice =
      activeVariant && typeof activeVariant.priceOverride === 'number'
        ? activeVariant.priceOverride
        : product.sellingPrice;
    const effectiveStock = activeVariant ? Number(activeVariant.stock) : product.currentStock;
    const variantLabel = activeVariant
      ? ` (${[activeVariant.size, activeVariant.colour].filter(Boolean).join(', ')})`
      : '';

    setBusyAction(true);
    try {
      await setItemQuantity(product.id, qty, {
        productId: product.id,
        shopId: shop.id,
        shopName: shop.name,
        name: `${product.name}${variantLabel}`,
        unit: product.unit,
        imageUrl: product.imageUrl,
        unitPrice: effectivePrice,
        availableStock: effectiveStock,
        variantId: activeVariant?.id || null,
        size: activeVariant?.size || null,
        colour: activeVariant?.colour || null,
      });
      return true;
    } catch (err: any) {
      showToast(err.message || 'Could not update cart', 'error');
      return false;
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddToCart = async () => {
    const ok = await addProductQuantity();
    if (ok && detail) {
      showToast(`Added ${qty} × ${detail.product.name} to cart`, 'success');
    }
  };

  const handleBuyNow = async () => {
    const ok = await addProductQuantity();
    if (ok && detail) {
      navigate(`/marketplace/checkout?shopId=${encodeURIComponent(detail.shop.id)}`);
    }
  };

  const handleToggleWishlist = async () => {
    if (!user) {
      showToast('Please sign in to save items to your wishlist', 'info');
      return;
    }
    if (user.authScope === 'MOBILE_GUEST') {
      showToast('Verify your Security PIN in Account to save wishlist items', 'info');
      return;
    }
    try {
      const res = await apiRequest<{ wishlisted: boolean }>('/marketplace/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      setWishlisted(res.wishlisted);
      showToast(res.wishlisted ? 'Saved to wishlist' : 'Removed from wishlist', 'success');
    } catch (err: any) {
      showToast(err.message || 'Wishlist update failed', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="aspect-square rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-80 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <h2 className="text-xl font-bold">{error || 'Product unavailable'}</h2>
        <Link to="/marketplace/products" className="inline-block px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
          Browse Catalog
        </Link>
      </div>
    );
  }

  const { product, shop, relatedProducts, reviews } = detail;
  const gallery: string[] = Array.from(
    new Set(
      [product.imageUrl, ...(Array.isArray(product.images) ? product.images : [])].filter(
        (u): u is string => typeof u === 'string' && u.trim().length > 0
      )
    )
  );
  const currentImgRaw = gallery[activeImageIdx] || null;
  const currentImg = currentImgRaw && !brokenImages[currentImgRaw] ? resolveMediaUrl(currentImgRaw, { width: 900 }) : null;
  const hasDiscount =
    typeof product.mrp === 'number' && product.mrp > product.sellingPrice && (product.discountPercent || 0) > 0;
  const activeVariantForBar = Array.isArray(product.variants)
    ? product.variants.find(
        (v: any) => (v.size || '') === selectedSize && (v.colour || '') === selectedColour
      )
    : null;
  const effectiveDisplayPrice =
    activeVariantForBar && typeof activeVariantForBar.priceOverride === 'number'
      ? activeVariantForBar.priceOverride
      : product.sellingPrice;

  const handleMouseMoveZoom = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-5 pb-24 sm:py-8 md:pb-8 space-y-7 sm:space-y-10">
      <Link
        to={`/marketplace/shops/${shop.id}`}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to {shop.name}
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* 7. PRODUCT GALLERY WITH INTERACTIVE HOVER ZOOM & LIGHTBOX */}
        <div className="md:col-span-5 space-y-3">
          <div className="saas-card p-3 sm:p-4">
            <div
              onMouseEnter={() => currentImg && setIsHoverZoom(true)}
              onMouseLeave={() => setIsHoverZoom(false)}
              onMouseMove={handleMouseMoveZoom}
              onClick={() => currentImg && setIsZoomOpen(true)}
              className={`aspect-square rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-100 dark:border-slate-800 overflow-hidden flex items-center justify-center relative p-4 ${
                currentImg ? 'cursor-zoom-in' : ''
              }`}
            >
              {currentImg && currentImgRaw ? (
                <img
                  src={currentImg}
                  alt={product.name}
                  decoding="async"
                  onError={() => setBrokenImages((prev) => ({ ...prev, [currentImgRaw]: true }))}
                  style={
                    isHoverZoom
                      ? {
                          transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                          transform: 'scale(1.65)',
                        }
                      : undefined
                  }
                  className="w-full h-full object-contain transition-transform duration-150 ease-out"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 text-emerald-700/35 dark:text-slate-500">
                  <Package className="w-16 h-16" />
                  <span className="text-xs font-semibold">No Product Photo Available</span>
                </div>
              )}

              {hasDiscount && (
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#047857] text-white text-xs font-extrabold shadow-sm">
                  {product.discountPercent}% OFF
                </span>
              )}

              {currentImg && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsZoomOpen(true);
                  }}
                  aria-label="Zoom product image"
                  className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-sm inline-flex items-center gap-1.5 hover:border-emerald-400"
                >
                  <ZoomIn className="w-3.5 h-3.5 text-[#047857]" />
                  <span>Zoom</span>
                </button>
              )}
            </div>
          </div>

          {gallery.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {gallery.map((imgUrl, idx) => {
                const resolvedThumb = !brokenImages[imgUrl] ? resolveMediaUrl(imgUrl, { width: 128 }) : null;
                return (
                  <button
                    key={imgUrl + idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`w-16 h-16 rounded-xl bg-white dark:bg-slate-800 overflow-hidden border-2 shrink-0 flex items-center justify-center p-1 transition-all ${
                      activeImageIdx === idx
                        ? 'border-[#047857] shadow-sm ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                    }`}
                  >
                    {resolvedThumb ? (
                      <img
                        src={resolvedThumb}
                        alt={`${product.name} view ${idx + 1}`}
                        loading="lazy"
                        onError={() => setBrokenImages((prev) => ({ ...prev, [imgUrl]: true }))}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Package className="w-5 h-5 text-slate-300" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Fullscreen Zoom Lightbox Modal */}
        {isZoomOpen && currentImg && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setIsZoomOpen(false)}
          >
            <button
              type="button"
              onClick={() => setIsZoomOpen(false)}
              aria-label="Close zoom viewer"
              className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIdx((prev) => (prev - 1 + gallery.length) % gallery.length);
                  }}
                  aria-label="Previous image"
                  className="absolute left-3 sm:left-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIdx((prev) => (prev + 1) % gallery.length);
                  }}
                  aria-label="Next image"
                  className="absolute right-3 sm:right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            <div
              className="max-w-3xl max-h-[84dvh] w-full bg-white rounded-3xl p-4 sm:p-8 flex flex-col items-center justify-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={currentImg}
                alt={product.name}
                className="max-h-[70vh] w-auto object-contain"
              />
              <div className="flex items-center justify-between w-full text-xs text-slate-500 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-800 truncate">{product.name}</span>
                <span>
                  Photo {activeImageIdx + 1} of {gallery.length}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Product Info */}
        <div className="md:col-span-7 min-w-0 space-y-4 sm:space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {product.categoryName && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 font-bold">
                  {product.categoryName}
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded-full font-bold ${
                  product.inStock ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-50 text-rose-600'
                }`}
              >
                {product.inStock ? `Available (${product.currentStock} ${product.unit})` : 'Out of Stock'}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">{product.name}</h1>

            <div className="flex items-center gap-3 text-xs text-slate-500">
              {product.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {Number(product.ratingAvg).toFixed(1)} ({product.ratingCount} reviews)
                </span>
              )}
              <span>Sold per {product.unit}</span>
            </div>
          </div>

          <div className="flex items-baseline gap-3">
            {(() => {
              const vars = Array.isArray(product.variants) ? product.variants : [];
              const activeVar = vars.find(
                (v: any) => (v.size || '') === selectedSize && (v.colour || '') === selectedColour
              );
              const displayPrice =
                activeVar && typeof activeVar.priceOverride === 'number'
                  ? activeVar.priceOverride
                  : product.sellingPrice;
              return (
                <span className="text-3xl font-mono font-extrabold text-slate-900 dark:text-white">
                  {formatReceiptCurrency(displayPrice)}
                </span>
              );
            })()}
            {hasDiscount && (
              <span className="text-base text-slate-400 line-through font-mono">
                {formatReceiptCurrency(product.mrp)}
              </span>
            )}
          </div>

          {/* Dynamic Variant Selectors (Size & Colour) */}
          {Array.isArray(product.variants) && product.variants.length > 0 && (() => {
            const vars = product.variants as any[];
            const uniqueColours = Array.from(new Set(vars.map((v) => v.colour).filter(Boolean)));
            const uniqueSizes = Array.from(new Set(vars.map((v) => v.size).filter(Boolean)));
            const activeVar = vars.find(
              (v) => (v.size || '') === selectedSize && (v.colour || '') === selectedColour
            );
            return (
              <div className="space-y-4 rounded-2xl border border-emerald-100 dark:border-slate-800 bg-emerald-50/40 dark:bg-slate-900/60 p-4">
                {uniqueColours.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Colour: <span className="text-emerald-700">{selectedColour || 'Select'}</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {uniqueColours.map((c: string) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setSelectedColour(c)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                            selectedColour === c
                              ? 'bg-[#059669] text-white border-[#059669]'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {uniqueSizes.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Size: <span className="text-emerald-700">{selectedSize || 'Select'}</span>
                      </p>
                      {product.sizeChart?.rows?.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSizeGuideOpen(true)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#059669] hover:underline"
                        >
                          <Ruler className="w-3.5 h-3.5" />
                          <span>Size Guide</span>
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {uniqueSizes.map((s: string) => {
                        const match = vars.find(
                          (v) => (v.size || '') === s && (!selectedColour || (v.colour || '') === selectedColour)
                        );
                        const inStk = match ? match.isAvailable && Number(match.stock) > 0 : false;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSelectedSize(s)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              selectedSize === s
                                ? 'bg-[#059669] text-white border-[#059669]'
                                : inStk
                                ? 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 hover:border-emerald-400'
                                : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                            }`}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeVar && (
                  <p className={`text-xs font-semibold ${activeVar.isAvailable && Number(activeVar.stock) > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {activeVar.isAvailable && Number(activeVar.stock) > 0
                      ? `In stock (${activeVar.stock} available)`
                      : 'Out of stock for selected combination'}
                  </p>
                )}
              </div>
            );
          })()}

          {/* Specifications from Product Attributes */}
          {product.productAttributes && Object.keys(product.productAttributes).some((k) => product.productAttributes[k] !== '' && product.productAttributes[k] != null) && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Specifications</h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                {Object.entries(product.productAttributes)
                  .filter(([, val]) => val !== '' && val != null)
                  .map(([key, val]) => (
                    <div key={key} className="flex flex-col">
                      <dt className="text-slate-400 capitalize">{key.replace(/([A-Z])/g, ' $1')}</dt>
                      <dd className="font-bold text-slate-800 dark:text-slate-100">
                        {typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val)}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>
          )}

          {/* Size Guide Modal (only renders shopkeeper-provided measurements) */}
          {sizeGuideOpen && product.sizeChart?.rows?.length > 0 && (
            <div
              className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={() => setSizeGuideOpen(false)}
            >
              <div
                className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Ruler className="w-4 h-4 text-[#059669]" />
                    <span>Size Guide ({product.sizeChart.unit === 'CM' ? 'cm' : 'inches'})</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                    aria-label="Close size guide"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800 font-bold text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2">Size</th>
                        <th className="px-3 py-2">Chest</th>
                        <th className="px-3 py-2">Length</th>
                        <th className="px-3 py-2">Waist</th>
                        <th className="px-3 py-2">Hip</th>
                        <th className="px-3 py-2">Shoulder</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {product.sizeChart.rows.map((r: any, idx: number) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-bold">{r.size}</td>
                          <td className="px-3 py-2">{r.chest || '—'}</td>
                          <td className="px-3 py-2">{r.length || '—'}</td>
                          <td className="px-3 py-2">{r.waist || '—'}</td>
                          <td className="px-3 py-2">{r.hip || '—'}</td>
                          <td className="px-3 py-2">{r.shoulder || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {product.description && (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{product.description}</p>
          )}

          {/* Quantity Selector, Add to Cart & Buy Now */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2.5 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 rounded-l-xl"
                aria-label="Decrease quantity"
              >
                -
              </button>
              <span className="px-4 py-2 text-sm font-mono font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, product.currentStock), q + 1))}
                className="px-3.5 py-2.5 font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 rounded-r-xl"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!product.inStock || !shop.isOpen || busyAction}
              className="flex-1 sm:flex-initial px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <ShoppingCart className="w-4 h-4" />
              {!shop.isOpen ? 'Shop Closed' : product.inStock ? 'Add to Cart' : 'Out of Stock'}
            </button>

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={!product.inStock || !shop.isOpen || busyAction}
              className="flex-1 sm:flex-initial px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-500 dark:hover:bg-emerald-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Zap className="w-4 h-4" />
              <span>Buy Now</span>
            </button>

            <button
              type="button"
              onClick={handleToggleWishlist}
              className={`p-3 rounded-xl border transition-colors ${
                wishlisted
                  ? 'border-rose-500 bg-rose-50 text-rose-600'
                  : 'border-slate-200 dark:border-slate-700 hover:border-rose-400'
              }`}
              aria-label="Toggle wishlist"
            >
              <Heart className={`w-5 h-5 ${wishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Shop & Fulfillment Information */}
          <div className="saas-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-extrabold">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <Link to={`/marketplace/shops/${shop.id}`} className="font-bold text-sm hover:text-emerald-700">
                      {shop.name}
                    </Link>
                    {shop.isVerified && <ShieldCheck className="w-4 h-4 text-emerald-600" />}
                  </div>
                  <p className="text-xs text-slate-500">
                    {shop.city || 'Neighborhood Store'} • {shop.isOpen ? 'Open for Orders' : 'Closed'}
                  </p>
                </div>
              </div>
              <Link to={`/marketplace/shops/${shop.id}`} className="text-xs font-bold text-emerald-700 hover:underline">
                Visit Store →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              {shop.supportsDelivery && (
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {shop.deliveryFee > 0 ? `Local Delivery: ₹${shop.deliveryFee}` : 'Free Local Delivery'}
                  </span>
                </div>
              )}
              {shop.supportsPickup && (
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <ShoppingBag className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Store Pickup available at counter</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reviews */}
      {reviews && reviews.length > 0 && (
        <section className="saas-card p-6 space-y-4">
          <h2 className="font-display text-lg font-extrabold">Customer Reviews</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((r: any) => (
              <div key={r.id} className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">{r.customerName}</span>
                  <span className="text-amber-600 font-bold">★ {r.rating}/5</span>
                </div>
                {r.title && <p className="text-xs font-semibold">{r.title}</p>}
                {r.comment && <p className="text-xs text-slate-600 dark:text-slate-400">{r.comment}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Related Products */}
      {relatedProducts && relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-extrabold">More from {shop.name}</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4">
            {relatedProducts.map((rp: any) => (
              <MarketplaceProductCard
                key={rp.id}
                product={rp}
                shopOverride={{ id: shop.id, name: shop.name, isOpen: shop.isOpen }}
              />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Bottom Purchase Bar */}
      <div className="md:hidden fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.1rem)] z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-8px_24px_-8px_rgba(15,23,42,0.16)] px-3 py-2.5">
        <div className="flex items-center gap-2 max-w-md mx-auto">
          <div className="min-w-0 pr-1">
            <p className="font-mono font-extrabold text-sm text-slate-900 dark:text-white leading-tight whitespace-nowrap">
              {formatReceiptCurrency(effectiveDisplayPrice)}
            </p>
            {hasDiscount && (
              <p className="text-[10px] text-slate-400 line-through font-mono leading-tight whitespace-nowrap">
                {formatReceiptCurrency(product.mrp)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!product.inStock || !shop.isOpen || busyAction}
            className="flex-1 py-2.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
            <span>{!shop.isOpen ? 'Closed' : product.inStock ? 'Add' : 'Out'}</span>
          </button>
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={!product.inStock || !shop.isOpen || busyAction}
            className="flex-1 py-2.5 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-violet-600 dark:hover:bg-violet-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>Buy Now</span>
          </button>
        </div>
      </div>
    </div>
  );
};
