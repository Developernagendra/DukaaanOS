import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Store,
  LogOut,
  ChevronDown,
  Menu,
  User,
  ChevronRight,
  Sun,
  Moon,
  Search,
  HelpCircle,
  Settings,
  ShoppingBag,
  Volume2,
  VolumeX,
  Power,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAutoHideNav } from '../hooks/useAutoHideNav.js';
import { useTheme } from '../context/ThemeContext.js';
import { useToast } from '../context/ToastContext.js';
import { useNotifications } from '../context/NotificationContext.js';
import { apiRequest } from '../services/api.js';
import { resolveMediaUrl } from '../utils/imageUtils.js';
import { LanguageSwitcher } from './ui/LanguageSwitcher.js';
import { NotificationBell } from './notifications/NotificationBell.js';

interface NavbarProps {
  onToggleMobileNav: () => void;
  isMobileNavOpen?: boolean;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

const ROUTE_TITLES: Record<string, { en: string; hi: string }> = {
  '/': { en: 'Dashboard', hi: 'डैशबोर्ड' },
  '/dashboard': { en: 'Dashboard', hi: 'डैशबोर्ड' },
  '/dashboard/ai-assistant': { en: 'AI Dukaan Assistant', hi: 'AI दुकान असिस्टेंट' },
  '/pos': { en: 'Billing / POS', hi: 'बिलिंग काउंटर (POS)' },
  '/shop/orders': { en: 'Online Orders', hi: 'ऑनलाइन ऑर्डर' },
  '/sales': { en: 'Invoices', hi: 'बिल / Invoices' },
  '/products': { en: 'Products', hi: 'प्रोडक्ट्स' },
  '/inventory': { en: 'Inventory / Stock', hi: 'स्टॉक / Inventory' },
  '/customers': { en: 'Customers', hi: 'ग्राहक सूची' },
  '/khata': { en: 'Khata / Udhaar', hi: 'उधार / Khata' },
  '/purchases': { en: 'Purchases', hi: 'खरीदारी (Purchases)' },
  '/suppliers': { en: 'Suppliers', hi: 'सप्लायर' },
  '/expenses': { en: 'Expenses', hi: 'खर्चे (Expenses)' },
  '/payments': { en: 'Payments', hi: 'भुगतान (Payments)' },
  '/offers': { en: 'Offers & Discounts', hi: 'ऑफ़र व कूपन' },
  '/notifications': { en: 'Notifications', hi: 'सूचनाएं' },
  '/subscription': { en: 'Subscription', hi: 'प्लान व बिलिंग' },
  '/reports': { en: 'Reports', hi: 'रिपोर्ट्स' },
  '/staff': { en: 'Team & Access', hi: 'टीम व स्टाफ' },
  '/settings': { en: 'Shop Settings', hi: 'दुकान सेटिंग्स' },
};

export const Navbar: React.FC<NavbarProps> = ({ onToggleMobileNav, isMobileNavOpen = false }) => {
  const { user, shops, activeShop, activeRole, logout, setActiveShopId, refreshUser } = useAuth();
  const { language, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const { soundPrefs, enableSound, updateSoundPrefs } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);
  const statusInFlightRef = useRef(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLogoBroken(false);
  }, [activeShop?.logoUrl]);

  const shopLogoSrc = !logoBroken ? resolveMediaUrl(activeShop?.logoUrl, { width: 96 }) : null;
  const canToggleShopStatus = activeRole === 'OWNER' || activeRole === 'MANAGER';
  const isShopOpen = activeShop?.isOpen !== false;

  const handleToggleShopOpen = async () => {
    if (!activeShop || !canToggleShopStatus || statusInFlightRef.current) return;
    const targetOpen = !isShopOpen;
    statusInFlightRef.current = true;
    setTogglingStatus(true);
    try {
      const updated = await apiRequest<{ id: string; isOpen: boolean; updatedAt?: string }>(
        `/shops/${activeShop.id}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ isOpen: targetOpen }),
        }
      );
      const confirmedOpen = updated?.isOpen !== false;
      window.dispatchEvent(
        new CustomEvent('dukaanos:shop-status-changed', {
          detail: { shopId: activeShop.id, isOpen: confirmedOpen, updatedAt: updated?.updatedAt },
        })
      );
      await refreshUser();
      showToast(
        confirmedOpen
          ? language === 'hi'
            ? 'आपकी दुकान अब खुली है (OPEN)'
            : 'Your shop is now OPEN for orders'
          : language === 'hi'
          ? 'आपकी दुकान अब बंद है (CLOSED)'
          : 'Your shop is now CLOSED for new orders',
        confirmedOpen ? 'success' : 'info'
      );
    } catch (err: any) {
      // Do not alter UI state on error; previous confirmed status remains active
      showToast(err.message || 'Could not update shop status. Please try again.', 'error');
    } finally {
      statusInFlightRef.current = false;
      setTogglingStatus(false);
    }
  };

  const handleToggleSound = async () => {
    if (!soundPrefs.enabled) {
      await enableSound();
      updateSoundPrefs({ enabled: true });
      showToast(language === 'hi' ? 'अलर्ट साउंड चालू' : 'Order alert sound enabled', 'success');
    } else {
      updateSoundPrefs({ enabled: false });
      showToast(language === 'hi' ? 'अलर्ट साउंड बंद' : 'Order alert sound muted', 'info');
    }
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close profile menu on outside click
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const currentRouteMeta = ROUTE_TITLES[location.pathname] || {
    en: 'DukaanOS',
    hi: 'दुकानOS',
  };
  const pageTitle = language === 'hi' ? currentRouteMeta.hi : currentRouteMeta.en;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    if (!q) {
      navigate('/products');
      return;
    }
    navigate(`/products?search=${encodeURIComponent(q)}`);
    setQuickSearch('');
  };

  const isNavHidden = useAutoHideNav(isMobileNavOpen);

  return (
    <header
      className={`h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-40 select-none transition-[transform,box-shadow,border-color] duration-[260ms] ease-out will-change-transform md:translate-y-0 ${
        isNavHidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'
      } ${
        scrolled
          ? 'border-emerald-200/80 dark:border-slate-800 shadow-[0_6px_24px_-12px_rgba(6,78,59,0.16)]'
          : 'border-slate-200/80 dark:border-slate-800'
      }`}
    >
      {/* Left: Mobile Menu Toggle, Logo & Breadcrumb */}
      <div className="flex items-center space-x-2.5 sm:space-x-3.5 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileNav}
          className="md:hidden p-2 text-slate-600 dark:text-slate-300 hover:text-[#059669] hover:bg-[#D1FAE5]/40 dark:hover:bg-slate-800 rounded-xl transition-colors flex-shrink-0"
          aria-label={isMobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMobileNavOpen}
        >
          <Menu className="w-5 h-5" />
        </button>

        <Link to="/dashboard" className="flex items-center space-x-2.5 flex-shrink-0 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#059669] to-[#064E3B] flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform overflow-hidden">
            {shopLogoSrc ? (
              <img
                src={shopLogoSrc}
                alt={activeShop?.name || 'Shop'}
                onError={() => setLogoBroken(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Store className="w-5 h-5" />
            )}
          </div>
          <div className="hidden sm:block max-w-[140px]">
            <span className="font-display font-extrabold text-sm text-[#1E293B] dark:text-white tracking-tight leading-none block truncate">
              {activeShop?.name || 'DukaanOS'}
            </span>
            <span className="text-[10px] text-[#059669] dark:text-emerald-400 font-semibold leading-none mt-0.5 block">
              DukaanOS Shop
            </span>
          </div>
        </Link>

        <div className="hidden md:flex items-center space-x-2 pl-3 border-l border-slate-200 dark:border-slate-800 min-w-0">
          <span className="text-xs text-slate-400 font-medium">Dukaan</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#059669] flex-shrink-0" />
          <h2 className="text-sm font-bold text-[#1E293B] dark:text-slate-100 truncate tracking-tight">
            {pageTitle}
          </h2>
        </div>
      </div>

      {/* Center: Global Quick Search (Desktop) */}
      <form
        onSubmit={handleSearchSubmit}
        className="hidden lg:flex items-center relative flex-1 max-w-sm mx-2"
      >
        <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={quickSearch}
          onChange={(e) => setQuickSearch(e.target.value)}
          placeholder={language === 'hi' ? 'प्रोडक्ट खोजें...' : 'Search products in shop...'}
          className="w-full bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-[#1E293B] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15 transition-all"
        />
      </form>

      {/* Right: Shop Switcher, Notifications, Help, Theme, Language & Profile Dropdown */}
      <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
        {shops.length > 1 && (
          <div className="relative hidden xl:block">
            <select
              value={activeShop?.id || ''}
              onChange={(e) => setActiveShopId(e.target.value)}
              aria-label="Switch active shop"
              className="bg-[#F8FAFC] dark:bg-slate-800 text-xs font-semibold text-[#1E293B] dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 pr-7 appearance-none focus:outline-none focus:border-[#059669] cursor-pointer"
            >
              {shops.map((s) => (
                <option key={s.shop.id} value={s.shop.id}>
                  {s.shop.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-2.5 pointer-events-none" />
          </div>
        )}

        {/* Live Shop Open / Closed Toggle (Desktop & Mobile) */}
        {activeShop && (
          <button
            type="button"
            onClick={handleToggleShopOpen}
            disabled={!canToggleShopStatus || togglingStatus}
            aria-pressed={isShopOpen}
            aria-label={isShopOpen ? 'Shop is open. Click to close.' : 'Shop is closed. Click to open.'}
            title={
              canToggleShopStatus
                ? isShopOpen
                  ? 'Shop is accepting orders. Click to close.'
                  : 'Shop is temporarily closed. Click to open.'
                : 'Shop availability status'
            }
            className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-extrabold border transition-all duration-200 disabled:opacity-65 cursor-pointer disabled:cursor-not-allowed shrink-0 ${
              isShopOpen
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700'
                : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700'
            }`}
          >
            <Power className={`w-3.5 h-3.5 ${togglingStatus ? 'animate-spin' : ''}`} />
            <span>
              {togglingStatus
                ? '...'
                : isShopOpen
                ? language === 'hi'
                  ? 'खुली'
                  : 'OPEN'
                : language === 'hi'
                ? 'बंद'
                : 'CLOSED'}
            </span>
          </button>
        )}

        {/* Quick AI Dukaan Assistant Shortcut (desktop/tablet) */}
        {activeRole && ['OWNER', 'MANAGER', 'REPORTS_VIEWER'].includes(activeRole) && (
          <Link
            to="/dashboard/ai-assistant"
            title={language === 'hi' ? 'AI दुकान असिस्टेंट' : 'AI Dukaan Assistant'}
            aria-label="Open AI Dukaan Assistant"
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all shrink-0 ${
              location.pathname === '/dashboard/ai-assistant'
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-emerald-600 dark:border-emerald-600'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden xl:inline">AI</span>
          </Link>
        )}

        {/* Quick Order Alert Sound Toggle (desktop/tablet bar; mobile inside profile menu) */}
        <button
          type="button"
          onClick={handleToggleSound}
          title={soundPrefs.enabled ? 'Mute order alert sounds' : 'Enable order alert sounds'}
          aria-label="Toggle notification sound"
          className={`hidden sm:inline-flex p-2 rounded-xl border transition-colors ${
            soundPrefs.enabled
              ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800 text-[#059669] dark:text-emerald-300'
              : 'bg-[#F8FAFC] dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 text-slate-400'
          }`}
        >
          {soundPrefs.enabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {/* Real-time Notification Bell */}
        <NotificationBell viewAllPath="/notifications" />

        {/* Help Button */}
        <Link
          to="/marketplace/support"
          title={language === 'hi' ? 'मदद व सपोर्ट' : 'Help & Support'}
          aria-label="Help"
          className="hidden sm:inline-flex p-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#059669] hover:border-emerald-300 transition-colors"
        >
          <HelpCircle className="w-4 h-4" />
        </Link>

        {/* Theme Toggle (desktop/tablet bar; mobile inside profile menu) */}
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle color theme"
          className="hidden sm:inline-flex p-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-amber-300 hover:text-[#059669] transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Language Switcher (desktop/tablet bar; mobile inside profile menu) */}
        <div className="hidden sm:block">
          <LanguageSwitcher variant="compact" />
        </div>

        {/* Shop Profile Dropdown */}
        <div className="relative pl-1.5 border-l border-slate-200 dark:border-slate-800" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            className="flex items-center gap-2 px-1.5 py-1 rounded-xl hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#059669] to-[#064E3B] flex items-center justify-center text-white font-bold text-xs shadow-xs">
              {user?.name ? user.name.slice(0, 1).toUpperCase() : <User className="w-4 h-4" />}
            </div>
            <div className="text-left hidden sm:block max-w-[120px]">
              <p className="text-xs font-bold text-[#1E293B] dark:text-slate-100 truncate leading-tight">
                {user?.name || 'Shopkeeper'}
              </p>
              <p className="text-[10px] text-[#059669] dark:text-emerald-400 font-semibold truncate leading-tight">
                {activeRole || 'OWNER'}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
          </button>

          {profileOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 z-50"
            >
              <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-[#1E293B] dark:text-white truncate">{activeShop?.name}</p>
                <p className="text-[11px] text-slate-500 truncate">{user?.phone || user?.email}</p>
              </div>
              <div className="sm:hidden px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <LanguageSwitcher variant="compact" />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleSound}
                    aria-label="Toggle notification sound"
                    className={`p-2 rounded-lg border ${
                      soundPrefs.enabled
                        ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    {soundPrefs.enabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label="Toggle color theme"
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-amber-300"
                  >
                    {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#D1FAE5]/40 dark:hover:bg-slate-800"
              >
                <Settings className="w-4 h-4 text-[#059669]" />
                <span>{language === 'hi' ? 'दुकान सेटिंग्स' : 'Shop Settings'}</span>
              </Link>
              <Link
                to="/marketplace"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#D1FAE5]/40 dark:hover:bg-slate-800"
              >
                <ShoppingBag className="w-4 h-4 text-[#0F766E]" />
                <span>{language === 'hi' ? 'मार्केटप्लेस देखें' : 'View Marketplace'}</span>
              </Link>
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('logout')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
