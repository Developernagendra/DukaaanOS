import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2, Store, MapPin, FileText, ArrowRight, ArrowLeft, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';

export const Onboarding: React.FC = () => {
  const { user, activeShop, isLoading, refreshUser } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [legalName, setLegalName] = useState(activeShop?.legalName || '');
  const [address, setAddress] = useState(activeShop?.address || '');
  const [gstNumber, setGstNumber] = useState(activeShop?.gstNumber || '');
  const [invoicePrefix, setInvoicePrefix] = useState(activeShop?.invoicePrefix || 'INV-');
  const [lowStockAlert, setLowStockAlert] = useState<number>(5);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSaveSettings = async () => {
    if (!activeShop) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await apiRequest(`/shops/${activeShop.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          legalName: legalName || null,
          address: address || null,
          gstNumber: gstNumber || null,
          invoicePrefix,
          lowStockAlertDefault: Number(lowStockAlert),
          language,
        }),
      });
      await refreshUser();
      setStep(3);
    } catch (err: any) {
      setError(err.message || 'Failed to update shop settings. Please check your inputs and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-xl mx-auto w-full">
        {/* Step Indicator */}
        <div className="flex items-center justify-between mb-8 px-2">
          <div className="flex items-center space-x-2">
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                step >= 1 ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-200 text-slate-500'
              }`}
            >
              1
            </span>
            <span className={`text-xs font-semibold ${step >= 1 ? 'text-slate-900' : 'text-slate-400'}`}>
              {t('step1')}
            </span>
          </div>
          <div className={`flex-1 h-0.5 mx-3 ${step >= 2 ? 'bg-indigo-600' : 'bg-slate-200'}`} />
          <div className="flex items-center space-x-2">
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                step >= 2 ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-200 text-slate-500'
              }`}
            >
              2
            </span>
            <span className={`text-xs font-semibold ${step >= 2 ? 'text-slate-900' : 'text-slate-400'}`}>
              {t('step2')}
            </span>
          </div>
          <div className={`flex-1 h-0.5 mx-3 ${step >= 3 ? 'bg-indigo-600' : 'bg-slate-200'}`} />
          <div className="flex items-center space-x-2">
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                step >= 3 ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-200 text-slate-500'
              }`}
            >
              3
            </span>
            <span className={`text-xs font-semibold ${step >= 3 ? 'text-slate-900' : 'text-slate-400'}`}>
              {t('step3')}
            </span>
          </div>
        </div>

        {/* Form Card */}
        <div className="bg-white border border-slate-200/80 p-8 rounded-2xl shadow-sm">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900">{t('onboardingTitle')}</h2>
            <p className="text-xs text-slate-500 mt-1">{t('onboardingSubtitle')}</p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('shopName')}
                </label>
                <input
                  type="text"
                  disabled
                  value={activeShop?.name || ''}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-500 cursor-not-allowed font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('legalName')}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="e.g. Sharma Kirana Store Proprietary Firm"
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <Store className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('shopAddress')}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="e.g. Shop No. 12, Main Bazaar, Near Old Bus Stand"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <MapPin className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold px-5 py-2.5 rounded-xl flex items-center space-x-2 transition-all shadow-sm"
                >
                  <span>{t('next')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('gstOptional')}
                </label>
                <input
                  type="text"
                  placeholder="e.g. 08AAAAA0000A1Z5"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('invoicePrefix')}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={invoicePrefix}
                      onChange={(e) => setInvoicePrefix(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <FileText className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Low Stock Alert (Qty)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={lowStockAlert}
                    onChange={(e) => setLowStockAlert(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('preferredLanguage')}
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                >
                  <option value="hi">हिंदी (Hindi)</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div className="pt-4 flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-slate-600 hover:text-slate-900 text-sm font-semibold px-4 py-2.5 rounded-xl flex items-center space-x-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t('back')}</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSaveSettings}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl flex items-center space-x-2 transition-all shadow-sm"
                >
                  <span>{isSubmitting ? t('loading') : t('save')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {activeShop?.name} सेटअप पूरा हो गया!
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                आपकी दुकान का डिजिटल खाता और बिलिंग सिस्टम अब तैयार है। आप तुरंत सामान जोड़ना और बिल बनाना शुरू कर सकते हैं।
              </p>
              <div className="pt-4">
                <button
                  onClick={() => navigate('/')}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-6 py-2.5 rounded-xl shadow-sm transition-all inline-flex items-center space-x-2"
                >
                  <span>{t('finishSetup')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
