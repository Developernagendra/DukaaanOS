import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, LogIn } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';

export const Unauthorized: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-[#F6F7FB] dark:bg-slate-950 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-[#E6E8F2] dark:border-slate-800 rounded-2xl p-8 text-center shadow-sm">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center mx-auto mb-5">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-rose-500 mb-1">403 Access Denied</p>
        <h1 className="text-2xl font-bold text-[#1A1F36] dark:text-white mb-2">{t('common.unauthorizedTitle')}</h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400 mb-6">
          {t('common.unauthorizedSubtitle')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/marketplace"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#625BF6] hover:bg-[#5149E5] text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('nav.marketplace')}
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E6E8F2] dark:border-slate-700 text-[#1A1F36] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold transition-colors"
          >
            <LogIn className="w-4 h-4" />
            {t('common.login')}
          </Link>
        </div>
      </div>
    </div>
  );
};
