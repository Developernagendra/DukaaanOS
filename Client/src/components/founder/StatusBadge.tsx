import React from 'react';
import { useLanguage } from '../../context/LanguageContext.js';

export interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'sm',
  className = '',
}) => {
  const { tStatus } = useLanguage();
  const norm = (status || '').toUpperCase().trim();

  let styles = 'bg-slate-100 text-slate-700 border-slate-200';
  let dotColor = 'bg-slate-400';

  if (['ACTIVE', 'SUCCESS', 'PAID', 'RESOLVED', 'CLOSED'].includes(norm)) {
    styles = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
    dotColor = 'bg-emerald-500';
  } else if (['TRIAL', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER'].includes(norm)) {
    styles = 'bg-indigo-50 text-indigo-700 border-indigo-200/80';
    dotColor = 'bg-indigo-500';
  } else if (['PENDING', 'PAST_DUE', 'LOW', 'MEDIUM', 'WARNING'].includes(norm)) {
    styles = 'bg-amber-50 text-amber-700 border-amber-200/80';
    dotColor = 'bg-amber-500';
  } else if (['SUSPENDED', 'FAILED', 'EXPIRED', 'CANCELLED', 'HIGH', 'URGENT', 'CRITICAL'].includes(norm)) {
    styles = 'bg-rose-50 text-rose-700 border-rose-200/80';
    dotColor = 'bg-rose-500';
  }

  const sizeClasses = size === 'sm' ? 'text-[11px] px-2.5 py-0.5 gap-1.5' : 'text-xs px-3 py-1 gap-2';

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border tracking-wide uppercase select-none ${sizeClasses} ${styles} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      <span>{tStatus(norm)}</span>
    </span>
  );
};
