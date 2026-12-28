import React from 'react';
import {
  Store,
  Receipt,
  Package,
  Users,
  CreditCard,
  BarChart3,
  ShoppingBag,
  ShieldCheck,
  Lock,
  TrendingUp,
  Sparkles,
  Shield,
  Settings,
} from 'lucide-react';

export type OrbitVariant = 'home' | 'login' | 'register' | 'admin';

interface PositionedCard {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  leftPct: number;
  topPct: number;
  iconColor: string;
  floatDelay: string;
  floatDuration: string;
}

interface RingOrbitItem {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  angleDeg: number;
  iconColor: string;
  floatDelay: string;
  floatDuration: string;
}

// Exact reference-based positions for Homepage (6 fully visible cards around stationary center)
const HOME_REFERENCE_CARDS: PositionedCard[] = [
  {
    label: 'Shopping',
    icon: ShoppingBag,
    leftPct: 12,
    topPct: 26,
    iconColor: 'text-[#065F46]',
    floatDelay: '0s',
    floatDuration: '4.8s',
  },
  {
    label: 'Shops',
    icon: Store,
    leftPct: 25,
    topPct: 45,
    iconColor: 'text-[#047857]',
    floatDelay: '0.6s',
    floatDuration: '5.2s',
  },
  {
    label: 'Customers',
    icon: Users,
    leftPct: 88,
    topPct: 26,
    iconColor: 'text-[#059669]',
    floatDelay: '1.1s',
    floatDuration: '4.6s',
  },
  {
    label: 'Billing',
    icon: Receipt,
    leftPct: 75,
    topPct: 45,
    iconColor: 'text-[#059669]',
    floatDelay: '1.6s',
    floatDuration: '5.0s',
  },
  {
    label: 'Secure',
    icon: Lock,
    leftPct: 50,
    topPct: 70,
    iconColor: 'text-[#047857]',
    floatDelay: '0.9s',
    floatDuration: '5.4s',
  },
  {
    label: 'Payments',
    icon: CreditCard,
    leftPct: 50,
    topPct: 90,
    iconColor: 'text-[#0F766E]',
    floatDelay: '1.4s',
    floatDuration: '4.9s',
  },
];

interface SecondaryConfig {
  ariaLabel: string;
  heading?: string;
  subheading?: string;
  badgeText: string;
  coreIcon: React.ComponentType<{ className?: string }>;
  coreLabel: string;
  innerItems: RingOrbitItem[];
  outerItems: RingOrbitItem[];
  sizeClasses: string;
}

const SECONDARY_CONFIGS: Record<'login' | 'register' | 'admin', SecondaryConfig> = {
  login: {
    ariaLabel: 'Secure DukaanOS login ecosystem animation',
    heading: 'One Login, Complete Dukaan Control',
    subheading: 'Secure access to your billing, customers, payments, and local store.',
    badgeText: 'Secure Access',
    coreIcon: ShieldCheck,
    coreLabel: 'DukaanOS',
    sizeClasses: 'max-w-[260px] sm:max-w-[340px] lg:max-w-[430px]',
    innerItems: [
      { label: 'Shops', icon: Store, angleDeg: 190, iconColor: 'text-[#065F46]', floatDelay: '0.2s', floatDuration: '4.8s' },
      { label: 'Billing', icon: Receipt, angleDeg: -10, iconColor: 'text-[#059669]', floatDelay: '0.8s', floatDuration: '5.1s' },
      { label: 'Secure', icon: Lock, angleDeg: 90, iconColor: 'text-[#047857]', floatDelay: '1.3s', floatDuration: '5.3s' },
    ],
    outerItems: [
      { label: 'Shopping', icon: ShoppingBag, angleDeg: 205, iconColor: 'text-[#047857]', floatDelay: '0s', floatDuration: '4.9s' },
      { label: 'Customers', icon: Users, angleDeg: -25, iconColor: 'text-[#059669]', floatDelay: '1.0s', floatDuration: '4.7s' },
      { label: 'Payments', icon: CreditCard, angleDeg: 90, iconColor: 'text-[#0F766E]', floatDelay: '1.5s', floatDuration: '5.0s' },
    ],
  },
  register: {
    ariaLabel: 'Grow your business with DukaanOS animation',
    heading: 'Grow Your Business with DukaanOS',
    subheading: 'Launch your digital shop, track products, and serve customers faster.',
    badgeText: 'Start Free',
    coreIcon: TrendingUp,
    coreLabel: 'DukaanOS',
    sizeClasses: 'max-w-[260px] sm:max-w-[340px] lg:max-w-[430px]',
    innerItems: [
      { label: 'New Shop', icon: Store, angleDeg: 190, iconColor: 'text-[#047857]', floatDelay: '0.3s', floatDuration: '4.9s' },
      { label: 'Products', icon: Package, angleDeg: -10, iconColor: 'text-[#059669]', floatDelay: '0.9s', floatDuration: '5.2s' },
      { label: 'Growth', icon: TrendingUp, angleDeg: 90, iconColor: 'text-[#0F766E]', floatDelay: '1.4s', floatDuration: '5.0s' },
    ],
    outerItems: [
      { label: 'Online Orders', icon: ShoppingBag, angleDeg: 205, iconColor: 'text-[#0F766E]', floatDelay: '0.1s', floatDuration: '4.7s' },
      { label: 'Customers', icon: Users, angleDeg: -25, iconColor: 'text-[#059669]', floatDelay: '1.1s', floatDuration: '5.3s' },
      { label: 'Management', icon: BarChart3, angleDeg: 90, iconColor: 'text-[#047857]', floatDelay: '1.6s', floatDuration: '4.8s' },
    ],
  },
  admin: {
    ariaLabel: 'DukaanOS Admin control ecosystem animation',
    badgeText: 'Admin Console',
    coreIcon: ShieldCheck,
    coreLabel: 'Admin',
    sizeClasses: 'max-w-[250px] sm:max-w-[320px] lg:max-w-[410px]',
    innerItems: [
      { label: 'Security', icon: Lock, angleDeg: 190, iconColor: 'text-[#064E3B]', floatDelay: '0.2s', floatDuration: '5.0s' },
      { label: 'Shield', icon: Shield, angleDeg: -10, iconColor: 'text-[#0F766E]', floatDelay: '0.8s', floatDuration: '4.7s' },
      { label: 'Users', icon: Users, angleDeg: 90, iconColor: 'text-[#047857]', floatDelay: '1.3s', floatDuration: '5.3s' },
    ],
    outerItems: [
      { label: 'Shops', icon: Store, angleDeg: 205, iconColor: 'text-[#059669]', floatDelay: '0s', floatDuration: '4.8s' },
      { label: 'Analytics', icon: BarChart3, angleDeg: -25, iconColor: 'text-[#0F766E]', floatDelay: '1.0s', floatDuration: '5.1s' },
      { label: 'Payments', icon: CreditCard, angleDeg: 90, iconColor: 'text-[#047857]', floatDelay: '1.5s', floatDuration: '5.2s' },
      { label: 'Settings', icon: Settings, angleDeg: 270, iconColor: 'text-[#064E3B]', floatDelay: '0.6s', floatDuration: '4.9s' },
    ],
  },
};

function ringCoords(angleDeg: number, radiusPct: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    leftPct: 50 + radiusPct * Math.cos(rad),
    topPct: 50 + radiusPct * Math.sin(rad),
  };
}

interface OrbitAnimationProps {
  variant?: OrbitVariant;
  surface?: 'light' | 'dark';
  className?: string;
}

export const OrbitAnimation: React.FC<OrbitAnimationProps> = ({
  variant = 'home',
  surface = 'light',
  className = '',
}) => {
  const onDark = surface === 'dark';

  // HOMEPAGE EXACT REFERENCE DESIGN
  if (variant === 'home') {
    return (
      <div className={`flex flex-col items-center justify-center w-full ${className}`}>
        <div
          className="relative mx-auto w-full max-w-[330px] sm:max-w-[440px] lg:max-w-[540px] aspect-square flex items-center justify-center select-none"
          aria-label="DukaanOS connected shop management ecosystem animation"
        >
          {/* LAYER 0: Ambient Glow & 3 Concentric Orbit Rings (ALWAYS BEHIND CARDS) */}
          <div className="orbit-core-glow pointer-events-none absolute inset-[14%] z-0 rounded-full bg-gradient-to-tr from-emerald-200/35 via-teal-100/25 to-emerald-100/20 blur-3xl" />

          {/* Outer Solid Light Mint Ring with Top & Bottom Glowing Dots */}
          <div className="pointer-events-none absolute inset-[4%] z-0 rounded-full border border-emerald-200/80">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.8)]" />
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-2 h-2 rounded-full bg-teal-400 shadow-[0_0_10px_rgba(20,184,166,0.8)]" />
          </div>

          {/* Middle Dashed Mint Ring (gentle track rotation only; cards stay outside!) */}
          <div
            className="orbit-ring-cw pointer-events-none absolute inset-[15%] z-0 rounded-full border border-dashed border-emerald-300/85"
            style={{ ['--orbit-duration' as string]: '60s' }}
          />

          {/* Inner Solid Light Green Ring */}
          <div className="pointer-events-none absolute inset-[29%] z-0 rounded-full border border-emerald-300/85 bg-emerald-50/15" />

          {/* LAYER 1: Stationary Central 3D Green DukaanOS Card */}
          <div className="relative z-10 flex items-center justify-center">
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 lg:w-[116px] lg:h-[116px] rounded-[22px] sm:rounded-[26px] lg:rounded-[28px] bg-gradient-to-br from-[#34D399] via-[#059669] to-[#064E3B] border border-emerald-200/50 shadow-[0_22px_50px_-10px_rgba(6,78,59,0.48),inset_0_2px_6px_rgba(255,255,255,0.4)] flex flex-col items-center justify-center text-white">
              <div className="pointer-events-none absolute inset-x-2.5 top-2 h-6 sm:h-7 rounded-2xl bg-gradient-to-b from-white/35 to-transparent" />
              <ShieldCheck className="relative w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 drop-shadow-sm stroke-[2]" />
              <span className="relative mt-1 font-display text-[11px] sm:text-xs lg:text-sm font-extrabold tracking-tight text-white">
                DukaanOS
              </span>
            </div>
          </div>

          {/* LAYER 2: All 6 White Feature Cards (ALWAYS ON TOP, NEVER HIDDEN OR OVERLAPPING) */}
          {HOME_REFERENCE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="orbit-card-float absolute z-20"
                style={{
                  left: `${card.leftPct}%`,
                  top: `${card.topPct}%`,
                  ['--float-delay' as string]: card.floatDelay,
                  ['--float-duration' as string]: card.floatDuration,
                }}
              >
                <div className="w-[64px] h-[64px] sm:w-[80px] sm:h-[80px] lg:w-[92px] lg:h-[92px] rounded-2xl bg-white border border-[#A7F3D0] shadow-[0_12px_30px_-8px_rgba(6,78,59,0.16)] hover:shadow-[0_16px_34px_-6px_rgba(5,150,105,0.28)] hover:scale-105 transition-all duration-200 flex flex-col items-center justify-center p-1.5 sm:p-2">
                  <div className="w-7 h-7 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-full bg-[#ECFDF5] flex items-center justify-center shrink-0">
                    <Icon className={`w-3.5 h-3.5 sm:w-[18px] sm:h-[18px] lg:w-5 lg:h-5 ${card.iconColor}`} />
                  </div>
                  <span className="mt-1 sm:mt-1.5 text-[9.5px] sm:text-[11px] lg:text-xs font-bold text-[#1E293B] whitespace-nowrap leading-none">
                    {card.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // LOGIN / REGISTER / ADMIN VARIANTS (same non-trapping z-20 layered architecture)
  const cfg = SECONDARY_CONFIGS[variant];
  const CoreIcon = cfg.coreIcon;
  const allCards = [
    ...cfg.innerItems.map((item) => ({ ...item, ...ringCoords(item.angleDeg, 26) })),
    ...cfg.outerItems.map((item) => ({ ...item, ...ringCoords(item.angleDeg, 42) })),
  ];

  return (
    <div className={`flex flex-col items-center text-center w-full ${className}`}>
      {cfg.heading && (
        <div className="mb-3 lg:mb-5 max-w-sm px-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5]/80 dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800 text-[#064E3B] dark:text-emerald-300 text-[10px] sm:text-[11px] font-bold mb-2">
            <Sparkles className="w-3 h-3 text-[#059669]" />
            <span>{cfg.badgeText}</span>
          </div>
          <h2 className="text-lg sm:text-xl lg:text-2xl font-extrabold tracking-tight text-[#1E293B] dark:text-white leading-snug">
            {cfg.heading}
          </h2>
          {cfg.subheading && (
            <p className="mt-1 hidden sm:block text-xs lg:text-sm text-slate-600 dark:text-slate-400">
              {cfg.subheading}
            </p>
          )}
        </div>
      )}

      <div
        className={`relative mx-auto w-full ${cfg.sizeClasses} aspect-square flex items-center justify-center select-none`}
        aria-label={cfg.ariaLabel}
      >
        {/* LAYER 0: Glow & Rings */}
        <div
          className={`orbit-core-glow pointer-events-none absolute inset-[14%] z-0 rounded-full blur-3xl ${
            onDark
              ? 'bg-gradient-to-tr from-[#D1FAE5]/25 via-teal-300/20 to-emerald-400/15'
              : 'bg-gradient-to-tr from-emerald-200/35 via-teal-100/25 to-emerald-100/20'
          }`}
        />
        <div
          className={`pointer-events-none absolute inset-[4%] z-0 rounded-full border ${
            onDark ? 'border-[#D1FAE5]/22' : 'border-emerald-200/75 dark:border-emerald-800/40'
          }`}
        >
          <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.75)]" />
          <span className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-2 h-2 rounded-full bg-teal-400 shadow-[0_0_10px_rgba(20,184,166,0.75)]" />
        </div>
        <div
          className={`orbit-ring-cw pointer-events-none absolute inset-[15%] z-0 rounded-full border border-dashed ${
            onDark ? 'border-[#D1FAE5]/40' : 'border-emerald-300/80 dark:border-emerald-700/60'
          }`}
          style={{ ['--orbit-duration' as string]: '60s' }}
        />
        <div
          className={`pointer-events-none absolute inset-[29%] z-0 rounded-full border ${
            onDark ? 'border-[#D1FAE5]/40' : 'border-emerald-300/80 dark:border-emerald-700/60'
          }`}
        />

        {/* LAYER 1: Central Card */}
        <div className="relative z-10 flex items-center justify-center">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#34D399] via-[#059669] to-[#064E3B] border border-emerald-200/50 shadow-[0_20px_48px_-12px_rgba(6,78,59,0.5),inset_0_2px_6px_rgba(255,255,255,0.35)] flex flex-col items-center justify-center text-white">
            <div className="pointer-events-none absolute inset-x-2 top-1.5 h-5 sm:h-6 rounded-2xl bg-gradient-to-b from-white/30 to-transparent" />
            <CoreIcon className="relative w-6 h-6 sm:w-8 sm:h-8 lg:w-9 lg:h-9 drop-shadow-sm" />
            <span className="relative mt-0.5 font-display text-[9px] sm:text-[10.5px] font-extrabold tracking-tight text-white">
              {cfg.coreLabel}
            </span>
          </div>
        </div>

        {/* LAYER 2: Independent Top-Level Cards */}
        {allCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="orbit-card-float absolute z-20"
              style={{
                left: `${card.leftPct}%`,
                top: `${card.topPct}%`,
                ['--float-delay' as string]: card.floatDelay,
                ['--float-duration' as string]: card.floatDuration,
              }}
            >
              <div className="w-[52px] h-[52px] sm:w-[68px] sm:h-[68px] lg:w-[78px] lg:h-[78px] rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-[#A7F3D0] dark:border-emerald-800/70 shadow-[0_10px_26px_-8px_rgba(6,78,59,0.18)] flex flex-col items-center justify-center p-1 sm:p-1.5">
                <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/80 flex items-center justify-center shrink-0">
                  <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${card.iconColor} dark:text-emerald-300`} />
                </div>
                <span className="mt-0.5 sm:mt-1 hidden sm:block text-[9.5px] lg:text-[10.5px] font-bold text-[#1E293B] dark:text-slate-200 whitespace-nowrap leading-none">
                  {card.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
