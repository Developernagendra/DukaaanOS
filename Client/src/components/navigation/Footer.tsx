import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Store,
  ArrowRight,
  ChevronDown,
  Youtube,
  Instagram,
  Linkedin,
  Globe,
  X,
  HelpCircle,
  Mail,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import { SUPPORT_CONFIG } from '../../config/support.js';
import { useLanguage } from '../../context/LanguageContext.js';

interface FooterProps {
  /** Optional smooth-scroll callback when rendered on the LandingPage */
  onScrollToSection?: (sectionId: string) => void;
  /** Optional extra bottom padding for pages that render a fixed mobile bottom nav */
  hasMobileBottomNav?: boolean;
  /** Visual theme variant: emerald (SaaS landing) or purple (customer marketplace) */
  variant?: 'emerald' | 'purple';
}

interface SocialConfigItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const getConfiguredSocialLinks = (): SocialConfigItem[] => {
  const candidates: Array<{ label: string; url?: string; icon: React.ComponentType<{ className?: string }> }> = [
    { label: 'YouTube', url: import.meta.env.VITE_SOCIAL_YOUTUBE, icon: Youtube },
    { label: 'Instagram', url: import.meta.env.VITE_SOCIAL_INSTAGRAM, icon: Instagram },
    { label: 'LinkedIn', url: import.meta.env.VITE_SOCIAL_LINKEDIN, icon: Linkedin },
    { label: 'Website / X', url: import.meta.env.VITE_SOCIAL_X, icon: Globe },
  ];

  return candidates
    .filter((item): item is { label: string; url: string; icon: React.ComponentType<{ className?: string }> } => {
      const trimmed = (item.url || '').trim();
      return trimmed.startsWith('https://') || trimmed.startsWith('http://');
    })
    .map((item) => ({
      label: item.label,
      href: item.url.trim(),
      icon: item.icon,
    }));
};

export const Footer: React.FC<FooterProps> = ({
  onScrollToSection,
  hasMobileBottomNav = false,
  variant = 'emerald',
}) => {
  const { t } = useLanguage();
  const isPurple = variant === 'purple';
  const location = useLocation();
  const navigate = useNavigate();

  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [openGroup, setOpenGroup] = useState<'quick' | 'features' | 'support' | null>('quick');

  const socialLinks = getConfiguredSocialLinks();

  useEffect(() => {
    if (!legalModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegalModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [legalModal]);

  const navigateSection = (sectionId: string) => {
    if (location.pathname === '/' && onScrollToSection) {
      onScrollToSection(sectionId);
      return;
    }
    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    navigate(`/#${sectionId}`);
  };

  const linkClass =
    'relative inline-flex items-center text-sm text-emerald-100/90 hover:text-white transition-colors py-0.5 after:content-[""] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-full after:bg-emerald-200 after:scale-x-0 hover:after:scale-x-100 after:origin-left after:transition-transform after:duration-200';

  const quickLinks = [
    { label: t('common.footer.home'), action: () => navigateSection('home') },
    { label: t('common.footer.aboutUs'), action: () => navigateSection('why-dukaanos') },
    { label: t('common.footer.features'), action: () => navigateSection('features') },
    { label: t('common.footer.pricing'), action: () => navigateSection('pricing') },
    { label: t('common.footer.howItWorks'), action: () => navigateSection('how-it-works') },
  ];

  const featureLinks = [
    { label: t('common.footer.featBilling'), section: 'features' },
    { label: t('common.footer.featProducts'), section: 'features' },
    { label: t('common.footer.featInventory'), section: 'features' },
    { label: t('common.footer.featKhata'), section: 'features' },
    { label: t('common.footer.featSuppliers'), section: 'features' },
    { label: t('common.footer.featReports'), section: 'features' },
  ];

  return (
    <>
      <footer
        className={`relative overflow-hidden text-white ${
          hasMobileBottomNav ? 'pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0' : ''
        }`}
        style={{
          background: isPurple
            ? 'linear-gradient(135deg, #2E1065 0%, #4C1D95 50%, #6D28D9 100%)'
            : 'linear-gradient(135deg, #064E3B 0%, #047857 50%, #0F766E 100%)',
        }}
      >
        {/* Subtle decorative background glow & ambient shapes (overflow-clipped) */}
        <div
          className="pointer-events-none absolute -top-32 -left-24 w-96 h-96 rounded-full bg-emerald-300/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-teal-300/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-0 left-1/3 w-96 h-48 rounded-full bg-emerald-200/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-8">
          {/* 2. TOP FOOTER SECTION — PROMINENT CTA */}
          <div className="rounded-3xl border border-emerald-200/20 bg-white/10 backdrop-blur-md p-6 sm:p-10 shadow-[0_20px_50px_-15px_rgba(2,44,34,0.45)] flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-12 sm:mb-14">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/35 border border-emerald-200/25 text-emerald-100 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
                <span>{t('common.footer.badge')}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {t('common.footer.ctaHeading')}
              </h2>
              <p className="text-sm sm:text-base text-emerald-50/90 leading-relaxed">
                {t('common.footer.ctaDescription')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-white via-emerald-50 to-emerald-100 text-emerald-900 hover:from-emerald-50 hover:to-white font-extrabold text-sm sm:text-base shadow-lg shadow-emerald-950/25 transition-all hover:-translate-y-0.5"
              >
                <span>{t('common.footer.ctaButton')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/marketplace/support"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl border border-emerald-200/30 bg-emerald-950/25 hover:bg-emerald-950/40 text-white font-bold text-sm transition-colors"
              >
                <HelpCircle className="w-4 h-4 text-emerald-200" />
                <span>{t('common.footer.talkToSupport')}</span>
              </Link>
            </div>
          </div>

          {/* 3. FOOTER MAIN CONTENT — 4 RESPONSIVE COLUMNS */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-10">
            {/* COLUMN 1 – BRAND */}
            <div className="lg:col-span-4 space-y-4">
              <button
                type="button"
                onClick={() => navigateSection('home')}
                className="flex items-center gap-3 text-left group"
              >
                <div className="w-10 h-10 rounded-xl bg-white/15 border border-emerald-200/30 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <span className="block font-display text-xl font-extrabold tracking-tight text-white leading-none">
                    DukaanOS
                  </span>
                  <span className="block text-[11px] font-semibold text-emerald-100 mt-1 leading-none">
                    {t('common.footer.badge')}
                  </span>
                </div>
              </button>

              <p className="text-sm text-emerald-50/85 leading-relaxed max-w-sm">
                {t('common.footer.brandDescription')}
              </p>

              {/* Render social icons ONLY for genuinely configured external URLs */}
              {socialLinks.length > 0 && (
                <div className="flex items-center gap-2.5 pt-1">
                  {socialLinks.map((social) => {
                    const Icon = social.icon;
                    return (
                      <a
                        key={social.label}
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={social.label}
                        title={social.label}
                        className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-emerald-200/20 flex items-center justify-center text-emerald-50 hover:text-white transition-all hover:-translate-y-0.5"
                      >
                        <Icon className="w-4 h-4" />
                      </a>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 space-y-2.5">
                <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-100/95">
                  <a
                    href={SUPPORT_CONFIG.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Chat with DukaanOS Support on WhatsApp at ${SUPPORT_CONFIG.whatsappDisplayNumber}`}
                    className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#4ADE80]" />
                    <span>{t('common.footer.whatsappLabel', { number: SUPPORT_CONFIG.whatsappDisplayNumber })}</span>
                  </a>
                  <a
                    href={SUPPORT_CONFIG.mailtoUrl}
                    aria-label={`Email DukaanOS Support at ${SUPPORT_CONFIG.email}`}
                    className="inline-flex items-center gap-1.5 hover:text-white transition-colors break-all"
                  >
                    <Mail className="w-3.5 h-3.5 text-emerald-200" />
                    <span>{SUPPORT_CONFIG.email}</span>
                  </a>
                </div>
                <a
                  href={SUPPORT_CONFIG.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Contact DukaanOS Support on WhatsApp"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-extrabold shadow-md shadow-emerald-950/30 transition-all hover:-translate-y-0.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t('common.footer.whatsappSupport')}</span>
                </a>
              </div>
            </div>

            {/* COLUMN 2 – QUICK LINKS */}
            <div className="lg:col-span-2">
              <button
                type="button"
                onClick={() => setOpenGroup(openGroup === 'quick' ? null : 'quick')}
                className="w-full md:cursor-default flex items-center justify-between text-left pb-2 md:pb-3 border-b md:border-none border-emerald-200/15"
                aria-expanded={openGroup === 'quick'}
              >
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  {t('common.footer.quickLinks')}
                </h3>
                <ChevronDown
                  className={`w-4 h-4 text-emerald-200 md:hidden transition-transform ${
                    openGroup === 'quick' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <ul
                className={`mt-3 space-y-2.5 ${
                  openGroup === 'quick' ? 'block' : 'hidden md:block'
                }`}
              >
                {quickLinks.map((item) => (
                  <li key={item.label}>
                    <button type="button" onClick={item.action} className={linkClass}>
                      {item.label}
                    </button>
                  </li>
                ))}
                <li>
                  <Link to="/marketplace/support" className={linkClass}>
                    {t('common.footer.contactUs')}
                  </Link>
                </li>
              </ul>
            </div>

            {/* COLUMN 3 – FEATURES */}
            <div className="lg:col-span-3">
              <button
                type="button"
                onClick={() => setOpenGroup(openGroup === 'features' ? null : 'features')}
                className="w-full md:cursor-default flex items-center justify-between text-left pb-2 md:pb-3 border-b md:border-none border-emerald-200/15"
                aria-expanded={openGroup === 'features'}
              >
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  {t('common.footer.features')}
                </h3>
                <ChevronDown
                  className={`w-4 h-4 text-emerald-200 md:hidden transition-transform ${
                    openGroup === 'features' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <ul
                className={`mt-3 space-y-2.5 ${
                  openGroup === 'features' ? 'block' : 'hidden md:block'
                }`}
              >
                {featureLinks.map((feat) => (
                  <li key={feat.label}>
                    <button
                      type="button"
                      onClick={() => navigateSection(feat.section)}
                      className={linkClass}
                    >
                      {feat.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* COLUMN 4 – SUPPORT */}
            <div className="lg:col-span-3">
              <button
                type="button"
                onClick={() => setOpenGroup(openGroup === 'support' ? null : 'support')}
                className="w-full md:cursor-default flex items-center justify-between text-left pb-2 md:pb-3 border-b md:border-none border-emerald-200/15"
                aria-expanded={openGroup === 'support'}
              >
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  {t('common.footer.supportTitle')}
                </h3>
                <ChevronDown
                  className={`w-4 h-4 text-emerald-200 md:hidden transition-transform ${
                    openGroup === 'support' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <ul
                className={`mt-3 space-y-2.5 ${
                  openGroup === 'support' ? 'block' : 'hidden md:block'
                }`}
              >
                <li>
                  <Link to="/marketplace/support" className={linkClass}>
                    {t('common.footer.helpCenter')}
                  </Link>
                </li>
                <li>
                  <Link to="/marketplace/support" className={linkClass}>
                    {t('common.footer.contactSupport')}
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateSection('faq')}
                    className={linkClass}
                  >
                    {t('common.footer.faqs')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('privacy')}
                    className={linkClass}
                  >
                    {t('common.footer.privacyPolicy')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalModal('terms')}
                    className={linkClass}
                  >
                    {t('common.footer.termsConditions')}
                  </button>
                </li>
                <li>
                  <Link to="/register" className={linkClass}>
                    {t('common.footer.becomeSeller')}
                  </Link>
                </li>
                <li>
                  <Link to="/marketplace/support" className={linkClass}>
                    {t('common.footer.shippingPolicy')}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* 4. BOTTOM FOOTER BAR */}
          <div className="border-t border-emerald-200/20 pt-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-emerald-100/85">
            <p className="text-center md:text-left">
              {t('common.footer.copyright')}
            </p>
            <p className="text-center font-medium text-emerald-50">
              {t('common.footer.madeWithCare')}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-white underline-offset-4 hover:underline transition-colors"
              >
                {t('common.footer.privacyPolicy')}
              </button>
              <span className="text-emerald-200/40" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-white underline-offset-4 hover:underline transition-colors"
              >
                {t('common.footer.termsConditions')}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Privacy Policy / Terms & Conditions Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={legalModal === 'privacy' ? t('common.footer.privacyPolicy') : t('common.footer.termsConditions')}
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-emerald-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {legalModal === 'privacy' ? t('common.footer.privacyTitle') : t('common.footer.termsTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label={t('common.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-sm text-slate-600 space-y-2.5 leading-relaxed">
              {legalModal === 'privacy' ? (
                <>
                  <p>{t('common.footer.privacyP1')}</p>
                  <p>{t('common.footer.privacyP2')}</p>
                </>
              ) : (
                <>
                  <p>{t('common.footer.termsP1')}</p>
                  <p>{t('common.footer.termsP2')}</p>
                </>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Link
                to="/marketplace/support"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {t('common.footer.contactSupport')}
              </Link>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
