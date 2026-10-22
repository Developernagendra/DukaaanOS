import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Receipt,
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
  History,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';

export const Sidebar: React.FC = () => {
  const { t } = useLanguage();

  const navItems = [
    { to: '/', label: t('navDashboard'), icon: LayoutDashboard },
    { to: '/pos', label: t('navPOS'), icon: Receipt, highlight: true },
    { to: '/sales', label: t('navSales'), icon: History },
    { to: '/products', label: t('navProducts'), icon: Package },
    { to: '/inventory', label: t('navInventory'), icon: Layers },
    { to: '/customers', label: t('navCustomers'), icon: Users },
    { to: '/khata', label: t('navKhata'), icon: BookOpen },
    { to: '/purchases', label: t('navPurchases'), icon: ShoppingCart },
    { to: '/suppliers', label: t('navSuppliers'), icon: Truck },
    { to: '/expenses', label: t('navExpenses'), icon: Wallet },
    { to: '/reports', label: t('navReports'), icon: BarChart3 },
    { to: '/staff', label: t('navStaff'), icon: UserCheck },
    { to: '/settings', label: t('navSettings'), icon: Settings },
  ];

  return (
    <aside className="w-64 bg-slate-900/90 border-r border-slate-800 flex flex-col flex-shrink-0 min-h-[calc(100vh-4rem)]">
      <div className="p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? item.highlight
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                      : 'bg-slate-800 text-emerald-400 font-semibold'
                    : item.highlight
                    ? 'text-emerald-400 bg-emerald-950/40 hover:bg-emerald-950/70 border border-emerald-800/40'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.label}</span>
              {item.highlight && (
                <span className="ml-auto text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-1.5 py-0.5 rounded">
                  POS
                </span>
              )}
            </NavLink>
          );
        })}
      </div>

      <div className="mt-auto p-4 border-t border-slate-800/80 bg-slate-950/40">
        <div className="flex items-center space-x-2 text-xs text-slate-400">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>PostgreSQL Active</span>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">DukaanOS v1.0.0 (Phase 1)</p>
      </div>
    </aside>
  );
};
