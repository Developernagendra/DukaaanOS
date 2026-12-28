import React, { useEffect, useRef, useState } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { useLanguage, type Language } from '../../context/LanguageContext.js';

interface LanguageSwitcherProps {
  variant?: 'light' | 'dark' | 'compact';
  className?: string;
}

const LANGUAGES: Array<{ code: Language; nativeLabel: string; shortLabel: string }> = [
  { code: 'hi', nativeLabel: 'हिन्दी', shortLabel: 'हिन्दी' },
  { code: 'en', nativeLabel: 'English', shortLabel: 'EN' },
];

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'light',
  className = '',
}) => {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const current = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  const triggerClasses =
    variant === 'dark'
      ? 'bg-white/10 hover:bg-white/20 text-white border border-white/20 px-3 py-1.5 rounded-xl text-xs font-semibold'
      : variant === 'compact'
      ? 'bg-[#F8FAFC] dark:bg-slate-800 hover:border-emerald-400 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 px-2.5 py-1.5 rounded-xl text-xs font-bold'
      : 'bg-white dark:bg-slate-900 hover:bg-emerald-50/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-xs';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('common.language')}
        className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${triggerClasses}`}
      >
        <Globe className={`w-3.5 h-3.5 shrink-0 ${variant === 'dark' ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'}`} />
        <span>{variant === 'compact' ? current.shortLabel : current.nativeLabel}</span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${variant === 'dark' ? 'text-emerald-200' : 'text-slate-400'}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('common.language')}
          className="absolute right-0 mt-2 w-36 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-700 shadow-xl py-1.5 z-50"
        >
          {LANGUAGES.map((item) => {
            const isSelected = item.code === language;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  setLanguage(item.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>{item.nativeLabel}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
