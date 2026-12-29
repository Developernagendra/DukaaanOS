import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  IndianRupee,
  Receipt,
  Plus,
  RefreshCw,
  AlertTriangle,
  X,
  Filter,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import {
  founderApiRequest,
  PlatformPaymentRecord,
  ShopSummaryItem,
  SubscriptionPlanItem,
} from '../../services/founderApi.js';
import { StatusBadge } from '../../components/founder/StatusBadge.js';
import { MetricCard } from '../../components/founder/MetricCard.js';
import { formatCurrency } from '../../utils/format.js';
import { useLanguage } from '../../context/LanguageContext.js';

export const FounderRevenue: React.FC = () => {
  const { t, tStatus } = useLanguage();
  const [searchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') || 'all';

  const [payments, setPayments] = useState<PlatformPaymentRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Record Payment Modal State
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [shopsList, setShopsList] = useState<ShopSummaryItem[]>([]);
  const [plansList, setPlansList] = useState<SubscriptionPlanItem[]>([]);
  const [recordShopId, setRecordShopId] = useState('');
  const [recordPlanId, setRecordPlanId] = useState('');
  const [recordAmount, setRecordAmount] = useState(999);
  const [recordBillingCycle, setRecordBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [recordPaymentGateway, setRecordPaymentGateway] = useState<'MANUAL_BANK' | 'CASH' | 'RAZORPAY' | 'STRIPE'>('MANUAL_BANK');
  const [recordGatewayTxnId, setRecordGatewayTxnId] = useState('');
  const [recordNotes, setRecordNotes] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordError, setRecordError] = useState<string | null>(null);

  const fetchPayments = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const q = new URLSearchParams({
        page: String(page),
        limit: '15',
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
      });

      const res = await founderApiRequest<{
        payments: PlatformPaymentRecord[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>(`/payments?${q.toString()}`);

      setPayments(res.payments);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch (err: any) {
      setError(err.message || 'Failed to load payments ledger');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  const fetchShopsAndPlans = async () => {
    try {
      const [shopsRes, plansRes] = await Promise.all([
        founderApiRequest<any>('/shops?limit=100'),
        founderApiRequest<any>('/plans'),
      ]);
      const shops = Array.isArray(shopsRes) ? shopsRes : shopsRes?.shops || shopsRes?.items || [];
      const plans = Array.isArray(plansRes) ? plansRes : plansRes?.plans || [];
      setShopsList(shops);
      setPlansList(plans);
      if (shops[0]) setRecordShopId(shops[0].id);
      if (plans[0]) {
        setRecordPlanId(plans[0].id);
        setRecordAmount(plans[0].monthlyPrice);
      }
    } catch {}
  };

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const handleOpenRecordModal = async () => {
    setRecordError(null);
    setRecordGatewayTxnId('');
    setRecordNotes('');
    setIsRecordModalOpen(true);
    await fetchShopsAndPlans();
  };

  const handlePlanSelectChange = (planId: string) => {
    setRecordPlanId(planId);
    const plan = plansList.find((p) => p.id === planId);
    if (plan) {
      setRecordAmount(recordBillingCycle === 'ANNUAL' ? plan.annualPrice : plan.monthlyPrice);
    }
  };

  const handleCycleSelectChange = (cycle: 'MONTHLY' | 'ANNUAL') => {
    setRecordBillingCycle(cycle);
    const plan = plansList.find((p) => p.id === recordPlanId);
    if (plan) {
      setRecordAmount(cycle === 'ANNUAL' ? plan.annualPrice : plan.monthlyPrice);
    }
  };

  const handleRecordPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordShopId || !recordPlanId) {
      setRecordError('Please select both a shop and a subscription plan.');
      return;
    }

    try {
      setIsRecording(true);
      setRecordError(null);

      const selectedPlan = plansList.find((p) => p.id === recordPlanId);
      if (!selectedPlan) {
        setRecordError('Selected subscription plan is invalid.');
        setIsRecording(false);
        return;
      }

      const periodStart = new Date();
      const periodEnd = new Date(periodStart);
      if (recordBillingCycle === 'ANNUAL') {
        periodEnd.setFullYear(periodEnd.getFullYear() + 1);
      } else {
        periodEnd.setMonth(periodEnd.getMonth() + 1);
      }

      await founderApiRequest('/payments', {
        method: 'POST',
        body: JSON.stringify({
          shopId: recordShopId,
          planCode: selectedPlan.code,
          amount: Number(recordAmount),
          billingCycle: recordBillingCycle,
          paymentGateway: recordPaymentGateway,
          gatewayPaymentId: recordGatewayTxnId.trim() || undefined,
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
          notes: recordNotes.trim() || undefined,
        }),
      });

      setIsRecordModalOpen(false);
      fetchPayments();
    } catch (err: any) {
      setRecordError(err.message || 'Failed to record payment');
    } finally {
      setIsRecording(false);
    }
  };

  // Summaries from actual loaded records
  const totalSuccessAmount = payments
    .filter((p) => p.status === 'SUCCESS')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('admin.revenueTitle')}</h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              Verified Ledger
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Reconcile subscription payments, view generated invoices, and record verified manual bank/UPI collections.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleOpenRecordModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record Verified Invoice</span>
          </button>
          <button
            onClick={fetchPayments}
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs cursor-pointer transition-colors"
            title="Refresh Ledger"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Revenue Stats Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          title="Verified Page Collections"
          value={totalSuccessAmount}
          subtitle="Realized collections on page"
          icon={IndianRupee}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-50"
          isCurrency={true}
          isLoading={isLoading && payments.length === 0}
        />
        <MetricCard
          title="Recorded Platform Invoices"
          value={total}
          subtitle="Subscription receipts issued"
          icon={Receipt}
          iconColor="text-indigo-600"
          iconBg="bg-indigo-50"
          isLoading={isLoading && payments.length === 0}
        />
        <MetricCard
          title="Gateway Reconciled"
          value="Direct Bank & UPI"
          subtitle="Webhook automated sync active"
          icon={ShieldCheck}
          iconColor="text-blue-600"
          iconBg="bg-blue-50"
          isLoading={isLoading && payments.length === 0}
        />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center gap-2 min-w-0 max-w-full">
          <Filter className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
          <div className="flex p-1 bg-slate-100 rounded-lg text-xs overflow-x-auto max-w-full scrollbar-none">
            {['all', 'SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'].map((st) => (
              <button
                key={st}
                onClick={() => { setStatusFilter(st); setPage(1); }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md uppercase text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === st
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

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Invoices Table / Card Stack */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Invoice Number</th>
                <th className="py-3 px-4 font-semibold">Tenant Shop</th>
                <th className="py-3 px-4 font-semibold">Plan</th>
                <th className="py-3 px-4 font-semibold">Amount</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Method & Gateway</th>
                <th className="py-3 px-4 font-semibold">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading payments ledger...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Zero payment records found matching criteria.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-indigo-700">
                      {p.invoiceNumber}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <div>{(p as any).shop?.name || p.shopId?.name || 'Unknown Shop'}</div>
                      <div className="text-[10px] text-slate-400 font-normal">{(p as any).shop?.phone || p.shopId?.phone}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {(p as any).plan?.name || p.planId?.name || (p as any).planCode || 'Subscription'}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {formatCurrency(p.amount)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      <div>{p.paymentMethod || p.paymentGateway}</div>
                      {(p.gatewayTransactionId || (p as any).gatewayPaymentId) && (
                        <div className="text-[10px] text-slate-400 font-mono">
                          Txn: {p.gatewayTransactionId || (p as any).gatewayPaymentId}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      {new Date(p.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden divide-y divide-slate-100">
          {isLoading && payments.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              Loading payments ledger...
            </div>
          ) : payments.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              Zero payment records found matching criteria.
            </div>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-xs text-indigo-700">{p.invoiceNumber}</span>
                  <StatusBadge status={p.status} />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {(p as any).shop?.name || p.shopId?.name || 'Unknown Shop'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {(p as any).plan?.name || p.planId?.name || (p as any).planCode || 'Subscription'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-bold text-slate-900">{formatCurrency(p.amount)}</div>
                    <div className="text-[10px] text-slate-400">{p.paymentMethod}</div>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{new Date(p.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  {p.gatewayTransactionId && <span className="font-mono text-[10px]">Txn: {p.gatewayTransactionId}</span>}
                </div>
              </div>
            ))
          )}
        </div>

        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} ({total} invoices)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      {isRecordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setIsRecordModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-base font-bold text-slate-900 mb-1">
              Record Platform Subscription Payment
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Enter verified manual collection, bank transfer, or offline UPI transaction details.
            </p>

            {recordError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
                {recordError}
              </div>
            )}

            <form onSubmit={handleRecordPaymentSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Tenant Shop *</label>
                <select
                  required
                  value={recordShopId}
                  onChange={(e) => setRecordShopId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  {shopsList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subscription Plan *</label>
                  <select
                    required
                    value={recordPlanId}
                    onChange={(e) => handlePlanSelectChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    {plansList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Billing Cycle</label>
                  <select
                    value={recordBillingCycle}
                    onChange={(e) => handleCycleSelectChange(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="ANNUAL">Annual</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Realized Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={recordAmount}
                    onChange={(e) => setRecordAmount(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Channel</label>
                  <select
                    value={recordPaymentGateway}
                    onChange={(e) => setRecordPaymentGateway(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="MANUAL_BANK">Bank / UPI Transfer (Verified)</option>
                    <option value="CASH">Direct Cash Deposit</option>
                    <option value="RAZORPAY">Razorpay Manual Sync</option>
                    <option value="STRIPE">Stripe Manual Sync</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Bank Reference / UTR Number
                </label>
                <input
                  type="text"
                  value={recordGatewayTxnId}
                  onChange={(e) => setRecordGatewayTxnId(e.target.value)}
                  placeholder="e.g. UPI Ref 329048102948 / HDFC-UTR-8930"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reconciliation Notes</label>
                <textarea
                  rows={2}
                  value={recordNotes}
                  onChange={(e) => setRecordNotes(e.target.value)}
                  placeholder="Additional audit remarks for financial ledger..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRecordModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isRecording}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold cursor-pointer shadow-xs"
                >
                  {isRecording ? 'Recording...' : 'Record Payment Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default FounderRevenue;
