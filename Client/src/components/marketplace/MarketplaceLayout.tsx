import React, { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Store,
  Search,
  ShoppingCart,
  User,
  Sun,
  Moon,
  Bell,
  Package,
  MapPin,
  LayoutDashboard,
  Menu,
  X,
  HelpCircle,
  Heart,
  LogOut,
  ChevronDown,
  Settings,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useTheme } from '../../context/ThemeContext.js';
import { useCart } from '../../context/CartContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useAutoHideNav } from '../../hooks/useAutoHideNav.js';
import { LanguageSwitcher } from '../ui/LanguageSwitcher.js';
import { NotificationBell } from '../notifications/NotificationBell.js';
import { apiRequest } from '../../services/api.js';
import { formatReceiptCurrency } from '../../utils/format.js';
import { resolveMediaUrl } from '../../utils/imageUtils.js';
import { MobileBottomNav } from '../navigation/MobileBottomNav.js';
import { Footer } from '../navigation/Footer.js';

export const MarketplaceLayout: React.FC = () => {
  const { user, shops, activeShop, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { itemCount } = useCart();
  const { language, t } = useLanguage();
  const isHi = language === 'hi';
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Derive role strictly from authenticated backend user state
  const isSuperAdmin = Boolean(user?.isSuperAdmin || user?.accountType === 'ADMIN');
  const isShopkeeper = Boolean(user && !isSuperAdmin && (user.accountType === 'MERCHANT' || shops.length > 0));
  const isCustomer = Boolean(user && !isSuperAdmin && !isShopkeeper);
  const ownedShop = activeShop || shops[0]?.shop || null;
  const notifViewAllPath = isSuperAdmin
    ? '/founder/notifications'
    : isShopkeeper
    ? '/notifications'
    : '/marketplace/notifications';

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [cityQuery, setCityQuery] = useState(searchParams.get('city') || '');
  const [availableCities, setAvailableCities] = useState<Array<{ city: string; count: number }>>([]);
  const [showCityMenu, setShowCityMenu] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestedProducts, setSuggestedProducts] = useState<any[]>([]);
  const [suggestedShops, setSuggestedShops] = useState<any[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const cityContainerRef = useRef<HTMLDivElement>(null);
  const catMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const QUICK_CATEGORIES = [
    { label: language === 'hi' ? 'किराना व ग्रोसरी' : 'Grocery & Kirana', value: 'Kirana & Grocery' },
    { label: language === 'hi' ? 'फैशन व कपड़े' : 'Fashion & Clothing', value: 'Clothing & Apparel' },
    { label: language === 'hi' ? 'इलेक्ट्रॉनिक्स' : 'Electronics', value: 'Mobile & Electronics' },
    { label: language === 'hi' ? 'ब्यूटी व पर्सनल केयर' : 'Beauty & Personal Care', value: 'Cosmetics & Beauty' },
    { label: language === 'hi' ? 'होम व किचन' : 'Home & Kitchen', value: 'Hardware & Electricals' },
    { label: language === 'hi' ? 'फुटवियर' : 'Footwear', value: 'Footwear & Bags' },
    { label: language === 'hi' ? 'स्टेशनरी' : 'Stationery', value: 'Stationery & Books' },
    { label: language === 'hi' ? 'फल व सब्ज़ियाँ' : 'Fruits & Vegetables', value: 'Fruits & Vegetables' },
  ];

  useEffect(() => {
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setSuggestionsOpen(false);
    setShowCityMenu(false);
    setProfileMenuOpen(false);
    setSearchQuery(searchParams.get('q') || '');
    setCityQuery(searchParams.get('city') || '');
  }, [location.pathname, location.search]);

  const [citiesLoaded, setCitiesLoaded] = useState(false);

  // Lazy-fetch city list only when the user interacts with the location picker
  const loadCitiesIfNeeded = () => {
    if (citiesLoaded) return;
    setCitiesLoaded(true);
    apiRequest<{ cities?: Array<{ city: string; count: number }> }>('/marketplace/home')
      .then((res) => setAvailableCities(res?.cities || []))
      .catch(() => setAvailableCities([]));
  };

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
      if (cityContainerRef.current && !cityContainerRef.current.contains(e.target as Node)) {
        setShowCityMenu(false);
      }
      if (catMenuRef.current && !catMenuRef.current.contains(e.target as Node)) {
        setCatMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestedProducts([]);
      setSuggestedShops([]);
      return;
    }
    let cancelled = false;
    setLoadingSuggestions(true);
    const timer = setTimeout(() => {
      const pParams = new URLSearchParams({ q: trimmed, limit: '4' });
      const sParams = new URLSearchParams({ q: trimmed, limit: '3' });
      if (cityQuery.trim()) {
        pParams.set('city', cityQuery.trim());
        sParams.set('city', cityQuery.trim());
      }
      Promise.all([
        apiRequest<{ items: any[] }>(`/marketplace/products?${pParams.toString()}`),
        apiRequest<{ items: any[] }>(`/marketplace/shops?${sParams.toString()}`),
      ])
        .then(([pRes, sRes]) => {
          if (cancelled) return;
          setSuggestedProducts(pRes?.items || []);
          setSuggestedShops(sRes?.items || []);
        })
        .catch(() => {
          if (!cancelled) {
            setSuggestedProducts([]);
            setSuggestedShops([]);
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingSuggestions(false);
        });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, cityQuery]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileMenuOpen]);

  // Role-based notifications are handled by NotificationContext / NotificationBell

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (cityQuery.trim()) params.set('city', cityQuery.trim());
    navigate(`/marketplace/products?${params.toString()}`);
    setMobileMenuOpen(false);
  };

  const isNavHidden = useAutoHideNav(mobileMenuOpen || mobileSearchOpen);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] dark:bg-slate-950 text-[#1A1F36] dark:text-slate-100">
      {/* Top Navbar */}
      <header
        className={`sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b transition-[transform,box-shadow,border-color] duration-[260ms] ease-out will-change-transform md:translate-y-0 ${
          isNavHidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'
        } ${
          scrolled
            ? 'border-emerald-200/80 dark:border-slate-800 shadow-[0_8px_30px_-12px_rgba(6,95,70,0.16)]'
            : 'border-emerald-100/80 dark:border-slate-800 shadow-sm'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors shrink-0"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link to="/marketplace" className="flex items-center gap-2 group min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center text-white shadow-md shadow-violet-600/25 group-hover:scale-105 transition-transform shrink-0">
                <Store className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="leading-tight min-w-0">
                <span className="font-display font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white block truncate">
                  DukaanOS
                </span>
                <span className="hidden sm:block text-[10px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
                  Local Marketplace
                </span>
                <span className="sm:hidden flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 truncate max-w-[110px]">
                  <MapPin className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{cityQuery || 'All Cities'}</span>
                </span>
              </div>
            </Link>
          </div>

          {/* Location Selector + Search Bar with Live Suggestions (Desktop) */}
          <div ref={searchContainerRef} className="hidden md:block relative flex-1 max-w-2xl">
            <form
              onSubmit={handleSearch}
              className="flex items-center bg-[#F6F7FB] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/15"
            >
              {/* Location Picker */}
              <div ref={cityContainerRef} className="relative flex items-center gap-1.5 pl-2 pr-2 border-r border-slate-200 dark:border-slate-700 max-w-[165px]">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <input
                  type="text"
                  value={cityQuery}
                  onFocus={() => {
                    loadCitiesIfNeeded();
                    setShowCityMenu(true);
                  }}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Darbhanga, Bihar"
                  aria-label="Filter by city or location"
                  className="w-full bg-transparent text-xs font-semibold outline-none placeholder:text-slate-400"
                />
                {availableCities.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowCityMenu((v) => !v)}
                    className="text-slate-400 hover:text-emerald-600"
                    aria-label="Choose city"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                )}

                {showCityMenu && availableCities.length > 0 && (
                  <div className="absolute left-0 top-full mt-2 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-700 shadow-xl py-1.5 z-50">
                    <button
                      type="button"
                      onClick={() => {
                        setCityQuery('');
                        setShowCityMenu(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-between"
                    >
                      <span>All Cities</span>
                    </button>
                    {availableCities.map((c) => (
                      <button
                        key={c.city}
                        type="button"
                        onClick={() => {
                          setCityQuery(c.city);
                          setShowCityMenu(false);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-between"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 text-emerald-600" /> {c.city}
                        </span>
                        <span className="text-[10px] text-slate-400">{c.count}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSuggestionsOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSuggestionsOpen(true);
                }}
                placeholder={
                  language === 'hi'
                    ? 'किराना, उत्पाद या दुकान खोजें...'
                    : 'Search groceries, daily items, or local shops...'
                }
                aria-label="Search marketplace products"
                className="flex-1 bg-transparent px-3 py-1.5 text-sm outline-none placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSuggestedProducts([]);
                    setSuggestedShops([]);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-600 mr-1"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-purple-700 hover:from-violet-700 hover:to-purple-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{t('common.search')}</span>
              </button>
            </form>

            {/* Live Search Suggestions Dropdown */}
            {suggestionsOpen && searchQuery.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-700 shadow-2xl overflow-hidden z-50">
                {loadingSuggestions ? (
                  <div className="p-4 text-xs text-slate-500">Searching local shelves...</div>
                ) : suggestedProducts.length === 0 && suggestedShops.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500 flex items-center justify-between">
                    <span>No instant match for &quot;{searchQuery.trim()}&quot;</span>
                    <button
                      type="button"
                      onClick={(e) => handleSearch(e as any)}
                      className="text-emerald-700 font-bold hover:underline"
                    >
                      Search catalog →
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                    {suggestedShops.length > 0 && (
                      <div className="p-2.5">
                        <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Matching Local Shops
                        </p>
                        {suggestedShops.map((shop) => (
                          <Link
                            key={shop.id}
                            to={`/marketplace/shops/${shop.id}`}
                            onClick={() => setSuggestionsOpen(false)}
                            className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                <Store className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">{shop.name}</p>
                                <p className="text-[10px] text-slate-500 truncate">
                                  {shop.category} {shop.city ? `• ${shop.city}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className="text-[10px] font-bold text-emerald-700 shrink-0">Visit</span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {suggestedProducts.length > 0 && (
                      <div className="p-2.5">
                        <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Products
                        </p>
                        {suggestedProducts.map((prod) => (
                          <Link
                            key={prod.id}
                            to={`/marketplace/products/${prod.id}`}
                            onClick={() => setSuggestionsOpen(false)}
                            className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                                {prod.imageUrl ? (
                                  <img
                                    src={resolveMediaUrl(prod.imageUrl, { width: 80 }) || ''}
                                    alt={prod.name}
                                    width={32}
                                    height={32}
                                    loading="lazy"
                                    decoding="async"
                                    onError={(e) => {
                                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                                    }}
                                    className="w-full h-full object-contain p-0.5"
                                  />
                                ) : (
                                  <Package className="w-4 h-4 text-slate-400" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">{prod.name}</p>
                                <p className="text-[10px] text-slate-500 truncate">{prod.shop?.name}</p>
                              </div>
                            </div>
                            <span className="font-mono text-xs font-extrabold text-emerald-700 shrink-0">
                              {formatReceiptCurrency(prod.sellingPrice)}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            {/* Mobile Expandable Search Toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-violet-400 transition-colors"
              aria-label="Toggle search bar"
              aria-expanded={mobileSearchOpen}
            >
              {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            {/* Language switcher (desktop/tablet header; mobile inside drawer) */}
            <div className="hidden sm:block">
              <LanguageSwitcher variant="compact" />
            </div>

            {/* Real-time Notifications Bell for logged-in users */}
            {user && <NotificationBell viewAllPath={notifViewAllPath} />}

            {/* Theme toggle (desktop/tablet header; mobile inside drawer) */}
            <button
              type="button"
              onClick={toggleTheme}
              className="hidden sm:inline-flex p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-amber-300 hover:border-emerald-400 transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Wishlist Icon (Customers / Guests only — hidden from Shopkeepers & Admins) */}
            {(!user || isCustomer) && (
              <Link
                to={user ? '/marketplace/account?tab=wishlist' : '/login?role=customer'}
                className="hidden sm:inline-flex p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-violet-400 hover:text-violet-700 transition-colors"
                aria-label="Wishlist"
                title={isHi ? 'पसंदीदा' : 'Wishlist'}
              >
                <Heart className="w-4 h-4" />
              </Link>
            )}

            {/* Cart Button */}
            <Link
              to="/marketplace/cart"
              className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-violet-400 transition-colors"
              aria-label="Shopping Cart"
            >
              <ShoppingCart className="w-4 h-4" />
              {itemCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {itemCount}
                </span>
              )}
            </Link>

            {user ? (
              <>
                {isCustomer && (
                  <Link
                    to="/marketplace/orders"
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:border-emerald-400 transition-colors"
                  >
                    <Package className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t('marketplace.myOrders')}</span>
                  </Link>
                )}

                {isShopkeeper && (
                  <Link
                    to="/dashboard"
                    className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>{isHi ? 'डैशबोर्ड' : 'Shop Console'}</span>
                  </Link>
                )}

                {/* Role-Based Profile Dropdown */}
                <div ref={profileMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="menu"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 border border-emerald-200/70 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 transition-colors"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span className="max-w-[90px] truncate hidden sm:inline">{user.name.split(' ')[0]}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  {profileMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl py-2 z-50"
                    >
                      <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                          {user.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {user.email || user.phone}
                        </p>
                        <span className="mt-1 inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                          {isSuperAdmin
                            ? 'Super Admin'
                            : isShopkeeper
                            ? ownedShop?.name || (isHi ? 'दुकानदार' : 'Shopkeeper')
                            : isHi
                            ? 'ग्राहक'
                            : 'Customer'}
                        </span>
                      </div>

                      <div className="py-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {isShopkeeper ? (
                          <>
                            <Link
                              to="/marketplace/account"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <User className="w-4 h-4 text-emerald-600" />
                              <span>{isHi ? 'दुकानदार प्रोफ़ाइल' : 'Shopkeeper Profile'}</span>
                            </Link>
                            {ownedShop && (
                              <Link
                                to={`/shop/${encodeURIComponent(ownedShop.id)}`}
                                onClick={() => setProfileMenuOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                              >
                                <Store className="w-4 h-4 text-violet-600" />
                                <span>{isHi ? 'मेरी दुकान' : 'My Shop'}</span>
                              </Link>
                            )}
                            <Link
                              to="/dashboard"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <LayoutDashboard className="w-4 h-4 text-emerald-600" />
                              <span>{isHi ? 'दुकानदार डैशबोर्ड' : 'Shopkeeper Dashboard'}</span>
                            </Link>
                            <Link
                              to="/products"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <Package className="w-4 h-4 text-indigo-600" />
                              <span>{isHi ? 'प्रोडक्ट प्रबंधन' : 'Manage Products'}</span>
                            </Link>
                            <Link
                              to="/shop/orders"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <ShoppingBag className="w-4 h-4 text-amber-600" />
                              <span>{isHi ? 'ऑर्डर प्रबंधन' : 'Manage Orders'}</span>
                            </Link>
                            <Link
                              to="/settings"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <Settings className="w-4 h-4 text-slate-500" />
                              <span>{isHi ? 'दुकान सेटिंग्स' : 'Shop Settings'}</span>
                            </Link>
                            <Link
                              to="/notifications"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <Bell className="w-4 h-4 text-emerald-600" />
                              <span>{isHi ? 'सूचनाएं' : 'Notifications'}</span>
                            </Link>
                            <Link
                              to="/marketplace/support"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <HelpCircle className="w-4 h-4 text-sky-600" />
                              <span>{isHi ? 'मदद व सपोर्ट' : 'Help & Support'}</span>
                            </Link>
                          </>
                        ) : isSuperAdmin ? (
                          <>
                            <div className="flex items-center gap-2.5 px-4 py-2 text-slate-500">
                              <ShieldCheck className="w-4 h-4 text-emerald-600" />
                              <span>{isHi ? 'सुपर एडमिन खाता' : 'Super Admin Account'}</span>
                            </div>
                            <Link
                              to="/founder/notifications"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <Bell className="w-4 h-4 text-emerald-600" />
                              <span>{isHi ? 'सूचनाएं' : 'Notifications'}</span>
                            </Link>
                            <Link
                              to="/marketplace/support"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <HelpCircle className="w-4 h-4 text-sky-600" />
                              <span>{isHi ? 'मदद व सपोर्ट' : 'Help & Support'}</span>
                            </Link>
                          </>
                        ) : (
                          <>
                            <Link
                              to="/marketplace/account?tab=profile"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <User className="w-4 h-4 text-emerald-600" />
                              <span>{isHi ? 'मेरी प्रोफ़ाइल' : 'My Profile'}</span>
                            </Link>
                            <Link
                              to="/marketplace/orders"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <Package className="w-4 h-4 text-emerald-600" />
                              <span>{isHi ? 'मेरे ऑर्डर' : 'My Orders'}</span>
                            </Link>
                            <Link
                              to="/marketplace/account?tab=profile"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <MapPin className="w-4 h-4 text-violet-600" />
                              <span>{isHi ? 'डिलीवरी पते' : 'Saved Delivery Addresses'}</span>
                            </Link>
                            <Link
                              to="/marketplace/account?tab=wishlist"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <Heart className="w-4 h-4 text-pink-600" />
                              <span>{isHi ? 'पसंदीदा (Wishlist)' : 'Wishlist'}</span>
                            </Link>
                            <Link
                              to="/marketplace/notifications"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <Bell className="w-4 h-4 text-amber-600" />
                              <span>{isHi ? 'सूचनाएं' : 'Notifications'}</span>
                            </Link>
                            <Link
                              to="/marketplace/support"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800"
                            >
                              <HelpCircle className="w-4 h-4 text-sky-600" />
                              <span>{isHi ? 'मदद व सपोर्ट' : 'Help & Support'}</span>
                            </Link>
                          </>
                        )}
                      </div>

                      <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            logout();
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{isHi ? 'साइन आउट' : 'Sign Out'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/login?role=customer"
                  className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center px-3 sm:px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-700 hover:from-violet-700 hover:to-purple-800 text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Expandable Search & Location Bar */}
        <AnimatePresence>
          {mobileSearchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16 }}
              className="md:hidden border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
            >
              <form onSubmit={handleSearch} className="p-3 space-y-2">
                <div className="flex items-center gap-2 bg-[#F6F7FB] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <input
                    type="text"
                    value={cityQuery}
                    onFocus={loadCitiesIfNeeded}
                    onChange={(e) => setCityQuery(e.target.value)}
                    placeholder={isHi ? 'शहर / लोकेशन (जैसे Darbhanga)' : 'City / Location (e.g. Darbhanga)'}
                    className="w-full bg-transparent text-xs font-semibold outline-none placeholder:text-slate-400"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center gap-2 bg-[#F6F7FB] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={isHi ? 'उत्पाद या दुकान खोजें...' : 'Search products or shops...'}
                      className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-700 text-white text-xs font-bold shrink-0"
                  >
                    {t('common.search')}
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Row 2: Secondary Marketplace Category & Quick Links Bar (Desktop) */}
        <div className="hidden md:block border-t border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-11 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1 lg:gap-2">
              <div ref={catMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setCatMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-xs font-bold hover:bg-violet-100 transition-colors"
                >
                  <Menu className="w-3.5 h-3.5" />
                  <span>{language === 'hi' ? 'सभी श्रेणियां' : 'All Categories'}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {catMenuOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-700 shadow-xl py-1.5 z-50">
                    {QUICK_CATEGORIES.map((cat) => (
                      <Link
                        key={cat.value}
                        to={`/marketplace/products?category=${encodeURIComponent(cat.value)}`}
                        onClick={() => setCatMenuOpen(false)}
                        className="block px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-violet-50 dark:hover:bg-slate-800 hover:text-violet-700"
                      >
                        {cat.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {[
                { to: '/marketplace', label: language === 'hi' ? 'होम' : 'Home' },
                { to: '/marketplace/shops', label: language === 'hi' ? 'दुकानें' : 'Shops' },
                { to: '/marketplace/products?sort=newest', label: language === 'hi' ? 'ऑफ़र' : 'Offers' },
                { to: '/#how-it-works', label: language === 'hi' ? 'कैसे काम करता है' : 'How It Works' },
                { to: '/register', label: language === 'hi' ? 'विक्रेता बनें' : 'Become a Seller' },
                { to: '/#why-dukaanos', label: language === 'hi' ? 'हमारे बारे में' : 'About' },
                { to: '/marketplace/support', label: language === 'hi' ? 'संपर्क' : 'Contact' },
              ].map((link) => (
                <Link
                  key={link.label}
                  to={link.to}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-violet-700 hover:bg-violet-50/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden border-t border-emerald-100 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-lg"
            >
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <LanguageSwitcher variant="compact" />
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
                    <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                  </button>
                </div>
                <form onSubmit={handleSearch} className="flex gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products or shops..."
                    className="flex-1 saas-input py-2 text-sm"
                  />
                  <button type="submit" className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">
                    Go
                  </button>
                </form>
                <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                  <Link to="/" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <Store className="w-4 h-4 text-emerald-600" /> DukaanOS Home
                  </Link>
                  <Link to="/marketplace/shops" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center gap-2">
                    <Store className="w-4 h-4 text-emerald-600" /> Local Shops
                  </Link>
                  <Link to="/marketplace/products" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center gap-2">
                    <Package className="w-4 h-4 text-emerald-600" /> All Products
                  </Link>
                  {isShopkeeper ? (
                    <>
                      <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-emerald-50 dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                        <LayoutDashboard className="w-4 h-4 text-emerald-600" /> Dashboard
                      </Link>
                      <Link to="/shop/orders" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-emerald-600" /> Manage Orders
                      </Link>
                      <Link to="/products" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center gap-2">
                        <Package className="w-4 h-4 text-emerald-600" /> Manage Products
                      </Link>
                      <Link to="/settings" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center gap-2">
                        <Settings className="w-4 h-4 text-emerald-600" /> Shop Settings
                      </Link>
                    </>
                  ) : isCustomer ? (
                    <>
                      <Link to="/marketplace/orders" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center gap-2">
                        <ShoppingCart className="w-4 h-4 text-emerald-600" /> My Orders
                      </Link>
                      <Link to="/marketplace/account?tab=wishlist" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center gap-2">
                        <Heart className="w-4 h-4 text-emerald-600" /> Account &amp; Wishlist
                      </Link>
                    </>
                  ) : null}
                  <Link to="/marketplace/support" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-emerald-600" /> Help &amp; Support
                  </Link>
                  {!user && (
                    <>
                      <Link
                        to="/login?role=customer"
                        onClick={() => setMobileMenuOpen(false)}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center font-bold"
                      >
                        Login
                      </Link>
                      <Link
                        to="/register"
                        onClick={() => setMobileMenuOpen(false)}
                        className="p-2.5 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold"
                      >
                        Join Free
                      </Link>
                    </>
                  )}
                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setMobileMenuOpen(false);
                      }}
                      className="col-span-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center gap-2"
                    >
                      <LogOut className="w-4 h-4" /> Logout
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full overflow-x-clip pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0">
        <Outlet />
      </main>

      {/* Fixed Customer Mobile Bottom Navigation */}
      <MobileBottomNav role="CUSTOMER" />

      {/* Footer */}
      <div className="mt-8 sm:mt-14">
        <Footer hasMobileBottomNav variant="purple" />
      </div>
    </div>
  );
};
