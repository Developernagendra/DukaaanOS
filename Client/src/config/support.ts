/**
 * Centralized DukaanOS Official Customer Support Configuration.
 * Update values here to reflect support contact details across the entire application.
 */

const OFFICIAL_WHATSAPP_NUMBER = '7903075243';
const OFFICIAL_WHATSAPP_COUNTRY_CODE = '91';
const OFFICIAL_SUPPORT_EMAIL = 'n4narendrakr@gmail.com';
const OFFICIAL_WHATSAPP_MESSAGE = 'Hello DukaanOS Support, I need help with your platform.';

export function buildSupportWhatsAppUrl(message?: string): string {
  const digits = OFFICIAL_WHATSAPP_NUMBER.replace(/\D/g, '').slice(-10);
  const fullNumber = `${OFFICIAL_WHATSAPP_COUNTRY_CODE}${digits}`;
  const text = (message ?? OFFICIAL_WHATSAPP_MESSAGE).trim();
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(text)}`;
}

export function buildSupportMailtoUrl(subject?: string, body?: string): string {
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  const query = params.toString();
  return `mailto:${OFFICIAL_SUPPORT_EMAIL}${query ? `?${query}` : ''}`;
}

export const SUPPORT_CONFIG = {
  whatsappNumber: OFFICIAL_WHATSAPP_NUMBER,
  whatsappCountryCode: OFFICIAL_WHATSAPP_COUNTRY_CODE,
  whatsappDisplayNumber: `+${OFFICIAL_WHATSAPP_COUNTRY_CODE} ${OFFICIAL_WHATSAPP_NUMBER}`,
  phoneDisplay: `+${OFFICIAL_WHATSAPP_COUNTRY_CODE} ${OFFICIAL_WHATSAPP_NUMBER}`,
  email: OFFICIAL_SUPPORT_EMAIL,
  whatsappDefaultMessage: OFFICIAL_WHATSAPP_MESSAGE,
  whatsappBaseUrl: `https://wa.me/${OFFICIAL_WHATSAPP_COUNTRY_CODE}${OFFICIAL_WHATSAPP_NUMBER}`,
  whatsappUrl: buildSupportWhatsAppUrl(OFFICIAL_WHATSAPP_MESSAGE),
  mailtoUrl: buildSupportMailtoUrl(),
  telUrl: `tel:+${OFFICIAL_WHATSAPP_COUNTRY_CODE}${OFFICIAL_WHATSAPP_NUMBER}`,
  supportHours: {
    en: 'Mon–Sat, 9 AM – 8 PM',
    hi: 'सोम–शनि, सुबह 9 – शाम 8 बजे',
  },
} as const;

export interface SupportTicketWhatsAppData {
  ticketNumber: string;
  contactName: string;
  categoryLabel: string;
  subject: string;
  priority: string;
  description: string;
}

export function buildTicketWhatsAppMessage(ticket: SupportTicketWhatsAppData): string {
  return [
    'Hello DukaanOS Support,',
    'I have raised a support ticket.',
    `Ticket ID: ${ticket.ticketNumber}`,
    `Name: ${ticket.contactName}`,
    `Category: ${ticket.categoryLabel}`,
    `Subject: ${ticket.subject}`,
    `Priority: ${ticket.priority}`,
    `Description: ${ticket.description}`,
    'Please help me resolve this issue.',
  ].join('\n');
}

export function buildTicketWhatsAppUrl(ticket: SupportTicketWhatsAppData): string {
  return buildSupportWhatsAppUrl(buildTicketWhatsAppMessage(ticket));
}

export const SUPPORT_TICKET_CATEGORIES = [
  { value: 'ACCOUNT', en: 'Account & Login', hi: 'अकाउंट और लॉगिन' },
  { value: 'BILLING', en: 'Billing & Payments', hi: 'बिलिंग और पेमेंट' },
  { value: 'INVENTORY', en: 'Products & Inventory', hi: 'प्रोडक्ट और स्टॉक' },
  { value: 'ORDER', en: 'Orders', hi: 'ऑर्डर' },
  { value: 'SUBSCRIPTION', en: 'Subscription', hi: 'सब्सक्रिप्शन' },
  { value: 'TECHNICAL', en: 'Technical Issue', hi: 'टेक्निकल समस्या' },
  { value: 'OTHER', en: 'Other', hi: 'अन्य' },
] as const;

export function getTicketCategoryLabel(value: string, isHi = false): string {
  const found = SUPPORT_TICKET_CATEGORIES.find((c) => c.value === value);
  if (found) return isHi ? found.hi : found.en;
  if (value === 'MARKETPLACE') return isHi ? 'मार्केटप्लेस' : 'Marketplace';
  if (value === 'HARDWARE') return isHi ? 'हार्डवेयर / प्रिंटर' : 'Hardware / Printer';
  if (value === 'FEATURE_REQUEST') return isHi ? 'नया फ़ीचर सुझाव' : 'Feature Request';
  return value;
}

export function getTicketStatusMeta(status: string, isHi = false): { label: string; className: string } {
  switch (status) {
    case 'OPEN':
      return {
        label: isHi ? 'खुला (Open)' : 'Open',
        className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
      };
    case 'IN_PROGRESS':
      return {
        label: isHi ? 'प्रगति पर' : 'In Progress',
        className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
      };
    case 'WAITING_ON_CUSTOMER':
      return {
        label: isHi ? 'आपके जवाब का इंतज़ार' : 'Waiting for User',
        className: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800',
      };
    case 'RESOLVED':
      return {
        label: isHi ? 'हल किया गया' : 'Resolved',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
      };
    case 'CLOSED':
      return {
        label: isHi ? 'बंद (Closed)' : 'Closed',
        className: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      };
    default:
      return {
        label: status,
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}
