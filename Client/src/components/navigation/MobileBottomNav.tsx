import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  Receipt,
  Package,
  Users,
  MoreHorizontal,
  Layers,
  Truck,
  ShoppingCart,
  Wallet,
  CreditCard,
  BarChart3,
  Bell,
  UserCheck,
  Settings,
  BookOpen,
  History,
  Store,
  Search,
  User,
  LayoutDashboard,
  IndianRupee,
  TrendingUp,
  ShieldCheck,
  ShoppingBag,
  LifeBuoy,
  ShieldAlert,
  Activity,
  X,
  Grid,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useFounderAuth } from '../../context/FounderAuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useAutoHideNav } from '../../hooks/useAutoHideNav.js';

export type MobileNavRole = 'SHOPKEEPER' | 'CUSTOMER' | 'ADMIN';

interface BottomNavTab {
  key: string;
  label: string;
  to?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  matchPaths?: string[];
  isMore?: boolean;
}

interface MoreMenuItem {
  to: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  perm?: string;
}

const SHOPKEEPER_ROLE_PERMS: Record<string, string[]> = {
  OWNER: [
    'inventory:view',
    'suppliers:view',
    'purchases:view',
    'expenses:view',
    'khata:view',
    'sales:view',
    'reports:view',
    'orders:view',
    'staff:view',
    'settings:view',
  ],
  MANAGER: [
    'inventory:view',
    'suppliers:view',
    'purchases:view',
    'expenses:view',
    'khata:view',
    'sales:view',
    'reports:view',
    'orders:view',
    'staff:view',
    'settings:view',
  ],
  CASHIER: ['khata:view', 'sales:view', 'orders:view'],
  STAFF: ['inventory:view', 'suppliers:view', 'purchases:view', 'expenses:view', 'khata:view', 'sales:view', 'orders:view'],
  INVENTORY_STAFF: ['inventory:view', 'suppliers:view', 'purchases:view'],
  REPORTS_VIEWER: ['inventory:view', 'suppliers:view', 'purchases:view', 'expenses:view', 'khata:view', 'sales:view', 'reports:view'],
};

function canAccessShopkeeperItem(role: string | null, perm?: string): boolean {
  if (!perm) return true;
  if (!role) return false;
  if (role === 'OWNER') return true;
  return SHOPKEEPER_ROLE_PERMS[role]?.includes(perm) ?? false;
}

const SHOPKEEPER_MORE_ITEMS: MoreMenuItem[] = [
  { to: '/inventory', label: 'Inventory', subtitle: 'Stock levels & alerts', icon: Layers, perm: 'inventory:view' },
  { to: '/purchases', label: 'Suppliers & Purchases', subtitle: 'Stock bills & POs', icon: ShoppingCart, perm: 'purchases:view' },
  { to: '/suppliers', label: 'Suppliers Directory', subtitle: 'Wholesalers & dues', icon: Truck, perm: 'suppliers:view' },
  { to: '/expenses', label: 'Expenses', subtitle: 'Daily shop spending', icon: Wallet, perm: 'expenses:view' },
  { to: '/khata', label: 'Payments & Khata', subtitle: 'Udhaar & collections', icon: BookOpen, perm: 'khata:view' },
  { to: '/sales', label: 'Payment Receipts', subtitle: 'Invoices & POS bills', icon: History, perm: 'sales:view' },
  { to: '/reports', label: 'Reports', subtitle: 'Profit, sales & CSV', icon: BarChart3, perm: 'reports:view' },
  { to: '/shop/orders', label: 'Online Orders', subtitle: 'Live marketplace orders', icon: ShoppingBag, perm: 'orders:view' },
  { to: '/notifications', label: 'Notifications', subtitle: 'Alerts & order updates', icon: Bell },
  { to: '/staff', label: 'Team & Access', subtitle: 'Staff roles & rights', icon: UserCheck, perm: 'staff:view' },
  { to: '/settings', label: 'Shop Settings', subtitle: 'GST, profile & store', icon: Settings, perm: 'settings:view' },
  { to: '/subscription', label: 'Subscription', subtitle: 'Plans & billing cycle', icon: CreditCard },
];

const ADMIN_MORE_ITEMS: MoreMenuItem[] = [
  { to: '/founder/analytics', label: 'Analytics', subtitle: 'Growth & metrics', icon: TrendingUp },
  { to: '/founder/subscriptions', label: 'Subscriptions', subtitle: 'Plans & trials', icon: CreditCard },
  { to: '/founder/orders', label: 'Orders & Refunds', subtitle: 'Marketplace oversight', icon: ShoppingBag },
  { to: '/founder/moderation', label: 'Verification', subtitle: 'Shops & product queue', icon: ShieldCheck },
  { to: '/founder/support', label: 'Support Tickets', subtitle: 'Helpdesk inbox', icon: LifeBuoy },
  { to: '/founder/security', label: 'Security & Logs', subtitle: 'Audit trail', icon: ShieldAlert },
  { to: '/founder/activity', label: 'Platform Activity', subtitle: 'Live telemetry', icon: Activity },
  { to: '/founder/settings', label: 'Platform Settings', subtitle: 'SMS & configuration', icon: Settings },
];

const CUSTOMER_CATEGORY_ITEMS: MoreMenuItem[] = [
  { to: '/marketplace/products?category=Kirana%20%26%20Grocery', label: 'Grocery & Kirana', subtitle: 'Atta, rice, oil & daily needs', icon: ShoppingBag },
  { to: '/marketplace/products?category=Clothing%20%26%20Apparel', label: 'Clothing & Apparel', subtitle: 'Men, women & kids wear', icon: Store },
  { to: '/marketplace/products?category=Mobile%20%26%20Electronics', label: 'Electronics', subtitle: 'Mobiles, chargers & gadgets', icon: Activity },
  { to: '/marketplace/products?category=Pharmacy%20%26%20Medical', label: 'Pharmacy & Medical', subtitle: 'Healthcare & essentials', icon: ShieldCheck },
  { to: '/marketplace/products?category=Cosmetics%20%26%20Beauty', label: 'Cosmetics & Beauty', subtitle: 'Skincare & personal care', icon: LifeBuoy },
  { to: '/marketplace/products?category=Footwear%20%26%20Bags', label: 'Footwear & Bags', subtitle: 'Shoes, sandals & bags', icon: Package },
  { to: '/marketplace/products?category=Stationery%20%26%20Books', label: 'Stationery & Books', subtitle: 'Notebooks, pens & school', icon: BookOpen },
  { to: '/marketplace/products?category=Fruits%20%26%20Vegetables', label: 'Fruits & Vegetables', subtitle: 'Fresh daily produce', icon: Layers },
  { to: '/marketplace/products?category=Bakery%20%26%20Dairy', label: 'Bakery & Dairy', subtitle: 'Milk, bread & snacks', icon: Wallet },
  { to: '/marketplace/products?category=Hardware%20%26%20Electricals', label: 'Hardware & Home', subtitle: 'Tools, bulbs & fixtures', icon: Settings },
  { to: '/marketplace/shops', label: 'All Local Shops', subtitle: 'Browse approved stores', icon: Store },
  { to: '/marketplace/products', label: 'All Products', subtitle: 'Full catalog search', icon: Search },
];

interface MobileBottomNavProps {
  role: MobileNavRole;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ role }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { activeRole } = useAuth();
  const { founderUser } = useFounderAuth();
  const { t } = useLanguage();
  const [moreOpen, setMoreOpen] = useState(false);

  // Close More sheet automatically whenever route, query, or hash changes
  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname, location.search, location.hash]);

  // Lock background scrolling while More sheet is open
  useEffect(() => {
    if (!moreOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [moreOpen]);

  const isMoreItemActive = (to: string): boolean => {
    if (to.startsWith('/#')) return false;
    const [itemPath, itemSearch] = to.split('?');
    if (itemSearch) {
      return location.pathname === itemPath && location.search === `?${itemSearch}`;
    }
    return location.pathname === itemPath || location.pathname.startsWith(`${itemPath}/`);
  };

  const handleModuleSelect = (e: React.MouseEvent<HTMLButtonElement>, to: string) => {
    e.preventDefault();
    e.stopPropagation();
    setMoreOpen(false);
    const currentFull = `${location.pathname}${location.search}${location.hash}`;
    if (to !== currentFull) {
      navigate(to);
    }
  };

  // Close More sheet on Escape key
  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  // Never render Admin navigation unless explicitly verified SuperAdmin
  if (role === 'ADMIN' && !founderUser?.isSuperAdmin) {
    return null;
  }

  let tabs: BottomNavTab[] = [];
  let moreItems: MoreMenuItem[] = [];
  let moreTitle = 'More Modules';

  if (role === 'SHOPKEEPER') {
    tabs = [
      { key: 'home', label: t('common.home'), to: '/dashboard', icon: Home, matchPaths: ['/dashboard'] },
      { key: 'billing', label: t('shopkeeper.billingShort'), to: '/pos', icon: Receipt, matchPaths: ['/pos'] },
      { key: 'products', label: t('nav.products'), to: '/products', icon: Package, matchPaths: ['/products'] },
      { key: 'customers', label: t('nav.customers'), to: '/customers', icon: Users, matchPaths: ['/customers'] },
      { key: 'more', label: t('common.more'), icon: MoreHorizontal, isMore: true },
    ];
    moreItems = SHOPKEEPER_MORE_ITEMS.filter((item) => canAccessShopkeeperItem(activeRole, item.perm));
    moreTitle = t('shopkeeper.shopModules');
  } else if (role === 'CUSTOMER') {
    tabs = [
      { key: 'home', label: t('common.home'), to: '/marketplace', icon: Home, matchPaths: ['/marketplace'] },
      { key: 'categories', label: t('common.categories'), icon: Grid, isMore: true },
      { key: 'search', label: t('common.search'), to: '/marketplace/products', icon: Search, matchPaths: ['/marketplace/products'] },
      { key: 'orders', label: t('common.orders'), to: '/marketplace/orders', icon: Package, matchPaths: ['/marketplace/orders'] },
      { key: 'account', label: t('common.account'), to: '/marketplace/account', icon: User, matchPaths: ['/marketplace/account', '/marketplace/cart', '/marketplace/checkout', '/login'] },
    ];
    moreItems = CUSTOMER_CATEGORY_ITEMS;
    moreTitle = t('marketplace.shopCategories');
  } else if (role === 'ADMIN') {
    tabs = [
      { key: 'dashboard', label: t('admin.dashboard'), to: '/founder/dashboard', icon: LayoutDashboard, matchPaths: ['/founder/dashboard'] },
      { key: 'shops', label: t('admin.shops'), to: '/founder/shops', icon: Store, matchPaths: ['/founder/shops'] },
      { key: 'users', label: t('admin.users'), to: '/founder/owners', icon: Users, matchPaths: ['/founder/owners'] },
      { key: 'transactions', label: t('admin.transactions'), to: '/founder/revenue', icon: IndianRupee, matchPaths: ['/founder/revenue'] },
      { key: 'more', label: t('common.more'), icon: MoreHorizontal, isMore: true },
    ];
    moreItems = ADMIN_MORE_ITEMS;
    moreTitle = t('admin.commandCenter');
  }

  const isPathMatch = (tab: BottomNavTab): boolean => {
    if (tab.isMore) {
      if (role === 'CUSTOMER') return moreOpen;
      return moreOpen || moreItems.some((m) => isMoreItemActive(m.to));
    }
    if (!tab.to) return false;
    if (role === 'CUSTOMER' && tab.key === 'home') {
      return location.pathname === '/marketplace' || location.pathname === '/marketplace/' || location.pathname.startsWith('/marketplace/shops') || location.pathname.startsWith('/shop/');
    }
    return (tab.matchPaths || [tab.to]).some(
      (p) => location.pathname === p || location.pathname.startsWith(`${p}/`)
    );
  };

  const isNavHidden = useAutoHideNav(moreOpen);

  return (
    <>
      {/* MORE BOTTOM SHEET DRAWER */}
      <AnimatePresence initial={false}>
        {moreOpen && moreItems.length > 0 && (
          <motion.div
            key="more-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: 'none' }}
            transition={{ duration: 0.16 }}
            onClick={(e) => {
              e.stopPropagation();
              setMoreOpen(false);
            }}
            className="md:hidden fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-[2px]"
            aria-hidden="true"
          />
        )}
        {moreOpen && moreItems.length > 0 && (
          <motion.div
            key="more-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={moreTitle}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40, pointerEvents: 'none' }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="md:hidden fixed inset-x-0 bottom-0 z-[61] rounded-t-3xl bg-white dark:bg-slate-900 border-t border-emerald-100 dark:border-slate-800 shadow-[0_-16px_45px_rgba(6,95,70,0.18)] max-h-[82dvh] flex flex-col pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            {/* Drag Handle & Sheet Title */}
            <div className="px-5 pt-3 pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div>
                <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto mb-2 sm:hidden" />
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  {moreTitle}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Quick access to all DukaanOS modules
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMoreOpen(false);
                }}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto overscroll-contain p-4 grid grid-cols-2 gap-2.5">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const active = isMoreItemActive(item.to);
                return (
                  <button
                    key={item.to + item.label}
                    type="button"
                    data-module-route={item.to}
                    onClick={(e) => handleModuleSelect(e, item.to)}
                    className={`w-full text-left flex items-start gap-3 p-3 rounded-2xl border transition-all active:scale-[0.98] ${
                      active
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                        : 'bg-slate-50/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 hover:border-emerald-200 hover:bg-emerald-50/40'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-emerald-600 border border-emerald-100 dark:border-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                        {item.label}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FIXED MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        aria-label={`${role.toLowerCase()} mobile navigation`}
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 rounded-t-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-emerald-100 dark:border-slate-800 shadow-[0_-8px_30px_-8px_rgba(6,95,70,0.14)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-transform duration-[260ms] ease-out will-change-transform ${
          isNavHidden ? 'translate-y-full pointer-events-none' : 'translate-y-0'
        }`}
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = isPathMatch(tab);

            const content = (
              <div className="relative flex flex-col items-center justify-center py-1 px-1 rounded-xl">
                {active && (
                  <motion.span
                    layoutId={`mobile-bottom-active-${role}`}
                    className="absolute -top-1.5 w-8 h-1 rounded-full bg-emerald-600"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  />
                )}
                <div
                  className={`relative p-1.5 rounded-xl transition-colors ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold flex items-center justify-center">
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </div>
                <span
                  className={`mt-0.5 text-[10px] font-bold tracking-tight truncate max-w-full ${
                    active
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </span>
              </div>
            );

            if (tab.isMore) {
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMoreOpen((v) => !v);
                  }}
                  aria-expanded={moreOpen}
                  aria-label="Open more modules"
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl"
                >
                  {content}
                </button>
              );
            }

            return (
              <Link
                key={tab.key}
                to={tab.to!}
                onClick={() => setMoreOpen(false)}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl"
              >
                {content}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
};
