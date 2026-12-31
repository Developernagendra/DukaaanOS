import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  padding = 'md',
  interactive = false,
  ...props
}) => {
  const paddingStyles = {
    none: 'p-0',
    sm: 'p-3 sm:p-4',
    md: 'p-4 sm:p-5',
    lg: 'p-6 sm:p-7',
  }[padding];

  const interactiveStyle = interactive
    ? 'hover:shadow-[0_12px_28px_-8px_rgba(21,27,53,0.09),0_4px_10px_-4px_rgba(98,91,246,0.08)] hover:border-[#C8C4FE] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer'
    : 'transition-all duration-200';

  return (
    <div
      className={`bg-white dark:bg-slate-900 border border-[#E6E8F2]/90 dark:border-slate-800 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03),0_8px_20px_-8px_rgba(15,23,42,0.03)] dark:shadow-none ${paddingStyles} ${interactiveStyle} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <div className={`pb-3.5 mb-3.5 border-b border-[#F1F3F9] dark:border-slate-800 ${className}`} {...props}>
    {children}
  </div>
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <h3 className={`text-base font-bold text-[#1E293B] dark:text-slate-100 tracking-tight ${className}`} {...props}>
    {children}
  </h3>
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <p className={`text-xs text-[#64748B] dark:text-slate-400 mt-0.5 leading-relaxed ${className}`} {...props}>
    {children}
  </p>
);

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <div className={className} {...props}>
    {children}
  </div>
);
