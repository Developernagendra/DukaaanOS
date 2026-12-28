import React from 'react';
import { MessageCircle } from 'lucide-react';
import { SUPPORT_CONFIG, buildSupportWhatsAppUrl } from '../../config/support.js';

interface FloatingWhatsAppButtonProps {
  /** Custom prefilled WhatsApp message (defaults to official support message). */
  message?: string;
  /** Extra bottom offset when a fixed mobile bottom nav bar is present. */
  hasMobileBottomNav?: boolean;
  /** Optional accessible label override. */
  label?: string;
}

export const FloatingWhatsAppButton: React.FC<FloatingWhatsAppButtonProps> = ({
  message,
  hasMobileBottomNav = false,
  label = 'Chat with DukaanOS Support on WhatsApp',
}) => {
  const href = message ? buildSupportWhatsAppUrl(message) : SUPPORT_CONFIG.whatsappUrl;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={`WhatsApp Support (${SUPPORT_CONFIG.whatsappDisplayNumber})`}
      className={`fixed right-4 sm:right-6 z-40 group inline-flex items-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white shadow-lg shadow-[#25D366]/35 hover:shadow-xl hover:shadow-[#25D366]/45 transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-[#25D366]/40 p-3.5 sm:px-4 sm:py-3 ${
        hasMobileBottomNav ? 'bottom-20 md:bottom-6' : 'bottom-5 sm:bottom-6'
      }`}
    >
      <span
        className="absolute inset-0 rounded-full bg-[#25D366] opacity-25 animate-ping pointer-events-none"
        aria-hidden="true"
      />
      <MessageCircle className="relative w-6 h-6 sm:w-5 sm:h-5 shrink-0" />
      <span className="relative hidden sm:inline text-xs font-extrabold tracking-wide whitespace-nowrap">
        WhatsApp Support
      </span>
    </a>
  );
};
