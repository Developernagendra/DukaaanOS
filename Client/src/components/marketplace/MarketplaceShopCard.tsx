import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  MapPin,
  ShieldCheck,
  Star,
  ArrowRight,
  Truck,
  ShoppingBag,
} from 'lucide-react';
import { resolveMediaUrl } from '../../utils/imageUtils.js';

export interface MarketplaceShopCardData {
  id: string;
  slug?: string | null;
  name: string;
  category: string;
  description?: string | null;
  city?: string | null;
  pincode?: string | null;
  bannerUrl?: string | null;
  logoUrl?: string | null;
  isVerified?: boolean;
  isOpen?: boolean;
  supportsDelivery?: boolean;
  supportsPickup?: boolean;
  deliveryFee?: number;
  ratingAvg?: number;
  ratingCount?: number;
}

interface MarketplaceShopCardProps {
  shop: MarketplaceShopCardData;
  showDescription?: boolean;
}

export const MarketplaceShopCard: React.FC<MarketplaceShopCardProps> = ({
  shop,
  showDescription = false,
}) => {
  const [coverBroken, setCoverBroken] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);

  const coverSrc = !coverBroken ? resolveMediaUrl(shop.bannerUrl, { width: 600 }) : null;
  const logoSrc = !logoBroken ? resolveMediaUrl(shop.logoUrl, { width: 160 }) : null;
  const shopPath = `/shop/${encodeURIComponent(shop.slug || shop.id)}`;

  return (
    <div className="group h-full rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-emerald-400 dark:hover:border-emerald-600 hover:shadow-[0_16px_34px_-12px_rgba(4,120,87,0.22)] transition-all duration-300 overflow-hidden flex flex-col justify-between">
      <div>
        {/* Shop Cover Image Area */}
        <Link
          to={shopPath}
          className="block relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#0F766E]"
        >
          {coverSrc ? (
            <>
              <img
                src={coverSrc}
                alt={`${shop.name} storefront`}
                width={600}
                height={338}
                loading="lazy"
                decoding="async"
                onError={() => setCoverBroken(true)}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/10 to-transparent pointer-events-none" />
            </>
          ) : (
            <div className="w-full h-full relative flex flex-col items-center justify-center p-4 text-center">
              <div
                className="absolute inset-0 opacity-15 pointer-events-none"
                style={{
                  backgroundImage: 'radial-gradient(circle at 2px 2px, #D1FAE5 1px, transparent 0)',
                  backgroundSize: '18px 18px',
                }}
              />
              <span className="relative z-10 text-xs font-extrabold uppercase tracking-widest text-[#D1FAE5]/90 px-3 py-1 rounded-full bg-white/10 border border-white/20 backdrop-blur-xs">
                {shop.category}
              </span>
            </div>
          )}

          {/* Top Status Overlay Badges */}
          <div className="absolute top-2 left-2 right-2 sm:top-2.5 sm:left-2.5 sm:right-2.5 flex items-center justify-between gap-1 sm:gap-2 z-10">
            {shop.isVerified ? (
              <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-0.5 rounded-full bg-white/95 dark:bg-slate-900/95 text-[#047857] dark:text-emerald-300 text-[9px] sm:text-[10px] font-extrabold shadow-sm">
                <ShieldCheck className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> <span className="hidden sm:inline">Verified</span>
              </span>
            ) : (
              <span />
            )}

            <span
              className={`px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold shadow-sm backdrop-blur-sm ${
                shop.isOpen
                  ? 'bg-emerald-500/95 text-white'
                  : 'bg-rose-600/95 text-white'
              }`}
            >
              {shop.isOpen ? 'Open' : 'Closed'}
            </span>
          </div>
        </Link>

        {/* Body & Overlapping Shop Logo */}
        <div className="px-2.5 sm:px-4 pb-2.5 sm:pb-3.5 pt-0 space-y-2 sm:space-y-2.5">
          <div className="flex items-end justify-between gap-1.5 -mt-5 sm:-mt-7 relative z-10">
            <Link
              to={shopPath}
              className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border-2 sm:border-4 border-white dark:border-slate-900 shadow-md flex items-center justify-center overflow-hidden shrink-0"
            >
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={`${shop.name} logo`}
                  width={160}
                  height={160}
                  loading="lazy"
                  decoding="async"
                  onError={() => setLogoBroken(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-[#D1FAE5] dark:bg-emerald-950 text-[#047857] dark:text-emerald-300 flex items-center justify-center font-extrabold text-sm sm:text-lg">
                  {shop.name.slice(0, 1).toUpperCase()}
                </div>
              )}
            </Link>

            {typeof shop.ratingCount === 'number' && shop.ratingCount > 0 ? (
              <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[10px] sm:text-[11px] font-bold shrink-0">
                <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-current" />
                {Number(shop.ratingAvg || 0).toFixed(1)}
                <span className="hidden sm:inline text-amber-600/75 font-medium">({shop.ratingCount})</span>
              </span>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-[#047857] dark:text-emerald-300 text-[10px] font-bold">
                <Store className="w-3 h-3" /> Local Store
              </span>
            )}
          </div>

          <div>
            <Link to={shopPath} className="block">
              <h3 className="font-display font-extrabold text-xs sm:text-base text-slate-900 dark:text-white group-hover:text-[#047857] dark:group-hover:text-emerald-400 transition-colors truncate">
                {shop.name}
              </h3>
            </Link>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {shop.category}
            </p>
          </div>

          {showDescription && shop.description && (
            <p className="hidden sm:block text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
              {shop.description}
            </p>
          )}

          <div className="flex flex-wrap gap-1 sm:gap-1.5 text-[10px] sm:text-[11px]">
            {(shop.city || shop.pincode) && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 max-w-full truncate">
                <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#047857] shrink-0" />
                <span className="truncate">{[shop.city, shop.pincode].filter(Boolean).join(', ')}</span>
              </span>
            )}
            {shop.supportsDelivery && (
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-[#D1FAE5]/70 dark:bg-emerald-950/60 text-[#047857] dark:text-emerald-300 font-semibold items-center gap-1">
                <Truck className="w-3 h-3" />
                {(shop.deliveryFee || 0) > 0 ? `Delivery ₹${shop.deliveryFee}` : 'Free Delivery'}
              </span>
            )}
            {shop.supportsPickup && (
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold items-center gap-1">
                <ShoppingBag className="w-3 h-3" />
                Pickup
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer CTA */}
      <div className="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-slate-50/70 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
          {shop.isOpen ? 'Accepting orders now' : 'Currently offline'}
        </span>
        <Link
          to={shopPath}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-[11px] font-bold shadow-xs transition-all shrink-0"
        >
          <span>View Shop</span>
          <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>
    </div>
  );
};
