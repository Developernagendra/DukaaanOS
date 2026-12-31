import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Receipt,
  FileText,
  Package,
  Layers,
  Users,
  BookOpen,
  Truck,
  ShoppingCart,
  Wallet,
  BarChart3,
  UserCheck,
  Settings,
  X,
  ChevronLeft,
  ChevronRight,
  Store,
  ShoppingBag,
  ExternalLink,
  Bell,
  HelpCircle,
  MessageCircle,
  CreditCard,
  Tag,
  Crown,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { useNotifications } from '../context/NotificationContext.js';
import { resolveMediaUrl } from '../utils/imageUtils.js';
import { SUPPORT_CONFIG } from '../config/support.js';

type Permission =
  | 'dashboard:view' | 'pos:create' | 'sales:view' | 'products:view'
  | 'inventory:view' | 'customers:view' | 'khata:view' | 'purchases:view'
  | 'suppliers:view' | 'expenses:view' | 'reports:view' | 'staff:view'
  | 'settings:view' | 'orders:view';

const ROLE_PERMS: Record<string, Permission[]> = {
  OWNER: ['dashboard:view', 'pos:create', 'sales:view', 'products:view', 'inventory:view', 'customers:view', 'khata:view', 'purchases:view', 'suppliers:view', 'expenses:view', 'reports:view', 'staff:view', 'settings:view', 'orders:view'],
  MANAGER: ['dashboard:view', 'pos:create', 'sales:view', 'products:view', 'inventory:view', 'customers:view', 'khata:view', 'purchases:view', 'suppliers:view', 'expenses:view', 'reports:view', 'staff:view', 'settings:view', 'orders:view'],
  CASHIER: ['dashboard:view', 'pos:create', 'sales:view', 'products:view', 'customers:view', 'khata:view', 'orders:view'],
  STAFF: ['dashboard:view', 'pos:create', 'sales:view', 'products:view', 'inventory:view', 'customers:view', 'khata:view', 'suppliers:view', 'purchases:view', 'expenses:view', 'orders:view'],
  INVENTORY_STAFF: ['dashboard:view', 'products:view', 'inventory:view', 'suppliers:view', 'purchases:view'],
  REPORTS_VIEWER: ['dashboard:view', 'sales:view', 'products:view', 'inventory:view', 'customers:view', 'khata:view', 'suppliers:view', 'purchases:view', 'expenses:view', 'reports:view'],
};

function hasPermission(role: string | null, perm: Permission): boolean {
  if (!role) return false;
  if (role === 'OWNER') return true;
  return ROLE_PERMS[role]?.includes(perm) ?? false;
}

interface SidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

interface NavGroup {
  groupTitle: string;
  items: {
    to: string;
    label: string;
    icon: React.ElementType;
    highlight?: boolean;
    perm: Permission;
    badge?: string;
  }[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  isMobileOpen,
  onCloseMobile,
  isCollapsed,
  onToggleCollapse,
}) => {
  const { language } = useLanguage();
  const { user, activeRole, activeShop } = useAuth();
  const { pendingOrderCount } = useNotifications();
  const [logoBroken, setLogoBroken] = useState(false);

  const shopLogoSrc = !logoBroken ? resolveMediaUrl(activeShop?.logoUrl, { width: 96 }) : null;

  // Reset broken-logo flag when switching shops
  useEffect(() => {
    setLogoBroken(false);
  }, [activeShop?.logoUrl]);

  // Close mobile drawer on Escape key and lock background body scroll
  useEffect(() => {
    if (!isMobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMobileOpen, onCloseMobile]);

  const navGroups: NavGroup[] = [
    {
      groupTitle: language === 'hi' ? 'मुख्य' : 'MAIN',
      items: [
        { to: '/dashboard', label: language === 'hi' ? 'डैशबोर्ड' : 'Dashboard', icon: LayoutDashboard, perm: 'dashboard:view' },
        { to: '/dashboard/ai-assistant', label: language === 'hi' ? 'AI दुकान असिस्टेंट' : 'AI Assistant', icon: Sparkles, perm: 'reports:view', badge: 'AI' },
        { to: '/pos', label: language === 'hi' ? 'बिलिंग / POS' : 'Billing / POS', icon: Receipt, highlight: true, perm: 'pos:create', badge: 'FAST' },
        { to: '/sales', label: language === 'hi' ? 'बिल / Invoices' : 'Invoices', icon: FileText, perm: 'sales:view' },
      ],
    },
    {
      groupTitle: language === 'hi' ? 'प्रोडक्ट प्रबंधन' : 'PRODUCT MANAGEMENT',
      items: [
        { to: '/products', label: language === 'hi' ? 'प्रोडक्ट्स' : 'Products', icon: Package, perm: 'products:view' },
        { to: '/inventory', label: language === 'hi' ? 'स्टॉक / Inventory' : 'Inventory / Stock', icon: Layers, perm: 'inventory:view' },
      ],
    },
    {
      groupTitle: language === 'hi' ? 'ग्राहक प्रबंधन' : 'CUSTOMER MANAGEMENT',
      items: [
        { to: '/customers', label: language === 'hi' ? 'ग्राहक सूची' : 'Customers', icon: Users, perm: 'customers:view' },
        { to: '/khata', label: language === 'hi' ? 'उधार खाता' : 'Udhaar Khata', icon: BookOpen, perm: 'khata:view' },
      ],
    },
    {
      groupTitle: language === 'hi' ? 'व्यापार प्रबंधन' : 'BUSINESS MANAGEMENT',
      items: [
        { to: '/purchases', label: language === 'hi' ? 'खरीदारी (Purchases)' : 'Purchases', icon: ShoppingCart, perm: 'purchases:view' },
        { to: '/suppliers', label: language === 'hi' ? 'सप्लायर' : 'Suppliers', icon: Truck, perm: 'suppliers:view' },
        { to: '/expenses', label: language === 'hi' ? 'खर्चे (Expenses)' : 'Expenses', icon: Wallet, perm: 'expenses:view' },
        { to: '/payments', label: language === 'hi' ? 'भुगतान (Payments)' : 'Payments', icon: CreditCard, perm: 'reports:view' },
        { to: '/reports', label: language === 'hi' ? 'रिपोर्ट्स' : 'Reports', icon: BarChart3, perm: 'reports:view' },
      ],
    },
    {
      groupTitle: language === 'hi' ? 'अन्य' : 'OTHERS',
      items: [
        {
          to: '/shop/orders',
          label: language === 'hi' ? 'ऑनलाइन ऑर्डर' : 'Online Orders',
          icon: ShoppingBag,
          perm: 'orders:view',
          badge: pendingOrderCount > 0 ? String(pendingOrderCount > 99 ? '99+' : pendingOrderCount) : 'LIVE',
        },
        { to: '/offers', label: language === 'hi' ? 'ऑफ़र व कूपन' : 'Offers & Discounts', icon: Tag, perm: 'settings:view' },
        { to: '/notifications', label: language === 'hi' ? 'सूचनाएं' : 'Notifications', icon: Bell, perm: 'dashboard:view' },
        { to: '/staff', label: language === 'hi' ? 'टीम व स्टाफ' : 'Team & Access', icon: UserCheck, perm: 'staff:view' },
        { to: '/subscription', label: language === 'hi' ? 'प्लान व बिलिंग' : 'Subscription', icon: Crown, perm: 'settings:view' },
        { to: '/settings', label: language === 'hi' ? 'दुकान सेटिंग्स' : 'Shop Settings', icon: Settings, perm: 'settings:view' },
      ],
    },
  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[55] md:hidden transition-opacity duration-200"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container: Deep Forest Emerald (#064E3B) */}
      <aside
        aria-label="Shopkeeper navigation"
        className={`
          fixed inset-y-0 left-0 z-[60] md:sticky md:top-16 md:z-30
          ${isCollapsed ? 'md:w-[76px]' : 'md:w-[258px]'}
          w-[272px] max-w-[85vw] bg-gradient-to-b from-[#064E3B] via-[#064E3B] to-[#022C22] border-r border-emerald-800/60 text-emerald-50
          flex flex-col flex-shrink-0 h-[100dvh] md:h-[calc(100dvh-4rem)]
          transform transition-all duration-200 ease-in-out select-none
          ${isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'}
        `}
      >
        {/* Mobile Header */}
        <div className="flex md:hidden items-center justify-between p-4 border-b border-emerald-800/60">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#059669] flex items-center justify-center text-white shadow-md shrink-0 overflow-hidden">
              {shopLogoSrc ? (
                <img
                  src={shopLogoSrc}
                  alt={activeShop?.name || 'Shop'}
                  onError={() => setLogoBroken(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Store className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <span className="font-display font-extrabold text-base text-white tracking-tight block truncate">
                {activeShop?.name || 'DukaanOS'}
              </span>
              <span className="block text-[10px] text-[#D1FAE5]/80 font-medium truncate">
                DukaanOS • {activeRole || 'OWNER'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 text-emerald-200/80 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Desktop Shop Identity Card */}
        {!isCollapsed && (
          <div className="hidden md:flex items-center gap-3 mx-3 mt-4 p-3 rounded-2xl bg-white/[0.07] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div className="w-10 h-10 rounded-xl bg-[#D1FAE5] text-[#064E3B] flex items-center justify-center font-extrabold text-sm shrink-0 overflow-hidden shadow-xs">
              {shopLogoSrc ? (
                <img
                  src={shopLogoSrc}
                  alt={activeShop?.name || 'Shop logo'}
                  onError={() => setLogoBroken(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                (activeShop?.name || 'D').slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-white truncate">{activeShop?.name || 'My Dukaan'}</p>
              <div className="flex items-center justify-between gap-1.5 mt-0.5">
                <p className="text-[10px] text-[#D1FAE5]/85 truncate font-medium">
                  {user?.name || 'Shopkeeper'} • {activeRole || 'OWNER'}
                </p>
                {hasPermission(activeRole, 'settings:view') && (
                  <NavLink
                    to="/subscription"
                    className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-emerald-400/20 text-emerald-100 hover:bg-emerald-400/30 shrink-0 transition-colors"
                  >
                    Plan
                  </NavLink>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Navigation Grouped List */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-2.5 py-4 space-y-4">
          {navGroups.map((group, groupIdx) => {
            const visibleItems = group.items.filter((item) => hasPermission(activeRole, item.perm));
            if (visibleItems.length === 0) return null;

            return (
              <div key={groupIdx} className="space-y-1">
                {!isCollapsed && (
                  <div className="px-3 pt-1 pb-1 text-[10px] font-bold tracking-wider text-emerald-200/55 uppercase">
                    {group.groupTitle}
                  </div>
                )}

                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/dashboard'}
                      onClick={onCloseMobile}
                      title={isCollapsed ? item.label : undefined}
                      aria-label={isCollapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center rounded-xl text-xs font-semibold transition-all duration-150 group relative min-h-[44px] md:min-h-0 ${
                          isCollapsed ? 'justify-center p-2.5' : 'px-3 py-2.5 space-x-2.5'
                        } ${
                          isActive
                            ? item.highlight
                              ? 'bg-[#059669] text-white shadow-md shadow-emerald-950/40 ring-1 ring-white/15'
                              : 'bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                            : item.highlight
                            ? 'text-[#D1FAE5] bg-[#059669]/30 hover:bg-[#059669]/45 border border-emerald-400/30'
                            : 'text-emerald-100/80 hover:text-white hover:bg-white/[0.08]'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && !item.highlight && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-[#D1FAE5] rounded-r-full" />
                          )}

                          <Icon
                            className={`flex-shrink-0 transition-transform duration-150 ${
                              isCollapsed ? 'w-5 h-5' : 'w-4 h-4'
                            } ${isActive ? 'text-white' : 'text-emerald-200/75 group-hover:text-white'} group-hover:scale-105`}
                          />

                          {!isCollapsed && (
                            <span className="truncate flex-1 tracking-tight">{item.label}</span>
                          )}

                          {!isCollapsed && item.badge && (
                            <span
                              className={`ml-auto text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full ${
                                item.to === '/shop/orders' && pendingOrderCount > 0
                                  ? 'bg-rose-500 text-white animate-pulse shadow-xs'
                                  : item.highlight
                                  ? 'bg-[#D1FAE5] text-[#064E3B]'
                                  : 'bg-teal-400/20 text-[#D1FAE5] border border-emerald-300/30'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                          {isCollapsed && item.to === '/shop/orders' && pendingOrderCount > 0 && (
                            <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                              {pendingOrderCount > 9 ? '9+' : pendingOrderCount}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Bottom Actions */}
        <div className="p-3 border-t border-emerald-800/60 bg-[#022C22]/60 space-y-2">
          {!isCollapsed && (
            <>
              <NavLink
                to="/marketplace/support"
                onClick={onCloseMobile}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="w-3.5 h-3.5 text-[#D1FAE5]" />
                  <span>{language === 'hi' ? 'मदद व सपोर्ट' : 'Help & Support'}</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-emerald-200/70" />
              </NavLink>
              <a
                href={SUPPORT_CONFIG.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Chat with DukaanOS Support on WhatsApp at ${SUPPORT_CONFIG.whatsappDisplayNumber}`}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#25D366]/90 hover:bg-[#25D366] text-xs font-bold text-white transition-colors"
              >
                <span className="flex items-center gap-2">
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp: {SUPPORT_CONFIG.whatsappNumber}</span>
                </span>
                <ExternalLink className="w-3 h-3 text-white/80" />
              </a>
              {activeShop?.id && (
                <NavLink
                  to={`/shop/${encodeURIComponent(activeShop.id)}`}
                  onClick={onCloseMobile}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Store className="w-3.5 h-3.5 text-[#D1FAE5]" />
                    <span>{language === 'hi' ? 'मेरी ऑनलाइन दुकान' : 'My Online Store'}</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-emerald-200/70" />
                </NavLink>
              )}
              <NavLink
                to="/marketplace"
                onClick={onCloseMobile}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
              >
                <span className="flex items-center gap-2">
                  <ShoppingBag className="w-3.5 h-3.5 text-[#D1FAE5]" />
                  <span>{language === 'hi' ? 'मार्केटप्लेस देखें' : 'View Storefront'}</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-emerald-200/70" />
              </NavLink>
            </>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden md:flex items-center justify-center w-full py-1.5 text-xs text-emerald-200/75 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <div className="flex items-center justify-between w-full px-2">
                <span className="text-[11px] font-medium">
                  {language === 'hi' ? 'साइडबार छोटा करें' : 'Collapse Sidebar'}
                </span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </div>
            )}
          </button>
        </div>
      </aside>
    </>
  );
};
