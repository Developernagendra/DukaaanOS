import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowDownRight, Info, ChevronRight } from 'lucide-react';

export interface MetricCardProps {
  id?: string;
  title: string;
  value: number | string;
  subtitle?: string | null;
  icon: React.ComponentType<{ className?: string }>;
  iconColor?: string;
  iconBg?: string;
  filterPath?: string;
  definition?: string;
  trend?: {
    value?: number | null;
    label?: string;
    isPositiveGood?: boolean;
  };
  isLoading?: boolean;
  isCurrency?: boolean;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = 'text-indigo-600',
  iconBg = 'bg-indigo-50',
  filterPath,
  definition,
  trend,
  isLoading = false,
  isCurrency = false,
}) => {
  const [showTooltip, setShowTooltip] = useState(false);

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm animate-pulse space-y-3">
        <div className="flex items-center justify-between">
          <div className="w-8 h-8 rounded-lg bg-slate-100" />
          <div className="w-16 h-4 bg-slate-100 rounded" />
        </div>
        <div className="w-24 h-7 bg-slate-100 rounded" />
        <div className="w-32 h-3.5 bg-slate-100 rounded" />
      </div>
    );
  }

  const formattedValue = typeof value === 'number'
    ? isCurrency
      ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
      : value.toLocaleString('en-IN')
    : value;

  const content = (
    <div className="relative bg-white border border-[#E6E8F2] rounded-2xl p-5 shadow-[0_1px_3px_rgba(21,27,53,0.03),0_8px_20px_-8px_rgba(21,27,53,0.03)] hover:shadow-[0_12px_28px_-8px_rgba(21,27,53,0.08)] hover:border-[#C8C4FE] hover:-translate-y-0.5 transition-all duration-200 group flex flex-col justify-between h-full">
      {/* Top Row: Icon & Info/Tooltip */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-9 h-9 rounded-xl ${iconBg} ${iconColor} flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 shadow-2xs`}>
            <Icon className="w-4 h-4" />
          </div>
          <span className="text-[11px] font-bold text-[#6B728A] uppercase tracking-wider truncate">
            {title}
          </span>
        </div>

        {definition && (
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowTooltip(!showTooltip);
              }}
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label={`Definition for ${title}`}
            >
              <Info className="w-3.5 h-3.5" />
            </button>

            {showTooltip && (
              <div className="absolute right-0 top-6 z-30 w-64 p-2.5 bg-slate-900 text-white text-[11px] leading-relaxed rounded-lg shadow-xl border border-slate-700 animate-in fade-in duration-150">
                {definition}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Metric Value */}
      <div className="my-1">
        <div className="text-2xl sm:text-3xl font-extrabold text-[#151B35] tracking-tight font-mono">
          {formattedValue}
        </div>
      </div>

      {/* Bottom Row: Delta / Trend or Subtitle + Filter link */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <div>
          {trend && trend.value !== undefined && trend.value !== null ? (
            <div className="flex items-center gap-1">
              <span
                className={`inline-flex items-center font-semibold text-[11px] px-1.5 py-0.5 rounded ${
                  trend.value >= 0
                    ? 'text-emerald-700 bg-emerald-50'
                    : 'text-rose-700 bg-rose-50'
                }`}
              >
                {trend.value >= 0 ? (
                  <ArrowUpRight className="w-3 h-3 mr-0.5" />
                ) : (
                  <ArrowDownRight className="w-3 h-3 mr-0.5" />
                )}
                {trend.value > 0 ? `+${trend.value}%` : `${trend.value}%`}
              </span>
              {trend.label && (
                <span className="text-[11px] text-slate-400 truncate">{trend.label}</span>
              )}
            </div>
          ) : subtitle ? (
            <span className="text-[11px] text-slate-400 truncate">{subtitle}</span>
          ) : (
            <span className="text-[11px] text-slate-400">Database verified</span>
          )}
        </div>

        {filterPath && (
          <span className="inline-flex items-center text-[11px] font-semibold text-indigo-600 group-hover:text-indigo-700 group-hover:translate-x-0.5 transition-all">
            <span>View</span>
            <ChevronRight className="w-3 h-3 ml-0.5" />
          </span>
        )}
      </div>
    </div>
  );

  if (filterPath) {
    return (
      <Link to={filterPath} className="block h-full outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl">
        {content}
      </Link>
    );
  }

  return content;
};
