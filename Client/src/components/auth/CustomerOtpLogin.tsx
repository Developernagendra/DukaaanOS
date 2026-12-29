import React, { useEffect, useRef, useState } from 'react';
import {
  Phone,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Loader2,
  RotateCcw,
  CheckCircle2,
  User,
} from 'lucide-react';
import { useAuth, User as AuthUser } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useToast } from '../../context/ToastContext.js';
import { apiRequest } from '../../services/api.js';

declare global {
  interface Window {
    initSendOTP?: (config: {
      widgetId: string;
      tokenAuth: string;
      identifier?: string;
      exposeMethods?: boolean;
      captchaRenderId?: string;
      success?: (data: any) => void;
      failure?: (error: any) => void;
    }) => void;
    sendOtp?: (
      identifier: string,
      success?: (data: any) => void,
      failure?: (error: any) => void
    ) => void;
    verifyOtp?: (
      otp: string | number,
      success?: (data: any) => void,
      failure?: (error: any) => void
    ) => void;
    retryOtp?: (
      channel: string | null,
      success?: (data: any) => void,
      failure?: (error: any) => void
    ) => void;
    isCaptchaVerified?: () => boolean;
  }
}

const MSG91_SDK_URL = 'https://verify.msg91.com/otp-provider.js';
const MSG91_SCRIPT_ID = 'msg91-otp-provider-script';
const CAPTCHA_CONTAINER_ID = 'msg91-captcha-container';
const RESEND_COOLDOWN_SECONDS = 30;

let sdkLoadPromise: Promise<void> | null = null;
let initializedContainerEl: HTMLElement | null = null;
let initializedWidgetKey: string | null = null;
let globalSuccessHandler: ((data: any) => void) | null = null;
let globalFailureHandler: ((err: any) => void) | null = null;

function loadMsg91Script(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Window unavailable'));
  if (typeof window.initSendOTP === 'function') return Promise.resolve();
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(MSG91_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          sdkLoadPromise = null;
          reject(new Error('MSG91 SDK failed to load'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.id = MSG91_SCRIPT_ID;
    script.src = MSG91_SDK_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      sdkLoadPromise = null;
      reject(new Error('MSG91 SDK failed to load'));
    };
    document.head.appendChild(script);
  });

  return sdkLoadPromise;
}

async function ensureMsg91Initialized(widgetId: string, tokenAuth: string): Promise<void> {
  await loadMsg91Script();
  const containerEl = document.getElementById(CAPTCHA_CONTAINER_ID);
  const key = `${widgetId}:${tokenAuth}`;
  if (
    initializedWidgetKey === key &&
    initializedContainerEl === containerEl &&
    typeof window.sendOtp === 'function'
  ) {
    return;
  }
  if (typeof window.initSendOTP !== 'function') {
    throw new Error('MSG91 initSendOTP unavailable');
  }

  // Clear previous captcha contents only when mounting onto a fresh container node
  if (containerEl && initializedContainerEl !== containerEl) {
    containerEl.replaceChildren();
  }

  await new Promise<void>((resolve, reject) => {
    try {
      window.initSendOTP!({
        widgetId,
        tokenAuth,
        identifier: '',
        exposeMethods: true,
        captchaRenderId: CAPTCHA_CONTAINER_ID,
        success: (data: any) => globalSuccessHandler?.(data),
        failure: (err: any) => globalFailureHandler?.(err),
      });
      initializedWidgetKey = key;
      initializedContainerEl = containerEl;

      // Poll briefly for exposed window methods after initSendOTP bootstraps
      let tries = 0;
      const check = () => {
        if (typeof window.sendOtp === 'function' && typeof window.verifyOtp === 'function') {
          resolve();
          return;
        }
        tries += 1;
        if (tries >= 40) {
          reject(new Error('MSG91 methods not exposed'));
          return;
        }
        window.setTimeout(check, 100);
      };
      check();
    } catch (e) {
      reject(e);
    }
  });
}

function normalizeIndianPhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+91')) return cleaned.slice(3);
  if (cleaned.startsWith('91') && cleaned.length === 12) return cleaned.slice(2);
  if (cleaned.startsWith('0') && cleaned.length === 11) return cleaned.slice(1);
  return cleaned.replace(/\D/g, '').slice(0, 10);
}

function extractMsg91AccessToken(data: any): string {
  if (typeof data === 'string' && data.trim().length >= 10) return data.trim();
  if (data && typeof data === 'object') {
    if (typeof data.message === 'string' && data.message.trim().length >= 10) {
      return data.message.trim();
    }
    if (typeof data['access-token'] === 'string' && data['access-token'].trim().length >= 10) {
      return data['access-token'].trim();
    }
    if (typeof data.accessToken === 'string' && data.accessToken.trim().length >= 10) {
      return data.accessToken.trim();
    }
  }
  return '';
}

function getMsg91ErrorText(err: any, fallback: string): string {
  if (typeof err === 'string' && err.trim()) return err.trim();
  if (err && typeof err === 'object') {
    const candidate = err.message || err.error || err.reason;
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return fallback;
}

interface CustomerOtpLoginProps {
  onSuccess: () => void;
}

interface Msg91VerifyResponse {
  authenticated: boolean;
  isNewCustomer: boolean;
  needsProfileName?: boolean;
  token: string;
  user: AuthUser;
  shops?: any[];
}

export const CustomerOtpLogin: React.FC<CustomerOtpLoginProps> = ({ onSuccess }) => {
  const { setAuthSession, refreshUser } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const widgetId = String(import.meta.env.VITE_MSG91_WIDGET_ID || '').trim();
  const widgetToken = String(import.meta.env.VITE_MSG91_WIDGET_TOKEN || '').trim();
  const configReady = Boolean(widgetId && widgetToken);

  const [step, setStep] = useState<'phone' | 'otp' | 'name'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [widgetInitializing, setWidgetInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const verifyingAccessTokenRef = useRef(false);

  // Pre-initialize MSG91 widget once the captcha container is mounted in the DOM
  // so any required reCAPTCHA/Turnstile challenge renders cleanly for the user.
  useEffect(() => {
    if (!configReady || step !== 'phone') return;
    let cancelled = false;
    setWidgetInitializing(true);
    ensureMsg91Initialized(widgetId, widgetToken)
      .catch(() => {
        if (!cancelled) setError(t('customer.otpAuth.sdkLoadError'));
      })
      .finally(() => {
        if (!cancelled) setWidgetInitializing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [configReady, widgetId, widgetToken, step]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const completeBackendVerification = async (accessToken: string) => {
    if (verifyingAccessTokenRef.current) return;
    verifyingAccessTokenRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<Msg91VerifyResponse>('/customer-auth/msg91/verify', {
        method: 'POST',
        body: JSON.stringify({ accessToken }),
      });

      if (!res?.authenticated || !res?.token || !res?.user) {
        throw new Error(t('customer.otpAuth.verifyBackendError'));
      }

      setAuthSession({ user: res.user, token: res.token, shops: res.shops || [] });

      if (res.isNewCustomer && res.needsProfileName) {
        setInfoMsg(null);
        setStep('name');
        return;
      }

      showToast(t('customer.otpAuth.loginSuccess'), 'success');
      onSuccess();
    } catch (err: any) {
      setError(err?.message || t('customer.otpAuth.verifyBackendError'));
    } finally {
      setLoading(false);
      verifyingAccessTokenRef.current = false;
    }
  };

  // Wire widget global callbacks safely without leaking stale closures
  useEffect(() => {
    globalSuccessHandler = (data: any) => {
      const token = extractMsg91AccessToken(data);
      if (token && step === 'otp') {
        completeBackendVerification(token);
      }
    };
    globalFailureHandler = (err: any) => {
      if (step === 'otp') {
        setLoading(false);
        setError(getMsg91ErrorText(err, t('customer.otpAuth.incorrectOrExpiredOtp')));
      }
    };
    return () => {
      globalSuccessHandler = null;
      globalFailureHandler = null;
    };
  });

  const handleGetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || widgetInitializing) return;
    setError(null);
    setInfoMsg(null);

    if (!configReady) {
      setError(t('customer.otpAuth.missingConfig'));
      return;
    }

    const normalized = normalizeIndianPhone(phone);
    if (!/^[6-9]\d{9}$/.test(normalized)) {
      setError(t('customer.otpAuth.invalidPhone'));
      return;
    }

    setWidgetInitializing(true);
    try {
      await ensureMsg91Initialized(widgetId, widgetToken);
    } catch {
      setError(t('customer.otpAuth.sdkLoadError'));
      setWidgetInitializing(false);
      return;
    }
    setWidgetInitializing(false);

    // If MSG91 mounted a visible CAPTCHA inside captchaRenderId, ask the user to finish it first
    const captchaEl = document.getElementById(CAPTCHA_CONTAINER_ID);
    const hasRenderedCaptcha = Boolean(captchaEl && captchaEl.childElementCount > 0);
    if (
      hasRenderedCaptcha &&
      typeof window.isCaptchaVerified === 'function' &&
      !window.isCaptchaVerified()
    ) {
      setError(t('customer.otpAuth.captchaRequired'));
      return;
    }

    setLoading(true);
    try {
      await new Promise<void>((resolve, reject) => {
        window.sendOtp!(
          `91${normalized}`,
          () => resolve(),
          (err) => reject(err)
        );
      });
      setStep('otp');
      setOtp('');
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMsg(t('customer.otpAuth.otpSentSuccess', { phone: normalized }));
    } catch (err: any) {
      const rawErr = getMsg91ErrorText(err, t('customer.otpAuth.otpDeliveryFailed'));
      if (rawErr.toLowerCase().includes('captcha')) {
        setError(t('customer.otpAuth.captchaRequired'));
      } else {
        setError(rawErr);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setInfoMsg(null);

    const cleanedOtp = otp.trim().replace(/\D/g, '');
    if (!/^\d{4,6}$/.test(cleanedOtp)) {
      setError(t('customer.otpAuth.invalidOtp'));
      return;
    }

    if (typeof window.verifyOtp !== 'function') {
      setError(t('customer.otpAuth.sdkLoadError'));
      return;
    }

    setLoading(true);
    try {
      const accessToken = await new Promise<string>((resolve, reject) => {
        window.verifyOtp!(
          cleanedOtp,
          (data: any) => {
            const token = extractMsg91AccessToken(data);
            if (!token) {
              reject(new Error(t('customer.otpAuth.verifyBackendError')));
              return;
            }
            resolve(token);
          },
          (err: any) => reject(err)
        );
      });
      await completeBackendVerification(accessToken);
    } catch (err: any) {
      setLoading(false);
      setError(getMsg91ErrorText(err, t('customer.otpAuth.incorrectOrExpiredOtp')));
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending || loading) return;
    setError(null);
    setInfoMsg(null);

    if (typeof window.retryOtp !== 'function') {
      setError(t('customer.otpAuth.sdkLoadError'));
      return;
    }

    const normalized = normalizeIndianPhone(phone);
    setResending(true);
    try {
      await new Promise<void>((resolve, reject) => {
        window.retryOtp!(
          null,
          () => resolve(),
          (err: any) => reject(err)
        );
      });
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMsg(t('customer.otpAuth.otpResentSuccess', { phone: normalized }));
    } catch (err: any) {
      setError(getMsg91ErrorText(err, t('customer.otpAuth.otpDeliveryFailed')));
    } finally {
      setResending(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setError(t('customer.otpAuth.nameTooShort'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await apiRequest('/marketplace/account', {
        method: 'PATCH',
        body: JSON.stringify({ name: trimmed }),
      });
      await refreshUser();
      showToast(t('customer.otpAuth.loginSuccess'), 'success');
      onSuccess();
    } catch (err: any) {
      setError(err?.message || t('customer.otpAuth.verifyBackendError'));
    } finally {
      setLoading(false);
    }
  };

  const normalizedDisplay = normalizeIndianPhone(phone);

  if (step === 'name') {
    return (
      <form onSubmit={handleSaveName} noValidate className="space-y-4">
        <div className="text-center space-y-1">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto mb-2">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {t('customer.otpAuth.completeProfileTitle')}
          </h2>
          <p className="text-xs text-slate-500">{t('customer.otpAuth.completeProfileSubtitle')}</p>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label htmlFor="otp-customer-name" className="block text-sm font-bold text-[#1F2937] dark:text-slate-200 mb-1.5">
            {t('customer.otpAuth.fullNameLabel')}
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="otp-customer-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t('customer.otpAuth.fullNamePlaceholder')}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-4 py-3.5 text-sm text-[#1F2937] dark:text-white focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#047857] hover:bg-[#065F46] disabled:opacity-60 text-white font-bold py-3.5 px-5 rounded-xl shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 text-sm"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t('customer.otpAuth.savingProfile')}</span>
            </>
          ) : (
            <>
              <span>{t('customer.otpAuth.saveAndContinue')}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            showToast(t('customer.otpAuth.loginSuccess'), 'success');
            onSuccess();
          }}
          className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
        >
          {t('customer.otpAuth.skipForNow')}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      {!configReady && (
        <div role="alert" className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-medium flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{t('customer.otpAuth.missingConfig')}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {infoMsg && (
        <div role="status" className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
          <span>{infoMsg}</span>
        </div>
      )}

      {step === 'phone' ? (
        <form onSubmit={handleGetOtp} noValidate className="space-y-4">
          <div>
            <label htmlFor="customer-otp-phone" className="block text-sm font-bold text-[#1F2937] dark:text-slate-200 mb-1.5">
              {t('customer.otpAuth.mobileLabel')}
            </label>
            <div className="flex items-stretch rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus-within:border-[#047857] focus-within:ring-2 focus-within:ring-[#047857]/20">
              <span className="inline-flex items-center px-3.5 bg-[#D1FAE5]/70 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-sm font-bold text-[#047857] dark:text-emerald-300">
                +91
              </span>
              <input
                id="customer-otp-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={14}
                placeholder={t('customer.otpAuth.mobilePlaceholder')}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (error) setError(null);
                }}
                disabled={loading || widgetInitializing}
                className="w-full px-3.5 py-3.5 text-base sm:text-sm bg-transparent text-[#1F2937] dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <div className="pr-3 flex items-center text-slate-400 pointer-events-none">
                <Phone className="w-4 h-4" />
              </div>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">{t('customer.otpAuth.mobileHelper')}</p>
          </div>

          {/* Official MSG91 CAPTCHA mount point (required when widget Captcha protection is enabled) */}
          <div className="flex justify-center overflow-x-auto empty:hidden">
            <div id={CAPTCHA_CONTAINER_ID} />
          </div>

          <button
            type="submit"
            disabled={loading || widgetInitializing || !configReady}
            className="w-full bg-[#047857] hover:bg-[#065F46] disabled:opacity-60 text-white font-bold py-3.5 px-5 rounded-xl shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 text-sm transition-colors"
          >
            {widgetInitializing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('customer.otpAuth.loadingWidget')}</span>
              </>
            ) : loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('customer.otpAuth.sendingOtp')}</span>
              </>
            ) : (
              <>
                <span>{t('customer.otpAuth.getOtp')}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {t('customer.otpAuth.otpSentTo', { phone: normalizedDisplay })}
            </span>
            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setOtp('');
                setError(null);
                setInfoMsg(null);
              }}
              className="font-bold text-[#047857] dark:text-emerald-400 hover:underline shrink-0"
            >
              {t('customer.otpAuth.changeNumber')}
            </button>
          </div>

          <div>
            <label htmlFor="customer-otp-code" className="block text-sm font-bold text-[#1F2937] dark:text-slate-200 mb-1.5">
              {t('customer.otpAuth.otpLabel')}
            </label>
            <input
              id="customer-otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (error) setError(null);
              }}
              placeholder={t('customer.otpAuth.otpPlaceholder')}
              disabled={loading}
              className="w-full px-4 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center text-lg font-mono font-extrabold tracking-[0.4em] text-[#1F2937] dark:text-white placeholder:text-sm placeholder:tracking-normal placeholder:font-sans placeholder:font-normal focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#047857] hover:bg-[#065F46] disabled:opacity-60 text-white font-bold py-3.5 px-5 rounded-xl shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 text-sm transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t('customer.otpAuth.verifying')}</span>
              </>
            ) : (
              <>
                <span>{t('customer.otpAuth.verifyAndContinue')}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              disabled={cooldown > 0 || resending || loading}
              onClick={handleResendOtp}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857] dark:text-emerald-400 disabled:text-slate-400 hover:underline disabled:no-underline"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
              <span>
                {resending
                  ? t('customer.otpAuth.resending')
                  : cooldown > 0
                  ? t('customer.otpAuth.resendIn', { seconds: cooldown })
                  : t('customer.otpAuth.resendOtp')}
              </span>
            </button>
          </div>
        </form>
      )}

      <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300">
        <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
        <span>{t('customer.otpAuth.privacyNote')}</span>
      </div>
    </div>
  );
};
