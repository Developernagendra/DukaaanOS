import React from 'react';
import { PackageOpen } from 'lucide-react';
import { Button } from './Button.js';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  action,
  className = '',
}) => {
  const finalActionLabel = action?.label || actionLabel;
  const finalOnAction = action?.onClick || onAction;

  return (
    <div className={`flex flex-col items-center justify-center text-center p-8 sm:p-12 bg-gradient-to-b from-white to-[#F9FAFE] border border-dashed border-[#D6DBEC] rounded-2xl ${className}`}>
      <div className="w-14 h-14 rounded-2xl bg-[#F1F0FF] border border-[#E4E2FF] flex items-center justify-center text-[#625BF6] mb-4 shadow-xs">
        {icon || <PackageOpen className="w-6 h-6" />}
      </div>
      <h3 className="text-base font-bold text-[#1A1F36] tracking-tight">{title}</h3>
      {description && (
        <p className="mt-1.5 text-xs sm:text-sm text-[#6B728A] max-w-sm leading-relaxed">{description}</p>
      )}
      {finalActionLabel && finalOnAction && (
        <div className="mt-5">
          <Button onClick={finalOnAction} size="sm">
            {finalActionLabel}
          </Button>
        </div>
      )}
    </div>
  );
};
