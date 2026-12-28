import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { User, MapPin, Heart, Bell, Plus, Trash2, CheckCircle2, Package, Lock, ShieldCheck, Mail, MessageCircle, HelpCircle, Store, LayoutDashboard, ShoppingBag, Settings } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth, User as AuthUser } from '../../context/AuthContext.js';
import { useCart } from '../../context/CartContext.js';
import { useToast } from '../../context/ToastContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { SUPPORT_CONFIG } from '../../config/support.js';

export const MarketplaceAccount: React.FC = () => {
  const { user, shops, activeShop, logout, setAuthSession } = useAuth();
  const { setItemQuantity } = useCart();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [pinInput, setPinInput] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);

  const isSuperAdmin = Boolean(user?.isSuperAdmin || user?.accountType === 'ADMIN');
  const isShopkeeper = Boolean(user && !isSuperAdmin && (user.accountType === 'MERCHANT' || shops.length > 0));
  const ownedShop = activeShop || shops[0]?.shop || null;

  const initialTab =
    searchParams.get('tab') === 'wishlist'
      ? 'wishlist'
      : searchParams.get('tab') === 'notifications'
      ? 'notifications'
      : 'profile';

  const [tab, setTab] = useState<'profile' | 'wishlist' | 'notifications'>(initialTab);
  const [account, setAccount] = useState<any>(null);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'wishlist' || paramTab === 'notifications' || paramTab === 'profile') {
      setTab(paramTab);
    }
  }, [searchParams]);

  // Add address state
  const [label, setLabel] = useState('Home');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [phone, setPhone] = useState(user?.phone || '');

  const loadData = async () => {
    if (!user || isShopkeeper || isSuperAdmin || user.authScope === 'MOBILE_GUEST') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [accRes, wishRes, notifRes] = await Promise.all([
        apiRequest<any>('/marketplace/account'),
        apiRequest<{ items: any[] }>('/marketplace/wishlist'),
        apiRequest<{ items: any[] }>('/marketplace/notifications'),
      ]);
      setAccount(accRes);
      setWishlist(wishRes.items || []);
      setNotifications(notifRes.items || []);
    } catch (err: any) {
      showToast(err.message || 'Failed to load account', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleUnlockAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyingPin || !/^\d{4,6}$/.test(pinInput.trim())) return;
    setVerifyingPin(true);
    try {
      const endpoint = user?.hasSecurityPin ? '/customer-auth/verify-pin' : '/customer-auth/set-pin';
      const res = await apiRequest<{ user: AuthUser; token: string; shops?: any[] }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      setAuthSession({ user: res.user, token: res.token, shops: res.shops || [] });
      setPinInput('');
      showToast('Customer account verified!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Verification failed', 'error');
    } finally {
      setVerifyingPin(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="saas-card p-8 space-y-3">
          <h2 className="text-xl font-extrabold">{t('customer.accountTitle')}</h2>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link to="/login?role=customer" className="inline-block px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">
              {t('customer.continueWithMobile')}
            </Link>
            <Link to="/register" className="inline-block px-5 py-2.5 rounded-xl border border-[#E6E8F2] dark:border-slate-700 text-xs font-bold hover:border-emerald-400">
              {t('customer.openDukaanFree')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isShopkeeper) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="saas-card p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center font-extrabold text-xl shadow-md">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-extrabold uppercase tracking-wider mb-1">
                Shopkeeper Account
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold">{user.name}</h1>
              <p className="text-xs text-slate-500">
                {user.email || user.phone} {ownedShop ? `• ${ownedShop.name}` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={logout}
            className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50"
          >
            Sign Out
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link to="/dashboard" className="saas-card p-5 hover:border-emerald-400 transition-colors space-y-1.5">
            <LayoutDashboard className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-sm">Shopkeeper Dashboard</h3>
            <p className="text-xs text-slate-500">View live sales, stock, and business overview.</p>
          </Link>
          {ownedShop && (
            <Link to={`/shop/${encodeURIComponent(ownedShop.id)}`} className="saas-card p-5 hover:border-violet-400 transition-colors space-y-1.5">
              <Store className="w-5 h-5 text-violet-600" />
              <h3 className="font-bold text-sm">My Shop Storefront</h3>
              <p className="text-xs text-slate-500">Preview your public customer storefront.</p>
            </Link>
          )}
          <Link to="/products" className="saas-card p-5 hover:border-indigo-400 transition-colors space-y-1.5">
            <Package className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-sm">Manage Products</h3>
            <p className="text-xs text-slate-500">Add, edit, or publish store inventory.</p>
          </Link>
          <Link to="/shop/orders" className="saas-card p-5 hover:border-amber-400 transition-colors space-y-1.5">
            <ShoppingBag className="w-5 h-5 text-amber-600" />
            <h3 className="font-bold text-sm">Manage Orders</h3>
            <p className="text-xs text-slate-500">Accept, fulfill, and track customer orders.</p>
          </Link>
          <Link to="/settings" className="saas-card p-5 hover:border-slate-400 transition-colors space-y-1.5">
            <Settings className="w-5 h-5 text-slate-600" />
            <h3 className="font-bold text-sm">Shop Settings</h3>
            <p className="text-xs text-slate-500">Update logo, cover photo, delivery, and hours.</p>
          </Link>
          <Link to="/notifications" className="saas-card p-5 hover:border-emerald-400 transition-colors space-y-1.5">
            <Bell className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-sm">Notifications</h3>
            <p className="text-xs text-slate-500">Order alerts, sound settings, and history.</p>
          </Link>
        </div>
      </div>
    );
  }

  if (isSuperAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="saas-card p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase tracking-wider mb-1">
                Super Admin
              </span>
              <h1 className="text-xl font-extrabold">{user.name}</h1>
              <p className="text-xs text-slate-500">{user.email || user.phone}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (user.authScope === 'MOBILE_GUEST') {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="saas-card p-6 sm:p-8 space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold">Verify Identity to Access Saved Account</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            You are currently in a quick mobile shopping session ({user.phone}). Saved addresses, wishlist, and account edits remain private until verified.
          </p>
          <form onSubmit={handleUnlockAccount} className="space-y-3 pt-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={user.hasSecurityPin ? 'Enter your 4–6 digit Security PIN' : 'Set a 4–6 digit Security PIN'}
              className="saas-input w-full text-center font-mono tracking-widest"
            />
            <button
              type="submit"
              disabled={verifyingPin || !/^\d{4,6}$/.test(pinInput.trim())}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{verifyingPin ? 'Verifying...' : user.hasSecurityPin ? 'Unlock Saved Account' : 'Save PIN & Unlock'}</span>
            </button>
          </form>
          <div className="pt-2 flex items-center justify-center gap-4 text-xs">
            <Link to="/marketplace/orders" className="text-emerald-700 font-bold hover:underline">
              View Session Orders
            </Link>
            <button onClick={logout} className="text-rose-600 font-semibold hover:underline">
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const savedAddresses = account?.user?.savedAddresses || [];

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const nextAddresses = [
        ...savedAddresses,
        {
          label: label.trim() || 'Home',
          line1: line1.trim(),
          city: city.trim(),
          state: state.trim(),
          pincode: pincode.trim(),
          phone: phone.trim(),
          isDefault: savedAddresses.length === 0,
        },
      ];
      await apiRequest('/marketplace/account', {
        method: 'PATCH',
        body: JSON.stringify({ savedAddresses: nextAddresses }),
      });
      setLine1('');
      setCity('');
      setState('');
      setPincode('');
      showToast('Address saved', 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Could not save address', 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      const nextAddresses = savedAddresses.filter((a: any) => a.id !== id);
      await apiRequest('/marketplace/account', {
        method: 'PATCH',
        body: JSON.stringify({ savedAddresses: nextAddresses }),
      });
      showToast('Address removed', 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to remove address', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    await apiRequest('/marketplace/notifications/read-all', { method: 'PATCH' });
    loadData();
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-extrabold text-lg shrink-0">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold truncate">{user.name}</h1>
            <p className="text-xs text-slate-500 truncate">{user.email || user.phone}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 shrink-0"
        >
          Sign Out
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto whitespace-nowrap -mx-3 px-3 sm:mx-0 sm:px-0 border-b border-slate-200 dark:border-slate-800 pb-2 scrollbar-none">
        <button
          onClick={() => setTab('profile')}
          className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 ${
            tab === 'profile' ? 'bg-emerald-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <User className="w-3.5 h-3.5" /> {t('customer.tabProfile')}
        </button>
        <button
          onClick={() => setTab('wishlist')}
          className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 ${
            tab === 'wishlist' ? 'bg-emerald-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Heart className="w-3.5 h-3.5" /> {t('customer.tabWishlist', { count: wishlist.length })}
        </button>
        <button
          onClick={() => setTab('notifications')}
          className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 ${
            tab === 'notifications' ? 'bg-emerald-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Bell className="w-3.5 h-3.5" /> {t('customer.tabNotifications', { count: notifications.filter((n) => !n.isRead).length })}
        </button>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : tab === 'profile' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="saas-card p-5 space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-700" /> {t('customer.savedAddresses')}
            </h2>
            {savedAddresses.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">{t('customer.noAddresses')}</p>
            ) : (
              <div className="space-y-3">
                {savedAddresses.map((addr: any) => (
                  <div key={addr.id} className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
                    <div className="text-xs space-y-0.5">
                      <span className="font-bold text-emerald-700">{addr.label}</span>
                      <p className="font-medium">{addr.line1}</p>
                      <p className="text-slate-500">
                        {[addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')} • {addr.phone}
                      </p>
                    </div>
                    <button onClick={() => handleDeleteAddress(addr.id)} className="text-slate-400 hover:text-rose-600 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleAddAddress} className="saas-card p-4 sm:p-5 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-700" /> {t('customer.addNewAddress')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label (Home, Work)"
                className="saas-input text-xs"
              />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone"
                className="saas-input text-xs"
              />
            </div>
            <input
              type="text"
              required
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              placeholder="House / Street Address"
              className="saas-input w-full text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="saas-input text-xs"
              />
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="State"
                className="saas-input text-xs"
              />
              <input
                type="text"
                required
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Pincode"
                className="saas-input text-xs"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
              {t('customer.saveAddress')}
            </button>
          </form>
        </div>
      ) : tab === 'wishlist' ? (
        wishlist.length === 0 ? (
          <div className="saas-card p-10 text-center space-y-3">
            <Heart className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold">Your Wishlist is Empty</p>
            <Link to="/marketplace/products" className="inline-block px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {wishlist.map((p) => (
              <div key={p.id} className="saas-card p-4 flex flex-col justify-between gap-3">
                <Link to={`/marketplace/products/${p.id}`} className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl.startsWith('/api/') && import.meta.env.VITE_API_URL ? `${String(import.meta.env.VITE_API_URL).replace(/\/+$/, '')}${p.imageUrl}` : p.imageUrl}
                        alt={p.name}
                        loading="lazy"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{p.name}</p>
                    <p className="font-mono text-xs text-emerald-700 font-bold">₹{p.sellingPrice.toFixed(2)}</p>
                  </div>
                </Link>
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      await setItemQuantity(p.id, 1, p);
                      showToast(`${p.name} added to cart`, 'success');
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                  >
                    Move to Cart
                  </button>
                  <button
                    onClick={async () => {
                      await apiRequest('/marketplace/wishlist/toggle', {
                        method: 'POST',
                        body: JSON.stringify({ productId: p.id }),
                      });
                      loadData();
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="saas-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base">Recent Notifications</h2>
            {notifications.some((n) => !n.isRead) && (
              <button onClick={handleMarkAllRead} className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">You have no notifications yet.</p>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 rounded-xl border text-xs ${
                    n.isRead ? 'border-slate-100 dark:border-slate-800 opacity-75' : 'border-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/30'
                  }`}
                >
                  <div className="flex flex-wrap justify-between gap-1 font-bold">
                    <span>{n.title}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{new Date(n.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Customer Help & Support Card */}
      <div className="saas-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('customer.helpSupportTitle')}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t('customer.helpSupportDesc')}
            </p>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              WhatsApp: {SUPPORT_CONFIG.whatsappDisplayNumber} • Email: {SUPPORT_CONFIG.email}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={SUPPORT_CONFIG.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Chat with DukaanOS Support on WhatsApp at ${SUPPORT_CONFIG.whatsappDisplayNumber}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold shadow-xs transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
          <a
            href={SUPPORT_CONFIG.mailtoUrl}
            aria-label={`Email DukaanOS Support at ${SUPPORT_CONFIG.email}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-[#047857] dark:text-emerald-300 hover:bg-emerald-50 text-xs font-bold transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email Us</span>
          </a>
          <Link
            to="/marketplace/support"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 text-xs font-bold transition-colors"
          >
            <span>Help Center</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
