import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Store,
  TrendingUp,
  CreditCard,
  Layers,
  IndianRupee,
  BarChart3,
  LifeBuoy,
  ShieldAlert,
  Activity,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  X,
  ExternalLink,
  ShoppingBag,
  Tag,
  Star,
} from 'lucide-react';
import { useFounderAuth } from '../../context/FounderAuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { DashboardHeader } from './DashboardHeader.js';
import { MobileBottomNav } from '../navigation/MobileBottomNav.js';

interface NavSection {
  title: string;
  items: {
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    end?: boolean;
  }[];
}

export const FounderLayout: React.FC = () => {
  const { founderUser, logout } = useFounderAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  const navSections: NavSection[] = [
    {
      title: 'OVERVIEW',
      items: [
        { to: '/admin/dashboard', label: t('admin.overview'), icon: LayoutDashboard, end: true },
        { to: '/founder/analytics', label: t('admin.analytics'), icon: TrendingUp },
      ],
    },
    {
      title: 'USER MANAGEMENT',
      items: [
        { to: '/founder/owners', label: t('admin.shopkeepers'), icon: Users },
      ],
    },
    {
      title: 'PLATFORM MANAGEMENT',
      items: [
        { to: '/founder/shops', label: t('admin.allShops'), icon: Store },
        { to: '/founder/featured-shops', label: 'Featured Shops', icon: Star },
        { to: '/founder/orders', label: t('admin.ordersRefunds'), icon: ShoppingBag },
      ],
    },
    {
      title: 'BUSINESS MANAGEMENT',
      items: [
        { to: '/founder/subscriptions', label: t('admin.subscriptions'), icon: CreditCard },
        { to: '/founder/subscriptions?tab=plans', label: t('admin.plansPricing'), icon: Layers },
        { to: '/founder/revenue', label: t('admin.revenuePayments'), icon: IndianRupee },
        { to: '/founder/analytics?view=cohorts', label: t('admin.reports'), icon: BarChart3 },
      ],
    },
    {
      title: 'PLATFORM CONTROL',
      items: [
        { to: '/founder/moderation', label: t('admin.approvalsCatalog'), icon: ShieldCheck, badge: 'Queue' },
        { to: '/founder/moderation?tab=coupons', label: t('admin.couponsOffers'), icon: Tag },
        { to: '/founder/support', label: t('admin.supportRequests'), icon: LifeBuoy },
      ],
    },
    {
      title: 'SYSTEM',
      items: [
        { to: '/founder/activity', label: t('admin.activityLogs'), icon: Activity, badge: 'Live' },
        { to: '/founder/security', label: t('admin.security'), icon: ShieldAlert },
        { to: '/founder/settings', label: t('admin.settings'), icon: Settings },
      ],
    },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/secure-admin-panel');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col md:flex-row antialiased selection:bg-[#059669] selection:text-white">
      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="md:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[55] transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Deep Forest Emerald Collapsible Sidebar */}
      <aside
        className={`fixed md:sticky top-0 h-[100dvh] md:h-[100dvh] bg-gradient-to-b from-[#064E3B] via-[#064E3B] to-[#022C22] border-r border-emerald-800/60 flex flex-col justify-between z-[60] md:z-40 transition-all duration-300 ease-in-out shrink-0 ${
          isCollapsed ? 'md:w-20' : 'md:w-64'
        } ${
          mobileMenuOpen ? 'w-64 max-w-[85vw] translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto overscroll-contain overflow-x-hidden">
          {/* Top Logo & Admin Panel Badge */}
          <div className="p-4 border-b border-emerald-800/60 flex items-center justify-between">
            <div className={`flex items-center gap-3 overflow-hidden ${isCollapsed ? 'md:justify-center w-full' : ''}`}>
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#059669] to-[#0F766E] border border-emerald-300/30 flex items-center justify-center font-black text-white text-base shadow-md shrink-0">
                D
              </div>

              {!isCollapsed && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-extrabold tracking-tight text-white truncate">
                      DukaanOS
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#D1FAE5] text-[#064E3B]">
                      {t('admin.panelBadge')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-200/80 mt-0.5 truncate">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#D1FAE5] shrink-0" />
                    <span className="truncate">{t('admin.controlCenter')}</span>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="hidden md:flex p-1.5 rounded-lg text-emerald-200/80 hover:text-white hover:bg-white/10 transition-colors"
              title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation Groups */}
          <nav className="p-3 space-y-5">
            {navSections.map((section) => (
              <div key={section.title} className="space-y-1">
                {!isCollapsed ? (
                  <div className="px-3 pb-1 text-[10px] font-bold text-emerald-200/55 uppercase tracking-wider">
                    {section.title}
                  </div>
                ) : (
                  <div className="h-px bg-emerald-800/60 my-2" />
                )}

                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const [itemPath, itemSearch] = item.to.split('?');
                    const currentSearch = location.search.replace(/^\?/, '');
                    const isItemActive =
                      location.pathname === itemPath &&
                      (itemSearch
                        ? currentSearch === itemSearch
                        : !(
                            (itemPath === '/founder/subscriptions' && currentSearch === 'tab=plans') ||
                            (itemPath === '/founder/analytics' && currentSearch === 'view=cohorts') ||
                            (itemPath === '/founder/moderation' && currentSearch === 'tab=coupons')
                          ));

                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        onClick={() => setMobileMenuOpen(false)}
                        title={isCollapsed ? item.label : undefined}
                        className={() =>
                          `group relative flex items-center gap-3 px-3 py-2 min-h-[44px] md:min-h-0 rounded-xl text-xs font-semibold transition-all duration-150 ${
                            isCollapsed ? 'md:justify-center' : ''
                          } ${
                            isItemActive
                              ? 'bg-[#059669] text-white shadow-md shadow-emerald-950/35'
                              : 'text-emerald-100/80 hover:text-white hover:bg-white/10'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                        {!isCollapsed && item.badge && (
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-[#D1FAE5]/20 text-[#D1FAE5] border border-emerald-300/25">
                            {item.badge}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom: Profile & Logout */}
        <div className="p-3 border-t border-emerald-800/60 bg-[#022C22]/70">
          <div className={`flex items-center gap-2.5 mb-2 ${isCollapsed ? 'md:justify-center' : 'px-2'}`}>
            <div className="w-8 h-8 rounded-full bg-[#D1FAE5] text-[#064E3B] font-extrabold text-xs flex items-center justify-center shrink-0">
              {(founderUser?.name || 'A').charAt(0).toUpperCase()}
            </div>
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white truncate">
                  {founderUser?.name || 'Platform Admin'}
                </div>
                <div className="text-[10px] text-emerald-200/75 truncate">
                  {founderUser?.email || 'admin@dukaanos'}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 pt-1">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className={`flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-emerald-100/80 hover:text-white hover:bg-white/10 text-xs transition-colors ${
                isCollapsed ? 'justify-center' : ''
              }`}
              title="Open public website in new tab"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              {!isCollapsed && <span className="truncate">Website</span>}
            </a>

            <button
              type="button"
              onClick={handleLogout}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-emerald-100/80 hover:text-rose-200 hover:bg-rose-500/20 text-xs transition-colors cursor-pointer ${
                isCollapsed ? 'w-full justify-center' : ''
              }`}
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              {!isCollapsed && <span>Logout</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader onToggleMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8 overflow-x-clip">
          <Outlet />
        </main>
      </div>

      <MobileBottomNav role="ADMIN" />
    </div>
  );
};
