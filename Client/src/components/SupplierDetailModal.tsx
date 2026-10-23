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
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { SupplierPaymentModal } from './SupplierPaymentModal.js';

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

  const [supplier, setSupplier] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'LEDGER' | 'PURCHASES' | 'PAYMENTS'>('LEDGER');

  // Ledger state
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Payment Modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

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
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-800 bg-slate-950/70 flex items-start justify-between">
            <div className="flex items-start space-x-3">
              <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 mt-1">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h2 className="text-lg font-bold text-white">
                    {supplier?.name || 'Loading Supplier...'}
                  </h2>
                  {supplier?.gstNumber && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                      GSTIN: {supplier.gstNumber}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
                  {supplier?.contactPerson && (
                    <span className="flex items-center space-x-1">
                      <span>Attn: {supplier.contactPerson}</span>
                    </span>
                  )}
                  {supplier?.phone && (
                    <span className="flex items-center space-x-1 text-slate-300 font-mono">
                      <Phone className="w-3 h-3 text-slate-500" />
                      <span>{supplier.phone}</span>
                    </span>
                  )}
                  {supplier?.email && (
                    <span className="flex items-center space-x-1 text-slate-400">
                      <Mail className="w-3 h-3 text-slate-500" />
                      <span>{supplier.email}</span>
                    </span>
                  )}
                  {supplier?.address && (
                    <span className="flex items-center space-x-1 text-slate-400">
                      <MapPin className="w-3 h-3 text-slate-500" />
                      <span>{supplier.address}</span>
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
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title="Refresh"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-rose-500/10 border-b border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && !supplier && (
            <div className="p-8 text-center text-slate-400 text-xs">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-500" />
              Loading supplier details...
            </div>
          )}

          {/* Quick Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-950/40 border-b border-slate-800/80">
            {/* Outstanding Payable */}
            <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t('payableBalance')}
                </span>
                <p className={`text-xl font-mono font-bold mt-0.5 ${currentBalance > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  ₹{currentBalance.toFixed(2)}
                </p>
              </div>
              {currentBalance > 0 && (
                <button
                  onClick={() => setIsPaymentModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-900/30 transition-all active:scale-95"
                >
                  Pay Now
                </button>
              )}
            </div>

            {/* Total Purchases */}
            <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t('totalPurchases')}
              </span>
              <p className="text-xl font-mono font-bold text-white mt-0.5">
                ₹{Number(lifetimeStats?.totalPurchasedAmount || 0).toFixed(2)}
              </p>
              <span className="text-[10px] text-slate-400">
                {lifetimeStats?.totalPurchasesCount || 0} completed bills
              </span>
            </div>

            {/* Total Payments Made */}
            <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t('totalPaymentsMade')}
              </span>
              <p className="text-xl font-mono font-bold text-emerald-400 mt-0.5">
                ₹{Number(lifetimeStats?.totalPaidAmount || 0).toFixed(2)}
              </p>
              <span className="text-[10px] text-slate-400">
                {lifetimeStats?.totalPaymentsCount || 0} disbursements recorded
              </span>
            </div>
          </div>

          {/* Tabs Navigation */}
          <div className="flex border-b border-slate-800 bg-slate-950/40 px-4">
            <button
              onClick={() => setActiveTab('LEDGER')}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 ${
                activeTab === 'LEDGER'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{t('supplierLedger')}</span>
            </button>
            <button
              onClick={() => setActiveTab('PURCHASES')}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 ${
                activeTab === 'PURCHASES'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Purchase Invoices ({supplier?.purchases?.length || 0})</span>
            </button>
            <button
              onClick={() => setActiveTab('PAYMENTS')}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-all flex items-center space-x-2 ${
                activeTab === 'PAYMENTS'
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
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
                  <div className="text-center py-12 text-slate-500 text-xs">
                    No ledger transactions recorded for this supplier yet.
                  </div>
                ) : (
                  <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/60">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 font-medium uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Transaction</th>
                          <th className="py-2.5 px-3 text-right">Debit / Credit</th>
                          <th className="py-2.5 px-3 text-right">Balance Before</th>
                          <th className="py-2.5 px-3 text-right">Running Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono">
                        {ledgerEntries.map((entry) => {
                          const isPurchase = entry.type === 'PURCHASE_BILL' || entry.type === 'CREDIT_ADJUSTMENT';
                          return (
                            <tr key={entry.id} className="hover:bg-slate-800/30 transition-colors">
                              <td className="py-2.5 px-3 text-slate-400">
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
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                      isPurchase
                                        ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                                        : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                                    }`}
                                  >
                                    {entry.type.replace('_', ' ')}
                                  </span>
                                </div>
                                {entry.notes && (
                                  <p className="text-[11px] text-slate-400 mt-0.5">{entry.notes}</p>
                                )}
                              </td>
                              <td className={`py-2.5 px-3 text-right font-bold ${isPurchase ? 'text-amber-400' : 'text-emerald-400'}`}>
                                {isPurchase ? '+' : '-'}₹{entry.amount.toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-400">
                                ₹{entry.balanceBefore.toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-white">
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
                  <div className="text-center py-12 text-slate-500 text-xs">
                    No purchase bills recorded for this supplier.
                  </div>
                ) : (
                  <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/60">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 font-medium uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">Bill #</th>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3 text-right">Total</th>
                          <th className="py-2.5 px-3 text-right">Paid</th>
                          <th className="py-2.5 px-3 text-right">Due</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono">
                        {supplier?.purchases?.map((p: any) => (
                          <tr
                            key={p.id}
                            className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                            onClick={() => onViewPurchase && onViewPurchase(p.id)}
                          >
                            <td className="py-2.5 px-3 text-blue-400 font-semibold hover:underline">
                              #{p.invoiceNumber}
                              {p.supplierInvoiceNumber && (
                                <span className="text-[10px] text-slate-500 block">Ref: {p.supplierInvoiceNumber}</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-slate-400">
                              {new Date(p.purchaseDate).toLocaleDateString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-white">
                              ₹{Number(p.totalAmount).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-emerald-400">
                              ₹{Number(p.paidAmount).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-amber-400 font-bold">
                              ₹{Number(p.dueAmount).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-center font-sans">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  p.paymentStatus === 'PAID'
                                    ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                                    : p.paymentStatus === 'PARTIAL'
                                    ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                                    : 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                                }`}
                              >
                                {p.paymentStatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: PAYMENTS */}
            {activeTab === 'PAYMENTS' && (
              <div className="space-y-2">
                {supplier?.payments?.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 text-xs">
                    No payment disbursements recorded for this supplier.
                  </div>
                ) : (
                  <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/60">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 font-medium uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Mode</th>
                          <th className="py-2.5 px-3">Reference / Remarks</th>
                          <th className="py-2.5 px-3 text-right">Amount Disbursed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono">
                        {supplier?.payments?.map((pm: any) => (
                          <tr key={pm.id} className="hover:bg-slate-800/30 transition-colors">
                            <td className="py-2.5 px-3 text-slate-400">
                              {new Date(pm.createdAt).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </td>
                            <td className="py-2.5 px-3 font-sans">
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                                {pm.method}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-400 font-sans">
                              {pm.referenceNumber && (
                                <span className="font-mono text-slate-300 block">Ref: {pm.referenceNumber}</span>
                              )}
                              <span>{pm.notes || '-'}</span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-emerald-400">
                              ₹{Number(pm.amount).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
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
    </>
  );
};
