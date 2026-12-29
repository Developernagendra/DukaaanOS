import React, { useState, useRef, useEffect } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Menu,
  ShieldCheck,
  LogOut,
  Settings,
  HelpCircle,
  ChevronDown,
  Activity,
} from 'lucide-react';
import { useFounderAuth } from '../../context/FounderAuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useAutoHideNav } from '../../hooks/useAutoHideNav.js';
import { LanguageSwitcher } from '../ui/LanguageSwitcher.js';
import { NotificationBell } from '../notifications/NotificationBell.js';

interface DashboardHeaderProps {
  onToggleMobileMenu: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({ onToggleMobileMenu }) => {
  const { founderUser, logout } = useFounderAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getPageInfo = () => {
    const p = location.pathname;
    if (p.includes('/founder/owners')) return { title: t('admin.shopkeepers'), section: t('admin.panelBadge') };
    if (p.includes('/founder/shops')) return { title: t('admin.allShops'), section: t('admin.panelBadge') };
    if (p.includes('/founder/moderation')) return { title: t('admin.approvalsCatalog'), section: t('admin.controlCenter') };
    if (p.includes('/founder/orders')) return { title: t('admin.ordersRefunds'), section: t('admin.panelBadge') };
    if (p.includes('/founder/subscriptions')) return { title: t('admin.subscriptions'), section: t('admin.panelBadge') };
    if (p.includes('/founder/revenue')) return { title: t('admin.revenuePayments'), section: t('admin.panelBadge') };
    if (p.includes('/founder/activity')) return { title: t('admin.activityLogs'), section: t('admin.controlCenter') };
    if (p.includes('/founder/analytics')) return { title: t('admin.analytics'), section: t('admin.overview') };
    if (p.includes('/founder/support')) return { title: t('admin.supportRequests'), section: t('admin.controlCenter') };
    if (p.includes('/founder/security')) return { title: t('admin.security'), section: t('admin.controlCenter') };
    if (p.includes('/founder/settings')) return { title: t('admin.settings'), section: t('admin.controlCenter') };
    return { title: t('admin.overview'), section: t('admin.panelBadge') };
  };

  const pageInfo = getPageInfo();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/founder/owners?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/secure-admin-panel');
  };

  const isNavHidden = useAutoHideNav(false);

  return (
    <header
      className={`sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 shadow-[0_1px_6px_rgba(6,78,59,0.05)] transition-transform duration-[260ms] ease-out will-change-transform md:translate-y-0 ${
        isNavHidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'
      }`}
    >
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Mobile Menu + Breadcrumb & Title */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="md:hidden p-2 rounded-xl text-slate-600 hover:text-[#059669] hover:bg-[#D1FAE5]/40 transition-colors"
            aria-label="Open mobile navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider truncate">
              <span className="shrink-0">DukaanOS Admin</span>
              <span className="shrink-0">/</span>
              <span className="text-[#059669] font-bold truncate">{pageInfo.section}</span>
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#1E293B] tracking-tight truncate">
              {pageInfo.title}
            </h1>
          </div>
        </div>

        {/* Center: Global Search */}
        <div className="hidden lg:flex flex-1 max-w-md mx-4">
          <form onSubmit={handleSearchSubmit} className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shopkeepers, shops, phone, email..."
              className="w-full pl-9 pr-12 py-2 bg-[#F8FAFC] border border-slate-200 rounded-xl text-xs text-[#1E293B] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-all"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-400 bg-white border border-slate-200 rounded">
                ↵
              </kbd>
            </div>
          </form>
        </div>

        {/* Right: DB Status, Language, Activity, Notifications & Admin Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#D1FAE5]/70 border border-emerald-200/80 text-[11px] font-bold text-[#064E3B] select-none">
            <span className="w-2 h-2 rounded-full bg-[#059669]" />
            <span>{t('admin.platformOnline')}</span>
          </div>

          <LanguageSwitcher variant="compact" />

          <Link
            to="/founder/activity"
            className="hidden sm:inline-flex p-2 rounded-xl text-slate-600 hover:text-[#059669] hover:bg-[#D1FAE5]/40 transition-colors"
            title="Activity Logs"
            aria-label="View activity logs"
          >
            <Activity className="w-4 h-4" />
          </Link>

          <NotificationBell viewAllPath="/founder/notifications" />

          {/* Admin Profile Menu */}
          <div className="relative pl-1.5 border-l border-slate-200" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-[#F8FAFC] transition-colors text-left"
              aria-expanded={profileDropdownOpen}
              aria-haspopup="true"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#059669] to-[#064E3B] text-white font-bold text-xs flex items-center justify-center shadow-xs">
                {(founderUser?.name || 'A').charAt(0).toUpperCase()}
              </div>

              <div className="hidden sm:block min-w-0">
                <div className="text-xs font-bold text-[#1E293B] truncate max-w-[120px]">
                  {founderUser?.name || 'Platform Admin'}
                </div>
                <div className="text-[10px] text-[#059669] font-semibold">SuperAdmin</div>
              </div>

              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>

            {profileDropdownOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-50">
                <div className="px-4 py-2.5 border-b border-slate-100">
                  <div className="text-xs font-bold text-[#1E293B] truncate">
                    {founderUser?.name || 'Platform Admin'}
                  </div>
                  <div className="text-[11px] text-[#64748B] truncate">{founderUser?.email}</div>
                  <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#064E3B] bg-[#D1FAE5] px-2 py-0.5 rounded-full">
                    <ShieldCheck className="w-3 h-3 text-[#059669]" />
                    <span>Authorized SuperAdmin</span>
                  </div>
                </div>

                <div className="py-1">
                  <Link
                    to="/founder/settings"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#D1FAE5]/40 transition-colors"
                  >
                    <Settings className="w-4 h-4 text-[#059669]" />
                    <span>Account &amp; Platform Settings</span>
                  </Link>
                  <Link
                    to="/founder/security"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#D1FAE5]/40 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                    <span>Security &amp; Audit Logs</span>
                  </Link>
                  <Link
                    to="/founder/support"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#D1FAE5]/40 transition-colors"
                  >
                    <HelpCircle className="w-4 h-4 text-slate-400" />
                    <span>Support Requests</span>
                  </Link>
                </div>

                <div className="pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t('common.logout')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
