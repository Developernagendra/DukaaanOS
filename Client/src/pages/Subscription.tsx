import React, { useEffect, useState } from 'react';
import {
  Crown,
  CheckCircle2,
  Calendar,
  RefreshCw,
  AlertCircle,
  MessageCircle,
  Mail,
  Package,
  Users,
  Receipt,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { SUPPORT_CONFIG } from '../config/support.js';
import { Badge, Button, Card } from '../components/ui/index.js';
import { formatCurrency } from '../utils/format.js';

interface SubscriptionOverview {
  subscription: {
    id: string;
    planCode: string;
    planName: string;
    status: string;
    billingCycle: string;
    startsAt: string;
    expiresAt: string | null;
    amount: number;
    features: string[];
    limits: Record<string, any> | null;
  } | null;
  usage: {
    productsCount: number;
    activeStaffCount: number;
    monthlySalesCount: number;
  };
  plans: Array<{
    id: string;
    code: string;
    name: string;
    description: string | null;
    monthlyPrice: number;
    annualPrice: number;
    features: string[];
    limits: Record<string, any> | null;
  }>;
  payments: Array<{
    id: string;
    invoiceNumber: string | null;
    amount: number;
    currency: string;
    status: string;
    paymentMethod: string | null;
    billingCycle: string | null;
    createdAt: string;
  }>;
  onlineBillingConfigured: boolean;
}

export const Subscription: React.FC = () => {
  const { activeShop } = useAuth();
  const { language } = useLanguage();
  const isHi = language === 'hi';

  const [data, setData] = useState<SubscriptionOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSubscription = async () => {
    if (!activeShop?.id) return;
    try {
      setLoading(true);
      setError(null);
      const res = await apiRequest<SubscriptionOverview>(`/shops/${activeShop.id}/subscription`);
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load subscription details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubscription();
  }, [activeShop?.id]);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Crown className="w-6 h-6 text-[#059669]" />
            <span>{isHi ? 'सब्सक्रिप्शन और बिलिंग' : 'Subscription & Billing'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isHi
              ? 'आपकी दुकान का वर्तमान प्लान, उपयोग सीमा और बिलिंग इतिहास'
              : 'Your actual DukaanOS plan, live usage counts, and platform billing history'}
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={loadSubscription}>
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{isHi ? 'रिफ्रेश' : 'Refresh'}</span>
        </Button>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          {/* Current Plan Card */}
          <Card className="p-5 sm:p-6 bg-gradient-to-br from-[#064E3B] to-[#0F766E] text-white border-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                    Current Plan
                  </span>
                  <Badge variant="success" size="sm">
                    {data.subscription?.status || 'FREE_TRIAL'}
                  </Badge>
                </div>
                <h2 className="text-2xl font-extrabold mt-1">
                  {data.subscription?.planName || 'Free Trial / Starter'}
                </h2>
                <div className="text-xs text-emerald-100 mt-1 flex flex-wrap gap-3">
                  {data.subscription?.billingCycle && (
                    <span>Cycle: {data.subscription.billingCycle}</span>
                  )}
                  {data.subscription?.expiresAt && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Expires: {new Date(data.subscription.expiresAt).toLocaleDateString('en-IN')}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={SUPPORT_CONFIG.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#064E3B] hover:bg-emerald-50 text-xs font-extrabold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{isHi ? 'अपग्रेड / नवीनीकरण सहायता' : 'Upgrade / Renew Support'}</span>
                </a>
                <a
                  href={`mailto:${SUPPORT_CONFIG.email}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 border border-white/25 text-white hover:bg-white/25 text-xs font-bold transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  <span>Email</span>
                </a>
              </div>
            </div>
          </Card>

          {/* Live Usage Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-bold uppercase">Active Products</span>
                <Package className="w-4 h-4 text-[#059669]" />
              </div>
              <p className="text-2xl font-mono font-extrabold text-slate-900 mt-1">
                {data.usage.productsCount}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-bold uppercase">Active Staff</span>
                <Users className="w-4 h-4 text-[#0F766E]" />
              </div>
              <p className="text-2xl font-mono font-extrabold text-slate-900 mt-1">
                {data.usage.activeStaffCount}
              </p>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-bold uppercase">Bills This Month</span>
                <Receipt className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="text-2xl font-mono font-extrabold text-slate-900 mt-1">
                {data.usage.monthlySalesCount}
              </p>
            </Card>
          </div>

          {!data.onlineBillingConfigured && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
              {isHi
                ? 'स्वचालित ऑनलाइन पेमेंट गेटवे अभी कॉन्फ़िगर नहीं है। प्लान अपग्रेड, नवीनीकरण या रद्दीकरण के लिए ऊपर दिए गए WhatsApp या Email से संपर्क करें।'
                : 'Automated online subscription checkout is not configured yet (requires Razorpay/Stripe keys). Use WhatsApp or Email above for plan upgrades, renewals, or cancellations.'}
            </div>
          )}

          {/* Available Plans */}
          {data.plans.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                {isHi ? 'उपलब्ध प्लान' : 'Available Plans'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {data.plans.map((plan) => {
                  const isCurrent = data.subscription?.planCode === plan.code;
                  return (
                    <Card
                      key={plan.id}
                      className={`p-5 flex flex-col justify-between gap-4 ${
                        isCurrent ? 'border-[#059669] ring-1 ring-[#059669]/30' : ''
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="font-extrabold text-slate-900">{plan.name}</h3>
                          {isCurrent && <Badge variant="success" size="sm">Current</Badge>}
                        </div>
                        {plan.description && (
                          <p className="text-xs text-slate-500">{plan.description}</p>
                        )}
                        <div className="font-mono text-xl font-extrabold text-slate-900">
                          {plan.monthlyPrice === 0 ? 'Free' : `${formatCurrency(plan.monthlyPrice)}/mo`}
                        </div>
                        {plan.features.length > 0 && (
                          <ul className="space-y-1.5 text-xs text-slate-600 pt-2">
                            {plan.features.map((f, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                                <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* Billing History */}
          <Card className="overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h2 className="text-sm font-extrabold text-slate-900">
                {isHi ? 'सब्सक्रिप्शन भुगतान इतिहास' : 'Subscription Payment History'}
              </h2>
            </div>
            {data.payments.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                {isHi ? 'कोई सब्सक्रिप्शन भुगतान रिकॉर्ड नहीं है।' : 'No subscription payments recorded yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">Invoice #</th>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Cycle</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.payments.map((pm) => (
                      <tr key={pm.id}>
                        <td className="py-3 px-4 font-mono font-bold">{pm.invoiceNumber || pm.id.slice(0, 8)}</td>
                        <td className="py-3 px-4 font-mono text-slate-500">
                          {new Date(pm.createdAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3 px-4">{pm.billingCycle || '—'}</td>
                        <td className="py-3 px-4">
                          <Badge variant={pm.status === 'PAID' ? 'success' : 'warning'} size="sm">
                            {pm.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold">
                          {formatCurrency(pm.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
};

export default Subscription;
