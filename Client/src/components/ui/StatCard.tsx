import React from 'react';

export interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ReactNode;
  trend?: { label: string; positive?: boolean };
  accent?: 'default' | 'emerald' | 'indigo' | 'amber' | 'rose';
  className?: string;
}

const ACCENT_VALUE: Record<NonNullable<StatCardProps['accent']>, string> = {
  default: 'text-slate-900 dark:text-white',
  emerald: 'text-emerald-700 dark:text-emerald-400',
  indigo: 'text-indigo-700 dark:text-indigo-400',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon,
  trend,
  accent = 'default',
  className = '',
}) => (
  <div
    className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-200 space-y-1.5 min-w-0 ${className}`}
  >
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
        {label}
      </span>
      {icon && (
        <span className="w-7 h-7 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
          {icon}
        </span>
      )}
    </div>
    <div className="flex items-baseline justify-between gap-2">
      <p className={`font-mono text-xl sm:text-2xl font-extrabold tracking-tight truncate ${ACCENT_VALUE[accent]}`}>
        {value}
      </p>
      {trend && (
        <span
          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
            trend.positive
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
          }`}
        >
          {trend.label}
        </span>
      )}
    </div>
    {sublabel && (
      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{sublabel}</p>
    )}
  </div>
);
