import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import {
  Store,
  ShoppingBag,
  Mail,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Tag,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher.js';
import { OrbitAnimation } from '../components/ui/OrbitAnimation.js';
import { useTheme } from '../context/ThemeContext.js';
import { useToast } from '../context/ToastContext.js';
import { apiRequest } from '../services/api.js';
import { SHOP_CATEGORIES } from '../constants/shopCategories.js';
import { ForgotPasswordModal } from '../components/ForgotPasswordModal.js';
import { CustomerOtpLogin } from '../components/auth/CustomerOtpLogin.js';
import { SUPPORT_CONFIG } from '../config/support.js';

interface AuthPageProps {
  initialTab?: 'login' | 'register';
}

interface OtpStatusResponse {
  configured: boolean;
  required: boolean;
  cooldownSeconds: number;
  expiresInSeconds: number;
}

export const Auth: React.FC<AuthPageProps> = ({ initialTab = 'login' }) => {
  const { login, register, user, activeRole, shops, isLoading: authLoading } = useAuth();
  const { language, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const fromStatePath = (location.state as any)?.from?.pathname as string | undefined;
  const fromStateSearch = ((location.state as any)?.from?.search as string | undefined) || '';
  const fullMarketplaceReturn =
    fromStatePath?.startsWith('/marketplace') ? `${fromStatePath}${fromStateSearch}` : '/marketplace';

  // Determine mode: 'login' | 'register'
  const [mode, setMode] = useState<'login' | 'register'>(() => {
    if (location.pathname === '/register') return 'register';
    if (location.pathname === '/login') return 'login';
    return initialTab;
  });

  // Two clean login choices: Customer (guest mobile) vs Shopkeeper (credentials)
  const [loginRole, setLoginRole] = useState<'customer' | 'shopkeeper'>(() => {
    const queryRole = searchParams.get('role');
    if (queryRole === 'customer') return 'customer';
    if (queryRole === 'shopkeeper') return 'shopkeeper';
    if (fromStatePath?.startsWith('/marketplace')) return 'customer';
    return 'shopkeeper';
  });

  useEffect(() => {
    if (location.pathname === '/register') {
      setMode('register');
    } else if (location.pathname === '/login') {
      setMode('login');
      const queryRole = searchParams.get('role');
      if (queryRole === 'customer') setLoginRole('customer');
      else if (queryRole === 'shopkeeper') setLoginRole('shopkeeper');
    }
  }, [location.pathname, searchParams]);

  // -------------------------------------------------------------
  // CUSTOMER MOBILE-ONLY LOGIN STATE (NO OTP / NO GMAIL / NO PWD)
  // -------------------------------------------------------------
  // Customer OTP auth is handled inside <CustomerOtpLogin />

  // -------------------------------------------------------------
  // SHOPKEEPER LOGIN STATE
  // -------------------------------------------------------------
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [isLoginSubmitting, setIsLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);

  // -------------------------------------------------------------
  // REGISTRATION STATE (CUSTOMER SIGNUP & BECOME A SELLER)
  // -------------------------------------------------------------
  const [registerRole, setRegisterRole] = useState<'shopkeeper' | 'customer'>(() => {
    const queryRole = searchParams.get('role');
    return queryRole === 'customer' ? 'customer' : 'shopkeeper';
  });
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regShopName, setRegShopName] = useState('');
  const [regShopCategory, setRegShopCategory] = useState<string>(SHOP_CATEGORIES[0].value);
  const [regShopAddress, setRegShopAddress] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regState, setRegState] = useState('');
  const [regPincode, setRegPincode] = useState('');
  const [regShopDescription, setRegShopDescription] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [regFieldErrors, setRegFieldErrors] = useState<Record<string, string>>({});
  const [regGeneralError, setRegGeneralError] = useState<string | null>(null);
  const [isRegSubmitting, setIsRegSubmitting] = useState(false);

  // Optional OTP state (only shown when server explicitly sets OTP_ENABLED=true)
  const [otpConfig, setOtpConfig] = useState<OtpStatusResponse>({
    configured: false,
    required: false,
    cooldownSeconds: 30,
    expiresInSeconds: 600,
  });
  const [otpCode, setOtpCode] = useState('');
  const [otpSentPhone, setOtpSentPhone] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpVerifiedPhone, setOtpVerifiedPhone] = useState('');
  const [otpVerificationToken, setOtpVerificationToken] = useState('');
  const [otpFeedback, setOtpFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (mode !== 'register') return;
    apiRequest<OtpStatusResponse>('/auth/otp/status')
      .then((res) => {
        if (res && typeof res.configured === 'boolean') {
          setOtpConfig(res);
        }
      })
      .catch(() => {});
  }, [mode]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  // Auto-redirect already authenticated users by verified role
  useEffect(() => {
    if (authLoading || !user || isRegSubmitting || isLoginSubmitting) return;

    if (user.accountType === 'CUSTOMER' || shops.length === 0) {
      if (user.accountType === 'CUSTOMER') {
        navigate(fullMarketplaceReturn, { replace: true });
      } else {
        navigate('/onboarding', { replace: true });
      }
      return;
    }

    if (activeRole === 'CASHIER') {
      navigate('/pos', { replace: true });
    } else if (activeRole === 'INVENTORY_STAFF') {
      navigate('/inventory', { replace: true });
    } else {
      const safeTarget =
        fromStatePath && !['/', '/login', '/register'].includes(fromStatePath)
          ? fromStatePath
          : '/dashboard';
      navigate(safeTarget, { replace: true });
    }
  }, [user, authLoading, shops, activeRole, navigate, fromStatePath, fullMarketplaceReturn, isRegSubmitting, isLoginSubmitting]);

  const normalizePhone = (raw: string) => {
    const cleaned = raw.trim().replace(/[\s\-()]/g, '');
    if (cleaned.startsWith('+91')) return cleaned.slice(3);
    if (cleaned.startsWith('91') && cleaned.length === 12) return cleaned.slice(2);
    if (cleaned.startsWith('0') && cleaned.length === 11) return cleaned.slice(1);
    return cleaned.replace(/\D/g, '').slice(0, 10);
  };

  const switchToMode = (nextMode: 'login' | 'register', nextRole?: 'customer' | 'shopkeeper') => {
    setMode(nextMode);
    setLoginError(null);
    setRegGeneralError(null);
    if (nextRole) setLoginRole(nextRole);
    const targetUrl =
      nextMode === 'register'
        ? '/register'
        : nextRole === 'customer'
        ? '/login?role=customer'
        : '/login';
    navigate(targetUrl, { replace: true, state: location.state });
  };

  // -------------------------------------------------------------
  // HANDLER: SHOPKEEPER LOGIN
  // -------------------------------------------------------------
  const handleShopkeeperLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoginSubmitting) return;
    setLoginError(null);

    const trimmedId = loginIdentifier.trim();
    if (!trimmedId) {
      setLoginError('Please enter your mobile number or email.');
      return;
    }
    if (!loginPassword || loginPassword.length < 6) {
      setLoginError('Please enter your password (minimum 6 characters).');
      return;
    }

    setIsLoginSubmitting(true);
    try {
      const authData = await login({ identifier: trimmedId, password: loginPassword });
      showToast('Welcome back to DukaanOS!', 'success');

      if (!authData.shops || authData.shops.length === 0) {
        if (authData.user?.accountType === 'CUSTOMER') {
          navigate('/marketplace', { replace: true });
        } else {
          navigate('/onboarding', { replace: true });
        }
        return;
      }

      const role = authData.shops[0]?.role;
      if (role === 'CASHIER') navigate('/pos', { replace: true });
      else if (role === 'INVENTORY_STAFF') navigate('/inventory', { replace: true });
      else {
        const target =
          fromStatePath && !['/', '/login', '/register'].includes(fromStatePath)
            ? fromStatePath
            : '/dashboard';
        navigate(target, { replace: true });
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Invalid mobile number/email or password.');
    } finally {
      setIsLoginSubmitting(false);
    }
  };

  // -------------------------------------------------------------
  // HANDLER: OPTIONAL OTP (ONLY WHEN SERVER ENABLES IT)
  // -------------------------------------------------------------
  const handleSendOtp = async () => {
    const normalized = normalizePhone(regPhone);
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      setRegFieldErrors((prev) => ({ ...prev, phone: 'Enter a valid 10-digit Indian mobile number.' }));
      return;
    }
    setOtpSending(true);
    setOtpFeedback(null);
    try {
      const res = await apiRequest<{ maskedPhone: string; cooldownSeconds: number }>('/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ phone: normalized }),
      });
      setOtpSentPhone(normalized);
      setOtpCooldown(res.cooldownSeconds || otpConfig.cooldownSeconds || 30);
      setOtpFeedback({ type: 'info', text: `OTP sent to ${res.maskedPhone}.` });
    } catch (err: any) {
      setOtpFeedback({ type: 'error', text: err?.message || 'Could not send OTP.' });
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    const normalized = normalizePhone(regPhone);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setOtpFeedback({ type: 'error', text: 'Enter the 6-digit OTP code.' });
      return;
    }
    setOtpVerifying(true);
    setOtpFeedback(null);
    try {
      const res = await apiRequest<{ otpVerificationToken: string }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: normalized, otp: otpCode.trim() }),
      });
      setOtpVerifiedPhone(normalized);
      setOtpVerificationToken(res.otpVerificationToken);
      setOtpFeedback({ type: 'success', text: 'Mobile number verified!' });
    } catch (err: any) {
      setOtpFeedback({ type: 'error', text: err?.message || 'Invalid OTP code.' });
    } finally {
      setOtpVerifying(false);
    }
  };

  // -------------------------------------------------------------
  // HANDLER: SHOPKEEPER REGISTRATION
  // -------------------------------------------------------------
  const handleShopkeeperRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRegSubmitting) return;
    setRegGeneralError(null);

    const errors: Record<string, string> = {};
    const normalizedPhone = normalizePhone(regPhone);
    const trimmedEmail = regEmail.trim().toLowerCase();

    if (regName.trim().length < 2) {
      errors.name =
        registerRole === 'customer'
          ? 'Full name must be at least 2 characters.'
          : 'Shopkeeper name must be at least 2 characters.';
    }
    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      errors.phone = 'Enter a valid 10-digit Indian mobile number (starts with 6–9).';
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }
    if (registerRole === 'shopkeeper') {
      if (regShopName.trim().length < 2) errors.shopName = 'Shop name must be at least 2 characters.';
      if (!regShopCategory.trim()) errors.shopCategory = 'Please choose a shop category.';
      if (regPincode.trim() && !/^\d{6}$/.test(regPincode.trim())) {
        errors.pincode = 'PIN code must be 6 digits.';
      }
    }
    if (regPassword.length < 6) errors.password = 'Password must be at least 6 characters.';
    if (regConfirmPassword !== regPassword) errors.confirmPassword = 'Passwords do not match.';
    if (!termsAccepted) errors.terms = 'Please accept the Terms & Conditions and Privacy Policy to continue.';
    if (otpConfig.required && otpVerifiedPhone !== normalizedPhone) {
      errors.otp = 'Please verify your mobile number with OTP first.';
    }

    if (Object.keys(errors).length > 0) {
      setRegFieldErrors(errors);
      return;
    }

    setRegFieldErrors({});
    setIsRegSubmitting(true);
    try {
      if (registerRole === 'customer') {
        await register({
          name: regName.trim(),
          phone: normalizedPhone,
          email: trimmedEmail || undefined,
          password: regPassword,
          language,
          accountType: 'CUSTOMER',
          otpVerificationToken: otpConfig.configured ? otpVerificationToken : undefined,
        });
        showToast(
          language === 'hi'
            ? 'आपका ग्राहक खाता बन गया! DukaanOS में स्वागत है।'
            : 'Customer account created! Welcome to DukaanOS.',
          'success'
        );
        navigate(fromStatePath && fromStatePath.startsWith('/marketplace') ? fromStatePath : '/marketplace/account', {
          replace: true,
        });
      } else {
        const res = await register({
          name: regName.trim(),
          phone: normalizedPhone,
          email: trimmedEmail || undefined,
          password: regPassword,
          shopName: regShopName.trim(),
          shopCategory: regShopCategory,
          shopAddress: regShopAddress.trim() || undefined,
          city: regCity.trim() || undefined,
          state: regState.trim() || undefined,
          pincode: regPincode.trim() || undefined,
          shopDescription: regShopDescription.trim() || undefined,
          language,
          accountType: 'MERCHANT',
          otpVerificationToken: otpConfig.configured ? otpVerificationToken : undefined,
        });

        showToast(
          language === 'hi'
            ? 'दुकान रजिस्टर हो गई! Admin सत्यापन प्रक्रिया जारी है।'
            : 'Shop registered! Verification status is Pending Admin approval.',
          'success'
        );
        navigate(res.shop ? '/dashboard' : '/onboarding', { replace: true });
      }
    } catch (err: any) {
      const msg = err?.message || 'Could not create your account. Please check your details.';
      setRegGeneralError(msg);
    } finally {
      setIsRegSubmitting(false);
    }
  };

  const normalizedRegPhone = normalizePhone(regPhone);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-[#1F2937] dark:text-slate-100 flex flex-col">
      {/* Clean Top Bar */}
      <header className="w-full px-3 sm:px-6 h-16 flex items-center justify-between gap-2 border-b border-emerald-100/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
        <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#047857] text-white flex items-center justify-center shadow-sm shrink-0">
            <Store className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="font-display font-extrabold text-base sm:text-lg text-[#1F2937] dark:text-white leading-none block truncate">
              DukaanOS
            </span>
            <span className="hidden sm:block text-[11px] font-semibold text-[#047857] dark:text-emerald-400">
              Smart Shop &amp; Marketplace
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <LanguageSwitcher variant="compact" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Auth Layout: Orbit beside form on desktop, compact above form on mobile */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 overflow-x-hidden">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Orbit Animation Showcase */}
          <div className="lg:col-span-6 flex items-center justify-center p-2">
            <OrbitAnimation variant={mode === 'login' ? 'login' : 'register'} />
          </div>

          {/* Auth Form Card */}
          <div className="lg:col-span-6 w-full max-w-md sm:max-w-lg mx-auto bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[0_14px_40px_-14px_rgba(4,120,87,0.14)] relative z-10">
          {/* Heading */}
          <div className="text-center mb-6">
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#1F2937] dark:text-white">
              {mode === 'login' ? t('customer.otpAuth.loginHeading') : 'Create Shop Account'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {mode === 'login'
                ? t('customer.otpAuth.loginSubtitle')
                : 'Apni dukaan ko 1 minute mein digital banayein.'}
            </p>
          </div>

          {mode === 'login' ? (
            <>
              {/* Two Simple Choices: Customer vs Shopkeeper */}
              <div
                className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#F1F5F9] dark:bg-slate-800 mb-6"
                role="tablist"
                aria-label="Login type"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginRole === 'customer'}
                  onClick={() => {
                    setLoginRole('customer');
                    setLoginError(null);
                  }}
                  className={`py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    loginRole === 'customer'
                      ? 'bg-[#047857] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#1F2937] dark:hover:text-white'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{t('customer.otpAuth.customerTab')}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={loginRole === 'shopkeeper'}
                  onClick={() => {
                    setLoginRole('shopkeeper');
                  }}
                  className={`py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    loginRole === 'shopkeeper'
                      ? 'bg-[#047857] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#1F2937] dark:hover:text-white'
                  }`}
                >
                  <Store className="w-4 h-4" />
                  <span>{t('customer.otpAuth.shopkeeperTab')}</span>
                </button>
              </div>

              {loginRole === 'customer' ? (
                /* ================= CUSTOMER MSG91 OTP LOGIN (NO EMAIL / NO PASSWORD) ================= */
                <CustomerOtpLogin
                  onSuccess={() => {
                    navigate(fullMarketplaceReturn, { replace: true });
                  }}
                />
              ) : (
                /* ================= SHOPKEEPER LOGIN ================= */
                <form onSubmit={handleShopkeeperLogin} noValidate className="space-y-4">
                  {loginError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="shop-identifier" className="block text-sm font-bold text-[#1F2937] dark:text-slate-200 mb-1.5">
                      Mobile Number or Email
                    </label>
                    <div className="relative">
                      <input
                        id="shop-identifier"
                        type="text"
                        autoComplete="username"
                        placeholder="9876543210 or shop@example.com"
                        value={loginIdentifier}
                        onChange={(e) => {
                          setLoginIdentifier(e.target.value);
                          if (loginError) setLoginError(null);
                        }}
                        disabled={isLoginSubmitting}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3.5 pr-10 py-3.5 text-base sm:text-sm text-[#1F2937] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                      />
                      <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-4 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="shop-password" className="block text-sm font-bold text-[#1F2937] dark:text-slate-200">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsForgotPasswordOpen(true)}
                        className="text-xs font-semibold text-[#047857] dark:text-emerald-400 hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="shop-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter password"
                        value={loginPassword}
                        onChange={(e) => {
                          setLoginPassword(e.target.value);
                          if (loginError) setLoginError(null);
                        }}
                        disabled={isLoginSubmitting}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3.5 pr-11 py-3.5 text-base sm:text-sm text-[#1F2937] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoginSubmitting}
                    className="w-full bg-[#047857] hover:bg-[#065F46] disabled:opacity-60 text-white font-bold py-3.5 px-5 rounded-xl shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 text-sm transition-colors"
                  >
                    {isLoginSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Logging in...</span>
                      </>
                    ) : (
                      <>
                        <span>Login</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <div className="pt-2 text-center text-sm text-slate-600 dark:text-slate-400">
                    <span>New shopkeeper? </span>
                    <button
                      type="button"
                      onClick={() => switchToMode('register')}
                      className="font-bold text-[#047857] dark:text-emerald-400 hover:underline"
                    >
                      Create Shop Account
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : (
            /* ================= REGISTRATION (CUSTOMER & SELLER) ================= */
            <form onSubmit={handleShopkeeperRegister} noValidate className="space-y-3.5">
              {/* Account Type Toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    switchToMode('login', 'customer');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    registerRole === 'customer'
                      ? 'bg-white dark:bg-slate-900 text-[#047857] dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{language === 'hi' ? 'ग्राहक खाता' : 'Customer Signup'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegisterRole('shopkeeper');
                    setRegGeneralError(null);
                    setRegFieldErrors({});
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    registerRole === 'shopkeeper'
                      ? 'bg-white dark:bg-slate-900 text-[#047857] dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>{language === 'hi' ? 'दुकान रजिस्टर करें' : 'Become a Seller'}</span>
                </button>
              </div>

              {regGeneralError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{regGeneralError}</span>
                </div>
              )}

              <div>
                <label htmlFor="reg-name" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                  Shopkeeper Name *
                </label>
                <div className="relative">
                  <input
                    id="reg-name"
                    type="text"
                    required
                    placeholder="e.g. Ramesh Sharma"
                    value={regName}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      setRegFieldErrors((p) => ({ ...p, name: '' }));
                    }}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                </div>
                {regFieldErrors.name && <p className="mt-1 text-xs text-rose-600">{regFieldErrors.name}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                    Mobile Number *
                  </label>
                  <div className="flex rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus-within:border-[#047857] focus-within:ring-2 focus-within:ring-[#047857]/20">
                    <span className="inline-flex items-center px-2.5 bg-[#D1FAE5]/70 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-xs font-bold text-[#047857] dark:text-emerald-300">
                      +91
                    </span>
                    <input
                      id="reg-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      placeholder="9876543210"
                      value={regPhone}
                      onChange={(e) => {
                        setRegPhone(e.target.value);
                        setRegFieldErrors((p) => ({ ...p, phone: '' }));
                      }}
                      className="w-full px-3 py-2.5 text-sm bg-transparent focus:outline-none"
                    />
                  </div>
                  {regFieldErrors.phone && <p className="mt-1 text-xs text-rose-600">{regFieldErrors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    placeholder="owner@example.com"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      setRegFieldErrors((p) => ({ ...p, email: '' }));
                    }}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                  />
                  {regFieldErrors.email && <p className="mt-1 text-xs text-rose-600">{regFieldErrors.email}</p>}
                </div>
              </div>

              {otpConfig.configured && (
                <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">Mobile OTP Verification</span>
                    {otpVerifiedPhone === normalizedRegPhone && normalizedRegPhone ? (
                      <span className="text-xs font-bold text-[#047857] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={otpSending || otpCooldown > 0}
                        className="px-2.5 py-1 rounded-lg bg-[#047857] text-white text-xs font-bold disabled:opacity-50"
                      >
                        {otpSending ? 'Sending...' : otpCooldown > 0 ? `${otpCooldown}s` : 'Send OTP'}
                      </button>
                    )}
                  </div>
                  {otpSentPhone === normalizedRegPhone && otpVerifiedPhone !== normalizedRegPhone && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6-digit OTP"
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={otpVerifying || otpCode.length !== 6}
                        className="px-3 py-1.5 rounded-lg bg-[#047857] text-white text-xs font-bold"
                      >
                        Verify
                      </button>
                    </div>
                  )}
                  {otpFeedback && (
                    <p className={`text-xs ${otpFeedback.type === 'error' ? 'text-rose-600' : 'text-[#047857]'}`}>
                      {otpFeedback.text}
                    </p>
                  )}
                  {regFieldErrors.otp && <p className="text-xs text-rose-600">{regFieldErrors.otp}</p>}
                </div>
              )}

              {registerRole === 'shopkeeper' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-shopName" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                        Shop Name *
                      </label>
                      <input
                        id="reg-shopName"
                        type="text"
                        required
                        placeholder="e.g. Sharma Kirana"
                        value={regShopName}
                        onChange={(e) => {
                          setRegShopName(e.target.value);
                          setRegFieldErrors((p) => ({ ...p, shopName: '' }));
                        }}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                      />
                      {regFieldErrors.shopName && <p className="mt-1 text-xs text-rose-600">{regFieldErrors.shopName}</p>}
                    </div>

                    <div>
                      <label htmlFor="reg-shopCategory" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                        Shop Category *
                      </label>
                      <div className="relative">
                        <select
                          id="reg-shopCategory"
                          value={regShopCategory}
                          onChange={(e) => setRegShopCategory(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-8 py-2.5 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                        >
                          {SHOP_CATEGORIES.map((cat) => (
                            <option key={cat.value} value={cat.value}>
                              {language === 'hi' ? cat.hi : cat.en}
                            </option>
                          ))}
                        </select>
                        <Tag className="w-3.5 h-3.5 text-slate-400 absolute right-7 top-3.5 pointer-events-none hidden sm:block" />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-shopAddress" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                      {language === 'hi' ? 'दुकान का पता (वैकल्पिक)' : 'Shop Address (Optional)'}
                    </label>
                    <input
                      id="reg-shopAddress"
                      type="text"
                      placeholder={language === 'hi' ? 'सड़क, बाजार, लैंडमार्क' : 'Street, market, landmark'}
                      value={regShopAddress}
                      onChange={(e) => setRegShopAddress(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="reg-city" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                        {language === 'hi' ? 'शहर' : 'City'}
                      </label>
                      <input
                        id="reg-city"
                        type="text"
                        placeholder={language === 'hi' ? 'शहर' : 'City'}
                        value={regCity}
                        onChange={(e) => setRegCity(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-state" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                        {language === 'hi' ? 'राज्य' : 'State'}
                      </label>
                      <input
                        id="reg-state"
                        type="text"
                        placeholder={language === 'hi' ? 'राज्य' : 'State'}
                        value={regState}
                        onChange={(e) => setRegState(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-pincode" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                        {language === 'hi' ? 'पिन कोड' : 'PIN Code'}
                      </label>
                      <input
                        id="reg-pincode"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="6 digits"
                        value={regPincode}
                        onChange={(e) => {
                          setRegPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                          setRegFieldErrors((p) => ({ ...p, pincode: '' }));
                        }}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                      />
                      {regFieldErrors.pincode && <p className="mt-1 text-xs text-rose-600">{regFieldErrors.pincode}</p>}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-shopDescription" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                      {language === 'hi' ? 'दुकान के बारे में (वैकल्पिक)' : 'Shop Description (Optional)'}
                    </label>
                    <input
                      id="reg-shopDescription"
                      type="text"
                      placeholder={language === 'hi' ? 'आप क्या बेचते हैं?' : 'What do you sell?'}
                      value={regShopDescription}
                      onChange={(e) => setRegShopDescription(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-password" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Min 6 characters"
                      value={regPassword}
                      onChange={(e) => {
                        setRegPassword(e.target.value);
                        setRegFieldErrors((p) => ({ ...p, password: '' }));
                      }}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-9 py-2.5 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((v) => !v)}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {regFieldErrors.password && <p className="mt-1 text-xs text-rose-600">{regFieldErrors.password}</p>}
                </div>

                <div>
                  <label htmlFor="reg-confirm" className="block text-xs font-bold text-[#1F2937] dark:text-slate-200 mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <input
                      id="reg-confirm"
                      type={showRegConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter password"
                      value={regConfirmPassword}
                      onChange={(e) => {
                        setRegConfirmPassword(e.target.value);
                        setRegFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                      }}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-9 py-2.5 text-sm focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegConfirmPassword((v) => !v)}
                      aria-label={showRegConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showRegConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {regFieldErrors.confirmPassword && (
                    <p className="mt-1 text-xs text-rose-600">{regFieldErrors.confirmPassword}</p>
                  )}
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => {
                    setTermsAccepted(e.target.checked);
                    setRegFieldErrors((p) => ({ ...p, terms: '' }));
                  }}
                  className="mt-0.5 accent-[#047857]"
                />
                <span>I agree to the DukaanOS Terms &amp; Conditions and Privacy Policy.</span>
              </label>
              {regFieldErrors.terms && <p className="text-xs text-rose-600">{regFieldErrors.terms}</p>}

              <button
                type="submit"
                disabled={isRegSubmitting}
                className="w-full bg-[#047857] hover:bg-[#065F46] disabled:opacity-60 text-white font-bold py-3.5 px-5 rounded-xl shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 text-sm transition-colors"
              >
                {isRegSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {registerRole === 'customer'
                        ? language === 'hi'
                          ? 'ग्राहक खाता बनाएं'
                          : 'Create Customer Account'
                        : language === 'hi'
                        ? 'दुकान खाता बनाएं'
                        : 'Create Shop Account'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="pt-2 text-center text-sm text-slate-600 dark:text-slate-400">
                <span>Already have an account? </span>
                <button
                  type="button"
                  onClick={() => switchToMode('login', 'shopkeeper')}
                  className="font-bold text-[#047857] dark:text-emerald-400 hover:underline"
                >
                  Login
                </button>
              </div>
            </form>
          )}
          </div>
        </div>
      </main>

      <footer className="py-4 px-4 text-center text-xs text-slate-500 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <span>© {new Date().getFullYear()} DukaanOS</span>
        <span aria-hidden="true">•</span>
        <Link to="/marketplace" className="text-[#047857] hover:underline font-semibold">
          Browse Marketplace
        </Link>
        <span aria-hidden="true">•</span>
        <Link to="/marketplace/support" className="text-[#047857] hover:underline font-semibold">
          Need Help?
        </Link>
        <span aria-hidden="true">•</span>
        <a
          href={SUPPORT_CONFIG.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Chat with DukaanOS Support on WhatsApp at ${SUPPORT_CONFIG.whatsappDisplayNumber}`}
          className="text-[#128C7E] hover:text-[#25D366] hover:underline font-semibold"
        >
          WhatsApp
        </a>
      </footer>

      <ForgotPasswordModal
        isOpen={isForgotPasswordOpen}
        onClose={() => setIsForgotPasswordOpen(false)}
        initialIdentifier={loginIdentifier}
      />
    </div>
  );
};

export default Auth;
