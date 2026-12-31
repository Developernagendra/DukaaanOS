import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Truck,
  ShoppingBag,
  Tag,
  Copy,
  Package,
  Search,
  MessageSquare,
  Clock,
  Store,
  Share2,
  MessageCircle,
  Info,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useToast } from '../../context/ToastContext.js';
import { MarketplaceProductCard } from '../../components/marketplace/MarketplaceProductCard.js';
import { resolveMediaUrl } from '../../utils/imageUtils.js';

export const MarketplaceShopDetail: React.FC = () => {
  const { shopId } = useParams<{ shopId: string }>();
  const { user } = useAuth();
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coverBroken, setCoverBroken] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'newest'>('featured');
  const [activeNav, setActiveNav] = useState('home');

  // Review state
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadShop = async () => {
    if (!shopId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQ.trim()) params.set('q', searchQ.trim());
      if (selectedCat !== 'ALL') params.set('category', selectedCat);
      if (inStockOnly) params.set('inStockOnly', 'true');
      const res = await apiRequest(`/marketplace/shops/${shopId}?${params.toString()}`);
      setDetail(res);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Shop not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShop();
  }, [shopId, selectedCat, inStockOnly]);

  // Real-time shop availability updates
  useEffect(() => {
    const onStatus = (ev: Event) => {
      const detailEv = (ev as CustomEvent<{ shopId: string; isOpen: boolean }>).detail;
      if (!detailEv?.shopId || typeof detailEv.isOpen !== 'boolean') return;
      setDetail((prev: any) => {
        if (!prev?.shop || prev.shop.id !== detailEv.shopId) return prev;
        return {
          ...prev,
          shop: { ...prev.shop, isOpen: detailEv.isOpen },
        };
      });
    };
    window.addEventListener('dukaanos:shop-status-changed', onStatus);
    return () => window.removeEventListener('dukaanos:shop-status-changed', onStatus);
  }, []);

  useEffect(() => {
    if (detail?.shop?.name) {
      document.title = `${detail.shop.name} — DukaanOS Local Store`;
    }
    return () => {
      document.title = 'DukaanOS — Smart Shop Management Software';
    };
  }, [detail?.shop?.name]);

  const handleShareShop = async () => {
    const shareUrl = window.location.href;
    const shareTitle = detail?.shop?.name ? `${detail.shop.name} on DukaanOS` : 'DukaanOS Store';
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        showToast(isHi ? 'दुकान का लिंक कॉपी हो गया!' : 'Shop link copied to clipboard!', 'success');
      }
    } catch {
      // User dismissed share dialog
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast(isHi ? 'रिव्यू देने के लिए कृपया लॉगिन करें' : 'Please sign in to submit a review', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await apiRequest('/marketplace/reviews', {
        method: 'POST',
        body: JSON.stringify({
          shopId,
          rating,
          title: reviewTitle.trim() || null,
          comment: reviewComment.trim() || null,
        }),
      });
      showToast(isHi ? 'रिव्यू सबमिट हो गया!' : 'Review submitted!', 'success');
      setReviewTitle('');
      setReviewComment('');
      loadShop();
    } catch (err: any) {
      showToast(err.message || 'Could not submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const sortedProducts = useMemo(() => {
    const list = Array.isArray(detail?.products) ? [...detail.products] : [];
    if (sortBy === 'price_asc') {
      list.sort((a, b) => Number(a.sellingPrice || 0) - Number(b.sellingPrice || 0));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => Number(b.sellingPrice || 0) - Number(a.sellingPrice || 0));
    } else if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    }
    return list;
  }, [detail?.products, sortBy]);

  const ratingBreakdown = useMemo(() => {
    const revs = Array.isArray(detail?.reviews) ? detail.reviews : [];
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of revs) {
      const star = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 0)));
      counts[star] = (counts[star] || 0) + 1;
    }
    return { counts, total: revs.length };
  }, [detail?.reviews]);

  const scrollToSection = (id: string) => {
    setActiveNav(id);
    const el = document.getElementById(`shop-section-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (loading && !detail) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="h-52 rounded-3xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-56 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <h2 className="text-xl font-bold">{error || 'Shop unavailable'}</h2>
        <Link to="/marketplace/shops" className="inline-block px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold">
          Back to Shops
        </Link>
      </div>
    );
  }

  const { shop, categories, coupons, reviews } = detail;
  const cleanShopPhone = String(shop.phone || '').replace(/\D/g, '').slice(-10);
  const shopWhatsAppUrl =
    cleanShopPhone.length === 10
      ? `https://wa.me/91${cleanShopPhone}?text=${encodeURIComponent(
          `Hello ${shop.name}, I found your store on DukaanOS and would like to inquire about your products.`
        )}`
      : null;

  return (
    <div id="shop-section-home" className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-5 sm:space-y-8">
      {/* 1. SHOP HEADER & COVER SECTION */}
      <div className="rounded-2xl sm:rounded-3xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-sm">
        <div
          className="h-36 sm:h-60 relative overflow-hidden"
          style={{
            background: 'linear-gradient(125deg, #4C1D95 0%, #7C3AED 50%, #EC4899 100%)',
          }}
        >
          {shop.bannerUrl && !coverBroken && (
            <>
              <img
                src={resolveMediaUrl(shop.bannerUrl, { width: 1280 }) || ''}
                alt={`${shop.name} storefront banner`}
                loading="lazy"
                onError={() => setCoverBroken(true)}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/15 to-transparent pointer-events-none" />
            </>
          )}
        </div>

        <div className="p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
          <div className="flex items-start gap-3 sm:gap-4 min-w-0">
            {/* Shop Logo */}
            <div className="-mt-10 sm:-mt-16 w-14 h-14 sm:w-24 sm:h-24 rounded-2xl bg-white dark:bg-slate-900 border-4 border-white dark:border-slate-900 shadow-xl flex items-center justify-center shrink-0 overflow-hidden relative z-10">
              {shop.logoUrl && !logoBroken ? (
                <img
                  src={resolveMediaUrl(shop.logoUrl, { width: 192 }) || ''}
                  alt={shop.name}
                  loading="lazy"
                  onError={() => setLogoBroken(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-violet-50 dark:bg-violet-950 flex items-center justify-center">
                  <Store className="w-8 h-8 text-violet-600" />
                </div>
              )}
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white break-words">
                  {shop.name}
                </h1>
                {shop.category && (
                  <span className="px-2.5 py-0.5 rounded-full bg-violet-50 dark:bg-violet-950 text-violet-700 dark:text-violet-300 text-[11px] font-bold border border-violet-200/80 dark:border-violet-800">
                    {shop.category}
                  </span>
                )}
                {shop.isVerified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-200/80">
                    <ShieldCheck className="w-3.5 h-3.5" /> {isHi ? 'सत्यापित विक्रेता' : 'Verified Seller'}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    shop.isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {shop.isOpen ? (isHi ? 'ऑर्डर के लिए खुला' : 'Open Now') : isHi ? 'अभी बंद है' : 'Closed'}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {shop.description || `${shop.category || 'Local Store'} serving neighborhood customers`}
              </p>

              {!shop.isOpen && (
                <div
                  role="status"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold"
                >
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>
                    {isHi
                      ? 'यह दुकान अभी बंद है। अभी नए ऑर्डर नहीं लिए जा रहे हैं।'
                      : 'This shop is currently closed. New orders are temporarily paused.'}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                {(shop.address || shop.city) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-violet-600" />
                    {[shop.address, shop.city, shop.state, shop.pincode].filter(Boolean).join(', ')}
                  </span>
                )}
                {shop.ratingCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    {Number(shop.ratingAvg).toFixed(1)} ({shop.ratingCount} {isHi ? 'रिव्यू' : 'reviews'})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Storefront Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {shopWhatsAppUrl && (
              <a
                href={shopWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold shadow-xs transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            )}
            {shop.phone && (
              <a
                href={`tel:${shop.phone}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-violet-400 text-xs font-bold transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-violet-600" />
                <span>{isHi ? 'कॉल करें' : 'Contact'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleShareShop}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-violet-400 text-xs font-bold transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-violet-600" />
              <span>{isHi ? 'शेयर करें' : 'Share'}</span>
            </button>
          </div>
        </div>

        {/* 2. STICKY SHOP NAVIGATION BAR */}
        <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 px-4 sm:px-6 overflow-x-auto">
          <div className="flex items-center gap-1 sm:gap-2 py-2 whitespace-nowrap">
            {[
              { id: 'home', label: isHi ? 'होम' : 'Home' },
              { id: 'products', label: isHi ? 'सभी प्रोडक्ट्स' : 'All Products' },
              { id: 'offers', label: isHi ? 'ऑफ़र' : 'Offers' },
              { id: 'about', label: isHi ? 'दुकान के बारे में' : 'About Shop' },
              { id: 'reviews', label: `${isHi ? 'रिव्यू' : 'Reviews'} (${reviews.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => scrollToSection(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeNav === tab.id
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-violet-50 dark:hover:bg-slate-800 hover:text-violet-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. SHOP SPECIAL OFFERS */}
      <section id="shop-section-offers">
        {coupons && coupons.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {coupons.map((c: any) => (
              <div
                key={c.id}
                className="rounded-2xl p-4 bg-gradient-to-br from-violet-50 via-white to-pink-50 dark:from-violet-950/40 dark:via-slate-900 dark:to-pink-950/20 border border-violet-200/80 dark:border-violet-800/70 flex items-center justify-between gap-3 shadow-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300 flex items-center justify-center shrink-0">
                    <Tag className="w-4 h-4" />
                  </div>
                  <div className="text-xs min-w-0">
                    <p className="font-extrabold text-violet-800 dark:text-violet-300">
                      {c.discountType === 'PERCENT' ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                    </p>
                    <p className="text-slate-500 truncate">Min order ₹{c.minOrderAmount}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(c.code);
                    showToast(`Copied coupon ${c.code}`, 'success');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-mono text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  {c.code} <Copy className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. SHOP PRODUCTS WITH FILTERS & SORTING */}
      <section id="shop-section-products" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCat('ALL')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                selectedCat === 'ALL'
                  ? 'bg-violet-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-violet-300'
              }`}
            >
              {isHi ? 'सभी' : 'All Products'}
            </button>
            {categories.map((cat: any) => (
              <button
                type="button"
                key={cat.id}
                onClick={() => setSelectedCat(cat.name)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                  selectedCat === cat.name
                    ? 'bg-violet-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-violet-300'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label="Sort products"
              className="saas-input py-1.5 px-2.5 text-xs font-semibold"
            >
              <option value="featured">{isHi ? 'लोकप्रिय' : 'Featured'}</option>
              <option value="newest">{isHi ? 'नए उत्पाद' : 'Newest Arrivals'}</option>
              <option value="price_asc">{isHi ? 'कम से ज़्यादा कीमत' : 'Price: Low to High'}</option>
              <option value="price_desc">{isHi ? 'ज़्यादा से कम कीमत' : 'Price: High to Low'}</option>
            </select>

            <label className="text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded text-violet-600 focus:ring-violet-500"
              />
              {isHi ? 'उपलब्ध स्टॉक' : 'In Stock Only'}
            </label>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadShop();
              }}
              className="flex items-center gap-1.5 w-full sm:w-auto"
            >
              <div className="relative flex-1 sm:flex-initial min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder={isHi ? 'इस दुकान में खोजें...' : 'Search in this shop...'}
                  className="saas-input pl-8 py-1.5 text-xs w-full sm:w-52"
                />
              </div>
              <button type="submit" className="px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shrink-0">
                {isHi ? 'खोजें' : 'Find'}
              </button>
            </form>
          </div>
        </div>

        {sortedProducts.length === 0 ? (
          <div className="saas-card p-10 text-center space-y-2">
            <Package className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-bold text-base">{isHi ? 'इस दुकान में कोई प्रोडक्ट नहीं मिला' : 'No Products Found in This Store'}</h3>
            <p className="text-xs text-slate-500">{isHi ? 'कृपया फ़िल्टर हटाकर दोबारा देखें।' : 'Check back later or clear search filters.'}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-5">
            {sortedProducts.map((p: any) => (
              <MarketplaceProductCard
                key={p.id}
                product={p}
                shopOverride={{ id: shop.id, name: shop.name, isOpen: shop.isOpen }}
              />
            ))}
          </div>
        )}
      </section>

      {/* 5. ABOUT THIS SHOP */}
      <section id="shop-section-about" className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 space-y-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Info className="w-5 h-5 text-violet-600" />
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {isHi ? 'दुकान के बारे में' : 'About This Shop'}
          </h2>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {shop.description || `${shop.name} is a registered ${shop.category || 'local retail'} store on DukaanOS.`}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 space-y-1">
            <span className="text-slate-500 font-semibold flex items-center gap-1"><Sparkles className="w-3.5 h-3.5 text-violet-600" /> Category</span>
            <p className="font-bold text-slate-900 dark:text-white">{shop.category || 'General Store'}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 space-y-1">
            <span className="text-slate-500 font-semibold flex items-center gap-1"><Truck className="w-3.5 h-3.5 text-violet-600" /> Fulfillment</span>
            <p className="font-bold text-slate-900 dark:text-white">
              {[shop.supportsDelivery ? 'Delivery' : '', shop.supportsPickup ? 'Store Pickup' : ''].filter(Boolean).join(' & ') || 'Contact store'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 space-y-1">
            <span className="text-slate-500 font-semibold flex items-center gap-1"><ShoppingBag className="w-3.5 h-3.5 text-violet-600" /> Delivery Fee / Min</span>
            <p className="font-bold text-slate-900 dark:text-white">
              {shop.deliveryFee > 0 ? `₹${shop.deliveryFee}` : 'Free'}
              {shop.minOrderAmount > 0 ? ` • Min ₹${shop.minOrderAmount}` : ''}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 space-y-1">
            <span className="text-slate-500 font-semibold flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Status</span>
            <p className="font-bold text-slate-900 dark:text-white">
              {shop.isVerified ? 'Verified Seller' : 'Registered Store'}
            </p>
          </div>
        </div>
      </section>

      {/* 6. CUSTOMER REVIEWS */}
      <section id="shop-section-reviews" className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-violet-600" />
            <h2 className="font-display text-lg font-extrabold">
              {isHi ? 'ग्राहक रिव्यू' : 'Customer Reviews'} ({reviews.length})
            </h2>
          </div>
          {shop.ratingCount > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-extrabold">
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>{Number(shop.ratingAvg).toFixed(1)} / 5</span>
            </div>
          )}
        </div>

        {/* Genuine Rating Breakdown */}
        {ratingBreakdown.total > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 max-w-2xl">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = ratingBreakdown.counts[star] || 0;
              const pct = Math.round((count / ratingBreakdown.total) * 100);
              return (
                <div key={star} className="flex items-center gap-2 text-xs">
                  <span className="font-bold w-6">{star}★</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-slate-500 w-5 text-right">{count}</span>
                </div>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleReviewSubmit} className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
            <h3 className="font-bold text-sm">{isHi ? 'इस दुकान को रेट करें' : 'Rate this Store'}</h3>
            <div>
              <label className="text-xs font-semibold block mb-1">{isHi ? 'रेटिंग (1-5)' : 'Rating (1-5)'}</label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="saas-input w-full text-xs"
              >
                <option value={5}>5 Stars — Excellent</option>
                <option value={4}>4 Stars — Good</option>
                <option value={3}>3 Stars — Average</option>
                <option value={2}>2 Stars — Poor</option>
                <option value={1}>1 Star — Terrible</option>
              </select>
            </div>
            <input
              type="text"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder={isHi ? 'शीर्षक (वैकल्पिक)' : 'Headline (optional)'}
              className="saas-input w-full text-xs"
            />
            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={isHi ? 'अपना अनुभव लिखें...' : 'Share your experience with this shop...'}
              className="saas-input w-full text-xs"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold"
            >
              {submittingReview ? 'Submitting...' : isHi ? 'रिव्यू सबमिट करें' : 'Submit Review'}
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {reviews.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                {isHi ? `अभी कोई रिव्यू नहीं है। ${shop.name} का पहला रिव्यू दें!` : `No reviews yet. Be the first to review ${shop.name}!`}
              </p>
            ) : (
              reviews.map((r: any) => (
                <div key={r.id} className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs">{r.customerName}</span>
                      {r.isVerifiedPurchase && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                          Verified Order
                        </span>
                      )}
                      {r.createdAt && (
                        <span className="text-[10px] text-slate-400">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 shrink-0">
                      <Star className="w-3.5 h-3.5 fill-current" /> {r.rating}/5
                    </span>
                  </div>
                  {r.title && <p className="text-xs font-bold">{r.title}</p>}
                  {r.comment && <p className="text-xs text-slate-600 dark:text-slate-400">{r.comment}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
