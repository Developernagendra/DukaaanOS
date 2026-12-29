import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  Plus,
  Edit2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Layers,
  X,
  Filter,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  founderApiRequest,
  SubscriptionPlanItem,
  ShopSubscriptionRecord,
} from '../../services/founderApi.js';
import { StatusBadge } from '../../components/founder/StatusBadge.js';
import { formatCurrency } from '../../utils/format.js';
import { useLanguage } from '../../context/LanguageContext.js';

export const FounderSubscriptions: React.FC = () => {
  const { t, tStatus } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialSubStatus = searchParams.get('status') || 'all';
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'plans' | 'shops'>(
    tabParam === 'plans' ? 'plans' : tabParam === 'shops' || initialSubStatus !== 'all' ? 'shops' : 'plans'
  );

  useEffect(() => {
    if (tabParam === 'plans') setActiveTab('plans');
    else if (tabParam === 'shops') setActiveTab('shops');
  }, [tabParam]);

  // Plans State
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>([]);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlanItem | null>(null);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  // Shop Subscriptions State
  const [subscriptions, setSubscriptions] = useState<ShopSubscriptionRecord[]>([]);
  const [subTotal, setSubTotal] = useState(0);
  const [subPage, setSubPage] = useState(1);
  const [subTotalPages, setSubTotalPages] = useState(1);
  const [subStatusFilter, setSubStatusFilter] = useState<string>(initialSubStatus);
  const [isLoadingSubs, setIsLoadingSubs] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);

  // Edit Shop Sub Modal State
  const [selectedShopSub, setSelectedShopSub] = useState<ShopSubscriptionRecord | null>(null);
  const [subEditPlanId, setSubEditPlanId] = useState('');
  const [subEditStatus, setSubEditStatus] = useState<string>('ACTIVE');
  const [subEditExpiresAt, setSubEditExpiresAt] = useState('');
  const [isSubmittingShopSub, setIsSubmittingShopSub] = useState(false);

  // Plan Form State
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState(0);
  const [annualPrice, setAnnualPrice] = useState(0);
  const [trialDays, setTrialDays] = useState(14);
  const [maxStaff, setMaxStaff] = useState(2);
  const [maxProducts, setMaxProducts] = useState(500);
  const [features, setFeatures] = useState('Unlimited Invoicing, POS Billing, Inventory Tracking');
  const [isActivePlan, setIsActivePlan] = useState(true);
  const [displayOrder, setDisplayOrder] = useState(1);
  const [isSavingPlan, setIsSavingPlan] = useState(false);

  const fetchPlans = useCallback(async () => {
    try {
      setPlanError(null);
      const res = await founderApiRequest<any>('/plans');
      setPlans(Array.isArray(res) ? res : res.plans || []);
    } catch (err: any) {
      setPlanError(err.message || 'Failed to fetch plans');
    }
  }, []);

  const fetchSubscriptions = useCallback(async () => {
    try {
      setIsLoadingSubs(true);
      setSubError(null);
      const q = new URLSearchParams({
        page: String(subPage),
        limit: '15',
        ...(subStatusFilter !== 'all' ? { status: subStatusFilter } : {}),
      });
      const res = await founderApiRequest<{
        subscriptions: ShopSubscriptionRecord[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>(`/subscriptions?${q.toString()}`);
      setSubscriptions(res.subscriptions);
      setSubTotal(res.pagination.total);
      setSubTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      setSubError(err.message || 'Failed to load shop subscriptions');
    } finally {
      setIsLoadingSubs(false);
    }
  }, [subPage, subStatusFilter]);

  useEffect(() => {
    fetchPlans();
    fetchSubscriptions();
  }, [fetchPlans, fetchSubscriptions]);

  const openNewPlanModal = () => {
    setEditingPlan(null);
    setCode('');
    setName('');
    setDescription('');
    setMonthlyPrice(999);
    setAnnualPrice(9999);
    setTrialDays(14);
    setMaxStaff(5);
    setMaxProducts(2000);
    setFeatures('POS Billing, Barcode Scanning, Khata, GST Invoices, Multi-Staff');
    setIsActivePlan(true);
    setDisplayOrder(plans.length + 1);
    setIsPlanModalOpen(true);
  };

  const openEditPlanModal = (plan: SubscriptionPlanItem) => {
    setEditingPlan(plan);
    setCode(plan.code);
    setName(plan.name);
    setDescription(plan.description);
    setMonthlyPrice(plan.monthlyPrice);
    setAnnualPrice(plan.annualPrice);
    setTrialDays(plan.trialDays);
    setMaxStaff(plan.maxStaff);
    setMaxProducts(plan.maxProducts);
    setFeatures(plan.features?.join(', ') || '');
    setIsActivePlan(plan.isActive);
    setDisplayOrder(plan.displayOrder);
    setIsPlanModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSavingPlan(true);
      setPlanError(null);

      const featuresArr = features
        .split(',')
        .map((f) => f.trim())
        .filter(Boolean);

      if (editingPlan) {
        await founderApiRequest(`/plans/${editingPlan.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            description,
            monthlyPrice: Number(monthlyPrice),
            annualPrice: Number(annualPrice),
            trialDays: Number(trialDays),
            maxStaff: Number(maxStaff),
            maxProducts: Number(maxProducts),
            features: featuresArr,
            isActive: isActivePlan,
            displayOrder: Number(displayOrder),
          }),
        });
      } else {
        await founderApiRequest('/plans', {
          method: 'POST',
          body: JSON.stringify({
            code: code.toUpperCase().trim(),
            name,
            description,
            monthlyPrice: Number(monthlyPrice),
            annualPrice: Number(annualPrice),
            trialDays: Number(trialDays),
            maxStaff: Number(maxStaff),
            maxProducts: Number(maxProducts),
            features: featuresArr,
            isActive: isActivePlan,
            displayOrder: Number(displayOrder),
          }),
        });
      }

      setIsPlanModalOpen(false);
      fetchPlans();
    } catch (err: any) {
      setPlanError(err.message || 'Failed to save subscription plan');
    } finally {
      setIsSavingPlan(false);
    }
  };

  const handleSaveShopSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShopSub) return;

    try {
      setIsSubmittingShopSub(true);
      const chosenPlan = plans.find((p) => p.id === subEditPlanId);

      await founderApiRequest(`/subscriptions/${selectedShopSub.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          planCode: chosenPlan?.code,
          status: subEditStatus,
          expiresAt: subEditExpiresAt ? new Date(subEditExpiresAt).toISOString() : null,
        }),
      });

      setSelectedShopSub(null);
      fetchSubscriptions();
    } catch (err: any) {
      setSubError(err.message || 'Failed to update subscription');
    } finally {
      setIsSubmittingShopSub(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('admin.subscriptionsTitle')}</h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              Tier Governance
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Configure platform SaaS packaging, tier limits, pricing rules, and manage tenant subscription lifecycles.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {activeTab === 'plans' && (
            <button
              onClick={openNewPlanModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Plan Tier</span>
            </button>
          )}
          <button
            onClick={() => { fetchPlans(); fetchSubscriptions(); }}
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs cursor-pointer transition-colors"
            title="Refresh Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('plans')}
          className={`py-3 px-5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'plans'
              ? 'border-indigo-600 text-indigo-600 bg-indigo-50/40'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Configured Plans ({plans.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('shops')}
          className={`py-3 px-5 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'shops'
              ? 'border-indigo-600 text-indigo-600 bg-indigo-50/40'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Tenant Subscriptions ({subTotal})</span>
        </button>
      </div>

      {/* TAB 1: Subscription Plans */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          {planError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{planError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {plans.map((p) => (
              <div
                key={p.id}
                className={`bg-white rounded-xl border p-5 shadow-sm flex flex-col justify-between transition-all ${
                  p.isActive ? 'border-slate-200/80 hover:shadow-md' : 'border-slate-200/50 opacity-60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                      {p.code}
                    </span>
                    <button
                      onClick={() => openEditPlanModal(p)}
                      className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      title="Edit Plan"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{p.name}</h3>
                  <p className="text-xs text-slate-400 mt-1 min-h-[32px] line-clamp-2">{p.description}</p>

                  <div className="my-4 pt-4 border-t border-slate-100">
                    <div className="text-2xl font-black text-slate-900">
                      {formatCurrency(p.monthlyPrice)}
                      <span className="text-xs text-slate-400 font-normal"> / mo</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Annual: <span className="font-semibold text-slate-700">{formatCurrency(p.annualPrice)} / yr</span>
                    </div>
                  </div>

                  {/* Limits */}
                  <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 mb-4">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Trial Days:</span>
                      <span className="font-semibold text-slate-900">{p.trialDays} days</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Max Staff:</span>
                      <span className="font-semibold text-slate-900">{p.maxStaff >= 9999 ? 'Unlimited' : p.maxStaff}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Max Products:</span>
                      <span className="font-semibold text-slate-900">{p.maxProducts >= 99999 ? 'Unlimited' : p.maxProducts}</span>
                    </div>
                  </div>

                  {/* Features */}
                  <div className="space-y-1 mb-4">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Included Features</span>
                    {p.features && p.features.length > 0 ? (
                      p.features.slice(0, 4).map((f, i) => (
                        <div key={i} className="flex items-center gap-1.5 text-xs text-slate-600">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{f}</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-slate-400">Standard platform access</div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className={`inline-flex items-center gap-1 font-semibold ${p.isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
                    {p.isActive ? <CheckCircle2 className="w-3 h-3 text-emerald-600" /> : <XCircle className="w-3 h-3" />}
                    <span>{p.isActive ? 'Active Plan' : 'Archived'}</span>
                  </span>
                  <span className="text-slate-400 text-[10px]">Order: #{p.displayOrder}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Tenant Subscriptions */}
      {activeTab === 'shops' && (
        <div className="space-y-4">
          {subError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{subError}</span>
            </div>
          )}
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm">
            <div className="flex items-center gap-2 min-w-0 max-w-full">
              <Filter className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
              <div className="flex p-1 bg-slate-100 rounded-lg text-xs overflow-x-auto max-w-full scrollbar-none">
                {['all', 'TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => { setSubStatusFilter(st); setSubPage(1); }}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-md uppercase text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      subStatusFilter === st
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'all' ? t('admin.filterAll') : tStatus(st)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Subscriptions Table / Cards */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                    <th className="py-3 px-4 font-semibold">Tenant Shop</th>
                    <th className="py-3 px-4 font-semibold">Assigned Plan</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Cycle</th>
                    <th className="py-3 px-4 font-semibold">Starts At</th>
                    <th className="py-3 px-4 font-semibold">Expires / Renews</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoadingSubs && subscriptions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        Loading tenant subscriptions...
                      </td>
                    </tr>
                  ) : subscriptions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No subscription records found.
                      </td>
                    </tr>
                  ) : (
                    subscriptions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          <div>{(sub as any).shop?.name || sub.shopId?.name || 'Unknown'}</div>
                          <div className="text-[10px] text-slate-400 font-normal">{(sub as any).shop?.phone || sub.shopId?.phone}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-indigo-700">{(sub as any).plan?.name || sub.planId?.name || (sub as any).planCode || 'Custom Plan'}</span>
                          <div className="text-[10px] text-slate-400 font-mono">{(sub as any).plan?.code || sub.planId?.code || (sub as any).planCode}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={sub.status} />
                        </td>
                        <td className="py-3.5 px-4 uppercase text-slate-600 font-semibold text-[10px]">
                          {sub.billingCycle}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {sub.startsAt ? new Date(sub.startsAt).toLocaleDateString('en-IN') : '-'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-semibold">
                          {sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString('en-IN') : 'Indefinite'}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => {
                              const matchedPlan =
                                (sub as any).plan?._id ||
                                sub.planId?._id ||
                                plans.find((p) => p.code === (sub as any).planCode)?.id ||
                                plans[0]?.id ||
                                '';
                              setSelectedShopSub(sub);
                              setSubEditPlanId(matchedPlan);
                              setSubEditStatus(sub.status);
                              setSubEditExpiresAt(sub.expiresAt ? sub.expiresAt.substring(0, 10) : '');
                            }}
                            className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            Adjust
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-slate-100">
              {isLoadingSubs && subscriptions.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Loading tenant subscriptions...
                </div>
              ) : subscriptions.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No subscription records found.
                </div>
              ) : (
                subscriptions.map((sub) => (
                  <div key={sub.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-bold text-sm text-slate-900">{(sub as any).shop?.name || sub.shopId?.name || 'Unknown'}</div>
                        <div className="text-[11px] text-slate-400">{(sub as any).shop?.phone || sub.shopId?.phone}</div>
                      </div>
                      <StatusBadge status={sub.status} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>Plan: <strong className="text-indigo-700">{(sub as any).plan?.name || sub.planId?.name || (sub as any).planCode || 'Custom'}</strong></span>
                      <span className="uppercase text-[10px] bg-slate-100 px-2 py-0.5 rounded">{sub.billingCycle}</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Renews: <strong className="text-slate-800">{sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString('en-IN') : 'Indefinite'}</strong></span>
                      <button
                        onClick={() => {
                          const matchedPlan =
                            (sub as any).plan?._id ||
                            sub.planId?._id ||
                            plans.find((p) => p.code === (sub as any).planCode)?.id ||
                            plans[0]?.id ||
                            '';
                          setSelectedShopSub(sub);
                          setSubEditPlanId(matchedPlan);
                          setSubEditStatus(sub.status);
                          setSubEditExpiresAt(sub.expiresAt ? sub.expiresAt.substring(0, 10) : '');
                        }}
                        className="px-3 py-1 rounded bg-slate-100 text-indigo-700 hover:bg-slate-200 font-semibold text-xs cursor-pointer"
                      >
                        Adjust
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {subTotalPages > 1 && (
              <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Page {subPage} of {subTotalPages} ({subTotal} subscriptions)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={subPage <= 1}
                    onClick={() => setSubPage(subPage - 1)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={subPage >= subTotalPages}
                    onClick={() => setSubPage(subPage + 1)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Plan Create / Edit Modal */}
      {isPlanModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 shadow-2xl relative max-h-[90dvh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setIsPlanModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-base font-bold text-slate-900 mb-1">
              {editingPlan ? `Edit Subscription Plan: ${editingPlan.name}` : 'Create New Subscription Plan'}
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Configure platform pricing, trial duration, and staff/inventory entitlements.
            </p>

            <form onSubmit={handleSavePlan} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plan Code (Unique Identifier) *</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingPlan}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="ENTERPRISE_PLUS"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 disabled:opacity-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plan Display Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enterprise Plus"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Plan Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Comprehensive plan for multi-counter retail stores..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Monthly Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={monthlyPrice}
                    onChange={(e) => setMonthlyPrice(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Annual Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={annualPrice}
                    onChange={(e) => setAnnualPrice(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Trial Days</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={trialDays}
                    onChange={(e) => setTrialDays(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Staff Allowed</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={maxStaff}
                    onChange={(e) => setMaxStaff(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Products</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={maxProducts}
                    onChange={(e) => setMaxProducts(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Features (Comma-separated)
                </label>
                <input
                  type="text"
                  value={features}
                  onChange={(e) => setFeatures(e.target.value)}
                  placeholder="POS Billing, Barcode Scanning, Multi-Staff, Khata Ledgers"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-4 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActivePlan}
                    onChange={(e) => setIsActivePlan(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300"
                  />
                  <span className="text-slate-800 font-medium">Plan is Active & Available</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingPlan}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold cursor-pointer shadow-xs"
                >
                  {isSavingPlan ? 'Saving...' : editingPlan ? 'Update Plan' : 'Create Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Shop Subscription Modal */}
      {selectedShopSub && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setSelectedShopSub(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-base font-bold text-slate-900 mb-1">
              Adjust Tenant Subscription
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Tenant: <span className="text-slate-900 font-semibold">{(selectedShopSub as any).shop?.name || selectedShopSub.shopId?.name}</span>
            </p>

            <form onSubmit={handleSaveShopSub} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assigned Plan Tier</label>
                <select
                  value={subEditPlanId}
                  onChange={(e) => setSubEditPlanId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code}) — {formatCurrency(p.monthlyPrice)}/mo
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subscription Status</label>
                <select
                  value={subEditStatus}
                  onChange={(e) => setSubEditStatus(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="TRIAL">TRIAL</option>
                  <option value="PAST_DUE">PAST_DUE</option>
                  <option value="CANCELLED">CANCELLED</option>
                  <option value="EXPIRED">EXPIRED</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Expiry / Renewal Date</label>
                <input
                  type="date"
                  value={subEditExpiresAt}
                  onChange={(e) => setSubEditExpiresAt(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedShopSub(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingShopSub}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold cursor-pointer shadow-xs"
                >
                  {isSubmittingShopSub ? 'Saving...' : 'Update Subscription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default FounderSubscriptions;
