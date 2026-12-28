import React, { useState, useEffect } from 'react';
import {
  Save,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Server,
  CreditCard,
  MessageSquare,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  founderApiRequest,
  PlatformSettingsData,
  SmsDashboardData,
  getSmsDashboardData,
  updateSmsProvider,
  sendAdminTestSms,
} from '../../services/founderApi.js';
import { SUPPORT_CONFIG } from '../../config/support.js';
import { useLanguage } from '../../context/LanguageContext.js';

export const FounderSettings: React.FC = () => {
  const { t } = useLanguage();
  const [settings, setSettings] = useState<PlatformSettingsData | null>(null);
  const [platformName, setPlatformName] = useState('DukaanOS');
  const [supportEmail, setSupportEmail] = useState<string>(SUPPORT_CONFIG.email);
  const [supportPhone, setSupportPhone] = useState<string>(SUPPORT_CONFIG.phoneDisplay);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [defaultTrialDays, setDefaultTrialDays] = useState(14);
  const [defaultCommissionRate, setDefaultCommissionRate] = useState(5);
  const [platformFeeFixed, setPlatformFeeFixed] = useState(0);
  const [featuredShopFee, setFeaturedShopFee] = useState(499);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // SMS OTP Gateway Section States
  const [smsData, setSmsData] = useState<SmsDashboardData | null>(null);
  const [smsSaving, setSmsSaving] = useState(false);
  const [testSmsPhone, setTestSmsPhone] = useState('');
  const [testSmsSending, setTestSmsSending] = useState(false);
  const [smsFeedback, setSmsFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [smsLogTab, setSmsLogTab] = useState<'all' | 'failed'>('all');

  const fetchSettings = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [res, smsRes] = await Promise.all([
        founderApiRequest<{ settings: PlatformSettingsData }>('/settings'),
        getSmsDashboardData().catch(() => null),
      ]);
      if (res.settings) {
        setSettings(res.settings);
        setPlatformName(res.settings.platformName || 'DukaanOS');
        setSupportEmail(res.settings.supportEmail || SUPPORT_CONFIG.email);
        setSupportPhone(res.settings.supportPhone || SUPPORT_CONFIG.phoneDisplay);
        setMaintenanceMode(!!res.settings.maintenanceMode);
        setDefaultTrialDays(res.settings.defaultTrialDays || 14);
        setDefaultCommissionRate(res.settings.defaultCommissionRate ?? 5);
        setPlatformFeeFixed(res.settings.platformFeeFixed ?? 0);
        setFeaturedShopFee(res.settings.featuredShopFee ?? 499);
      }
      if (smsRes) {
        setSmsData(smsRes);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch platform settings');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSmsProviderChange = async (provider: 'msg91' | 'twilio') => {
    try {
      setSmsSaving(true);
      setSmsFeedback(null);
      const res = await updateSmsProvider(provider);
      setSmsData(res);
      setSmsFeedback({
        type: 'success',
        text: res.message || `Switched active SMS provider to ${provider.toUpperCase()}.`,
      });
    } catch (err: any) {
      setSmsFeedback({
        type: 'error',
        text: err.message || 'Failed to switch SMS provider',
      });
    } finally {
      setSmsSaving(false);
    }
  };

  const handleSendTestSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (testSmsSending) return;
    setSmsFeedback(null);
    setTestSmsSending(true);
    try {
      const res = await sendAdminTestSms(testSmsPhone.trim());
      setSmsFeedback({ type: 'success', text: res.message });
      const refreshed = await getSmsDashboardData().catch(() => null);
      if (refreshed) setSmsData(refreshed);
    } catch (err: any) {
      setSmsFeedback({ type: 'error', text: err.message || 'Test SMS delivery failed' });
      const refreshed = await getSmsDashboardData().catch(() => null);
      if (refreshed) setSmsData(refreshed);
    } finally {
      setTestSmsSending(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setError(null);
      setSuccessMsg(null);

      const res = await founderApiRequest<{ settings: PlatformSettingsData }>('/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          platformName,
          supportEmail,
          supportPhone,
          maintenanceMode,
          defaultTrialDays: Number(defaultTrialDays),
          defaultCommissionRate: Number(defaultCommissionRate),
          platformFeeFixed: Number(platformFeeFixed),
          featuredShopFee: Number(featuredShopFee),
        }),
      });

      setSettings(res.settings);
      setSuccessMsg('Platform configuration updated and persisted successfully.');
    } catch (err: any) {
      setError(err.message || 'Failed to update platform settings');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse max-w-4xl">
        <div className="h-8 bg-slate-200 rounded-lg w-64" />
        <div className="h-96 bg-white border border-slate-200 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('admin.settingsTitle')}</h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              HQ Global
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Global SaaS controls, default trial durations, contact information, and platform maintenance toggles.
          </p>
        </div>

        <button
          onClick={fetchSettings}
          className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs cursor-pointer transition-colors self-start sm:self-auto"
          title="Refresh Settings"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* General Branding */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Server className="w-4 h-4 text-indigo-600" />
            <span>Platform Identity & Defaults</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Platform Brand Name *</label>
              <input
                type="text"
                required
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                New Shop Default Free Trial Duration (Days) *
              </label>
              <input
                type="number"
                required
                min={0}
                max={365}
                value={defaultTrialDays}
                onChange={(e) => setDefaultTrialDays(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Support & Contact */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Mail className="w-4 h-4 text-emerald-600" />
            <span>Official Platform Support Channels</span>
          </h2>

          <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-emerald-50/70 border border-emerald-200/80 text-xs">
            <a
              href={SUPPORT_CONFIG.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp: {SUPPORT_CONFIG.whatsappDisplayNumber}</span>
            </a>
            <a
              href={SUPPORT_CONFIG.mailtoUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-50 font-semibold transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-emerald-600" />
              <span>{SUPPORT_CONFIG.email}</span>
            </a>
            <a
              href={SUPPORT_CONFIG.telUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-600" />
              <span>{SUPPORT_CONFIG.phoneDisplay}</span>
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Official Support Email *</label>
              <input
                type="email"
                required
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Official Support Helpline Phone *</label>
              <input
                type="text"
                required
                value={supportPhone}
                onChange={(e) => setSupportPhone(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Marketplace Commission Rate (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                step="0.5"
                value={defaultCommissionRate}
                onChange={(e) => setDefaultCommissionRate(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Platform Fixed Fee per Order (₹)</label>
              <input
                type="number"
                min={0}
                max={500}
                value={platformFeeFixed}
                onChange={(e) => setPlatformFeeFixed(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Featured Shop Listing Fee (₹)</label>
              <input
                type="number"
                min={0}
                value={featuredShopFee}
                onChange={(e) => setFeaturedShopFee(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Payment Gateway Status Card */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-violet-600" />
            <span>Payment Infrastructure & Secret Governance</span>
          </h2>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Payment Gateway Integration:</span>
              <span className="font-bold text-amber-700 uppercase tracking-wider text-[11px]">
                {settings?.paymentGatewayConfigured ? 'Gateway Active' : 'Manual Verified Invoices Mode'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Supported Currencies:</span>
              <span className="font-semibold text-slate-900">INR (₹)</span>
            </div>
            <div className="pt-2 text-[11px] text-slate-500 border-t border-slate-200/80">
              <Lock className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
              Gateway secrets are strictly read from server environment variables (<code className="text-indigo-600 font-mono bg-white px-1 py-0.5 rounded border border-slate-200">RAZORPAY_KEY_SECRET</code> / <code className="text-indigo-600 font-mono bg-white px-1 py-0.5 rounded border border-slate-200">STRIPE_SECRET_KEY</code>) and are never exposed via the browser UI.
            </div>
          </div>
        </div>

        {/* Platform Maintenance Mode Toggle */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Platform Maintenance Mode</h2>
              <p className="text-xs text-slate-500 mt-0.5 max-w-xl">
                When enabled, shopkeepers and staff will receive a maintenance notice while founder SuperAdmins retain full access.
              </p>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600" />
            </label>
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            {isSaving ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Platform Settings</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* ============================================================== */}
      {/* SMS OTP INFRASTRUCTURE, TEST SMS & DELIVERY REPORTS            */}
      {/* ============================================================== */}
      {smsData && (
        <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                <span>SMS OTP Gateway & Delivery Monitoring</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select primary SMS OTP provider (MSG91 or Twilio), verify server credentials, send test SMS, and inspect delivery logs.
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider self-start sm:self-auto ${
                smsData.configured
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {smsData.configured
                ? `${smsData.activeProvider.toUpperCase()} Configured & Ready`
                : `${smsData.activeProvider.toUpperCase()} Missing Credentials`}
            </span>
          </div>

          {smsFeedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
                smsFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {smsFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{smsFeedback.text}</span>
            </div>
          )}

          {/* OTP Request & Delivery Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] text-slate-500 font-semibold">Total SMS Sent</span>
              <p className="text-xl font-extrabold text-slate-900 mt-0.5">{smsData.stats.totalSent}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/70">
              <span className="text-[11px] text-indigo-700 font-semibold">24h OTPs Delivered</span>
              <p className="text-xl font-extrabold text-indigo-700 mt-0.5">{smsData.stats.otpSent24h}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200/70">
              <span className="text-[11px] text-rose-700 font-semibold">Failed SMS Attempts</span>
              <p className="text-xl font-extrabold text-rose-700 mt-0.5">{smsData.stats.totalFailed}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
              <span className="text-[11px] text-emerald-700 font-semibold">Active OTP Sessions</span>
              <p className="text-xl font-extrabold text-emerald-700 mt-0.5">{smsData.stats.activeOtpChallenges}</p>
            </div>
          </div>

          {/* Provider Selector & Masked Credential Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div
              className={`p-4 rounded-xl border space-y-2.5 ${
                smsData.activeProvider === 'msg91'
                  ? 'border-indigo-500 bg-indigo-50/30'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 text-sm">MSG91 (Primary)</span>
                  <span className="block text-[11px] text-slate-500">Recommended for Indian DLT OTP SMS</span>
                </div>
                <button
                  type="button"
                  disabled={smsSaving || smsData.activeProvider === 'msg91'}
                  onClick={() => handleSmsProviderChange('msg91')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                    smsData.activeProvider === 'msg91'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white border border-slate-300 text-slate-700 hover:border-indigo-500'
                  }`}
                >
                  {smsData.activeProvider === 'msg91' ? 'Active' : 'Select MSG91'}
                </button>
              </div>
              <div className="space-y-1 text-[11px] text-slate-600 pt-1 border-t border-slate-200/80">
                <div>
                  Auth Key: <code className="font-mono">{smsData.providers.msg91.authKeyMasked || 'Not set'}</code>
                </div>
                <div>
                  Template / Flow ID:{' '}
                  <code className="font-mono">
                    {smsData.providers.msg91.templateIdMasked ||
                      smsData.providers.msg91.flowIdMasked ||
                      'Not set'}
                  </code>
                </div>
                <div>
                  Sender ID: <code className="font-mono">{smsData.providers.msg91.senderId || 'Default'}</code>
                </div>
              </div>
            </div>

            <div
              className={`p-4 rounded-xl border space-y-2.5 ${
                smsData.activeProvider === 'twilio'
                  ? 'border-indigo-500 bg-indigo-50/30'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 text-sm">Twilio (Alternative)</span>
                  <span className="block text-[11px] text-slate-500">Programmable SMS Gateway</span>
                </div>
                <button
                  type="button"
                  disabled={smsSaving || smsData.activeProvider === 'twilio'}
                  onClick={() => handleSmsProviderChange('twilio')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                    smsData.activeProvider === 'twilio'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white border border-slate-300 text-slate-700 hover:border-indigo-500'
                  }`}
                >
                  {smsData.activeProvider === 'twilio' ? 'Active' : 'Select Twilio'}
                </button>
              </div>
              <div className="space-y-1 text-[11px] text-slate-600 pt-1 border-t border-slate-200/80">
                <div>
                  Account SID: <code className="font-mono">{smsData.providers.twilio.accountSidMasked || 'Not set'}</code>
                </div>
                <div>
                  Auth Token:{' '}
                  <code className="font-mono">
                    {smsData.providers.twilio.authTokenConfigured ? 'Configured (Masked)' : 'Not set'}
                  </code>
                </div>
                <div>
                  Phone Number: <code className="font-mono">{smsData.providers.twilio.phoneNumber || 'Not set'}</code>
                </div>
              </div>
            </div>
          </div>

          {!smsData.configured && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600" /> Administrator Setup Required
              </p>
              <p>{smsData.setupInstructions}</p>
              {smsData.missingVariables.length > 0 && (
                <p className="font-mono text-[11px]">Missing: {smsData.missingVariables.join(', ')}</p>
              )}
            </div>
          )}

          {/* Test SMS Form */}
          <form onSubmit={handleSendTestSms} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <label className="block text-xs font-bold text-slate-800">
              Send Live Test SMS (via {smsData.activeProvider.toUpperCase()})
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="tel"
                required
                value={testSmsPhone}
                onChange={(e) => setTestSmsPhone(e.target.value)}
                placeholder="10-digit Indian mobile number (e.g. 9876543210)"
                className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={testSmsSending}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{testSmsSending ? 'Sending...' : 'Send Test SMS'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              API secrets are strictly read from server environment variables and are never shown in full in this console.
            </p>
          </form>

          {/* SMS Delivery Logs & Failed Reports */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSmsLogTab('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    smsLogTab === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Delivery Logs ({smsData.logs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSmsLogTab('failed')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    smsLogTab === 'failed' ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  Failed SMS Reports ({smsData.failedReports.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => getSmsDashboardData().then(setSmsData).catch(() => {})}
                className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Refresh Logs
              </button>
            </div>

            {((smsLogTab === 'all' ? smsData.logs : smsData.failedReports).length === 0) ? (
              <div className="p-6 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                No {smsLogTab === 'failed' ? 'failed SMS reports' : 'SMS delivery logs'} recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-semibold">
                      <th className="py-2 px-3">Time</th>
                      <th className="py-2 px-3">Provider</th>
                      <th className="py-2 px-3">Recipient</th>
                      <th className="py-2 px-3">Purpose</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Ref / Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(smsLogTab === 'all' ? smsData.logs : smsData.failedReports).map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 text-slate-500 whitespace-nowrap font-mono text-[11px]">
                          {new Date(log.createdAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 px-3 font-bold uppercase text-[11px]">{log.provider}</td>
                        <td className="py-2 px-3 font-mono">{log.maskedPhone}</td>
                        <td className="py-2 px-3 text-[11px]">{log.purpose.replace('_', ' ')}</td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              log.status === 'SENT'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-600 max-w-xs truncate">
                          {log.status === 'SENT' ? log.providerMessageId || 'Accepted' : log.errorMessage || 'Failed'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
export default FounderSettings;
