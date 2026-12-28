import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  KeyRound,
  Users,
  ShieldCheck,
  Mail,
  Phone,
  MessageSquare,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';
import { SUPPORT_CONFIG, buildSupportMailtoUrl, buildSupportWhatsAppUrl } from '../config/support.js';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialIdentifier?: string;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({
  isOpen,
  onClose,
  initialIdentifier = '',
}) => {
  const { t, language } = useLanguage();
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [step, setStep] = useState<'request' | 'reset' | 'success'>('request');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync initial identifier when modal opens
  useEffect(() => {
    if (isOpen) {
      setIdentifier(initialIdentifier);
      setStep('request');
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      setInfoMessage(null);
      setError(null);
    }
  }, [isOpen, initialIdentifier]);

  // Handle ESC key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setError(
        language === 'hi'
          ? 'कृपया अपना रजिस्टर्ड मोबाइल नंबर या ईमेल दर्ज करें'
          : 'Please enter your registered phone number or email address'
      );
      return;
    }

    const isPhone = /^[6-9]\d{9}$/.test(trimmed);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);

    if (!isPhone && !isEmail) {
      setError(
        language === 'hi'
          ? 'कृपया वैध 10 अंकों का भारतीय मोबाइल नंबर या ईमेल दर्ज करें'
          : 'Please enter a valid 10-digit Indian mobile number or email'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiRequest<{ message?: string; devResetToken?: string }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ identifier: trimmed }),
        }
      );
      setInfoMessage(res?.message || null);
      if (res?.devResetToken) {
        setResetToken(res.devResetToken);
      }
      setStep('reset');
    } catch (err: any) {
      setError(
        err.message ||
          (language === 'hi'
            ? 'पासवर्ड रीसेट अनुरोध भेजने में विफल। कृपया पुनः प्रयास करें।'
            : 'Failed to submit password reset request. Please try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedToken = resetToken.trim();
    if (!trimmedToken || trimmedToken.length < 32) {
      setError(
        language === 'hi'
          ? 'कृपया वैध पासवर्ड रीसेट टोकन दर्ज करें'
          : 'Please enter a valid password reset token'
      );
      return;
    }

    if (newPassword.length < 6) {
      setError(
        language === 'hi'
          ? 'नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए'
          : 'New password must be at least 6 characters'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(
        language === 'hi'
          ? 'दोनों पासवर्ड मेल नहीं खाते'
          : 'Passwords do not match'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest<{ message?: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          token: trimmedToken,
          newPassword,
        }),
      });
      setStep('success');
    } catch (err: any) {
      setError(
        err.message ||
          (language === 'hi'
            ? 'पासवर्ड रीसेट करने में विफल। टोकन अमान्य या समाप्त हो सकता है।'
            : 'Failed to reset password. The token may be invalid or expired.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0E1224]/75 backdrop-blur-sm"
          />

          {/* Modal Dialog Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#E8EAF2] overflow-hidden z-10"
          >
            {/* Top Accent Bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#10B981]" />

            <div className="p-6 sm:p-7">
              {/* Close Button */}
              <button
                type="button"
                onClick={onClose}
                className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-[#047857]/40"
                aria-label={t('closeBtn')}
              >
                <X className="w-5 h-5" />
              </button>

              {/* Modal Header */}
              <div className="flex items-center space-x-3 mb-5">
                <div className="w-11 h-11 rounded-2xl bg-[#D1FAE5] text-[#047857] flex items-center justify-center flex-shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="modal-title" className="text-lg font-bold text-[#1F2937]">
                    {t('forgotPasswordModalTitle')}
                  </h3>
                  <p className="text-xs text-[#747B91]">
                    {language === 'hi'
                      ? 'दुकानदार या स्टाफ अकाउंट पासवर्ड रिकवरी निर्देश'
                      : 'Merchant & staff access recovery instructions'}
                  </p>
                </div>
              </div>

              {step === 'request' ? (
                <>
                  {/* Two Account Recovery Paths */}
                  <div className="space-y-3 mb-6">
                    {/* Path 1: Staff Members */}
                    <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-[#047857] shadow-2xs mt-0.5">
                        <Users className="w-4 h-4" />
                      </div>
                      <div className="text-xs">
                        <span className="font-semibold text-[#1F2937] block mb-0.5">
                          {language === 'hi' ? '1. स्टाफ या कैशियर हैं?' : '1. Are you a Staff / Cashier?'}
                        </span>
                        <p className="text-slate-600 leading-relaxed">
                          {t('forgotPasswordStaffInfo')}
                        </p>
                      </div>
                    </div>

                    {/* Path 2: Shop Owner */}
                    <div className="p-3.5 rounded-2xl bg-[#D1FAE5]/40 border border-emerald-200 flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-xl bg-white border border-emerald-200 flex items-center justify-center flex-shrink-0 text-[#047857] shadow-2xs mt-0.5">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div className="text-xs">
                        <span className="font-semibold text-[#1F2937] block mb-0.5">
                          {language === 'hi' ? '2. दुकान मालिक (Shop Owner) हैं?' : '2. Are you the Shop Owner?'}
                        </span>
                        <p className="text-slate-600 leading-relaxed">
                          {t('forgotPasswordOwnerInfo')}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Quick Reset Request Form */}
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label
                        htmlFor="recovery-identifier"
                        className="block text-xs font-semibold text-[#1F2937] mb-1.5"
                      >
                        {language === 'hi'
                          ? 'रजिस्टर्ड मोबाइल नंबर या ईमेल'
                          : 'Registered Mobile Number or Email'}
                      </label>
                      <input
                        id="recovery-identifier"
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="e.g. 9876543210 or owner@dukaan.com"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-[#1F2937] placeholder:text-slate-400 focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20 transition-all"
                      />
                      {error && (
                        <p className="mt-1.5 text-xs text-rose-600 flex items-center space-x-1">
                          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>{error}</span>
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] active:bg-[#064E3B] text-white text-xs font-semibold shadow-sm transition-all flex items-center justify-center space-x-2 focus:outline-none focus:ring-2 focus:ring-[#047857]/40 disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <span>{language === 'hi' ? 'अनुरोध भेजा जा रहा है...' : 'Sending request...'}</span>
                      ) : (
                        <>
                          <span>{language === 'hi' ? 'पासवर्ड रीसेट टोकन प्राप्त करें' : 'Request Password Reset'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </form>
                </>
              ) : step === 'reset' ? (
                <form onSubmit={handleResetSubmit} className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-[#D1FAE5]/40 border border-emerald-200 text-xs text-[#1F2937] leading-relaxed">
                    {infoMessage ||
                      (language === 'hi'
                        ? `यदि "${identifier}" रजिस्टर्ड है, तो रीसेट टोकन जनरेट हो गया है। नया पासवर्ड सेट करने के लिए नीचे टोकन और पासवर्ड दर्ज करें।`
                        : `If "${identifier}" is registered, reset instructions were generated. Enter the reset token and your new password below.`)}
                  </div>

                  <div>
                    <label
                      htmlFor="reset-token-input"
                      className="block text-xs font-semibold text-[#1F2937] mb-1.5"
                    >
                      {language === 'hi' ? 'रीसेट टोकन' : 'Reset Token'}
                    </label>
                    <input
                      id="reset-token-input"
                      type="text"
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste 64-character reset token"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#1F2937] placeholder:text-slate-400 focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="new-password-input"
                        className="block text-xs font-semibold text-[#1F2937] mb-1.5"
                      >
                        {language === 'hi' ? 'नया पासवर्ड' : 'New Password'}
                      </label>
                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="new-password-input"
                          type="password"
                          required
                          minLength={6}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 6 chars"
                          className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-sm text-[#1F2937] focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="confirm-password-input"
                        className="block text-xs font-semibold text-[#1F2937] mb-1.5"
                      >
                        {language === 'hi' ? 'पासवर्ड की पुष्टि करें' : 'Confirm Password'}
                      </label>
                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="confirm-password-input"
                          type="password"
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Confirm password"
                          className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-sm text-[#1F2937] focus:outline-none focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                        />
                      </div>
                    </div>
                  </div>

                  {error && (
                    <p className="text-xs text-rose-600 flex items-center space-x-1">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{error}</span>
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('request');
                        setError(null);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                    >
                      {language === 'hi' ? 'वापस' : 'Back'}
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold shadow-sm transition-all flex items-center justify-center space-x-2 disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <span>{language === 'hi' ? 'पासवर्ड बदला जा रहा है...' : 'Resetting password...'}</span>
                      ) : (
                        <>
                          <span>{language === 'hi' ? 'पासवर्ड अपडेट करें' : 'Reset Password'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                /* Success State */
                <div className="py-4 text-center">
                  <div className="w-14 h-14 rounded-full bg-[#16A879]/15 text-[#16A879] flex items-center justify-center mx-auto mb-3">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h4 className="text-base font-bold text-[#151B35] mb-1">
                    {language === 'hi' ? 'पासवर्ड सफलतापूर्वक बदल गया' : 'Password Reset Successful'}
                  </h4>
                  <p className="text-xs text-[#64748B] max-w-sm mx-auto leading-relaxed mb-5">
                    {language === 'hi'
                      ? 'अब आप अपने नए पासवर्ड से लॉगिन कर सकते हैं।'
                      : 'Your password has been updated and previous sessions invalidated. You can now sign in with your new password.'}
                  </p>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-all"
                  >
                    {language === 'hi' ? 'लॉगिन स्क्रीन पर वापस जाएं' : 'Back to Login Screen'}
                  </button>
                </div>
              )}

              {/* Direct Support Channels */}
              <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <a
                  href={buildSupportMailtoUrl('DukaanOS Password Reset Assistance')}
                  aria-label={`Email DukaanOS Support at ${SUPPORT_CONFIG.email}`}
                  className="inline-flex items-center space-x-1.5 hover:text-[#047857] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#047857]" />
                  <span>{SUPPORT_CONFIG.email}</span>
                </a>

                <a
                  href={buildSupportWhatsAppUrl('Hello DukaanOS Support, I need help logging into my account.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Chat with DukaanOS Support on WhatsApp at ${SUPPORT_CONFIG.whatsappDisplayNumber}`}
                  className="inline-flex items-center space-x-1.5 text-[#128C7E] hover:text-[#25D366] font-semibold transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>WhatsApp Support</span>
                </a>

                <a
                  href={SUPPORT_CONFIG.telUrl}
                  aria-label={`Call DukaanOS Support at ${SUPPORT_CONFIG.phoneDisplay}`}
                  className="inline-flex items-center space-x-1.5 hover:text-[#047857] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-[#047857]" />
                  <span>{SUPPORT_CONFIG.whatsappDisplayNumber}</span>
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
