import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  ArrowRight,
  Store,
} from 'lucide-react';
import { useFounderAuth } from '../../context/FounderAuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { LanguageSwitcher } from '../../components/ui/LanguageSwitcher.js';
import { OrbitAnimation } from '../../components/ui/OrbitAnimation.js';

export const FounderLogin: React.FC = () => {
  const { founderUser, isLoading: authLoading, login } = useFounderAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && founderUser) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [founderUser, authLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your admin email.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      await login({ identifier: trimmedEmail, password });
      setSuccessMsg('Authentication verified. Redirecting to dashboard...');
      setTimeout(() => navigate('/admin/dashboard', { replace: true }), 350);
    } catch (err: any) {
      setError(
        err?.message || 'Invalid credentials or unauthorized account.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F8FAFC] dark:bg-slate-950 text-[#1E293B] dark:text-slate-100 overflow-x-hidden">
      {/* LEFT BRAND & SECURITY PANEL (DESKTOP SPLIT SCREEN) */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative bg-gradient-to-br from-[#022C22] via-[#064E3B] to-[#0F766E] text-white flex-col justify-between p-12 xl:p-16 overflow-hidden">
        {/* Subtle Abstract Emerald & Mint Shapes */}
        <div className="absolute -top-28 -left-24 w-96 h-96 rounded-full bg-[#D1FAE5]/12 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-20 w-[420px] h-[420px] rounded-full bg-teal-300/15 blur-3xl pointer-events-none" />
        <div
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 2px 2px, #D1FAE5 1px, transparent 0)',
            backgroundSize: '32px 32px',
          }}
        />

        {/* DukaanOS Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-[#D1FAE5] shadow-lg">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <span className="font-display text-xl font-extrabold tracking-tight text-white block leading-none">
              DukaanOS
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#D1FAE5]/90 mt-1 block">
              Admin Console
            </span>
          </div>
        </div>

        {/* Center Headline & Orbit Animation */}
        <div className="relative z-10 my-auto max-w-lg mx-auto w-full flex flex-col items-center text-center space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="space-y-2.5"
          >
            <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight text-white">
              Welcome Back, Admin!
            </h2>
            <p className="text-sm xl:text-base text-emerald-50/85 leading-relaxed max-w-md mx-auto">
              Manage your DukaanOS platform from one secure place.
            </p>
          </motion.div>

          <OrbitAnimation variant="admin" surface="dark" className="w-full" />
        </div>

        {/* Minimal Spacer */}
        <div className="relative z-10 text-xs text-[#D1FAE5]/70">
          Role-verified encrypted session
        </div>
      </div>

      {/* RIGHT LOGIN CARD PANEL */}
      <div className="relative flex-1 flex flex-col items-center justify-center p-4 sm:p-8 lg:p-12 bg-gradient-to-br from-emerald-50/50 via-[#F8FAFC] to-teal-50/40 dark:from-slate-950 dark:via-slate-950 dark:to-emerald-950/20 min-h-screen">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
          <LanguageSwitcher variant="compact" />
        </div>
        {/* Compact Mobile Logo + Orbit Animation */}
        <div className="flex lg:hidden flex-col items-center gap-3 mb-5 w-full overflow-hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#059669] to-[#064E3B] text-white flex items-center justify-center shadow-md shadow-emerald-700/20">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight text-[#1E293B] dark:text-white block leading-none">
                DukaanOS
              </span>
              <span className="text-[11px] font-semibold text-[#059669] dark:text-emerald-400">
                Admin Console
              </span>
            </div>
          </div>
          <OrbitAnimation variant="admin" className="w-full" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="w-full max-w-[440px] bg-white dark:bg-slate-900 border border-emerald-100/90 dark:border-slate-800 rounded-3xl p-7 sm:p-9 shadow-[0_18px_50px_-16px_rgba(6,78,59,0.16)]"
        >
          {/* Badge + Heading */}
          <div className="mb-7">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1FAE5] dark:bg-emerald-950/70 text-[#064E3B] dark:text-emerald-300 text-[11px] font-extrabold tracking-wider uppercase mb-4">
              <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
              <span>{t('auth.adminBadge')}</span>
            </div>

            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#1E293B] dark:text-white">
              {t('auth.adminTitle')}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              {t('auth.adminSubtitle')}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 flex items-start gap-2.5 text-rose-700 dark:text-rose-300 text-xs sm:text-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-2xl bg-[#D1FAE5]/60 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2.5 text-[#064E3B] dark:text-emerald-300 text-xs sm:text-sm"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#059669]" />
              <span className="font-semibold">{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-sm font-semibold text-[#1E293B] dark:text-slate-200 mb-1.5"
              >
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  required
                  disabled={isLoading || Boolean(successMsg)}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your admin email"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 pl-10 pr-4 py-3 text-sm text-[#1E293B] dark:text-white placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-semibold text-[#1E293B] dark:text-slate-200 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  disabled={isLoading || Boolean(successMsg)}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 pl-10 pr-11 py-3 text-sm text-[#1E293B] dark:text-white placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#059669] p-1 rounded transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || Boolean(successMsg)}
              className="w-full mt-2 bg-gradient-to-r from-[#059669] to-[#064E3B] hover:from-[#047857] hover:to-[#022C22] disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold py-3.5 px-5 rounded-xl shadow-lg shadow-emerald-700/25 hover:shadow-emerald-700/35 flex items-center justify-center gap-2 text-sm transition-all"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>{t('auth.signInToDashboard')}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-slate-100 dark:border-slate-800 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#059669] dark:hover:text-emerald-400 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('auth.backToWebsite')}</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default FounderLogin;
