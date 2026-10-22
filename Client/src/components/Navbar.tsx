import React from 'react';
import { Store, LogOut, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';


export const Navbar: React.FC = () => {
  const { user, shops, activeShop, activeRole, logout, setActiveShopId } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  return (
    <header className="h-16 bg-slate-900 border-b border-slate-800 px-4 md:px-6 flex items-center justify-between sticky top-0 z-40">
      {/* Brand & Store Name */}
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-emerald-400 flex items-center justify-center text-white shadow-md shadow-emerald-900/30">
          <Store className="w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <span className="font-extrabold text-lg text-white tracking-tight">DukaanOS</span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Kirana SaaS
            </span>
          </div>
          <p className="text-xs text-slate-400 font-medium hidden sm:block">
            {t('tagline')}
          </p>
        </div>
      </div>

      {/* Center/Right Actions */}
      <div className="flex items-center space-x-3">
        {/* Shop Switcher Dropdown (if user has multiple shops) */}
        {shops.length > 1 && (
          <div className="relative">
            <select
              value={activeShop?.id || ''}
              onChange={(e) => setActiveShopId(e.target.value)}
              className="bg-slate-800 text-xs text-slate-200 border border-slate-700 rounded-lg px-3 py-1.5 pr-8 appearance-none focus:outline-none focus:border-emerald-500"
            >
              {shops.map((s) => (
                <option key={s.shop.id} value={s.shop.id}>
                  {s.shop.name} ({s.role})
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2 top-2 pointer-events-none" />
          </div>
        )}

        {/* Current Active Shop Badge */}
        {activeShop && (
          <div className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/80">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-semibold text-slate-200">{activeShop.name}</span>
            {activeRole && (
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-700 text-emerald-300">
                {activeRole}
              </span>
            )}
          </div>
        )}

        {/* Language Switcher Pill */}
        <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700">
          <button
            onClick={() => setLanguage('hi')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
              language === 'hi'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            हिंदी
          </button>
          <button
            onClick={() => setLanguage('en')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
              language === 'en'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            ENG
          </button>
        </div>

        {/* User Info & Logout */}
        <div className="flex items-center space-x-2 pl-2 border-l border-slate-800">
          <div className="text-right hidden lg:block">
            <p className="text-xs font-semibold text-slate-200">{user?.name}</p>
            <p className="text-[10px] text-slate-400">{user?.phone || user?.email}</p>
          </div>
          <button
            onClick={logout}
            title={t('logout')}
            className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
