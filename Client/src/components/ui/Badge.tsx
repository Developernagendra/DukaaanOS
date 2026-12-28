import React from 'react';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'emerald' | 'rose' | 'amber' | 'indigo' | 'slate' | 'default';
  size?: 'sm' | 'md';
  className?: string;
  dot?: boolean;
  title?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  className = '',
  dot = false,
  title,
}) => {
  const base = 'inline-flex items-center font-medium rounded-full select-none transition-colors';

  const sizes = {
    sm: 'text-[11px] px-2 py-0.5 gap-1 leading-tight',
    md: 'text-xs px-2.5 py-1 gap-1.5 leading-normal',
  }[size];

  // Normalized variant mapping
  const normalizedVariant = {
    emerald: 'success',
    rose: 'danger',
    amber: 'warning',
    indigo: 'info',
    slate: 'neutral',
    default: 'neutral',
    success: 'success',
    warning: 'warning',
    danger: 'danger',
    info: 'info',
    neutral: 'neutral',
  }[variant] || 'neutral';

  const variants: Record<string, string> = {
    success: 'bg-[#ECFDF5] text-[#0F8D64] border border-[#A7F3D0]',
    warning: 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]',
    danger: 'bg-[#FFF1F2] text-[#E5484D] border border-[#FECDD3]',
    info: 'bg-[#F1F0FF] text-[#625BF6] border border-[#E4E2FF]',
    neutral: 'bg-[#F7F8FC] text-[#747B91] border border-[#E8EAF2]',
  };

  const dotColors: Record<string, string> = {
    success: 'bg-[#16A879]',
    warning: 'bg-[#F4AE42]',
    danger: 'bg-[#E5484D]',
    info: 'bg-[#625BF6]',
    neutral: 'bg-[#9CA3AF]',
  };

  return (
    <span
      title={title}
      className={`${base} ${sizes} ${variants[normalizedVariant]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotColors[normalizedVariant]}`} />}
      {children}
    </span>
  );
};
