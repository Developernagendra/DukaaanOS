
import React, { useState, useEffect } from 'react';
import {
  X,
  Truck,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Receipt,
  RefreshCw,
  AlertCircle,
  FileText,
  RotateCcw,
  Eye,
  Printer,
  Download,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useToast } from '../context/ToastContext.js';
import { SupplierPaymentModal } from './SupplierPaymentModal.js';
import { SupplierPaymentSlipModal } from './SupplierPaymentSlipModal.js';
import {
  fetchDisbursementVoucher,
  printDisbursementVoucher,
  downloadDisbursementVoucherPdf,
} from '../utils/printVoucher.js';
import { Button, Badge } from './ui/index.js';

interface SupplierDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  supplierId: string | null;
  onRefreshList?: () => void;
  onViewPurchase?: (purchaseId: string) => void;
}

export const SupplierDetailModal: React.FC<SupplierDetailModalProps> = ({
  isOpen,
  onClose,
  supplierId,
  onRefreshList,
  onViewPurchase,
}) => {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [supplier, setSupplier] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'LEDGER' | 'PURCHASES' | 'RECEIPTS' | 'RETURNS' | 'PAYMENTS'>('LEDGER');

  // Ledger state
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Payment Modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  // Disbursement Voucher state
  const [selectedVoucherPaymentId, setSelectedVoucherPaymentId] = useState<string | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [voucherBusyId, setVoucherBusyId] = useState<string | null>(null);

  const fetchSupplierDetails = async () => {
    if (!supplierId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await apiRequest<any>(`/suppliers/${supplierId}`);
      setSupplier(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load supplier details');
    } finally {
      setLoading(false);
    }
  };

  const fetchLedger = async () => {
    if (!supplierId) return;
    try {
      setLedgerLoading(true);
      const data = await apiRequest<any>(`/suppliers/${supplierId}/ledger?limit=50`);
      setLedgerEntries(data.entries || []);
    } catch (err: any) {
      console.error('Failed to load ledger', err);
    } finally {
      setLedgerLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && supplierId) {
      fetchSupplierDetails();
      fetchLedger();
    }
  }, [isOpen, supplierId]);

  if (!isOpen) return null;

  const currentBalance = supplier ? Number(supplier.currentBalance || 0) : 0;
  const lifetimeStats = supplier?.lifetimeStats;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-4xl bg-white border border-slate-200/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/80 flex items-start justify-between">
            <div className="flex items-start space-x-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 mt-1">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {supplier?.name || 'Loading Supplier...'}
                  </h2>
                  {supplier?.gstNumber && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                      GSTIN: {supplier.gstNumber}
                    </span>
                  )}
                  {supplier?.category && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700">
                      {supplier.category}
                    </span>
                  )}
                  {supplier?.paymentTerms && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700">
                      {supplier.paymentTerms}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                  {supplier?.contactPerson && (
                    <span>Attn: {supplier.contactPerson}</span>
                  )}
                  {supplier?.phone && (
                    <span className="flex items-center space-x-1 text-slate-700 font-mono">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span>{supplier.phone}</span>
                    </span>
                  )}
                  {supplier?.email && (
                    <span className="flex items-center space-x-1 text-slate-500">
                      <Mail className="w-3 h-3 text-slate-400" />
                      <span>{supplier.email}</span>
                    </span>
                  )}
                  {(supplier?.city || supplier?.address) && (
                    <span className="flex items-center space-x-1 text-slate-500">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      <span>{supplier.city ? `${supplier.city}${supplier.state ? `, ${supplier.state}` : ''}${supplier.pincode ? ` - ${supplier.pincode}` : ''}` : supplier.address}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => {
                  fetchSupplierDetails();
                  fetchLedger();
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                title="Refresh"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 mx-4 mt-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && !supplier ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
              Loading vendor profile and balances...
            </div>
          ) : (
            <>
              {/* Quick Stats Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 border-b border-slate-200/80">
                {/* Outstanding Payable */}
                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {t('payableBalance')}
                    </span>
                    <p className={`text-xl font-mono font-bold mt-0.5 ${currentBalance > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                      ₹{currentBalance.toFixed(2)}
                    </p>
                  </div>
                  {currentBalance > 0 && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setIsPaymentModalOpen(true)}
                    >
                      Pay Now
                    </Button>
                  )}
                </div>

                {/* Total Purchases */}
                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-sm">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {t('totalPurchases')}
                  </span>
                  <p className="text-xl font-mono font-bold text-slate-900 mt-0.5">
                    ₹{Number(lifetimeStats?.totalPurchasedAmount || 0).toFixed(2)}
                  </p>
                  <span className="text-[10px] text-slate-400">
                    {lifetimeStats?.totalPurchasesCount || 0} completed bills
                  </span>
                </div>

                {/* Total Payments Made */}
                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-sm">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {t('totalPaymentsMade')}
                  </span>
                  <p className="text-xl font-mono font-bold text-emerald-600 mt-0.5">
                    ₹{Number(lifetimeStats?.totalPaidAmount || 0).toFixed(2)}
                  </p>
                  <span className="text-[10px] text-slate-400">
                    {lifetimeStats?.totalPaymentsCount || 0} disbursements recorded
                  </span>
                </div>
              </div>

              {/* Tabs Navigation */}
              <div className="flex border-b border-slate-200 bg-slate-50 px-4 overflow-x-auto">
                <button
                  onClick={() => setActiveTab('LEDGER')}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${activeTab === 'LEDGER'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{t('supplierLedger')}</span>
                </button>
                <button
                  onClick={() => setActiveTab('PURCHASES')}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${activeTab === 'PURCHASES'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Purchase Invoices ({supplier?.purchases?.length || 0})</span>
                </button>
                <button
                  onClick={() => setActiveTab('RECEIPTS')}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${activeTab === 'RECEIPTS'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>Goods Receipts GRN ({supplier?.receipts?.length || 0})</span>
                </button>
                <button
                  onClick={() => setActiveTab('RETURNS')}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${activeTab === 'RETURNS'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Returns ({supplier?.returns?.length || 0})</span>
                </button>
                <button
                  onClick={() => setActiveTab('PAYMENTS')}
                  className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${activeTab === 'PAYMENTS'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Disbursements ({supplier?.payments?.length || 0})</span>
                </button>
              </div>

              {/* Tab Content Body */}
              <div className="flex-1 overflow-y-auto p-4">
                {/* TAB 1: LEDGER */}
                {activeTab === 'LEDGER' && (
                  <div className="space-y-3">
                    {ledgerLoading ? (
                      <div className="text-center py-10 text-slate-400 text-xs">Loading ledger entries...</div>
                    ) : ledgerEntries.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-xs">
                        No ledger transactions recorded for this supplier yet.
                      </div>
                    ) : (
                      <div className="border border-slate-200/80 rounded-xl overflow-x-auto bg-white">
                        <table className="w-full min-w-[540px] text-left text-xs">
                          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                            <tr>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Transaction</th>
                              <th className="py-2.5 px-3 text-right">Debit / Credit</th>
                              <th className="py-2.5 px-3 text-right">Balance Before</th>
                              <th className="py-2.5 px-3 text-right">Running Balance</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {ledgerEntries.map((entry) => {
                              const isPurchase = entry.type === 'PURCHASE_BILL' || entry.type === 'CREDIT_ADJUSTMENT';
                              return (
                                <tr key={entry.id} className="hover:bg-slate-50/50 transition-colors">
                                  <td className="py-2.5 px-3 text-slate-500">
                                    {new Date(entry.createdAt).toLocaleDateString('en-IN', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </td>
                                  <td className="py-2.5 px-3 font-sans">
                                    <div className="flex items-center space-x-1.5">
                                      <Badge variant={isPurchase ? 'warning' : 'success'} size="sm">
                                        {entry.type.replace('_', ' ')}
                                      </Badge>
                                    </div>
                                    {entry.notes && (
                                      <p className="text-[11px] text-slate-500 mt-0.5">{entry.notes}</p>
                                    )}
                                  </td>
                                  <td className={`py-2.5 px-3 text-right font-bold ${isPurchase ? 'text-amber-600' : 'text-emerald-600'}`}>
                                    {isPurchase ? '+' : '-'}₹{entry.amount.toFixed(2)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right text-slate-500">
                                    ₹{entry.balanceBefore.toFixed(2)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                    ₹{entry.balanceAfter.toFixed(2)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: PURCHASES */}
                {activeTab === 'PURCHASES' && (
                  <div className="space-y-2">
                    {supplier?.purchases?.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-xs">
                        No purchase bills recorded for this supplier.
                      </div>
                    ) : (
                      <div className="border border-slate-200/80 rounded-xl overflow-x-auto bg-white">
                        <table className="w-full min-w-[520px] text-left text-xs">
                          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                            <tr>
                              <th className="py-2.5 px-3">Bill #</th>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3 text-right">Total</th>
                              <th className="py-2.5 px-3 text-right">Paid</th>
                              <th className="py-2.5 px-3 text-right">Due</th>
                              <th className="py-2.5 px-3 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {supplier?.purchases?.map((p: any) => (
                              <tr
                                key={p.id}
                                className="hover:bg-slate-50/50 cursor-pointer transition-colors"
                                onClick={() => onViewPurchase && onViewPurchase(p.id)}
                              >
                                <td className="py-2.5 px-3 text-indigo-600 font-semibold hover:underline">
                                  #{p.invoiceNumber}
                                  {p.supplierInvoiceNumber && (
                                    <span className="text-[10px] text-slate-400 block">Ref: {p.supplierInvoiceNumber}</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-slate-500">
                                  {new Date(p.purchaseDate).toLocaleDateString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                  ₹{Number(p.totalAmount).toFixed(2)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-emerald-600">
                                  ₹{Number(p.paidAmount).toFixed(2)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-amber-600 font-bold">
                                  ₹{Number(p.dueAmount).toFixed(2)}
                                </td>
                                <td className="py-2.5 px-3 text-center font-sans">
                                  <Badge
                                    variant={
                                      p.paymentStatus === 'PAID'
                                        ? 'success'
                                        : p.paymentStatus === 'PARTIAL'
                                          ? 'warning'
                                          : 'danger'
                                    }
                                    size="sm"
                                  >
                                    {p.paymentStatus}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: RECEIPTS (GRN) */}
                {activeTab === 'RECEIPTS' && (
                  <div className="space-y-2">
                    {supplier?.receipts?.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-xs">
                        No Goods Receipt Notes (GRN) recorded for this supplier.
                      </div>
                    ) : (
                      <div className="border border-slate-200/80 rounded-xl overflow-x-auto bg-white">
                        <table className="w-full min-w-[500px] text-left text-xs">
                          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                            <tr>
                              <th className="py-2.5 px-3">Receipt #</th>
                              <th className="py-2.5 px-3">Receipt Date</th>
                              <th className="py-2.5 px-3">Products Received</th>
                              <th className="py-2.5 px-3">Notes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {supplier?.receipts?.map((r: any) => (
                              <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="py-2.5 px-3 text-indigo-600 font-bold">
                                  #{r.receiptNumber}
                                </td>
                                <td className="py-2.5 px-3 text-slate-500">
                                  {new Date(r.receiptDate).toLocaleDateString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 font-sans text-slate-700">
                                  {(r.items || []).map((it: any, i: number) => (
                                    <span key={i} className="inline-block mr-2 px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-mono">
                                      {it.productName}: {it.quantityReceived} accepted {it.quantityRejected > 0 ? `(${it.quantityRejected} rejected)` : ''}
                                    </span>
                                  ))}
                                </td>
                                <td className="py-2.5 px-3 font-sans text-slate-500 text-[11px]">
                                  {r.notes || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: RETURNS (PR) */}
                {activeTab === 'RETURNS' && (
                  <div className="space-y-2">
                    {supplier?.returns?.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-xs">
                        No purchase return vouchers recorded for this supplier.
                      </div>
                    ) : (
                      <div className="border border-slate-200/80 rounded-xl overflow-x-auto bg-white">
                        <table className="w-full min-w-[500px] text-left text-xs">
                          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                            <tr>
                              <th className="py-2.5 px-3">Return #</th>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Reason & Items</th>
                              <th className="py-2.5 px-3 text-right">Debit Adjustment</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {supplier?.returns?.map((rt: any) => (
                              <tr key={rt.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="py-2.5 px-3 text-rose-600 font-bold">
                                  #{rt.returnNumber}
                                </td>
                                <td className="py-2.5 px-3 text-slate-500">
                                  {new Date(rt.returnDate).toLocaleDateString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 font-sans text-slate-700">
                                  <p className="font-medium text-slate-900">{rt.reason}</p>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {(rt.items || []).map((it: any, i: number) => (
                                      <span key={i} className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-mono">
                                        {it.productName} × {it.quantity} (₹{it.totalAmount})
                                      </span>
                                    ))}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-rose-600">
                                  -₹{Number(rt.totalAmount).toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 5: PAYMENTS */}
                {activeTab === 'PAYMENTS' && (
                  <div className="space-y-2">
                    {supplier?.payments?.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 text-xs">
                        No payment disbursements recorded for this supplier.
                      </div>
                    ) : (
                      <div className="border border-slate-200/80 rounded-xl overflow-x-auto bg-white">
                        <table className="w-full min-w-[520px] text-left text-xs">
                          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                            <tr>
                              <th className="py-2.5 px-3">Date</th>
                              <th className="py-2.5 px-3">Mode</th>
                              <th className="py-2.5 px-3">Reference / Remarks</th>
                              <th className="py-2.5 px-3 text-right">Amount Disbursed</th>
                              <th className="py-2.5 px-3 text-right">Voucher</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {supplier?.payments?.map((pm: any) => {
                              const voucherNo = `DV-${String(pm.id || '').slice(0, 8).toUpperCase()}`;
                              const isBusy = voucherBusyId === pm.id;
                              return (
                                <tr key={pm.id} className="hover:bg-slate-50/50 transition-colors">
                                  <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                    {new Date(pm.createdAt).toLocaleDateString('en-IN', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                    })}
                                  </td>
                                  <td className="py-2.5 px-3 font-sans">
                                    <Badge variant="neutral" size="sm">
                                      {pm.method}
                                    </Badge>
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 font-sans">
                                    {pm.referenceNumber && (
                                      <span className="font-mono text-slate-800 block">Ref: {pm.referenceNumber}</span>
                                    )}
                                    <span>{pm.notes || '-'}</span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-emerald-600 whitespace-nowrap">
                                    ₹{Number(pm.amount).toFixed(2)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-sans whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedVoucherPaymentId(pm.id);
                                          setIsVoucherModalOpen(true);
                                        }}
                                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                                        title={`View Voucher ${voucherNo}`}
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={async () => {
                                          try {
                                            setVoucherBusyId(pm.id);
                                            const v = await fetchDisbursementVoucher(pm.id);
                                            await printDisbursementVoucher(v);
                                          } catch (err: any) {
                                            showToast(err?.message || 'Could not print voucher', 'error');
                                          } finally {
                                            setVoucherBusyId(null);
                                          }
                                        }}
                                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 transition-colors"
                                        title={`Print Voucher ${voucherNo}`}
                                      >
                                        <Printer className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={async () => {
                                          try {
                                            setVoucherBusyId(pm.id);
                                            const fname = await downloadDisbursementVoucherPdf(pm.id, voucherNo);
                                            showToast(`Downloaded ${fname}`, 'success');
                                          } catch (err: any) {
                                            showToast(err?.message || 'PDF download failed', 'error');
                                          } finally {
                                            setVoucherBusyId(null);
                                          }
                                        }}
                                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 transition-colors"
                                        title={`Download PDF ${voucherNo}`}
                                      >
                                        <Download className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Payment Modal */}
      {isPaymentModalOpen && supplier && (
        <SupplierPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          onSuccess={() => {
            fetchSupplierDetails();
            fetchLedger();
            if (onRefreshList) onRefreshList();
          }}
          supplier={supplier}
        />
      )}

      {/* Read-Only Disbursement Voucher Preview / Print / PDF Modal */}
      <SupplierPaymentSlipModal
        isOpen={isVoucherModalOpen}
        onClose={() => {
          setIsVoucherModalOpen(false);
          setSelectedVoucherPaymentId(null);
        }}
        paymentId={selectedVoucherPaymentId}
      />
    </>
  );
};
