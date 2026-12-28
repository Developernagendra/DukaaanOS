import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'success' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-150 ease-out focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98] cursor-pointer';

  const sizeStyles = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2 gap-2',
    lg: 'text-base px-5 py-2.5 gap-2.5',
  }[size];

  const variantStyles = {
    primary: 'bg-gradient-to-b from-[#6C65F8] to-[#564EE8] hover:from-[#5C54F0] hover:to-[#4B43DC] text-white shadow-[0_2px_8px_rgba(98,91,246,0.32),inset_0_1px_0_rgba(255,255,255,0.2)] hover:shadow-[0_4px_12px_rgba(98,91,246,0.38)] focus:ring-[#625BF6]/40',
    secondary: 'bg-white hover:bg-[#F7F8FC] active:bg-[#EDEFF5] text-[#1A1F36] border border-[#E2E6F0] shadow-xs hover:border-[#CBD2E6] focus:ring-[#625BF6]/20',
    outline: 'bg-white hover:bg-[#F1F0FF] text-[#625BF6] border border-[#C8C4FE] hover:border-[#625BF6] focus:ring-[#625BF6]/20',
    success: 'bg-gradient-to-b from-[#18B482] to-[#119369] hover:from-[#139E71] hover:to-[#0D7E59] text-white shadow-[0_2px_8px_rgba(22,168,121,0.28),inset_0_1px_0_rgba(255,255,255,0.2)] focus:ring-[#16A879]/40',
    danger: 'bg-gradient-to-b from-[#EC5358] to-[#D43B40] hover:from-[#DE4348] hover:to-[#C02E33] text-white shadow-[0_2px_8px_rgba(229,72,77,0.28),inset_0_1px_0_rgba(255,255,255,0.2)] focus:ring-[#E5484D]/40',
    ghost: 'bg-transparent hover:bg-[#F1F0FF] text-[#6B728A] hover:text-[#1A1F36] focus:ring-[#625BF6]/20',
  }[variant];

  return (
    <button
      disabled={disabled || isLoading}
      className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin -ml-0.5 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
      ) : icon ? (
        <span className="flex-shrink-0">{icon}</span>
      ) : null}
      {children}
    </button>
  );
};
