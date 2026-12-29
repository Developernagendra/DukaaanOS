import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Headphones,
  Search,
  Mail,
  Phone,
  MessageCircle,
  Ticket,
  Send,
  CheckCircle2,
  ChevronDown,
  Receipt,
  Package,
  Users,
  CreditCard,
  Settings,
  ShieldCheck,
  Layers,
  Wrench,
  Sparkles,
  AlertCircle,
  Loader2,
  X,
  Copy,
  Paperclip,
  RotateCcw,
  RefreshCw,
  ExternalLink,
  Clock,
} from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useToast } from '../../context/ToastContext.js';
import {
  SUPPORT_CONFIG,
  SUPPORT_TICKET_CATEGORIES,
  buildTicketWhatsAppMessage,
  buildTicketWhatsAppUrl,
  getTicketCategoryLabel,
  getTicketStatusMeta,
} from '../../config/support.js';
import { resolveMediaUrl, uploadSupportAttachment } from '../../utils/imageUtils.js';
import { FloatingWhatsAppButton } from '../../components/ui/FloatingWhatsAppButton.js';

interface CreatedTicketInfo {
  id: string;
  ticketNumber: string;
  contactName: string;
  contactPhone?: string | null;
  contactEmail: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  description: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  createdAt: string;
}

interface UserTicketMessage {
  id: string;
  senderName: string;
  senderRole: 'USER' | 'FOUNDER_SUPPORT';
  text: string;
  createdAt: string;
}

interface UserTicketDetail extends CreatedTicketInfo {
  messages: UserTicketMessage[];
  messageCount: number;
  updatedAt: string;
}

type FaqCategoryKey =
  | 'ALL'
  | 'BILLING'
  | 'INVENTORY'
  | 'KHATA'
  | 'PAYMENTS'
  | 'SETTINGS'
  | 'ACCOUNT'
  | 'PLANS'
  | 'TECHNICAL';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategoryKey, 'ALL'>;
  q: { hi: string; en: string };
  a: { hi: string; en: string };
}

interface HelpCategoryMeta {
  key: Exclude<FaqCategoryKey, 'ALL'>;
  icon: React.ComponentType<{ className?: string }>;
  title: { hi: string; en: string };
  desc: { hi: string; en: string };
  ticketCategory: string;
}

const HELP_CATEGORIES: HelpCategoryMeta[] = [
  {
    key: 'BILLING',
    icon: Receipt,
    title: { hi: 'बिलिंग और POS', en: 'Billing & POS' },
    desc: { hi: 'तेज़ बिल, डिस्काउंट और प्रिंट रसीद', en: 'Fast bills, discounts & print receipts' },
    ticketCategory: 'BILLING',
  },
  {
    key: 'INVENTORY',
    icon: Package,
    title: { hi: 'सामान और स्टॉक', en: 'Products & Inventory' },
    desc: { hi: 'नया प्रोडक्ट, बारकोड और स्टॉक अलर्ट', en: 'New products, barcodes & stock alerts' },
    ticketCategory: 'OTHER',
  },
  {
    key: 'KHATA',
    icon: Users,
    title: { hi: 'ग्राहक और उधार खाता', en: 'Customers & Udhaar Khata' },
    desc: { hi: 'बकाया राशि, वसूली और रिकॉर्ड', en: 'Pending balances, collections & ledger' },
    ticketCategory: 'OTHER',
  },
  {
    key: 'PAYMENTS',
    icon: CreditCard,
    title: { hi: 'पेमेंट और इनवॉइस', en: 'Payments & Invoices' },
    desc: { hi: 'नकद, UPI, कार्ड और बिल इतिहास', en: 'Cash, UPI, card & invoice history' },
    ticketCategory: 'BILLING',
  },
  {
    key: 'SETTINGS',
    icon: Settings,
    title: { hi: 'दुकान सेटिंग्स', en: 'Shop Settings' },
    desc: { hi: 'दुकान का नाम, लोगो और GST सेटिंग', en: 'Shop profile, logo & GST setup' },
    ticketCategory: 'OTHER',
  },
  {
    key: 'ACCOUNT',
    icon: ShieldCheck,
    title: { hi: 'अकाउंट और लॉगिन', en: 'Account & Login' },
    desc: { hi: 'मोबाइल लॉगिन और स्टाफ एक्सेस', en: 'Mobile login & staff access' },
    ticketCategory: 'ACCOUNT',
  },
  {
    key: 'PLANS',
    icon: Layers,
    title: { hi: 'प्लान और सब्सक्रिप्शन', en: 'Subscription & Plans' },
    desc: { hi: 'ट्रायल और प्लान की जानकारी', en: 'Trial & subscription plan details' },
    ticketCategory: 'BILLING',
  },
  {
    key: 'TECHNICAL',
    icon: Wrench,
    title: { hi: 'टेक्निकल सहायता', en: 'Technical Issues' },
    desc: { hi: 'ऐप या लोडिंग से जुड़ी समस्या', en: 'App, printing or loading issues' },
    ticketCategory: 'TECHNICAL',
  },
];

const POPULAR_TOPICS = [
  { hi: 'बिल कैसे बनाएं?', en: 'Billing kaise karein?', query: 'POS' },
  { hi: 'नया सामान कैसे जोड़ें?', en: 'Naya Product kaise add karein?', query: 'product' },
  { hi: 'स्टॉक कैसे मैनेज करें?', en: 'Stock kaise manage karein?', query: 'stock' },
  { hi: 'उधार कैसे देखें?', en: 'Customer ka Udhaar kaise dekhein?', query: 'udhaar' },
  { hi: 'पेमेंट कैसे चेक करें?', en: 'Payment kaise check karein?', query: 'payment' },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-pos',
    category: 'BILLING',
    q: { hi: 'POS से नया बिल कैसे बनाएं?', en: 'How do I create a new bill in POS?' },
    a: {
      hi: 'साइडबार से Billing / POS खोलें, सामान खोजकर या बारकोड स्कैन करके कार्ट में जोड़ें। डिस्काउंट या भुगतान का तरीका चुनें (Cash / UPI / Card / Credit) और Checkout पर क्लिक करके रसीद प्रिंट करें।',
      en: 'Open Billing / POS from the sidebar, search items or scan barcodes to add them to the cart, select a payment method (Cash / UPI / Card / Credit), then click Checkout to save and print the receipt.',
    },
  },
  {
    id: 'faq-product',
    category: 'INVENTORY',
    q: { hi: 'नया प्रोडक्ट कैसे जोड़ें?', en: 'How do I add a new product?' },
    a: {
      hi: 'Products पेज पर जाकर "Add Product" बटन दबाएं। सामान का नाम, कैटेगरी, खरीद और बिक्री मूल्य, शुरुआती स्टॉक और चाहें तो प्रोडक्ट फोटो व बारकोड जोड़कर सेव करें।',
      en: 'Go to the Products page and click "Add Product". Enter the product name, category, purchase/selling price, opening stock, and optionally barcode and images, then save.',
    },
  },
  {
    id: 'faq-stock',
    category: 'INVENTORY',
    q: { hi: 'स्टॉक अपडेट और कम स्टॉक अलर्ट कैसे देखें?', en: 'How do I manage stock and low-stock alerts?' },
    a: {
      hi: 'Inventory / Stock पेज पर आपको हर सामान का मौजूदा स्टॉक और कम स्टॉक अलर्ट दिखता है। "Adjust Stock" से आप कारण दर्ज करके स्टॉक बढ़ा या घटा सकते हैं; हर बदलाव स्टॉक हिस्ट्री में सेव रहता है।',
      en: 'On the Inventory / Stock page you can view live stock levels and low-stock alerts. Use "Adjust Stock" with a reason to increase or decrease stock—every adjustment is recorded in movement history.',
    },
  },
  {
    id: 'faq-khata',
    category: 'KHATA',
    q: { hi: 'ग्राहक का उधार (Udhaar Khata) कैसे देखें?', en: 'How do I check a customer’s Udhaar balance?' },
    a: {
      hi: 'Customers या Khata / Udhaar सेक्शन खोलें। वहाँ हर ग्राहक की कुल बकाया रकम और लेनदेन का इतिहास दिखता है। वसूली मिलने पर "Record Payment" से तुरंत जमा दर्ज कर सकते हैं।',
      en: 'Open Customers or Khata / Udhaar to view each customer’s outstanding balance and transaction ledger. Click "Record Payment" whenever a payment is collected.',
    },
  },
  {
    id: 'faq-payment',
    category: 'PAYMENTS',
    q: { hi: 'पेमेंट और पुराने बिल कैसे चेक करें?', en: 'How do I check payments and past invoices?' },
    a: {
      hi: 'Invoices / Sales पेज पर सभी पुराने बिल, भुगतान का तरीका और पेमेंट स्टेटस (Paid / Partial / Unpaid) देखा जा सकता है। आप वहीं से डुप्लीकेट रसीद भी प्रिंट कर सकते हैं।',
      en: 'Visit the Invoices / Sales page to inspect past bills, payment methods, and statuses (Paid / Partial / Unpaid), and reprint duplicate receipts anytime.',
    },
  },
  {
    id: 'faq-settings',
    category: 'SETTINGS',
    q: { hi: 'दुकान का लोगो, कवर फोटो और GST कैसे सेट करें?', en: 'How do I update my shop logo, cover photo, or GST details?' },
    a: {
      hi: 'Shop Settings पेज खोलकर आप दुकान का नाम, पता, GST जानकारी, इनवॉइस प्रीफिक्स, और अपना लोगो व कवर फोटो अपलोड या बदल सकते हैं।',
      en: 'Open Shop Settings to update your shop name, address, GST configuration, invoice prefix, and upload or replace your shop logo and cover photo.',
    },
  },
  {
    id: 'faq-login',
    category: 'ACCOUNT',
    q: { hi: 'ग्राहक बिना OTP या पासवर्ड के कैसे ऑर्डर करें?', en: 'How do customers log in to order?' },
    a: {
      hi: 'Login पेज पर Customer टैब चुनकर ग्राहक अपना 10 अंकों का मोबाइल नंबर डालकर तुरंत शॉपिंग जारी रख सकते हैं और चेकआउट पर डिलीवरी पता दे सकते हैं।',
      en: 'On the Login page, customers can choose the Customer tab, enter their 10-digit mobile number to continue shopping immediately, and provide delivery details at checkout.',
    },
  },
  {
    id: 'faq-plans',
    category: 'PLANS',
    q: { hi: 'DukaanOS प्लान और ट्रायल कहाँ दिखते हैं?', en: 'Where can I view available subscription plans?' },
    a: {
      hi: 'होमपेज के Pricing सेक्शन में सभी उपलब्ध प्लान और ट्रायल अवधि सर्वर से लाइव दिखती है। किसी भी प्लान के लिए आप Join Free से खाता बनाकर शुरुआत कर सकते हैं।',
      en: 'Available plans and trial durations are loaded live in the Pricing section on the homepage. You can get started by registering through Join Free.',
    },
  },
  {
    id: 'faq-tech',
    category: 'TECHNICAL',
    q: { hi: 'कोई पेज लोड नहीं हो रहा या प्रिंट में दिक्कत आ रही है?', en: 'What if a page fails to load or receipt printing has an issue?' },
    a: {
      hi: 'पेज को एक बार रिफ्रेश करें और इंटरनेट कनेक्शन चेक करें। यदि समस्या बनी रहे तो नीचे दिए गए फॉर्म से Ticket भेजें और दुकान का नाम व समस्या का विवरण लिखें।',
      en: 'Refresh the page and verify your internet connection. If the issue persists, submit a support ticket below with your shop name and a short description.',
    },
  },
];

export const ContactSupport: React.FC = () => {
  const { user, activeShop } = useAuth();
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const ticketFormRef = useRef<HTMLDivElement>(null);
  const faqSectionRef = useRef<HTMLElement>(null);

  // Centralized official DukaanOS support contact configuration
  const supportEmail = SUPPORT_CONFIG.email;
  const supportPhone = SUPPORT_CONFIG.phoneDisplay;
  const supportWhatsApp = SUPPORT_CONFIG.whatsappDisplayNumber;
  const supportHours = isHi ? SUPPORT_CONFIG.supportHours.hi : SUPPORT_CONFIG.supportHours.en;

  // Search & FAQ state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FaqCategoryKey>('ALL');
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);

  // Ticket creation state (strictly aligned with backend Zod schema)
  const [contactName, setContactName] = useState(user?.name || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [category, setCategory] = useState('BILLING');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<CreatedTicketInfo | null>(null);

  // My Support Tickets state (authenticated users only)
  const [myTickets, setMyTickets] = useState<UserTicketDetail[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<UserTicketDetail | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [reopening, setReopening] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user?.name && !contactName) setContactName(user.name);
    if (user?.phone && !contactPhone) setContactPhone(user.phone);
    if (user?.email && !contactEmail) setContactEmail(user.email);
  }, [user]);

  const fetchMyTickets = useCallback(async () => {
    if (!user) {
      setMyTickets([]);
      return;
    }
    setLoadingTickets(true);
    try {
      const res = await apiRequest<{ items: UserTicketDetail[] }>('/marketplace/support/my-tickets');
      setMyTickets(res.items || []);
    } catch {
      // Non-blocking if guest/expired
    } finally {
      setLoadingTickets(false);
    }
  }, [user]);

  useEffect(() => {
    fetchMyTickets();
  }, [fetchMyTickets]);

  const handleCopyTicketDetails = async (ticket: CreatedTicketInfo) => {
    const text = buildTicketWhatsAppMessage({
      ticketNumber: ticket.ticketNumber,
      contactName: ticket.contactName,
      categoryLabel: getTicketCategoryLabel(ticket.category, false),
      subject: ticket.subject,
      priority: ticket.priority,
      description: ticket.description,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast(
        isHi ? 'टिकट विवरण कॉपी हो गया!' : 'Ticket details copied to clipboard!',
        'success'
      );
    } catch {
      showToast(
        isHi ? 'कॉपी नहीं हो सका, कृपया मैन्युअली चुनें।' : 'Could not copy automatically.',
        'error'
      );
    }
  };

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif']);
    if (!allowedTypes.has(file.type)) {
      setFormError(
        isHi
          ? 'कृपया केवल JPG, PNG, WebP या AVIF स्क्रीनशॉट अपलोड करें।'
          : 'Please upload a JPG, PNG, WebP, or AVIF screenshot.'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError(isHi ? 'फ़ाइल का आकार 5MB से कम होना चाहिए।' : 'Attachment size must be under 5MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setFormError(null);
    setAttachmentFile(file);
  };

  const handleOpenTicket = async (t: UserTicketDetail) => {
    setSelectedTicket(t);
    setReplyText('');
    try {
      const fresh = await apiRequest<UserTicketDetail>(`/marketplace/support/my-tickets/${t.id}`);
      setSelectedTicket(fresh);
    } catch {
      // Keep cached ticket view
    }
  };

  const handleSendUserReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      const updated = await apiRequest<UserTicketDetail>(
        `/marketplace/support/my-tickets/${selectedTicket.id}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({ text: replyText.trim() }),
        }
      );
      setSelectedTicket(updated);
      setReplyText('');
      fetchMyTickets();
      showToast(isHi ? 'आपका जवाब भेज दिया गया!' : 'Reply sent!', 'success');
    } catch (err: any) {
      showToast(err?.message || (isHi ? 'जवाब भेजा नहीं जा सका।' : 'Could not send reply.'), 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const handleReopenTicket = async () => {
    if (!selectedTicket || reopening) return;
    setReopening(true);
    try {
      const updated = await apiRequest<UserTicketDetail>(
        `/marketplace/support/my-tickets/${selectedTicket.id}/reopen`,
        { method: 'POST' }
      );
      setSelectedTicket(updated);
      fetchMyTickets();
      showToast(isHi ? 'टिकट फिर से खुल गया।' : 'Ticket reopened.', 'success');
    } catch (err: any) {
      showToast(err?.message || (isHi ? 'टिकट फिर से खोला नहीं जा सका।' : 'Could not reopen ticket.'), 'error');
    } finally {
      setReopening(false);
    }
  };

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const catMatch = selectedCategory === 'ALL' || item.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.q.en.toLowerCase().includes(q) ||
        item.q.hi.toLowerCase().includes(q) ||
        item.a.en.toLowerCase().includes(q) ||
        item.a.hi.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  const scrollToForm = (presetCategory?: string) => {
    if (presetCategory) setCategory(presetCategory);
    ticketFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCategoryClick = (cat: HelpCategoryMeta) => {
    setSelectedCategory(cat.key);
    setCategory(cat.ticketCategory);
    const firstMatch = FAQ_ITEMS.find((f) => f.category === cat.key);
    if (firstMatch) setOpenFaqId(firstMatch.id);
    faqSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePopularTopic = (query: string) => {
    setSelectedCategory('ALL');
    setSearchQuery(query);
    faqSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    const nameTrimmed = contactName.trim();
    const phoneTrimmed = contactPhone.trim();
    const emailTrimmed = contactEmail.trim();
    const subjectTrimmed = subject.trim();
    const messageTrimmed = message.trim();

    if (nameTrimmed.length < 2) {
      setFormError(isHi ? 'कृपया अपना पूरा नाम लिखें (कम से कम 2 अक्षर)।' : 'Please enter your name (at least 2 characters).');
      return;
    }
    if (phoneTrimmed && phoneTrimmed.replace(/\D/g, '').length < 10) {
      setFormError(isHi ? 'कृपया सही 10 अंकों का मोबाइल नंबर लिखें।' : 'Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setFormError(isHi ? 'कृपया सही ईमेल पता दर्ज करें।' : 'Please enter a valid email address.');
      return;
    }
    if (subjectTrimmed.length < 3) {
      setFormError(isHi ? 'कृपया विषय लिखें (कम से कम 3 अक्षर)।' : 'Please enter a subject (at least 3 characters).');
      return;
    }
    if (messageTrimmed.length < 10) {
      setFormError(isHi ? 'कृपया समस्या का पूरा विवरण लिखें (कम से कम 10 अक्षर)।' : 'Please describe your issue in at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      let attachmentUrl: string | null = null;
      let attachmentName: string | null = null;
      if (attachmentFile && user) {
        const uploaded = await uploadSupportAttachment(attachmentFile);
        attachmentUrl = uploaded.url;
        attachmentName = attachmentFile.name;
      }

      const res = await apiRequest<CreatedTicketInfo>('/marketplace/support', {
        method: 'POST',
        body: JSON.stringify({
          contactName: nameTrimmed,
          contactPhone: phoneTrimmed || null,
          contactEmail: emailTrimmed,
          category,
          priority,
          subject: subjectTrimmed,
          message: messageTrimmed,
          shopId: activeShop?.id || null,
          attachmentUrl,
          attachmentName,
        }),
      });
      setCreatedTicket({
        ...res,
        contactName: res.contactName || nameTrimmed,
        contactEmail: res.contactEmail || emailTrimmed,
        contactPhone: res.contactPhone ?? (phoneTrimmed || null),
        category: res.category || category,
        priority: res.priority || priority,
        subject: res.subject || subjectTrimmed,
        description: res.description || messageTrimmed,
      });
      showToast(
        isHi ? `सहायता टिकट #${res.ticketNumber} सफलतापूर्वक बन गया!` : `Support ticket #${res.ticketNumber} created!`,
        'success'
      );
      setSubject('');
      setMessage('');
      setAttachmentFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (user) fetchMyTickets();
    } catch (err: any) {
      const msg = err?.message || (isHi ? 'सहायता अनुरोध भेजा नहीं जा सका।' : 'Could not submit inquiry.');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappHref = SUPPORT_CONFIG.whatsappUrl;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-[#1E293B] dark:text-slate-100 pb-16">
      {/* 1. EMERALD HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#0F766E] text-white px-4 sm:px-6 pt-12 pb-16 sm:pt-16 sm:pb-20">
        <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#D1FAE5]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-teal-300/15 blur-3xl" />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-[#D1FAE5] text-xs font-bold">
            <Headphones className="w-4 h-4" />
            <span>{isHi ? 'सहायता और ग्राहक सेवा' : 'Help & Customer Support'}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-tight leading-tight">
            {isHi ? 'हम आपकी मदद के लिए यहाँ हैं!' : 'Hum Aapki Madad Ke Liye Yahan Hain!'}
          </h1>

          <p className="text-sm sm:text-base text-emerald-50/90 max-w-2xl mx-auto leading-relaxed">
            {isHi
              ? 'DukaanOS इस्तेमाल करने में कोई परेशानी है? हमारी Support Team आपकी मदद के लिए तैयार है।'
              : 'Need help using DukaanOS? Search quick answers below or send a request to our Support Team.'}
          </p>

          {/* Prominent Search Bar */}
          <div className="max-w-2xl mx-auto pt-2">
            <div className="relative flex items-center bg-white rounded-2xl shadow-[0_18px_45px_-15px_rgba(2,44,34,0.45)] p-1.5">
              <Search className="w-5 h-5 text-[#059669] ml-3 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isHi ? 'आपको किस चीज़ में मदद चाहिए?' : 'Aapko kis cheez mein madad chahiye?'}
                aria-label={isHi ? 'सहायता खोजें' : 'Search help topics'}
                className="w-full px-3 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 bg-transparent focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-xl"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Popular Help Topics */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {POPULAR_TOPICS.map((topic) => (
                <button
                  key={topic.query}
                  type="button"
                  onClick={() => handlePopularTopic(topic.query)}
                  className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white transition-colors"
                >
                  {isHi ? topic.hi : topic.en}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 relative z-20 space-y-12">
        {/* 2. CONTACT SUPPORT CARDS */}
        <section aria-label={isHi ? 'सहायता टीम से संपर्क करें' : 'Contact Support'}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* WhatsApp Card */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-5 shadow-sm hover:shadow-md hover:border-[#25D366]/60 transition-all flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="w-11 h-11 rounded-2xl bg-[#25D366]/10 dark:bg-[#25D366]/20 text-[#25D366] flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm text-[#1E293B] dark:text-white">
                  {isHi ? 'WhatsApp सपोर्ट' : 'WhatsApp Support'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  <span className="font-bold text-[#1E293B] dark:text-white block">{supportWhatsApp}</span>
                  <span>
                    {isHi
                      ? 'सीधे WhatsApp पर हमारी टीम से चैट करें।'
                      : 'Chat directly with our support team on WhatsApp.'}
                  </span>
                </p>
              </div>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Chat with DukaanOS Support on WhatsApp at ${supportWhatsApp}`}
                className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold shadow-sm transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{isHi ? 'WhatsApp पर चैट करें' : 'Chat on WhatsApp'}</span>
              </a>
            </div>

            {/* Email Support Card */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-5 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/70 text-[#0F766E] flex items-center justify-center">
                  <Mail className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm text-[#1E293B] dark:text-white">
                  {isHi ? 'ईमेल सपोर्ट' : 'Email Support'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 break-all font-medium">{supportEmail}</p>
              </div>
              <a
                href={SUPPORT_CONFIG.mailtoUrl}
                aria-label={`Email DukaanOS Support at ${supportEmail}`}
                className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800 text-[#047857] dark:text-emerald-300 hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/50 text-xs font-bold transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{isHi ? 'ईमेल भेजें' : 'Email Support'}</span>
              </a>
            </div>

            {/* Phone Support Card */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-5 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/70 text-[#059669] flex items-center justify-center">
                  <Phone className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm text-[#1E293B] dark:text-white">
                  {isHi ? 'फोन सपोर्ट' : 'Phone Support'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  <span className="font-bold text-[#1E293B] dark:text-white block">{supportPhone}</span>
                  <span>{supportHours}</span>
                </p>
              </div>
              <a
                href={SUPPORT_CONFIG.telUrl}
                aria-label={`Call DukaanOS Support at ${supportPhone}`}
                className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800 text-[#047857] dark:text-emerald-300 hover:bg-[#ECFDF5] text-xs font-bold transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{isHi ? 'कॉल करें' : 'Call Support'}</span>
              </a>
            </div>

            {/* Submit Ticket Card */}
            <div className="rounded-2xl bg-gradient-to-br from-[#059669] to-[#064E3B] text-white p-5 shadow-md flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 text-[#D1FAE5] flex items-center justify-center">
                  <Ticket className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm">
                  {isHi ? 'सहायता अनुरोध भेजें' : 'Create Support Ticket'}
                </h3>
                <p className="text-xs text-emerald-50/85 leading-relaxed">
                  {isHi
                    ? 'सीधे हमारी टीम को अपना सवाल या समस्या भेजें और Ticket ID पाएं।'
                    : 'Send your issue directly to our team and receive a Ticket ID.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => scrollToForm()}
                className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-white text-[#064E3B] hover:bg-[#D1FAE5] text-xs font-extrabold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isHi ? 'टिकट बनाएं' : 'Submit a Request'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 3. HELP CATEGORIES */}
        <section className="space-y-5">
          <div className="text-center max-w-xl mx-auto space-y-1.5">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#1E293B] dark:text-white">
              {isHi ? 'श्रेणी के अनुसार सहायता खोजें' : 'Browse Help by Category'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isHi ? 'जिस विषय में मदद चाहिए उसे चुनें।' : 'Select a category to view matching FAQs.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HELP_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => handleCategoryClick(cat)}
                  className={`text-left rounded-2xl border p-4 transition-all hover:-translate-y-0.5 ${
                    isSelected
                      ? 'bg-[#ECFDF5] dark:bg-emerald-950/60 border-[#059669] shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-emerald-300 shadow-xs'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[#D1FAE5]/70 dark:bg-emerald-950 text-[#047857] dark:text-emerald-300 flex items-center justify-center mb-3">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-sm text-[#1E293B] dark:text-white">
                    {isHi ? cat.title.hi : cat.title.en}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {isHi ? cat.desc.hi : cat.desc.en}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. FAQ ACCORDION */}
        <section ref={faqSectionRef} className="space-y-5 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#1E293B] dark:text-white">
                {isHi ? 'अक्सर पूछे जाने वाले सवाल (FAQ)' : 'Frequently Asked Questions'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {isHi ? 'DukaanOS से जुड़े आम सवालों के आसान जवाब।' : 'Simple answers to common DukaanOS questions.'}
              </p>
            </div>
            {selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950 text-[#047857] dark:text-emerald-300 text-xs font-bold hover:bg-[#D1FAE5] transition-colors"
              >
                {isHi ? 'सभी सवाल दिखाएं' : 'Show All FAQs'}
              </button>
            )}
          </div>

          <div className="space-y-3">
            {filteredFaqs.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
                <p className="text-sm font-bold text-[#1E293B] dark:text-white">
                  {isHi ? 'इस खोज के लिए कोई सवाल नहीं मिला।' : 'No matching FAQs found.'}
                </p>
                <p className="text-xs text-slate-500">
                  {isHi ? 'नीचे दिए गए फॉर्म से सीधे सहायता अनुरोध भेजें।' : 'Submit a support ticket below and our team will assist you.'}
                </p>
              </div>
            ) : (
              filteredFaqs.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border bg-white dark:bg-slate-900 transition-all overflow-hidden ${
                      isOpen
                        ? 'border-emerald-300 dark:border-emerald-700 shadow-sm'
                        : 'border-slate-200/90 dark:border-slate-800 hover:border-emerald-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="font-bold text-sm text-[#1E293B] dark:text-white">
                        {isHi ? item.q.hi : item.q.en}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#059669] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 pt-0 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3">
                        {isHi ? item.a.hi : item.a.en}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* 5. CREATE SUPPORT TICKET FORM */}
        <section ref={ticketFormRef} className="scroll-mt-20">
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 shadow-[0_14px_40px_-14px_rgba(6,78,59,0.12)] overflow-hidden">
            <div className="bg-gradient-to-r from-[#ECFDF5] via-white to-teal-50/60 dark:from-emerald-950/40 dark:via-slate-900 dark:to-teal-950/30 border-b border-emerald-100/80 dark:border-slate-800 px-6 sm:px-8 py-6">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#059669] mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isHi ? 'सीधी सहायता' : 'Direct Support'}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#1E293B] dark:text-white">
                {isHi ? 'सहायता अनुरोध भेजें' : 'Create Support Ticket'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {isHi
                  ? 'अपनी समस्या लिखकर भेजें — आपको तुरंत असली Ticket ID मिलेगी।'
                  : 'Submit your issue below to receive a real Ticket ID tracked by our support team.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="p-6 sm:p-8 space-y-5">
              {createdTicket && (
                <div
                  role="status"
                  className="p-4 sm:p-5 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-[#059669] mt-0.5" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-extrabold text-[#064E3B] dark:text-emerald-200">
                        {isHi
                          ? `सहायता टिकट सफलतापूर्वक सेव हो गया! Ticket ID: ${createdTicket.ticketNumber}`
                          : `Support Ticket Saved Successfully! Ticket ID: ${createdTicket.ticketNumber}`}
                      </p>
                      <p className="text-xs text-emerald-800/85 dark:text-emerald-300/85">
                        {isHi
                          ? 'आपका टिकट हमारे सिस्टम में सुरक्षित है। तेज़ सहायता के लिए नीचे क्लिक करके WhatsApp में इसे शेयर करें (WhatsApp में Send बटन दबाना होगा)।'
                          : 'Your ticket is saved safely in our database. For faster help, click below to open WhatsApp with your prefilled ticket details.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-white/80 dark:bg-slate-900/70 border border-emerald-100 dark:border-emerald-900 rounded-xl p-3">
                    <div>
                      <span className="text-slate-500">{isHi ? 'टिकट ID:' : 'Ticket ID:'}</span>{' '}
                      <span className="font-mono font-bold text-slate-900 dark:text-white">{createdTicket.ticketNumber}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">{isHi ? 'स्थिति:' : 'Status:'}</span>{' '}
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {getTicketStatusMeta(createdTicket.status, isHi).label}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">{isHi ? 'श्रेणी:' : 'Category:'}</span>{' '}
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {getTicketCategoryLabel(createdTicket.category, isHi)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">{isHi ? 'प्राथमिकता:' : 'Priority:'}</span>{' '}
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{createdTicket.priority}</span>
                    </div>
                    <div className="sm:col-span-2 truncate">
                      <span className="text-slate-500">{isHi ? 'विषय:' : 'Subject:'}</span>{' '}
                      <span className="font-semibold text-slate-900 dark:text-white">{createdTicket.subject}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <a
                      href={buildTicketWhatsAppUrl({
                        ticketNumber: createdTicket.ticketNumber,
                        contactName: createdTicket.contactName,
                        categoryLabel: getTicketCategoryLabel(createdTicket.category, false),
                        subject: createdTicket.subject,
                        priority: createdTicket.priority,
                        description: createdTicket.description,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs sm:text-sm font-extrabold shadow-md shadow-[#25D366]/25 transition-all hover:-translate-y-0.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{isHi ? 'WhatsApp पर टिकट भेजें' : 'Send Ticket to WhatsApp'}</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-90" />
                    </a>

                    <button
                      type="button"
                      onClick={() => handleCopyTicketDetails(createdTicket)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[#047857] dark:text-emerald-300 hover:bg-emerald-50 text-xs font-bold transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{isHi ? 'टिकट विवरण कॉपी करें' : 'Copy Ticket Details'}</span>
                    </button>
                  </div>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs sm:text-sm flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="font-medium">{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="support-name" className="block text-xs font-bold text-[#1E293B] dark:text-slate-200 mb-1.5">
                    {isHi ? 'आपका नाम *' : 'Your Name *'}
                  </label>
                  <input
                    id="support-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => {
                      setContactName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={isHi ? 'जैसे: रमेश शर्मा' : 'e.g. Ramesh Sharma'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  />
                </div>
                <div>
                  <label htmlFor="support-phone" className="block text-xs font-bold text-[#1E293B] dark:text-slate-200 mb-1.5">
                    {isHi ? 'पंजीकृत मोबाइल नंबर' : 'Registered Mobile Number'}
                  </label>
                  <input
                    id="support-phone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => {
                      setContactPhone(e.target.value.replace(/[^0-9+]/g, '').slice(0, 15));
                      if (formError) setFormError(null);
                    }}
                    placeholder={isHi ? '10 अंकों का मोबाइल नंबर' : '10-digit mobile number'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  />
                </div>
                <div>
                  <label htmlFor="support-email" className="block text-xs font-bold text-[#1E293B] dark:text-slate-200 mb-1.5">
                    {isHi ? 'ईमेल पता *' : 'Email Address *'}
                  </label>
                  <input
                    id="support-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => {
                      setContactEmail(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="support-category" className="block text-xs font-bold text-[#1E293B] dark:text-slate-200 mb-1.5">
                    {isHi ? 'समस्या की श्रेणी *' : 'Issue Category *'}
                  </label>
                  <select
                    id="support-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  >
                    {SUPPORT_TICKET_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {isHi ? cat.hi : cat.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="support-priority" className="block text-xs font-bold text-[#1E293B] dark:text-slate-200 mb-1.5">
                    {isHi ? 'प्राथमिकता *' : 'Priority *'}
                  </label>
                  <select
                    id="support-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  >
                    <option value="LOW">{isHi ? 'कम (Low)' : 'Low'}</option>
                    <option value="MEDIUM">{isHi ? 'मध्यम (Medium)' : 'Medium'}</option>
                    <option value="HIGH">{isHi ? 'उच्च (High)' : 'High'}</option>
                    <option value="URGENT">{isHi ? 'तुरंत (Urgent)' : 'Urgent'}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="support-subject" className="block text-xs font-bold text-[#1E293B] dark:text-slate-200 mb-1.5">
                    {isHi ? 'विषय *' : 'Subject *'}
                  </label>
                  <input
                    id="support-subject"
                    type="text"
                    required
                    minLength={3}
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={isHi ? 'समस्या का छोटा शीर्षक...' : 'Brief summary of your issue...'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="support-message" className="block text-xs font-bold text-[#1E293B] dark:text-slate-200 mb-1.5">
                  {isHi ? 'समस्या का विवरण *' : 'Problem Description *'}
                </label>
                <textarea
                  id="support-message"
                  required
                  minLength={10}
                  rows={4}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={
                    isHi
                      ? 'कृपया अपनी दुकान का नाम, ऑर्डर नंबर या समस्या की पूरी जानकारी लिखें...'
                      : 'Include your Shop Name, Order #, or detailed description...'
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#1E293B] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
                />
              </div>

              {/* Optional Screenshot Attachment */}
              {user && (
                <div>
                  <label className="block text-xs font-bold text-[#1E293B] dark:text-slate-200 mb-1.5">
                    {isHi ? 'स्क्रीनशॉट (वैकल्पिक, अधिकतम 5MB)' : 'Screenshot / Attachment (Optional, max 5MB)'}
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-700 bg-[#ECFDF5]/60 dark:bg-emerald-950/30 text-[#047857] dark:text-emerald-300 text-xs font-bold cursor-pointer hover:bg-[#ECFDF5] transition-colors">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>{attachmentFile ? attachmentFile.name : isHi ? 'इमेज चुनें' : 'Choose Screenshot'}</span>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={handleAttachmentChange}
                        className="sr-only"
                      />
                    </label>
                    {attachmentFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setAttachmentFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> {isHi ? 'हटाएं' : 'Remove'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  {activeShop?.name
                    ? isHi
                      ? `जुड़ी दुकान: ${activeShop.name}`
                      : `Linked Shop: ${activeShop.name}`
                    : isHi
                    ? 'आपकी जानकारी सुरक्षित रखी जाती है।'
                    : 'Your details are kept private and secure.'}
                </p>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-gradient-to-r from-[#059669] to-[#064E3B] hover:from-[#047857] hover:to-[#022C22] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold shadow-md shadow-emerald-700/20 transition-all"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isHi ? 'भेजा जा रहा है...' : 'Submitting...'}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{isHi ? 'सहायता अनुरोध भेजें' : 'Submit Support Ticket'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* 6. MY SUPPORT TICKETS (Logged-in Users Only) */}
        {user && (
          <section aria-label={isHi ? 'मेरे सहायता टिकट' : 'My Support Tickets'}>
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-[#1E293B] dark:text-white">
                      {isHi ? 'मेरे सहायता टिकट (My Support Tickets)' : 'My Support Tickets'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isHi
                        ? 'अपने सभी दर्ज टिकटों की स्थिति और सपोर्ट टीम के जवाब देखें।'
                        : 'Track the status and replies for all tickets raised from your account.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={fetchMyTickets}
                  disabled={loadingTickets}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingTickets ? 'animate-spin' : ''}`} />
                  <span>{isHi ? 'रिफ्रेश' : 'Refresh'}</span>
                </button>
              </div>

              {loadingTickets && myTickets.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {isHi ? 'टिकट लोड हो रहे हैं...' : 'Loading your tickets...'}
                </div>
              ) : myTickets.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {isHi
                    ? 'अभी तक कोई सहायता टिकट दर्ज नहीं है।'
                    : 'You have not raised any support tickets yet.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {myTickets.map((t) => {
                    const statusMeta = getTicketStatusMeta(t.status, isHi);
                    return (
                      <div
                        key={t.id}
                        className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-emerald-50/40 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                              {t.ticketNumber}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${statusMeta.className}`}>
                              {statusMeta.label}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {getTicketCategoryLabel(t.category, isHi)}
                            </span>
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              {t.priority}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-[#1E293B] dark:text-white truncate">{t.subject}</p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(t.createdAt).toLocaleString()} • {t.messageCount}{' '}
                            {isHi ? 'संदेश' : t.messageCount === 1 ? 'message' : 'messages'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenTicket(t)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                          >
                            {isHi ? 'विवरण देखें' : 'View Details'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Ticket Detail Modal */}
      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Ticket ${selectedTicket.ticketNumber}`}
        >
          <div className="bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                    {selectedTicket.ticketNumber}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                      getTicketStatusMeta(selectedTicket.status, isHi).className
                    }`}
                  >
                    {getTicketStatusMeta(selectedTicket.status, isHi).label}
                  </span>
                  <span className="text-[11px] font-bold uppercase text-slate-500">{selectedTicket.priority}</span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                  {selectedTicket.subject}
                </h3>
                <p className="text-xs text-slate-500">
                  {getTicketCategoryLabel(selectedTicket.category, isHi)} •{' '}
                  {new Date(selectedTicket.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                aria-label="Close ticket modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {selectedTicket.attachmentUrl && (
                <a
                  href={resolveMediaUrl(selectedTicket.attachmentUrl) || selectedTicket.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>{selectedTicket.attachmentName || (isHi ? 'स्क्रीनशॉट देखें' : 'View Attachment')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}

              <div className="space-y-3">
                {(selectedTicket.messages || []).map((msg) => {
                  const isSupport = msg.senderRole === 'FOUNDER_SUPPORT';
                  return (
                    <div
                      key={msg.id}
                      className={`p-3.5 rounded-2xl text-xs sm:text-sm border ${
                        isSupport
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-slate-900 dark:text-white text-xs">
                          {isSupport ? 'DukaanOS Support' : msg.senderName}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {new Date(msg.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {msg.text}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={buildTicketWhatsAppUrl({
                    ticketNumber: selectedTicket.ticketNumber,
                    contactName: selectedTicket.contactName || user?.name || 'User',
                    categoryLabel: getTicketCategoryLabel(selectedTicket.category, false),
                    subject: selectedTicket.subject,
                    priority: selectedTicket.priority,
                    description: selectedTicket.description,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{isHi ? 'WhatsApp पर भेजें' : 'Send Ticket to WhatsApp'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopyTicketDetails(selectedTicket)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-50"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isHi ? 'कॉपी करें' : 'Copy Details'}</span>
                </button>
                {selectedTicket.status === 'RESOLVED' && (
                  <button
                    type="button"
                    disabled={reopening}
                    onClick={handleReopenTicket}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-bold disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isHi ? 'टिकट फिर से खोलें' : 'Reopen Ticket'}</span>
                  </button>
                )}
              </div>
            </div>

            {selectedTicket.status !== 'CLOSED' && (
              <form
                onSubmit={handleSendUserReply}
                className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-end gap-2 bg-slate-50/70 dark:bg-slate-950/50"
              >
                <textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={isHi ? 'अपना जवाब लिखें...' : 'Write a reply...'}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={sendingReply || replyText.trim().length < 2}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {sendingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>{isHi ? 'भेजें' : 'Send'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Floating WhatsApp Support Button */}
      <FloatingWhatsAppButton hasMobileBottomNav />
    </div>
  );
};
