import React, { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  RefreshCw,
  Search,
  Eye,
  Printer,
  Download,
  Wallet,
  IndianRupee,
  AlertCircle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useToast } from '../context/ToastContext.js';
import { Badge, Button, Card, EmptyState } from '../components/ui/index.js';
import { SupplierPaymentSlipModal } from '../components/SupplierPaymentSlipModal.js';
import {
  fetchDisbursementVoucher,
  printDisbursementVoucher,
  downloadDisbursementVoucherPdf,
} from '../utils/printVoucher.js';
import { formatCurrency, formatDateTime } from '../utils/format.js';

interface PaymentsReport {
  period: { type: string; label: string; startDate: string; endDate: string };
  summary: {
    salesRevenue: number;
    moneyCollected: number;
    supplierDisbursed: number;
    refundsTotal: number;
    businessExpenses: number;
    customerOutstanding: number;
    supplierOutstanding: number;
  };
  byMethod: Array<{ method: string; inflow: number; outflow: number }>;
  customerPayments: Array<{
    id: string;
    kind: 'CUSTOMER_PAYMENT';
    amount: number;
    method: string;
    partyName: string;
    partyPhone: string | null;
    referenceNumber: string | null;
    notes: string | null;
    recordedBy: string | null;
    createdAt: string;
  }>;
  supplierPayments: Array<{
    id: string;
    kind: 'SUPPLIER_PAYMENT';
    amount: number;
    method: string;
    partyName: string;
    partyPhone: string | null;
    purchaseId: string | null;
    referenceNumber: string | null;
    notes: string | null;
    recordedBy: string | null;
    createdAt: string;
  }>;
  refunds: Array<{
    id: string;
    orderId: string;
    orderNumber: string;
    amount: number;
    reason: string;
    status: string;
    adminNotes: string | null;
    createdAt: string;
  }>;
}

export const Payments: React.FC = () => {
  const { activeShop, activeRole } = useAuth();
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';
  const canManageRefunds = activeRole === 'OWNER' || activeRole === 'MANAGER';

  const [period, setPeriod] = useState<'today' | 'last7days' | 'thisMonth' | 'lastMonth' | 'thisYear'>('thisMonth');
  const [tab, setTab] = useState<'ALL' | 'CUSTOMER' | 'SUPPLIER' | 'REFUNDS'>('ALL');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<PaymentsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [voucherPaymentId, setVoucherPaymentId] = useState<string | null>(null);
  const [isVoucherOpen, setIsVoucherOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = async () => {
    if (!activeShop?.id) return;
    try {
      setLoading(true);
      setError(null);
      const res = await apiRequest<PaymentsReport>(`/reports/payments?period=${period}`);
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load payments report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeShop?.id, period]);

  const combinedRows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const list = [
      ...data.customerPayments.map((p) => ({ ...p, direction: 'IN' as const })),
      ...data.supplierPayments.map((p) => ({ ...p, direction: 'OUT' as const })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return list.filter((row) => {
      if (tab === 'CUSTOMER' && row.kind !== 'CUSTOMER_PAYMENT') return false;
      if (tab === 'SUPPLIER' && row.kind !== 'SUPPLIER_PAYMENT') return false;
      if (!q) return true;
      return (
        row.partyName.toLowerCase().includes(q) ||
        (row.method || '').toLowerCase().includes(q) ||
        (row.referenceNumber || '').toLowerCase().includes(q) ||
        (row.notes || '').toLowerCase().includes(q)
      );
    });
  }, [data, tab, search]);

  const handleRefundAction = async (
    refundId: string,
    status: 'APPROVED' | 'REJECTED' | 'PROCESSED'
  ) => {
    if (!activeShop?.id || busyId) return;
    try {
      setBusyId(refundId);
      await apiRequest(`/shops/${activeShop.id}/refunds/${refundId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(
        isHi ? `रिफंड स्थिति अपडेट हो गई: ${status}` : `Refund marked ${status}`,
        'success'
      );
      loadData();
    } catch (err: any) {
      showToast(err?.message || 'Refund update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-[#059669]" />
            <span>{isHi ? 'भुगतान और लेनदेन (Payments)' : 'Payments & Transactions'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isHi
              ? 'ग्राहक वसूली, सप्लायर भुगतान, रिफंड और बिक्री राजस्व का स्पष्ट विवरण'
              : 'Clear separation of sales revenue, money collected, supplier payouts, refunds, and expenses'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'today', label: isHi ? 'आज' : 'Today' },
            { id: 'last7days', label: isHi ? '7 दिन' : '7 Days' },
            { id: 'thisMonth', label: isHi ? 'इस महीने' : 'This Month' },
            { id: 'lastMonth', label: isHi ? 'पिछला माह' : 'Last Month' },
            { id: 'thisYear', label: isHi ? 'इस वर्ष' : 'Yearly' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                period === p.id
                  ? 'bg-[#059669] text-white'
                  : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-emerald-50'
              }`}
            >
              {p.label}
            </button>
          ))}
          <Button variant="secondary" size="sm" onClick={loadData}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Distinct Financial Summary Cards */}
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Card className="p-4">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              {isHi ? 'बिक्री राजस्व (Sales)' : 'Sales Revenue'}
            </span>
            <div className="text-xl font-mono font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
              <IndianRupee className="w-4 h-4 text-[#059669]" />
              {formatCurrency(data.summary.salesRevenue)}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">Completed invoices in {data.period.label}</p>
          </Card>

          <Card className="p-4">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              {isHi ? 'प्राप्त नकदी (Collected)' : 'Money Collected'}
            </span>
            <div className="text-xl font-mono font-extrabold text-emerald-600 mt-1 flex items-center gap-1">
              <ArrowDownLeft className="w-4 h-4" />
              {formatCurrency(data.summary.moneyCollected)}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              {isHi ? 'ग्राहक बाकी:' : 'Customer Udhaar:'} {formatCurrency(data.summary.customerOutstanding)}
            </p>
          </Card>

          <Card className="p-4">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              {isHi ? 'सप्लायर भुगतान' : 'Supplier Paid'}
            </span>
            <div className="text-xl font-mono font-extrabold text-amber-600 mt-1 flex items-center gap-1">
              <ArrowUpRight className="w-4 h-4" />
              {formatCurrency(data.summary.supplierDisbursed)}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              {isHi ? 'सप्लायर बाकी:' : 'Payable Due:'} {formatCurrency(data.summary.supplierOutstanding)}
            </p>
          </Card>

          <Card className="p-4">
            <span className="text-[11px] font-bold uppercase text-slate-500">
              {isHi ? 'रिफंड / खर्चे' : 'Refunds & Expenses'}
            </span>
            <div className="text-xl font-mono font-extrabold text-rose-600 mt-1 flex items-center gap-1">
              <Wallet className="w-4 h-4" />
              {formatCurrency(data.summary.businessExpenses)}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              {isHi ? 'रिफंड:' : 'Refunds:'} {formatCurrency(data.summary.refundsTotal)}
            </p>
          </Card>
        </div>
      )}

      {/* Payment Mode Reconciliation Bar */}
      {data && data.byMethod.length > 0 && (
        <Card className="p-4 space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
            {isHi ? 'भुगतान माध्यम मिलान (Reconciliation by Mode)' : 'Reconciliation by Payment Mode'}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            {data.byMethod.map((m) => (
              <div key={m.method} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-800">{m.method}</div>
                <div className="font-mono text-[11px] text-emerald-700 mt-1">
                  +{formatCurrency(m.inflow)}
                </div>
                <div className="font-mono text-[11px] text-rose-600">
                  -{formatCurrency(m.outflow)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Tabs + Table */}
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: isHi ? 'सभी लेनदेन' : 'All' },
              { id: 'CUSTOMER', label: `${isHi ? 'ग्राहक भुगतान' : 'Customer'} (${data?.customerPayments.length || 0})` },
              { id: 'SUPPLIER', label: `${isHi ? 'सप्लायर भुगतान' : 'Supplier'} (${data?.supplierPayments.length || 0})` },
              { id: 'REFUNDS', label: `${isHi ? 'रिफंड' : 'Refunds'} (${data?.refunds.length || 0})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  tab === t.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab !== 'REFUNDS' && (
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isHi ? 'नाम, माध्यम, रेफरेंस खोजें...' : 'Search party, mode, ref...'}
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[#059669]"
              />
            </div>
          )}
        </div>

        {tab === 'REFUNDS' ? (
          !data?.refunds.length ? (
            <div className="py-12">
              <EmptyState
                icon={<RotateCcw className="w-9 h-9 text-slate-400" />}
                title={isHi ? 'कोई रिफंड अनुरोध नहीं है' : 'No Refund Requests'}
                description={isHi ? 'इस अवधि में कोई रिफंड अनुरोध नहीं मिला।' : 'No refund requests found for this period.'}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Order #</th>
                    <th className="py-2.5 px-4">Reason</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.refunds.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-bold">#{r.orderNumber}</td>
                      <td className="py-3 px-4 text-slate-700">{r.reason}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-rose-600">
                        {formatCurrency(r.amount)}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            r.status === 'PROCESSED' || r.status === 'APPROVED'
                              ? 'success'
                              : r.status === 'REJECTED'
                              ? 'danger'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {r.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        {canManageRefunds && r.status === 'REQUESTED' && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleRefundAction(r.id, 'APPROVED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleRefundAction(r.id, 'REJECTED')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : combinedRows.length === 0 ? (
          <div className="py-12">
            <EmptyState
              icon={<CreditCard className="w-9 h-9 text-slate-400" />}
              title={isHi ? 'कोई भुगतान रिकॉर्ड नहीं मिला' : 'No Payment Records Found'}
              description={isHi ? 'अवधि बदलें या फ़िल्टर हटाएं।' : 'Try selecting another date range or clearing your search.'}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Date &amp; Time</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Party</th>
                  <th className="py-2.5 px-4">Mode / Ref</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Voucher</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {combinedRows.map((row) => (
                  <tr key={`${row.kind}-${row.id}`} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDateTime(row.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={row.direction === 'IN' ? 'success' : 'warning'} size="sm">
                        {row.direction === 'IN' ? 'Inflow' : 'Payout'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{row.partyName}</div>
                      {row.notes && <div className="text-[11px] text-slate-500 truncate max-w-xs">{row.notes}</div>}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-700">{row.method}</span>
                      {row.referenceNumber && (
                        <div className="text-[10px] font-mono text-indigo-600">Ref: {row.referenceNumber}</div>
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap ${
                        row.direction === 'IN' ? 'text-emerald-600' : 'text-amber-700'
                      }`}
                    >
                      {row.direction === 'IN' ? '+' : '-'}{formatCurrency(row.amount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {row.kind === 'SUPPLIER_PAYMENT' ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setVoucherPaymentId(row.id);
                              setIsVoucherOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            title="View Voucher"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={async () => {
                              try {
                                setBusyId(row.id);
                                const v = await fetchDisbursementVoucher(row.id);
                                await printDisbursementVoucher(v);
                              } catch (err: any) {
                                showToast(err?.message || 'Could not print voucher', 'error');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                            title="Print Voucher"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={async () => {
                              try {
                                setBusyId(row.id);
                                const fname = await downloadDisbursementVoucherPdf(row.id);
                                showToast(`Downloaded ${fname}`, 'success');
                              } catch (err: any) {
                                showToast(err?.message || 'PDF download failed', 'error');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            title="Download PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <SupplierPaymentSlipModal
        isOpen={isVoucherOpen}
        onClose={() => {
          setIsVoucherOpen(false);
          setVoucherPaymentId(null);
        }}
        paymentId={voucherPaymentId}
      />
    </div>
  );
};

export default Payments;
