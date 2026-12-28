import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Store,
  Menu,
  X,
  ArrowRight,
  Home,
  Sparkles,
  Layers,
  CreditCard,
  LogIn,
  ShoppingBag,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { LanguageSwitcher } from '../ui/LanguageSwitcher.js';

export type PublicSectionId = 'home' | 'features' | 'how-it-works' | 'pricing' | 'why-dukaanos';

interface NavSectionLink {
  id: PublicSectionId;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SECTION_LINKS: NavSectionLink[] = [
  { id: 'home', labelKey: 'nav.home', icon: Home },
  { id: 'features', labelKey: 'nav.features', icon: Sparkles },
  { id: 'how-it-works', labelKey: 'nav.howItWorks', icon: Layers },
  { id: 'pricing', labelKey: 'nav.pricing', icon: CreditCard },
];

interface PublicNavbarProps {
  onNavigateSection?: (sectionId: PublicSectionId) => void;
}

export const PublicNavbar: React.FC<PublicNavbarProps> = ({ onNavigateSection }) => {
  const { user, shops } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<PublicSectionId>('home');

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Close on Escape key
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileMenuOpen]);

  // Scroll shadow + active section tracking
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);

      if (location.pathname !== '/') return;
      const scrollPos = window.scrollY + 120;
      let current: PublicSectionId = 'home';
      for (const link of SECTION_LINKS) {
        const el = document.getElementById(link.id);
        if (el && el.offsetTop <= scrollPos) {
          current = link.id;
        }
      }
      setActiveSection(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  const handleSectionClick = (sectionId: PublicSectionId) => {
    setMobileMenuOpen(false);
    setActiveSection(sectionId);
    if (location.pathname === '/' && onNavigateSection) {
      onNavigateSection(sectionId);
      return;
    }
    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    navigate(`/#${sectionId}`);
  };

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-200 border-b ${
        scrolled
          ? 'bg-white/95 backdrop-blur-lg border-emerald-100 shadow-[0_8px_30px_-12px_rgba(6,95,70,0.16)]'
          : 'bg-white/90 backdrop-blur-md border-emerald-100/80 shadow-[0_1px_4px_rgba(6,95,70,0.04)]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* LEFT: Brand Logo + Name + Tagline */}
        <button
          type="button"
          onClick={() => handleSectionClick('home')}
          className="flex items-center gap-2 sm:gap-2.5 text-left group shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-600 via-emerald-600 to-emerald-700 text-white flex items-center justify-center shadow-md shadow-emerald-600/25 group-hover:scale-105 transition-transform">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 leading-none">
              DukaanOS
            </span>
            <span className="hidden sm:block text-[11px] font-semibold text-emerald-700 mt-0.5 leading-none">
              Smart Shop Management
            </span>
          </div>
        </button>

        {/* CENTER: Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
          {SECTION_LINKS.slice(0, 1).map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === '/' && activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSectionClick(item.id)}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  isActive
                    ? 'text-emerald-700 bg-emerald-50/90'
                    : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/60'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
          <Link
            to="/marketplace"
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
              location.pathname.startsWith('/marketplace')
                ? 'text-emerald-700 bg-emerald-50/90'
                : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/60'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
            <span>{t('nav.marketplace')}</span>
          </Link>
          {SECTION_LINKS.slice(1).map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === '/' && activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSectionClick(item.id)}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  isActive
                    ? 'text-emerald-700 bg-emerald-50/90'
                    : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/60'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>{t(item.labelKey)}</span>
                {isActive && (
                  <motion.span
                    layoutId="public-nav-indicator"
                    className="absolute bottom-1 left-3 right-3 h-0.5 rounded-full bg-emerald-600"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* RIGHT: Language Switcher + Auth Actions */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <LanguageSwitcher variant="compact" />
          {user && shops.length > 0 && (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>{t('nav.dashboard')}</span>
            </Link>
          )}
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-slate-400" />
            <span>{t('common.login')}</span>
          </Link>
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white text-sm font-bold shadow-md shadow-emerald-600/25 transition-all hover:-translate-y-0.5"
          >
            <span>{t('common.joinFree')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* MOBILE RIGHT */}
        <div className="flex lg:hidden items-center gap-1.5 shrink-0">
          <LanguageSwitcher variant="compact" />
          {user && shops.length > 0 ? (
            <Link
              to="/dashboard"
              className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold items-center gap-1"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>App</span>
            </Link>
          ) : (
            <Link
              to="/marketplace"
              className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold items-center gap-1"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Shop</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-2 rounded-xl text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="public-mobile-nav-drawer"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* MOBILE SLIDE-DOWN NAVIGATION DRAWER */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="public-mobile-nav-drawer"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="lg:hidden border-t border-emerald-100 bg-white overflow-hidden shadow-lg"
          >
            <div className="px-4 py-4 space-y-1.5">
              <button
                type="button"
                onClick={() => handleSectionClick('home')}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
              >
                <Home className="w-4 h-4 text-slate-400" />
                <span>{t('nav.home')}</span>
              </button>
              <Link
                to="/marketplace"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
              >
                <ShoppingBag className="w-4 h-4 text-emerald-600" />
                <span>{t('nav.marketplace')}</span>
              </Link>
              {SECTION_LINKS.slice(1).map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === '/' && activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSectionClick(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <span>{t(item.labelKey)}</span>
                  </button>
                );
              })}

              <div className="pt-3 mt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogIn className="w-4 h-4 text-slate-400" />
                  <span>{t('common.login')}</span>
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white text-sm font-bold shadow-md shadow-emerald-600/20"
                >
                  <span>{t('common.joinFree')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
