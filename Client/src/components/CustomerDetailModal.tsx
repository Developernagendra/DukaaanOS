import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  MapPin,
  CreditCard,
  FileText,
  Clock,
  ArrowDownLeft,
  RotateCcw,
  Receipt,
  Scale,
  Printer,
  Share2,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { Customer } from './CustomerModal.js';
import { RecordPaymentModal } from './RecordPaymentModal.js';
import { PaymentReceiptModal, PaymentReceiptData } from './PaymentReceiptModal.js';
import { LedgerAdjustmentModal } from './LedgerAdjustmentModal.js';

interface LedgerEntry {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  referenceType?: string | null;
  referenceId?: string | null;
  reversalOfEntryId?: string | null;
  notes?: string | null;
  createdAt: string;
  recordedByUser?: {
    id: string;
    name: string;
  } | null;
}

interface CustomerSale {
  id: string;
  invoiceNumber: string;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
  items?: any[];
}

interface CustomerPayment {
  id: string;
  amount: number;
  paymentMethod: string;
  referenceNumber?: string | null;
  notes?: string | null;
  createdAt: string;
  recordedByUser?: {
    id: string;
    name: string;
  } | null;
}

interface CustomerDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string | null;
  onCustomerUpdated: () => void;
}

export const CustomerDetailModal: React.FC<CustomerDetailModalProps> = ({
  isOpen,
  onClose,
  customerId,
  onCustomerUpdated,
}) => {
  const { language } = useLanguage();
  const { activeRole, activeShop } = useAuth();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [activeTab, setActiveTab] = useState<'LEDGER' | 'SALES' | 'PAYMENTS'>('LEDGER');

  // Tab Data
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [sales, setSales] = useState<CustomerSale[]>([]);
  const [payments, setPayments] = useState<CustomerPayment[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Child Modals
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);
  const [entryToReverse, setEntryToReverse] = useState<any | null>(null);
  const [receiptModalData, setReceiptModalData] = useState<PaymentReceiptData | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  // Fetch Customer Profile
  const fetchCustomer = async () => {
    if (!customerId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await apiRequest<Customer>(`/customers/${customerId}`);
      setCustomer(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load customer profile');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Tab Specific Data
  const fetchTabData = async () => {
    if (!customerId) return;
    try {
      if (activeTab === 'LEDGER') {
        const res = await apiRequest<{ items?: LedgerEntry[]; entries?: LedgerEntry[] }>(
          `/customers/${customerId}/ledger?limit=100`
        );
        setLedgerEntries(res.items || res.entries || []);
      } else if (activeTab === 'SALES') {
        const res = await apiRequest<{ items?: CustomerSale[]; sales?: CustomerSale[] }>(
          `/customers/${customerId}/sales?limit=50`
        );
        setSales(res.items || res.sales || []);
      } else if (activeTab === 'PAYMENTS') {
        const res = await apiRequest<{ items?: CustomerPayment[]; payments?: CustomerPayment[] }>(
          `/customers/${customerId}/payments?limit=50`
        );
        setPayments(res.items || res.payments || []);
      }
    } catch (err: any) {
      console.error('Error fetching tab data:', err);
    }
  };

  useEffect(() => {
    if (isOpen && customerId) {
      fetchCustomer();
      fetchTabData();
    }
  }, [isOpen, customerId, activeTab]);

  if (!isOpen || !customerId) return null;

  const currentBal = Number(customer?.currentBalance) || 0;
  const creditLimit = Number(customer?.creditLimit) || 0;
  const creditUtilizedPercent =
    creditLimit > 0 ? Math.min(100, Math.round((currentBal / creditLimit) * 100)) : 0;

  // Send WhatsApp Reminder
  const handleWhatsAppReminder = () => {
    if (!customer?.phone) return;
    const shopName = activeShop?.name || 'हमारी दुकान';
    const message =
      language === 'hi'
        ? `नमस्ते ${customer.name} जी, ${shopName} पर आपका कुल बकाया उधारी हिसाब ₹${currentBal.toFixed(2)} है। कृपया समय पर भुगतान करने का कष्ट करें। धन्यवाद!`
        : `Dear ${customer.name}, your total outstanding balance at ${shopName} is ₹${currentBal.toFixed(2)}. Kindly settle the payment at your earliest convenience. Thank you!`;
    const cleanPhone = customer.phone.replace(/\D/g, '');
    const url = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const handlePaymentSuccess = (receiptData: PaymentReceiptData) => {
    setReceiptModalData(receiptData);
    setIsReceiptModalOpen(true);
    fetchCustomer();
    fetchTabData();
    onCustomerUpdated();
  };

  const handleAdjustmentSuccess = () => {
    fetchCustomer();
    fetchTabData();
    onCustomerUpdated();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Header Bar */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-white">{customer?.name || 'Customer Profile'}</h3>
                {customer && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                      currentBal > 0
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    }`}
                  >
                    {currentBal > 0 ? (language === 'hi' ? 'बकायादार' : 'Has Balance') : (language === 'hi' ? 'चुकता' : 'Settled')}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">{customer?.phone}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 mx-6 mt-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs">
            {error}
          </div>
        )}

        {/* Customer Balance & Quick Stats Card */}
        <div className="p-6 bg-slate-950/80 border-b border-slate-800">
          {loading && !customer && (
            <div className="text-center py-4 text-xs text-slate-400">Loading profile...</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Outstanding Balance */}
            <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
              <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                {language === 'hi' ? 'कुल बकाया उधारी' : 'Current Outstanding Balance'}
              </span>
              <div className={`text-2xl font-bold mt-1 ${currentBal > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                ₹{currentBal.toFixed(2)}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {currentBal > 0
                  ? (language === 'hi' ? 'ग्राहक से लेने बाकी हैं' : 'Amount to collect')
                  : (language === 'hi' ? 'कोई बकाया नहीं है' : 'All accounts settled')}
              </p>
            </div>

            {/* Credit Limit & Utilization */}
            <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-xl">
              <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                {language === 'hi' ? 'उधारी सीमा' : 'Credit Limit'}
              </span>
              <div className="text-xl font-bold text-white mt-1">
                {creditLimit > 0 ? `₹${creditLimit.toFixed(2)}` : (language === 'hi' ? 'असीमित (Unlimited)' : 'Unlimited')}
              </div>
              {creditLimit > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>{creditUtilizedPercent}% used</span>
                    <span>Remaining: ₹{Math.max(0, creditLimit - currentBal).toFixed(2)}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        creditUtilizedPercent > 90 ? 'bg-rose-500' : creditUtilizedPercent > 70 ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${creditUtilizedPercent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col justify-center space-y-2">
              <button
                onClick={() => setIsRecordPaymentOpen(true)}
                disabled={currentBal <= 0}
                className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-colors shadow-lg shadow-emerald-950/40 flex items-center justify-center space-x-1.5"
              >
                <ArrowDownLeft className="w-4 h-4" />
                <span>{language === 'hi' ? 'उधारी जमा करें (वसूली)' : 'Collect Payment'}</span>
              </button>

              <div className="flex space-x-2">
                {currentBal > 0 && (
                  <button
                    onClick={handleWhatsAppReminder}
                    className="flex-1 py-2 px-2 bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-800/60 rounded-xl text-xs font-medium transition-colors flex items-center justify-center space-x-1"
                    title="Send WhatsApp Reminder"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                )}

                {(activeRole === 'OWNER' || activeRole === 'MANAGER') && (
                  <button
                    onClick={() => {
                      setEntryToReverse(null);
                      setIsAdjustmentOpen(true);
                    }}
                    className="flex-1 py-2 px-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-medium transition-colors flex items-center justify-center space-x-1"
                    title="Manual Audit Adjustment"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'एडजस्ट' : 'Adjust'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Optional Address & Notes */}
          {(customer?.address || customer?.notes) && (
            <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap gap-4 text-xs text-slate-400">
              {customer.address && (
                <div className="flex items-center space-x-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-500" />
                  <span>{customer.address}</span>
                </div>
              )}
              {customer.notes && (
                <div className="flex items-center space-x-1.5 italic">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span>"{customer.notes}"</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="px-6 border-b border-slate-800 flex space-x-6 bg-slate-950">
          <button
            onClick={() => setActiveTab('LEDGER')}
            className={`py-3 text-xs font-semibold border-b-2 transition-colors flex items-center space-x-2 ${
              activeTab === 'LEDGER'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{language === 'hi' ? 'खाता विवरण (Ledger)' : 'Ledger Entries'}</span>
            <span className="text-[10px] px-1.5 py-0.2 bg-slate-800 rounded-full text-slate-300">
              {ledgerEntries.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('SALES')}
            className={`py-3 text-xs font-semibold border-b-2 transition-colors flex items-center space-x-2 ${
              activeTab === 'SALES'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>{language === 'hi' ? 'खरीदारी के बिल (Sales)' : 'Purchase Sales'}</span>
          </button>

          <button
            onClick={() => setActiveTab('PAYMENTS')}
            className={`py-3 text-xs font-semibold border-b-2 transition-colors flex items-center space-x-2 ${
              activeTab === 'PAYMENTS'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>{language === 'hi' ? 'जमा पर्चियां (Payments)' : 'Payment Slips'}</span>
          </button>
        </div>

        {/* Tab Content Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {/* TAB 1: LEDGER */}
          {activeTab === 'LEDGER' && (
            <div className="space-y-3">
              {ledgerEntries.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  {language === 'hi' ? 'इस खाते में अभी कोई लेनदेन दर्ज नहीं है।' : 'No ledger transactions recorded yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono">
                        <th className="pb-2.5">{language === 'hi' ? 'दिनांक' : 'Date/Time'}</th>
                        <th className="pb-2.5">{language === 'hi' ? 'प्रकार' : 'Transaction'}</th>
                        <th className="pb-2.5 text-right">{language === 'hi' ? 'उधार (+Debit)' : 'Debit (+)'}</th>
                        <th className="pb-2.5 text-right">{language === 'hi' ? 'जमा (-Credit)' : 'Credit (-)'}</th>
                        <th className="pb-2.5 text-right">{language === 'hi' ? 'बाकी बैलेंस' : 'Balance'}</th>
                        <th className="pb-2.5">{language === 'hi' ? 'विवरण' : 'Notes/Recorded By'}</th>
                        {(activeRole === 'OWNER' || activeRole === 'MANAGER') && (
                          <th className="pb-2.5 text-right">{language === 'hi' ? 'कार्रवाई' : 'Action'}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {ledgerEntries.map((entry) => {
                        const isDebit =
                          entry.type === 'CREDIT_SALE' ||
                          entry.type === 'DEBIT_ADJUSTMENT' ||
                          entry.type === 'OPENING_BALANCE';
                        const isCredit =
                          entry.type === 'PAYMENT_RECEIVED' ||
                          entry.type === 'CREDIT_ADJUSTMENT' ||
                          entry.type === 'RETURN_CREDIT';

                        const formattedDate = new Date(entry.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        });

                        return (
                          <tr key={entry.id} className="hover:bg-slate-800/30 transition-colors">
                            <td className="py-2.5 text-slate-400 whitespace-nowrap">{formattedDate}</td>
                            <td className="py-2.5">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                  entry.type === 'CREDIT_SALE'
                                    ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                                    : entry.type === 'PAYMENT_RECEIVED'
                                    ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                                    : entry.type === 'RETURN_CREDIT'
                                    ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/20'
                                    : entry.type === 'REVERSAL'
                                    ? 'bg-purple-500/10 text-purple-300 border border-purple-500/20'
                                    : 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                                }`}
                              >
                                {entry.type}
                              </span>
                            </td>
                            <td className="py-2.5 text-right font-bold text-rose-400">
                              {isDebit ? `₹${Number(entry.amount).toFixed(2)}` : '—'}
                            </td>
                            <td className="py-2.5 text-right font-bold text-emerald-400">
                              {isCredit ? `₹${Number(entry.amount).toFixed(2)}` : '—'}
                            </td>
                            <td className="py-2.5 text-right font-bold text-white">
                              ₹{Number(entry.balanceAfter).toFixed(2)}
                            </td>
                            <td className="py-2.5 text-slate-400 max-w-xs truncate font-sans">
                              {entry.notes && <span className="text-slate-300">{entry.notes} </span>}
                              {entry.recordedByUser && (
                                <span className="text-[10px] text-slate-500">
                                  ({entry.recordedByUser.name})
                                </span>
                              )}
                            </td>
                            {(activeRole === 'OWNER' || activeRole === 'MANAGER') && (
                              <td className="py-2.5 text-right whitespace-nowrap font-sans">
                                {!entry.reversalOfEntryId && entry.type !== 'REVERSAL' && (
                                  <button
                                    onClick={() => {
                                      setEntryToReverse(entry);
                                      setIsAdjustmentOpen(true);
                                    }}
                                    className="p-1 text-slate-500 hover:text-amber-400 hover:bg-slate-800 rounded transition-colors"
                                    title="Reverse this transaction"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SALES */}
          {activeTab === 'SALES' && (
            <div className="space-y-3">
              {sales.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  {language === 'hi' ? 'इस ग्राहक के नाम पर कोई बिक्री दर्ज नहीं है।' : 'No sales invoices recorded for this customer.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono">
                        <th className="pb-2.5">Invoice #</th>
                        <th className="pb-2.5">Date</th>
                        <th className="pb-2.5 text-right">Grand Total</th>
                        <th className="pb-2.5 text-right">Paid</th>
                        <th className="pb-2.5 text-right">Udhaar Due</th>
                        <th className="pb-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {sales.map((sale) => (
                        <tr key={sale.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-2.5 font-bold text-white">{sale.invoiceNumber}</td>
                          <td className="py-2.5 text-slate-400">
                            {new Date(sale.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-2.5 text-right text-slate-200 font-bold">
                            ₹{Number(sale.grandTotal).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-right text-emerald-400">
                            ₹{Number(sale.paidAmount).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-right text-rose-400 font-bold">
                            ₹{Number(sale.dueAmount).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-right">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                sale.status === 'COMPLETED'
                                  ? 'bg-emerald-500/10 text-emerald-300'
                                  : 'bg-rose-500/10 text-rose-300'
                              }`}
                            >
                              {sale.status}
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
            <div className="space-y-3">
              {payments.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  {language === 'hi' ? 'इस ग्राहक की कोई जमा रसीद नहीं है।' : 'No payment receipts found.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-mono">
                        <th className="pb-2.5">Date</th>
                        <th className="pb-2.5">Method</th>
                        <th className="pb-2.5 text-right">Amount Received</th>
                        <th className="pb-2.5">Txn / Ref</th>
                        <th className="pb-2.5">Collected By</th>
                        <th className="pb-2.5 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {payments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-2.5 text-slate-400">
                            {new Date(p.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-2.5">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">
                              {p.paymentMethod}
                            </span>
                          </td>
                          <td className="py-2.5 text-right text-emerald-400 font-bold text-sm">
                            ₹{Number(p.amount).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-slate-400">{p.referenceNumber || '—'}</td>
                          <td className="py-2.5 text-slate-400 font-sans">{p.recordedByUser?.name || 'Staff'}</td>
                          <td className="py-2.5 text-right font-sans">
                            <button
                              onClick={() => {
                                setReceiptModalData({
                                  paymentId: p.id,
                                  receiptNumber: p.referenceNumber || p.id.substring(0, 8).toUpperCase(),
                                  referenceNumber: p.referenceNumber,
                                  date: p.createdAt,
                                  customerName: customer?.name || 'Customer',
                                  customerPhone: customer?.phone || '',
                                  amount: Number(p.amount),
                                  paymentMethod: p.paymentMethod,
                                  previousBalance: currentBal,
                                  remainingBalance: currentBal,
                                  notes: p.notes,
                                  receivedBy: p.recordedByUser?.name,
                                });
                                setIsReceiptModalOpen(true);
                              }}
                              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] font-medium transition-colors"
                            >
                              <Printer className="w-3 h-3 inline mr-1" />
                              Slip
                            </button>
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

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 flex justify-between items-center bg-slate-950 text-xs">
          <span className="text-slate-500 font-mono">ID: {customer?.id}</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium transition-colors"
          >
            {language === 'hi' ? 'बंद करें' : 'Close'}
          </button>
        </div>
      </div>

      {/* Child Modals */}
      {customer && (
        <>
          <RecordPaymentModal
            isOpen={isRecordPaymentOpen}
            onClose={() => setIsRecordPaymentOpen(false)}
            customer={{
              id: customer.id,
              name: customer.name,
              phone: customer.phone,
              currentBalance: customer.currentBalance,
            }}
            onSuccess={handlePaymentSuccess}
          />

          <LedgerAdjustmentModal
            isOpen={isAdjustmentOpen}
            onClose={() => {
              setIsAdjustmentOpen(false);
              setEntryToReverse(null);
            }}
            customerId={customer.id}
            customerName={customer.name}
            currentBalance={customer.currentBalance}
            entryToReverse={entryToReverse}
            onSuccess={handleAdjustmentSuccess}
          />

          <PaymentReceiptModal
            isOpen={isReceiptModalOpen}
            onClose={() => setIsReceiptModalOpen(false)}
            data={receiptModalData}
          />
        </>
      )}
    </div>
  );
};
