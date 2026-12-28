import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Store,
  ArrowRight,
  CheckCircle2,
  Receipt,
  Package,
  Boxes,
  BookOpen,
  Truck,
  Wallet,
  CreditCard,
  BarChart3,
  MessageCircle,
  Users,
  Sparkles,
  ShieldCheck,
  Smartphone,
  Laptop,
  ChevronDown,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { formatCurrency } from '../utils/format.js';
import { PublicNavbar, PublicSectionId } from '../components/navigation/PublicNavbar.js';
import { Footer } from '../components/navigation/Footer.js';
import {
  HowItWorksIllustration,
  InteractiveDashboardShowcase,
  PreviewTabKey,
} from '../components/landing/LandingDashboardShowcase.js';
import { OrbitAnimation } from '../components/ui/OrbitAnimation.js';
import { useLanguage } from '../context/LanguageContext.js';

interface PublicPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  trialDays: number;
  maxStaff: number;
  maxProducts: number;
  features: string[];
  displayOrder: number;
}

interface FeatureItem {
  titleKey: string;
  descKey: string;
  icon: React.ComponentType<{ className?: string }>;
  previewTab: PreviewTabKey;
}

const FEATURES: FeatureItem[] = [
  { titleKey: 'common.landing.feature1Title', descKey: 'common.landing.feature1Desc', icon: Receipt, previewTab: 'billing' },
  { titleKey: 'common.landing.feature2Title', descKey: 'common.landing.feature2Desc', icon: Package, previewTab: 'inventory' },
  { titleKey: 'common.landing.feature3Title', descKey: 'common.landing.feature3Desc', icon: Boxes, previewTab: 'inventory' },
  { titleKey: 'common.landing.feature4Title', descKey: 'common.landing.feature4Desc', icon: BookOpen, previewTab: 'khata' },
  { titleKey: 'common.landing.feature5Title', descKey: 'common.landing.feature5Desc', icon: Truck, previewTab: 'reports' },
  { titleKey: 'common.landing.feature6Title', descKey: 'common.landing.feature6Desc', icon: Wallet, previewTab: 'reports' },
  { titleKey: 'common.landing.feature7Title', descKey: 'common.landing.feature7Desc', icon: CreditCard, previewTab: 'analytics' },
  { titleKey: 'common.landing.feature8Title', descKey: 'common.landing.feature8Desc', icon: BarChart3, previewTab: 'reports' },
  { titleKey: 'common.landing.feature9Title', descKey: 'common.landing.feature9Desc', icon: MessageCircle, previewTab: 'khata' },
  { titleKey: 'common.landing.feature10Title', descKey: 'common.landing.feature10Desc', icon: Users, previewTab: 'analytics' },
];

const HOW_IT_WORKS_STEPS: Array<{
  step: 1 | 2 | 3;
  titleKey: string;
  descKey: string;
}> = [
  { step: 1, titleKey: 'common.landing.step1Title', descKey: 'common.landing.step1Desc' },
  { step: 2, titleKey: 'common.landing.step2Title', descKey: 'common.landing.step2Desc' },
  { step: 3, titleKey: 'common.landing.step3Title', descKey: 'common.landing.step3Desc' },
];

const WHY_DUKAANOS_POINTS = [
  { titleKey: 'common.landing.why1Title', descKey: 'common.landing.why1Desc' },
  { titleKey: 'common.landing.why2Title', descKey: 'common.landing.why2Desc' },
  { titleKey: 'common.landing.why3Title', descKey: 'common.landing.why3Desc' },
  { titleKey: 'common.landing.why4Title', descKey: 'common.landing.why4Desc' },
  { titleKey: 'common.landing.why5Title', descKey: 'common.landing.why5Desc' },
  { titleKey: 'common.landing.why6Title', descKey: 'common.landing.why6Desc' },
];

const FAQ_ITEMS = [
  { qKey: 'common.landing.faq1Q', aKey: 'common.landing.faq1A' },
  { qKey: 'common.landing.faq2Q', aKey: 'common.landing.faq2A' },
  { qKey: 'common.landing.faq3Q', aKey: 'common.landing.faq3A' },
  { qKey: 'common.landing.faq4Q', aKey: 'common.landing.faq4A' },
  { qKey: 'common.landing.faq5Q', aKey: 'common.landing.faq5A' },
  { qKey: 'common.landing.faq6Q', aKey: 'common.landing.faq6A' },
];

export const LandingPage: React.FC = () => {
  const { t, locale } = useLanguage();
  const location = useLocation();
  const [activePreviewTab, setActivePreviewTab] = useState<PreviewTabKey>('analytics');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState<string | null>(null);

  const loadPlans = async () => {
    setPlansLoading(true);
    setPlansError(null);
    try {
      const res = await apiRequest<PublicPlan[]>('/plans');
      setPlans(Array.isArray(res) ? res : []);
    } catch (err: any) {
      setPlansError(err?.message || 'Unable to load subscription plans right now.');
    } finally {
      setPlansLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Support deep linking via hash (e.g. /#pricing from authenticated subscription shortcut)
  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const timer = setTimeout(() => {
      scrollToSection(id);
    }, 100);
    return () => clearTimeout(timer);
  }, [location.hash]);

  const handleFeatureExplore = (tab: PreviewTabKey) => {
    setActivePreviewTab(tab);
    scrollToSection('preview');
  };

  return (
    <div id="home" className="min-h-screen bg-white text-slate-900 selection:bg-emerald-600 selection:text-white overflow-x-clip">
      {/* 2. STICKY NAVBAR */}
      <PublicNavbar onNavigateSection={(id: PublicSectionId) => scrollToSection(id)} />

      <main>
        {/* 1. HERO SECTION */}
        <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/80 via-white to-white pt-12 pb-16 sm:pt-20 sm:pb-24">
          <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[420px] bg-gradient-to-r from-emerald-100/50 via-emerald-50/40 to-transparent rounded-full blur-3xl" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Copy */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-6 space-y-6 text-center lg:text-left"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100/80 border border-emerald-200 text-emerald-800 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t('common.landing.heroBadge')}</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight text-slate-900 leading-[1.12]">
                {t('common.landing.heroTitleLine1')}{' '}
                <span className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-emerald-500 bg-clip-text text-transparent">
                  {t('common.landing.heroTitleHighlight')}
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                {t('common.landing.heroSubtitle')}
              </p>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-1">
                <Link
                  to="/register"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow-lg shadow-emerald-600/25 transition-all hover:-translate-y-0.5"
                >
                  <span>{t('common.landing.joinFree')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => scrollToSection('features')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-base shadow-sm transition-colors"
                >
                  <span>{t('common.landing.exploreFeatures')}</span>
                </button>
              </div>

              {/* Trust Indicators */}
              <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2.5 text-sm font-semibold text-slate-700">
                {['common.landing.trust1', 'common.landing.trust2', 'common.landing.trust3'].map((badgeKey) => (
                  <div key={badgeKey} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{t(badgeKey)}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right Ecosystem Orbit Animation */}
            <div className="lg:col-span-6 flex items-center justify-center p-2 sm:p-4">
              <OrbitAnimation variant="home" />
            </div>
          </div>
        </section>

        {/* 3. FEATURES SECTION */}
        <section id="features" className="py-16 sm:py-24 bg-white scroll-mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto space-y-3 mb-12 sm:mb-16">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                {t('common.landing.featuresBadge')}
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                {t('common.landing.featuresTitle')}
              </h2>
              <p className="text-slate-600 text-sm sm:text-base">
                {t('common.landing.featuresSubtitle')}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
              {FEATURES.map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <motion.div
                    key={feature.titleKey}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.35, delay: idx * 0.03 }}
                    whileHover={{ y: -4 }}
                    className="group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm hover:border-emerald-300 hover:shadow-[0_14px_30px_-10px_rgba(22,168,121,0.2)] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                        {t(feature.titleKey)}
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {t(feature.descKey)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleFeatureExplore(feature.previewTab)}
                      className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800"
                    >
                      <span>{t('common.landing.seePreview')}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. HOW IT WORKS */}
        <section id="how-it-works" className="py-16 sm:py-24 bg-gradient-to-b from-emerald-50/60 to-white border-y border-emerald-100/80 scroll-mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto space-y-3 mb-14">
              <span className="inline-block px-3 py-1 rounded-full bg-white border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                {t('common.landing.howBadge')}
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                {t('common.landing.howTitle')}
              </h2>
              <p className="text-slate-600 text-sm sm:text-base">
                {t('common.landing.howSubtitle')}
              </p>
            </div>

            <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
              {/* Connecting line on desktop */}
              <div
                className="hidden md:block absolute top-24 left-[18%] right-[18%] h-0.5 border-t-2 border-dashed border-emerald-300 pointer-events-none"
                aria-hidden="true"
              />

              {HOW_IT_WORKS_STEPS.map((item, idx) => (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.4, delay: idx * 0.1 }}
                  className="relative rounded-3xl border border-emerald-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-9 h-9 rounded-full bg-emerald-600 text-white font-display font-extrabold text-sm flex items-center justify-center shadow-md shadow-emerald-600/20">
                      0{item.step}
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                      {t('common.landing.quickSetup')}
                    </span>
                  </div>

                  <div className="mb-5">
                    <HowItWorksIllustration step={item.step} />
                  </div>

                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {t(item.titleKey)}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed flex-1">
                    {t(item.descKey)}
                  </p>
                </motion.div>
              ))}
            </div>

            <div className="mt-10 text-center">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition-all"
              >
                <span>{t('common.landing.createFreeNow')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* 5. DASHBOARD PREVIEW */}
        <section id="preview" className="py-16 sm:py-24 bg-white scroll-mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2.5">
                <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                  {t('common.landing.previewBadge')}
                </span>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                  {t('common.landing.previewTitle')}
                </h2>
                <p className="text-slate-600 text-sm sm:text-base">
                  {t('common.landing.previewSubtitle')}
                </p>
              </div>
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 hover:text-emerald-800 shrink-0"
              >
                <span>{t('common.landing.exploreMarketplace')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <InteractiveDashboardShowcase
              activeTab={activePreviewTab}
              onSelectTab={setActivePreviewTab}
            />
          </div>
        </section>

        {/* 6. WHY DUKAANOS */}
        <section id="why-dukaanos" className="py-16 sm:py-24 bg-gradient-to-b from-slate-50/80 to-emerald-50/40 border-y border-slate-100 scroll-mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-100/80 border border-emerald-200 text-emerald-800 text-xs font-bold uppercase tracking-wider">
                {t('common.landing.whyBadge')}
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                {t('common.landing.whyTitle')}
              </h2>
              <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
                {t('common.landing.whySubtitle')}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {WHY_DUKAANOS_POINTS.map((point) => (
                  <div
                    key={point.titleKey}
                    className="rounded-2xl bg-white border border-emerald-100 p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-bold text-sm text-slate-900">{t(point.titleKey)}</h3>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">{t(point.descKey)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-[0_20px_50px_-15px_rgba(6,95,70,0.14)] space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-display font-bold text-slate-900">{t('common.landing.worksEveryDevice')}</p>
                      <p className="text-xs text-slate-500">{t('common.landing.deviceSyncSub')}</p>
                    </div>
                  </div>
                  <ShieldCheck className="w-6 h-6 text-emerald-600" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-4 space-y-2">
                    <Laptop className="w-7 h-7 text-emerald-700" />
                    <p className="text-sm font-bold text-slate-900">{t('common.landing.counterPcTitle')}</p>
                    <p className="text-xs text-slate-600">
                      {t('common.landing.counterPcDesc')}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-4 space-y-2">
                    <Smartphone className="w-7 h-7 text-emerald-700" />
                    <p className="text-sm font-bold text-slate-900">{t('common.landing.ownerMobileTitle')}</p>
                    <p className="text-xs text-slate-600">
                      {t('common.landing.ownerMobileDesc')}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-gradient-to-r from-emerald-700 to-emerald-600 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="font-display font-bold text-base">{t('common.landing.takeOnlineTitle')}</p>
                    <p className="text-xs text-emerald-100 mt-0.5">
                      {t('common.landing.takeOnlineDesc')}
                    </p>
                  </div>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-emerald-800 text-xs font-extrabold shrink-0 hover:bg-emerald-50 transition-colors"
                  >
                    <span>{t('common.landing.startFree')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. PRICING SECTION (Dynamic from Backend) */}
        <section id="pricing" className="py-16 sm:py-24 bg-white scroll-mt-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                {t('common.landing.pricingBadge')}
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                {t('common.landing.pricingTitle')}
              </h2>
              <p className="text-slate-600 text-sm sm:text-base">
                {t('common.landing.pricingSubtitle')}
              </p>

              {/* Billing Cycle Toggle */}
              <div className="pt-3 inline-flex items-center p-1 rounded-2xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    billingCycle === 'monthly'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('common.landing.monthlyBilling')}
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    billingCycle === 'annual'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('common.landing.annualBilling')}
                </button>
              </div>
            </div>

            {plansLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {[1, 2, 3, 4].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="rounded-3xl border border-slate-200 p-6 space-y-4 animate-pulse"
                  >
                    <div className="h-5 w-32 bg-slate-200 rounded" />
                    <div className="h-4 w-full bg-slate-100 rounded" />
                    <div className="h-9 w-28 bg-slate-200 rounded" />
                    <div className="space-y-2 pt-4">
                      <div className="h-3.5 w-full bg-slate-100 rounded" />
                      <div className="h-3.5 w-5/6 bg-slate-100 rounded" />
                      <div className="h-3.5 w-4/6 bg-slate-100 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : plansError ? (
              <div className="max-w-lg mx-auto rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
                <p className="text-sm font-semibold text-rose-900">{plansError}</p>
                <button
                  type="button"
                  onClick={loadPlans}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('common.landing.retryPlans')}</span>
                </button>
              </div>
            ) : plans.length === 0 ? (
              <div className="max-w-lg mx-auto rounded-2xl border border-emerald-200 bg-emerald-50/50 p-8 text-center space-y-3">
                <Store className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-base font-bold text-slate-900">{t('common.landing.freeAccountTitle')}</p>
                <p className="text-sm text-slate-600">
                  {t('common.landing.freeAccountDesc')}
                </p>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700"
                >
                  <span>{t('common.landing.joinFree')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
                {plans.map((plan) => {
                  const price = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
                  const isHighlighted = plan.code === 'PRO';
                  const isFree = price === 0;

                  return (
                    <div
                      key={plan.id}
                      className={`rounded-3xl p-6 flex flex-col justify-between transition-all ${
                        isHighlighted
                          ? 'bg-gradient-to-b from-emerald-700 to-emerald-800 text-white border-2 border-emerald-600 shadow-[0_20px_50px_-15px_rgba(6,95,70,0.38)]'
                          : 'bg-white text-slate-900 border border-slate-200 hover:border-emerald-300 shadow-sm'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-lg font-extrabold">{plan.name}</h3>
                          {isHighlighted && (
                            <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-emerald-100 text-[10px] font-bold uppercase tracking-wider">
                              {t('common.landing.popular')}
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-2 text-xs leading-relaxed ${
                            isHighlighted ? 'text-emerald-100' : 'text-slate-600'
                          }`}
                        >
                          {plan.description}
                        </p>

                        <div className="mt-5 pb-5 border-b border-current/10">
                          <div className="flex items-baseline gap-1">
                            <span className="font-display text-3xl font-extrabold font-mono">
                              {isFree ? t('common.landing.free') : formatCurrency(price)}
                            </span>
                            {!isFree && (
                              <span
                                className={`text-xs font-semibold ${
                                  isHighlighted ? 'text-emerald-100' : 'text-slate-500'
                                }`}
                              >
                                {billingCycle === 'annual' ? t('common.landing.perYear') : t('common.landing.perMonth')}
                              </span>
                            )}
                          </div>
                          <p
                            className={`mt-1.5 text-[11px] font-semibold ${
                              isHighlighted ? 'text-emerald-100' : 'text-emerald-700'
                            }`}
                          >
                            {t('common.landing.planLimits', { products: plan.maxProducts.toLocaleString(locale), staff: plan.maxStaff })}
                            {plan.trialDays > 0 ? t('common.landing.planTrial', { days: plan.trialDays }) : ''}
                          </p>
                        </div>

                        <ul className="mt-5 space-y-2.5">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2 text-xs">
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 mt-0.5 ${
                                  isHighlighted ? 'text-emerald-200' : 'text-emerald-600'
                                }`}
                              />
                              <span className={isHighlighted ? 'text-emerald-50' : 'text-slate-700'}>
                                {feat}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Link
                        to="/register"
                        className={`mt-7 w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                          isHighlighted
                            ? 'bg-white text-emerald-800 hover:bg-emerald-50 shadow-sm'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        <span>{isFree ? t('common.landing.startFreeAccount') : t('common.landing.joinFree')}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 8. FAQ SECTION */}
        <section id="faq" className="py-16 sm:py-24 bg-emerald-50/40 border-t border-emerald-100/80 scroll-mt-16">
          <div className="max-w-3xl mx-auto px-4 sm:px-6">
            <div className="text-center space-y-3 mb-10">
              <span className="inline-block px-3 py-1 rounded-full bg-white border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                {t('common.landing.faqBadge')}
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                {t('common.landing.faqTitle')}
              </h2>
            </div>

            <div className="space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.qKey}
                    className="rounded-2xl border border-emerald-200/80 bg-white overflow-hidden shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-emerald-50/50 transition-colors"
                    >
                      <span className="font-display font-bold text-sm sm:text-base text-slate-900">
                        {t(item.qKey)}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-emerald-600 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                            {t(item.aKey)}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 9. FINAL CTA */}
        <section className="py-16 sm:py-20 bg-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-emerald-50/90 border border-emerald-200 px-6 py-12 sm:px-12 sm:py-14 text-center shadow-[0_20px_50px_-20px_rgba(6,95,70,0.18)]">
              <div className="relative z-10 max-w-2xl mx-auto space-y-5">
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                  {t('common.landing.finalCtaTitle')}
                </h2>
                <p className="text-slate-600 text-base sm:text-lg">
                  {t('common.landing.finalCtaSubtitle')}
                </p>
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                  <Link
                    to="/register"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base shadow-lg shadow-emerald-600/25 transition-all hover:-translate-y-0.5"
                  >
                    <span>{t('common.landing.joinDukaanOsFree')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-4 rounded-2xl border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-800 font-bold text-sm transition-colors"
                  >
                    {t('common.landing.alreadyAccountLogin')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 10. FOOTER */}
      <Footer onScrollToSection={scrollToSection} />
    </div>
  );
};
