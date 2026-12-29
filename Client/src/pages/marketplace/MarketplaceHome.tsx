import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Store,
  MapPin,
  Search,
  ShieldCheck,
  Truck,
  ShoppingBag,
  Tag,
  ArrowRight,
  Package,
  Copy,
  Sparkles,
  ShoppingBasket,
  Apple,
  Home,
  BookOpen,
  Smartphone,
  Shirt,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useToast } from '../../context/ToastContext.js';
import { MarketplaceProductCard, MarketplaceProductItem } from '../../components/marketplace/MarketplaceProductCard.js';
import { MarketplaceShopCard } from '../../components/marketplace/MarketplaceShopCard.js';

interface HomeData {
  stats: { totalShops: number; totalProducts: number };
  categories: Array<{ name: string; count: number }>;
  cities: Array<{ city: string; count: number }>;
  featuredShops: any[];
  featuredProducts: MarketplaceProductItem[];
  activeOffers: any[];
}

export const MarketplaceHome: React.FC = () => {
  const [data, setData] = useState<HomeData | null>(null);
  const [recentProducts, setRecentProducts] = useState<MarketplaceProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroQuery, setHeroQuery] = useState('');
  const [heroCity, setHeroCity] = useState('');

  const navigate = useNavigate();
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const loadHome = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      apiRequest<HomeData>('/marketplace/home'),
      apiRequest<{ items?: MarketplaceProductItem[] }>('/marketplace/products?sort=newest&inStockOnly=true&limit=4').catch(() => ({ items: [] })),
    ])
      .then(([res, newestRes]) => {
        setData(res);
        setRecentProducts(Array.isArray(newestRes?.items) ? newestRes.items.slice(0, 4) : []);
      })
      .catch((err) => setError(err.message || 'Failed to load marketplace data'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadHome();
  }, []);

  // Real-time shop open/closed updates on marketplace cards
  useEffect(() => {
    const onStatus = (ev: Event) => {
      const detailEv = (ev as CustomEvent<{ shopId: string; isOpen: boolean }>).detail;
      if (!detailEv?.shopId || typeof detailEv.isOpen !== 'boolean') return;
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          featuredShops: prev.featuredShops.map((s: any) =>
            s.id === detailEv.shopId ? { ...s, isOpen: detailEv.isOpen } : s
          ),
          featuredProducts: prev.featuredProducts.map((p: any) =>
            p.shop?.id === detailEv.shopId ? { ...p, shop: { ...p.shop, isOpen: detailEv.isOpen } } : p
          ),
        };
      });
      setRecentProducts((prev) =>
        prev.map((p: any) =>
          p.shop?.id === detailEv.shopId ? { ...p, shop: { ...p.shop, isOpen: detailEv.isOpen } } : p
        )
      );
    };
    const onFeaturedUpdated = () => {
      apiRequest<{ items?: any[] }>('/marketplace/featured-shops')
        .then((res) => {
          if (Array.isArray(res?.items)) {
            setData((prev) => (prev ? { ...prev, featuredShops: res.items!.slice(0, 10) } : prev));
          }
        })
        .catch(() => { });
    };
    window.addEventListener('dukaanos:shop-status-changed', onStatus);
    window.addEventListener('dukaanos:featured-shops-updated', onFeaturedUpdated);
    return () => {
      window.removeEventListener('dukaanos:shop-status-changed', onStatus);
      window.removeEventListener('dukaanos:featured-shops-updated', onFeaturedUpdated);
    };
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroQuery.trim()) params.set('q', heroQuery.trim());
    if (heroCity.trim()) params.set('city', heroCity.trim());
    navigate(`/marketplace/products?${params.toString()}`);
  };

  return (
    <div className="space-y-8 sm:space-y-12 pb-8 sm:pb-10">
      {/* 1. PURPLE-PINK GRADIENT HERO BANNER */}
      <section
        className="relative overflow-hidden text-white"
        style={{
          background: 'linear-gradient(125deg, #4C1D95 0%, #7C3AED 48%, #EC4899 100%)',
        }}
      >
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 bg-pink-300/25 rounded-full blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 w-80 h-80 bg-indigo-400/20 rounded-full blur-3xl" />

        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-12 lg:py-16 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-7 space-y-3.5 sm:space-y-5"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] sm:text-xs font-bold text-white backdrop-blur-xs">
              <Sparkles className="w-3.5 h-3.5 text-pink-200 shrink-0" />
              <span className="truncate">{isHi ? 'आपका विश्वसनीय लोकल मार्केटप्लेस' : 'Trusted Local Marketplace'}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.15]">
              {isHi ? (
                <>
                  आपका अपना बाजार,{' '}
                  <span className="text-pink-200">अब ऑनलाइन!</span>
                </>
              ) : (
                <>
                  Your Local Market,{' '}
                  <span className="text-pink-200">Just a Click Away.</span>
                </>
              )}
            </h1>

            <p className="text-sm sm:text-base text-white/90 max-w-2xl leading-relaxed">
              {isHi
                ? 'अपने आसपास की असली दुकानों से ज़रूरी सामान ऑनलाइन ऑर्डर करें। लाइव स्टॉक देखें और डिलीवरी या स्टोर पिकअप चुनें।'
                : 'Order everyday essentials directly from trusted neighborhood shops with live stock and easy delivery or pickup.'}
            </p>

            {/* Quick Marketplace Search */}
            <form
              onSubmit={handleHeroSearch}
              className="bg-white dark:bg-slate-900 p-2 rounded-2xl shadow-2xl flex flex-col sm:flex-row gap-2 max-w-2xl border border-white/30"
            >
              <div className="flex items-center gap-2 px-3 py-2 sm:w-44 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-700">
                <MapPin className="w-4 h-4 text-violet-600 shrink-0" />
                <input
                  type="text"
                  value={heroCity}
                  onChange={(e) => setHeroCity(e.target.value)}
                  placeholder="Darbhanga, Bihar"
                  className="w-full text-sm text-slate-900 dark:text-white bg-transparent outline-none placeholder:text-slate-400"
                />
              </div>
              <div className="flex items-center gap-2 px-3 py-2 flex-1">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder={isHi ? 'उत्पाद या दुकान खोजें...' : 'Search products or local shops...'}
                  className="w-full text-sm text-slate-900 dark:text-white bg-transparent outline-none placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-700 hover:from-violet-700 hover:to-purple-800 text-white text-sm font-bold transition-colors shrink-0 shadow-sm"
              >
                {isHi ? 'अभी खरीदें' : 'Shop Now'}
              </button>
            </form>

            {/* 4 Trust Indicators */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 max-w-2xl">
              {[
                { icon: Store, label: isHi ? 'लोकल दुकानें' : 'Local Shops' },
                { icon: ShieldCheck, label: isHi ? 'बेस्ट क्वालिटी' : 'Best Quality' },
                { icon: Tag, label: isHi ? 'सही दाम' : 'Great Prices' },
                { icon: Truck, label: isHi ? 'तेज़ डिलीवरी' : 'Fast Delivery' },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <div
                    key={t.label}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/15 border border-white/20 backdrop-blur-xs text-xs font-bold text-white"
                  >
                    <Icon className="w-4 h-4 text-pink-200 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Real Backend Counts */}
            {data && (
              <div className="flex flex-wrap items-center gap-6 pt-1 text-xs sm:text-sm text-white/90">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-pink-200" />
                  <strong className="text-white font-bold">{data.stats.totalShops}</strong> Registered Local Shops
                </div>
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-pink-200" />
                  <strong className="text-white font-bold">{data.stats.totalProducts}</strong> Listed Products
                </div>
              </div>
            )}
          </motion.div>

          {/* Right Lifestyle Shopping Image */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden border-2 sm:border-4 border-white/30 shadow-2xl aspect-[16/9] sm:aspect-[4/3] max-h-52 sm:max-h-none mx-auto w-full bg-purple-900/30">
              <img
                src="/images/marketplace-hero.jpg"
                alt="Happy shopper holding colorful local marketplace shopping bags"
                width={1200}
                height={900}
                loading="eager"
                decoding="async"
                {...({ fetchpriority: 'high' } as Record<string, string>)}
                className="w-full h-full object-cover object-top"
              />
            </div>
          </motion.div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-8 sm:space-y-12">
        {loading ? (
          <div className="space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="saas-card p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-rose-600">{error}</p>
            <button
              type="button"
              onClick={loadHome}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        ) : data && (
          <>
            {/* Active Offers (Real Coupons from Backend) */}
            {data.activeOffers.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2 text-slate-900 dark:text-white">
                    <Tag className="w-5 h-5 text-emerald-600" />
                    <span>{isHi ? 'विशेष ऑफ़र और कूपन' : 'Special Offers'}</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {data.activeOffers.map((offer) => (
                    <motion.div
                      key={offer.id}
                      whileHover={{ y: -2 }}
                      className="rounded-2xl p-4 bg-gradient-to-br from-emerald-50 via-white to-teal-50/60 dark:from-emerald-950/50 dark:via-slate-900 dark:to-teal-950/30 border border-emerald-200/80 dark:border-emerald-800/70 shadow-sm flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          {offer.discountType === 'PERCENT'
                            ? `${offer.discountValue}% OFF`
                            : `₹${offer.discountValue} OFF`}
                        </p>
                        <p className="text-sm font-bold truncate text-slate-900 dark:text-white">{offer.title}</p>
                        <p className="text-[11px] text-slate-500">Min order ₹{offer.minOrderAmount}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(offer.code);
                          showToast(`Coupon ${offer.code} copied!`, 'success');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-mono text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-xs transition-colors"
                      >
                        <span>{offer.code}</span>
                        <Copy className="w-3 h-3" />
                      </button>
                    </motion.div>
                  ))}
                </div>
              </section>
            )}

            {/* 3. SHOP BY CATEGORY (8 Pastel Cards) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {isHi ? 'श्रेणी के अनुसार खरीदें' : 'Shop by Category'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isHi ? 'अपनी पसंदीदा लोकल कैटेगरी चुनें' : 'Browse local products across popular categories'}
                  </p>
                </div>
                <Link
                  to="/marketplace/products"
                  className="text-xs font-bold text-violet-700 dark:text-violet-400 hover:underline flex items-center gap-1"
                >
                  {isHi ? 'सभी देखें' : 'View All'} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 -mx-3 px-3 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 lg:grid-cols-8 sm:gap-3 scrollbar-none">
                {[
                  { label: isHi ? 'किराना' : 'Grocery & Kirana', value: 'Kirana & Grocery', icon: ShoppingBasket, bg: 'from-violet-50 to-purple-100/80 border-violet-200 text-violet-700' },
                  { label: isHi ? 'फैशन व कपड़े' : 'Fashion & Clothing', value: 'Clothing & Apparel', icon: Shirt, bg: 'from-pink-50 to-rose-100/80 border-pink-200 text-pink-700' },
                  { label: isHi ? 'इलेक्ट्रॉनिक्स' : 'Electronics', value: 'Mobile & Electronics', icon: Smartphone, bg: 'from-sky-50 to-blue-100/80 border-sky-200 text-sky-700' },
                  { label: isHi ? 'ब्यूटी केयर' : 'Beauty & Personal Care', value: 'Cosmetics & Beauty', icon: Sparkles, bg: 'from-fuchsia-50 to-pink-100/80 border-fuchsia-200 text-fuchsia-700' },
                  { label: isHi ? 'होम व किचन' : 'Home & Kitchen', value: 'Hardware & Electricals', icon: Home, bg: 'from-amber-50 to-orange-100/80 border-amber-200 text-amber-700' },
                  { label: isHi ? 'फुटवियर' : 'Footwear', value: 'Footwear & Bags', icon: ShoppingBag, bg: 'from-indigo-50 to-blue-100/80 border-indigo-200 text-indigo-700' },
                  { label: isHi ? 'स्टेशनरी' : 'Stationery', value: 'Stationery & Books', icon: BookOpen, bg: 'from-teal-50 to-cyan-100/80 border-teal-200 text-teal-700' },
                  { label: isHi ? 'फल व सब्ज़ियाँ' : 'Fruits & Vegetables', value: 'Fruits & Vegetables', icon: Apple, bg: 'from-lime-50 to-emerald-100/80 border-lime-200 text-emerald-700' },
                ].map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <motion.div
                      key={cat.value}
                      whileHover={{ y: -3 }}
                      transition={{ duration: 0.16 }}
                      className="snap-start shrink-0 w-[92px] sm:w-auto"
                    >
                      <Link
                        to={`/marketplace/products?category=${encodeURIComponent(cat.value)}`}
                        className={`h-full rounded-2xl border bg-gradient-to-br p-3 sm:p-3.5 flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2 shadow-xs hover:shadow-md transition-shadow ${cat.bg}`}
                      >
                        <div className="w-11 h-11 rounded-2xl bg-white/90 shadow-xs flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-bold text-slate-800 leading-tight line-clamp-2">
                          {cat.label}
                        </span>
                      </Link>
                    </motion.div>
                  );
                })}
              </div>
            </section>

            {/* 4. FEATURED LOCAL SHOPS (Max 10: Desktop 5×2, Tablet 3 cols, Mobile 2 cols) */}
            <section id="featured-local-shops" className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {isHi ? 'प्रमुख लोकल दुकानें' : 'Featured Local Shops'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isHi ? 'आपके आसपास की असली पंजीकृत दुकानें' : 'Approved and active neighborhood stores accepting online orders'}
                  </p>
                </div>
                <Link
                  to="/marketplace/shops"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800 text-xs font-bold text-violet-700 dark:text-violet-300 hover:bg-violet-100 transition-colors"
                >
                  <span>{isHi ? 'सभी दुकानें देखें' : 'View All Shops'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {data.featuredShops.length === 0 ? (
                <div className="saas-card p-10 text-center space-y-3">
                  <Store className="w-10 h-10 text-violet-600 mx-auto opacity-80" />
                  <h3 className="text-base font-bold">
                    {isHi ? 'अभी कोई स्वीकृत दुकान उपलब्ध नहीं है' : 'No Approved Stores Listed Yet'}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    {isHi
                      ? 'सुपर एडमिन द्वारा स्वीकृत सक्रिय दुकानें यहाँ अपने-आप दिखाई देंगी।'
                      : 'Active shops approved by Super Admin will appear here automatically.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                  {data.featuredShops.slice(0, 10).map((shop) => (
                    <MarketplaceShopCard key={shop.id} shop={shop} />
                  ))}
                </div>
              )}
            </section>

            {/* 5. PROMOTIONAL BANNER (Purple-Pink Gradient) */}
            <section
              className="rounded-3xl overflow-hidden p-6 sm:p-10 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6"
              style={{
                background: 'linear-gradient(120deg, #4C1D95 0%, #7C3AED 50%, #EC4899 100%)',
              }}
            >
              <div className="space-y-2 text-center md:text-left">
                <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-[11px] font-extrabold uppercase tracking-wider">
                  {data.activeOffers.length > 0
                    ? data.activeOffers[0].discountType === 'PERCENT'
                      ? `LIVE OFFER: ${data.activeOffers[0].discountValue}% OFF`
                      : `LIVE OFFER: ₹${data.activeOffers[0].discountValue} OFF`
                    : isHi
                      ? 'लोकल मार्केटप्लेस'
                      : 'DukaanOS Local Shopping'}
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                  {isHi ? 'बड़ी बचत, बड़ी खुशियाँ!' : 'Big Savings, Big Happiness!'}
                </h2>
                <p className="text-xs sm:text-sm text-white/90 max-w-xl">
                  {data.activeOffers.length > 0
                    ? `Use coupon ${data.activeOffers[0].code} on orders above ₹${data.activeOffers[0].minOrderAmount}. Genuine offer from a registered DukaanOS store.`
                    : isHi
                      ? 'अपनी पसंदीदा लोकल दुकानों से सीधा ऑर्डर करें — असली दाम, कोई छुपा शुल्क नहीं।'
                      : 'Shop directly from trusted neighborhood stores with transparent live pricing and zero hidden charges.'}
                </p>
              </div>
              <Link
                to="/marketplace/products"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-white text-purple-900 hover:bg-pink-50 text-sm font-extrabold shadow-lg transition-transform hover:-translate-y-0.5 shrink-0"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{isHi ? 'अभी खरीदें' : 'Shop Now'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </section>

            {/* 6. POPULAR PRODUCTS NEAR YOU (Max 12: Desktop 4×3, Tablet 3 cols, Mobile 2 cols) */}
            <section id="popular-products" className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {isHi ? 'आपके आसपास लोकप्रिय प्रोडक्ट्स' : 'Popular Products Near You'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isHi ? 'लोकल दुकानों के लाइव स्टॉक से सीधे उपलब्ध सामान' : 'Real-time inventory directly from local store shelves'}
                  </p>
                </div>
                <Link
                  to="/marketplace/products"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800 text-xs font-bold text-violet-700 dark:text-violet-300 hover:bg-violet-100 transition-colors"
                >
                  <span>{isHi ? 'सभी प्रोडक्ट्स देखें' : 'View All Products'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {data.featuredProducts.length === 0 ? (
                <div className="saas-card p-10 text-center space-y-2">
                  <Package className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold">
                    {isHi ? 'अभी कोई प्रोडक्ट सूचीबद्ध नहीं है' : 'No Marketplace Products Listed Yet'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {isHi
                      ? 'सत्यापित दुकानदारों द्वारा जोड़े गए प्रोडक्ट्स यहाँ अपने-आप दिखेंगे।'
                      : 'Products published by verified local shops will appear here automatically.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
                    {data.featuredProducts.slice(0, 12).map((product) => (
                      <MarketplaceProductCard key={product.id} product={product} />
                    ))}
                  </div>
                  <div className="flex justify-center pt-1">
                    <Link
                      to="/marketplace/products"
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-700 hover:from-violet-700 hover:to-purple-800 text-white text-xs sm:text-sm font-bold shadow-sm transition-all hover:-translate-y-0.5"
                    >
                      <span>{isHi ? 'सभी प्रोडक्ट्स देखें' : 'View All Products'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </>
              )}
            </section>

            {/* 7. 4 COLORFUL HORIZONTAL BENEFIT CARDS */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  icon: Truck,
                  title: isHi ? 'तेज़ व भरोसेमंद डिलीवरी' : 'Fast & Reliable Delivery',
                  desc: isHi ? 'आसपास की दुकानों से सीधे आपके दरवाज़े तक।' : 'Direct from nearby shops to your doorstep.',
                  bg: 'from-violet-50 to-purple-100/80 border-violet-200 text-violet-700',
                },
                {
                  icon: ShieldCheck,
                  title: isHi ? 'भरोसेमंद लोकल विक्रेता' : 'Trusted Local Sellers',
                  desc: isHi ? 'सत्यापित दुकानें और असली स्टॉक।' : 'Verified neighborhood stores with live stock.',
                  bg: 'from-pink-50 to-rose-100/80 border-pink-200 text-pink-700',
                },
                {
                  icon: ShoppingBag,
                  title: isHi ? 'आसान ऑर्डरिंग व सपोर्ट' : 'Easy Ordering & Support',
                  desc: isHi ? 'WhatsApp और टिकट सपोर्ट हमेशा उपलब्ध।' : 'Simple checkout backed by real WhatsApp support.',
                  bg: 'from-sky-50 to-blue-100/80 border-sky-200 text-sky-700',
                },
                {
                  icon: Store,
                  title: isHi ? 'लोकल खरीदें, लोकल बढ़ाएं' : 'Shop Local, Support Local',
                  desc: isHi ? 'अपने शहर के व्यापारियों को सशक्त बनाएं।' : 'Every order helps a local Indian business grow.',
                  bg: 'from-emerald-50 to-teal-100/80 border-emerald-200 text-emerald-700',
                },
              ].map((b) => {
                const Icon = b.icon;
                return (
                  <div
                    key={b.title}
                    className={`rounded-2xl border bg-gradient-to-br p-5 flex items-start gap-3.5 shadow-xs ${b.bg}`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white/90 shadow-xs flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-slate-900">{b.title}</h3>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{b.desc}</p>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* 6. RECENTLY ADDED PRODUCTS (Max 4: Desktop 4×1, Tablet 2×2, Mobile 2×2) */}
            {recentProducts.length > 0 && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                      {isHi ? 'हाल ही में जोड़े गए उत्पाद' : 'Recently Added Products'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isHi
                        ? 'लोकल दुकानों में नए उपलब्ध उत्पाद'
                        : 'Freshly listed items straight from local DukaanOS merchants'}
                    </p>
                  </div>
                  <Link
                    to="/marketplace/products?sort=newest"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-50 dark:bg-violet-950/60 border border-violet-200 dark:border-violet-800 text-xs font-bold text-violet-700 dark:text-violet-300 hover:bg-violet-100 transition-colors"
                  >
                    <span>{isHi ? 'सभी प्रोडक्ट्स देखें' : 'View All Products'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">
                  {recentProducts.slice(0, 4).map((product) => (
                    <MarketplaceProductCard key={`new-${product.id}`} product={product} />
                  ))}
                </div>
              </section>
            )}

            {/* 7. WHY CHOOSE DUKAANOS */}
            <motion.section
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45 }}
              className="rounded-3xl bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/30 border border-emerald-100 dark:border-slate-800 p-6 sm:p-8 space-y-6"
            >
              <div className="text-center max-w-xl mx-auto space-y-1.5">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {isHi ? 'DukaanOS ही क्यों चुनें?' : 'Why Choose DukaanOS?'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  {isHi
                    ? 'अपनी आसपास की दुकानों का भरोसा और ऑनलाइन शॉपिंग की सुविधा एक साथ।'
                    : 'The trust of your neighborhood stores combined with effortless online ordering.'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    icon: Store,
                    title: isHi ? 'लोकल से खरीदें' : 'Shop Locally',
                    desc: isHi
                      ? 'अपने शहर और मोहल्ले की दुकानों को सीधे सपोर्ट करें।'
                      : 'Support verified local shops right in your neighborhood.',
                  },
                  {
                    icon: ShieldCheck,
                    title: isHi ? 'भरोसेमंद विक्रेता' : 'Trusted Local Sellers',
                    desc: isHi
                      ? 'लाइव स्टॉक और पारदर्शी दाम सीधे दुकान के सिस्टम से।'
                      : 'Real inventory and honest store pricing synced directly.',
                  },
                  {
                    icon: ShoppingBag,
                    title: isHi ? 'आसान ऑर्डरिंग' : 'Easy Ordering',
                    desc: isHi
                      ? 'कुछ ही क्लिक में सामान चुनें और सुरक्षित ऑर्डर करें।'
                      : 'Add products, pick clothing sizes, and place orders in seconds.',
                  },
                  {
                    icon: Truck,
                    title: isHi ? 'सुविधाजनक शॉपिंग' : 'Convenient Shopping',
                    desc: isHi
                      ? 'होम डिलीवरी या दुकान से तुरंत पिकअप का विकल्प।'
                      : 'Choose doorstep delivery or quick store counter pickup.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100/90 dark:border-slate-800 p-5 shadow-xs space-y-2.5"
                    >
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white">{item.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </motion.section>
          </>
        )}
      </div>
    </div>
  );
};
