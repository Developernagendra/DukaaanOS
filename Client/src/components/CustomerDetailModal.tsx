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
import { Badge, Button } from './ui/index.js';

interface LedgerEntry {
  id: string;
  type: string;
  amount: number;
  balanceBefore?: number;
  balanceAfter: number;
  referenceType?: string | null;
  referenceId?: string | null;
  referenceNumber?: string | null;
  reversalOfEntryId?: string | null;
  isReversed?: boolean;
  reason?: string | null;
  adjustmentDate?: string | null;
  notes?: string | null;
  createdAt: string;
  createdByUser?: {
    id: string;
    name: string;
  } | null;
  recordedByUser?: {
    id: string;
    name: string;
  } | null;
}

function getLedgerEntryDisplayMeta(entry: LedgerEntry, isHi: boolean) {
  const isOpening = entry.referenceType === 'OPENING_BALANCE';
  const prevBal = Number(entry.balanceBefore ?? entry.balanceAfter);
  const newBal = Number(entry.balanceAfter);

  if (isOpening) {
    return {
      label: isHi ? 'प्रारंभिक बकाया' : 'Opening Balance',
      variant: 'warning' as const,
      isDebit: true,
    };
  }
  if (entry.type === 'CREDIT_SALE') {
    return {
      label: isHi ? 'उधार बिक्री' : 'Credit Sale',
      variant: 'danger' as const,
      isDebit: true,
    };
  }
  if (entry.type === 'DEBIT_ADJUSTMENT') {
    return {
      label: isHi ? 'डेबिट एडजस्टमेंट' : 'Debit Adj.',
      variant: 'danger' as const,
      isDebit: true,
    };
  }
  if (entry.type === 'PAYMENT_RECEIVED') {
    return {
      label: isHi ? 'भुगतान प्राप्त' : 'Payment',
      variant: 'success' as const,
      isDebit: false,
    };
  }
  if (entry.type === 'CREDIT_ADJUSTMENT') {
    return {
      label: isHi ? 'क्रेडिट एडजस्टमेंट' : 'Credit Adj.',
      variant: 'success' as const,
      isDebit: false,
    };
  }
  if (entry.type === 'RETURN_CREDIT') {
    return {
      label: isHi ? 'सामान वापसी' : 'Return Credit',
      variant: 'info' as const,
      isDebit: false,
    };
  }
  if (entry.type === 'REVERSAL') {
    return {
      label: isHi ? 'रिवर्सल' : 'Reversal',
      variant: 'neutral' as const,
      isDebit: newBal >= prevBal,
    };
  }
  return {
    label: entry.type,
    variant: 'warning' as const,
    isDebit: newBal >= prevBal,
  };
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
  const pendingOrderAmt = Number(customer?.pendingOrderAmount) || 0;
  const totalPurchases = Number(customer?.totalPurchases) || 0;
  const creditLimit = Number(customer?.creditLimit) || 0;

  // Contact / Send WhatsApp Reminder
  const handleWhatsAppReminder = () => {
    if (!customer?.phone) return;
    const shopName = activeShop?.name || 'हमारी दुकान';
    const totalDue = currentBal + pendingOrderAmt;
    const message =
      totalDue > 0
        ? language === 'hi'
          ? `नमस्ते ${customer.name} जी, ${shopName} पर आपका कुल बकाया हिसाब ₹${totalDue.toFixed(2)} है। कृपया समय पर भुगतान करने का कष्ट करें। धन्यवाद!`
          : `Dear ${customer.name}, your pending payment at ${shopName} is ₹${totalDue.toFixed(2)}. Kindly settle at your convenience. Thank you!`
        : language === 'hi'
        ? `नमस्ते ${customer.name} जी, ${shopName} से जुड़ने के लिए धन्यवाद!`
        : `Hello ${customer.name}, thank you for shopping with ${shopName}!`;
    const cleanPhone = customer.phone.replace(/\D/g, '').slice(-10);
    const url = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl shadow-xl overflow-hidden flex flex-col max-h-[95dvh]">
        {/* Header Bar */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-sm font-bold text-slate-900">{customer?.name || 'Customer Profile'}</h3>
                {customer?.isPhoneVerified && (
                  <Badge variant="success" dot>Verified Mobile</Badge>
                )}
                {customer && (
                  <Badge variant={currentBal + pendingOrderAmt > 0 ? 'danger' : 'success'} dot>
                    {currentBal + pendingOrderAmt > 0
                      ? language === 'hi' ? 'बकायादार' : 'Has Balance'
                      : language === 'hi' ? 'चुकता' : 'Settled'}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">{customer?.phone}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 mx-6 mt-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
            {error}
          </div>
        )}

        {/* Customer Balance & Quick Stats Card */}
        <div className="p-6 bg-slate-50/60 border-b border-slate-200">
          {loading && !customer && (
            <div className="text-center py-4 text-xs text-slate-500">Loading profile...</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Outstanding Balance */}
            <div className="p-4 bg-white border border-slate-200/80 rounded-xl shadow-sm">
              <span className="text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                {language === 'hi' ? 'कुल बकाया उधारी' : 'Outstanding Balance'}
              </span>
              <div className={`text-2xl font-bold font-mono mt-1 ${currentBal > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                ₹{currentBal.toFixed(2)}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {currentBal > 0
                  ? (language === 'hi' ? 'ग्राहक से लेने बाकी हैं' : 'Amount to collect')
                  : (language === 'hi' ? 'कोई बकाया नहीं है' : 'All accounts settled')}
              </p>
            </div>

            {/* Total Purchases & Credit Limit */}
            <div className="p-4 bg-white border border-slate-200/80 rounded-xl shadow-sm">
              <span className="text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                {language === 'hi' ? 'कुल खरीदारी (POS + Online)' : 'Total Purchases'}
              </span>
              <div className="text-xl font-bold text-indigo-600 font-mono mt-1">
                ₹{totalPurchases.toFixed(2)}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {pendingOrderAmt > 0
                  ? `Pending online order: ₹${pendingOrderAmt.toFixed(2)}`
                  : creditLimit > 0
                  ? `Credit limit: ₹${creditLimit.toFixed(2)}`
                  : `${customer?.onlineOrdersCount || 0} online order(s)`}
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col justify-center space-y-2">
              <Button
                variant="success"
                onClick={() => setIsRecordPaymentOpen(true)}
                disabled={currentBal <= 0}
                className="w-full"
              >
                <ArrowDownLeft className="w-4 h-4 mr-1.5" />
                <span>{language === 'hi' ? 'उधारी जमा करें (वसूली)' : 'Collect Payment'}</span>
              </Button>

              <div className="flex space-x-2">
                {customer?.phone && (
                  <button
                    onClick={handleWhatsAppReminder}
                    className="flex-1 py-1.5 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-1"
                    title="Contact on WhatsApp"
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
                    className="flex-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center space-x-1"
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
            <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap gap-4 text-xs text-slate-500">
              {customer.address && (
                <div className="flex items-center space-x-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{customer.address}</span>
                </div>
              )}
              {customer.notes && (
                <div className="flex items-center space-x-1.5 italic">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>"{customer.notes}"</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="px-6 border-b border-slate-200 flex space-x-6 bg-white">
          <button
            onClick={() => setActiveTab('LEDGER')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center space-x-2 ${
              activeTab === 'LEDGER'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{language === 'hi' ? 'खाता विवरण (Ledger)' : 'Ledger Entries'}</span>
            <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 rounded-full text-slate-600">
              {ledgerEntries.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('SALES')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center space-x-2 ${
              activeTab === 'SALES'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>{language === 'hi' ? 'खरीदारी के बिल (Sales)' : 'Purchase Sales'}</span>
          </button>

          <button
            onClick={() => setActiveTab('PAYMENTS')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center space-x-2 ${
              activeTab === 'PAYMENTS'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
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
                <div className="py-12 text-center text-slate-400 text-xs">
                  {language === 'hi' ? 'इस खाते में अभी कोई लेनदेन दर्ज नहीं है।' : 'No ledger transactions recorded yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold text-[11px]">
                        <th className="pb-2.5 pr-3">{language === 'hi' ? 'दिनांक/समय' : 'Date/Time'}</th>
                        <th className="pb-2.5 pr-3">{language === 'hi' ? 'प्रकार' : 'Type'}</th>
                        <th className="pb-2.5 pr-3 text-right">{language === 'hi' ? 'डेबिट (+)' : 'Debit (+)'}</th>
                        <th className="pb-2.5 pr-3 text-right">{language === 'hi' ? 'क्रेडिट (−)' : 'Credit (−)'}</th>
                        <th className="pb-2.5 pr-3 text-right">{language === 'hi' ? 'पिछला' : 'Prev Bal'}</th>
                        <th className="pb-2.5 pr-3 text-right">{language === 'hi' ? 'नया बैलेंस' : 'New Bal'}</th>
                        <th className="pb-2.5 pr-3">{language === 'hi' ? 'कारण / रेफरेंस / द्वारा' : 'Reason / Ref / By'}</th>
                        {(activeRole === 'OWNER' || activeRole === 'MANAGER') && (
                          <th className="pb-2.5 text-right">{language === 'hi' ? 'कार्रवाई' : 'Action'}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {ledgerEntries.map((entry) => {
                        const meta = getLedgerEntryDisplayMeta(entry, language === 'hi');
                        const isDebit = meta.isDebit;
                        const isCredit = !meta.isDebit;
                        const author = entry.createdByUser || entry.recordedByUser;
                        const primaryReason = entry.reason || entry.notes;
                        const showExtraNotes =
                          entry.notes && entry.reason && entry.notes.trim() !== entry.reason.trim();

                        const formattedDate = new Date(entry.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                        const adjDateLabel = entry.adjustmentDate
                          ? new Date(entry.adjustmentDate).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : null;

                        return (
                          <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap align-top">
                              <div>{formattedDate}</div>
                              {adjDateLabel && (
                                <div className="text-[10px] text-slate-400 font-sans">
                                  {language === 'hi' ? 'प्रभावी:' : 'Eff:'} {adjDateLabel}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 align-top">
                              <div className="flex flex-col items-start gap-1">
                                <Badge variant={meta.variant} size="sm">
                                  {meta.label}
                                </Badge>
                                {entry.isReversed && (
                                  <span className="text-[9px] uppercase font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-sans">
                                    {language === 'hi' ? 'रिवर्स किया गया' : 'Reversed'}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 text-right font-bold text-rose-600 align-top whitespace-nowrap">
                              {isDebit ? `₹${Number(entry.amount).toFixed(2)}` : '—'}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-bold text-emerald-600 align-top whitespace-nowrap">
                              {isCredit ? `₹${Number(entry.amount).toFixed(2)}` : '—'}
                            </td>
                            <td className="py-2.5 pr-3 text-right text-slate-500 align-top whitespace-nowrap">
                              {entry.balanceBefore !== undefined
                                ? `₹${Number(entry.balanceBefore).toFixed(2)}`
                                : '—'}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-bold text-slate-900 align-top whitespace-nowrap">
                              ₹{Number(entry.balanceAfter).toFixed(2)}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600 max-w-xs font-sans align-top">
                              {primaryReason && (
                                <div className="text-slate-800 leading-snug">{primaryReason}</div>
                              )}
                              {showExtraNotes && (
                                <div className="text-[11px] text-slate-500 italic mt-0.5">
                                  {entry.notes}
                                </div>
                              )}
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-400 mt-0.5">
                                {entry.referenceNumber && (
                                  <span className="font-mono text-indigo-600">
                                    Ref: {entry.referenceNumber}
                                  </span>
                                )}
                                {author?.name && (
                                  <span>
                                    {language === 'hi' ? 'द्वारा:' : 'By:'} {author.name}
                                  </span>
                                )}
                              </div>
                            </td>
                            {(activeRole === 'OWNER' || activeRole === 'MANAGER') && (
                              <td className="py-2.5 text-right whitespace-nowrap font-sans align-top">
                                {!entry.reversalOfEntryId &&
                                  !entry.isReversed &&
                                  entry.type !== 'REVERSAL' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEntryToReverse(entry);
                                        setIsAdjustmentOpen(true);
                                      }}
                                      className="p-1 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded transition-colors"
                                      title={
                                        language === 'hi'
                                          ? 'इस लेनदेन को निरस्त करें'
                                          : 'Reverse this transaction'
                                      }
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

          {/* TAB 2: SALES & ONLINE ORDERS */}
          {activeTab === 'SALES' && (
            <div className="space-y-6">
              {customer?.onlineOrders && customer.onlineOrders.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    Online Marketplace Orders ({customer.onlineOrders.length})
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold text-[11px]">
                          <th className="py-2 px-3">Order #</th>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Method</th>
                          <th className="py-2 px-3 text-right">Amount</th>
                          <th className="py-2 px-3 text-right">Payment</th>
                          <th className="py-2 px-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {customer.onlineOrders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-bold text-slate-900">#{ord.orderNumber}</td>
                            <td className="py-2 px-3 text-slate-500">
                              {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </td>
                            <td className="py-2 px-3 font-sans">{ord.paymentMethod}</td>
                            <td className="py-2 px-3 text-right font-bold">₹{ord.totalAmount.toFixed(2)}</td>
                            <td className="py-2 px-3 text-right">
                              <Badge variant={ord.paymentStatus === 'PAID' ? 'success' : 'warning'} size="sm">
                                {ord.paymentStatus}
                              </Badge>
                            </td>
                            <td className="py-2 px-3 text-right">
                              <Badge variant={ord.status === 'DELIVERED' ? 'success' : 'info'} size="sm">
                                {ord.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {sales.length === 0 && (!customer?.onlineOrders || customer.onlineOrders.length === 0) ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  {language === 'hi' ? 'इस ग्राहक के नाम पर कोई बिक्री दर्ज नहीं है।' : 'No sales invoices or online orders recorded for this customer.'}
                </div>
              ) : sales.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold text-[11px]">
                        <th className="pb-2.5">Invoice #</th>
                        <th className="pb-2.5">Date</th>
                        <th className="pb-2.5 text-right">Grand Total</th>
                        <th className="pb-2.5 text-right">Paid</th>
                        <th className="pb-2.5 text-right">Udhaar Due</th>
                        <th className="pb-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {sales.map((sale) => (
                        <tr key={sale.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2.5 font-bold text-slate-900">{sale.invoiceNumber}</td>
                          <td className="py-2.5 text-slate-500">
                            {new Date(sale.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-2.5 text-right text-slate-900 font-bold">
                            ₹{Number(sale.grandTotal).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-right text-emerald-600">
                            ₹{Number(sale.paidAmount).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-right text-rose-600 font-bold">
                            ₹{Number(sale.dueAmount).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-right">
                            <Badge variant={sale.status === 'COMPLETED' ? 'success' : 'danger'} size="sm">
                              {sale.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          )}

          {/* TAB 3: PAYMENTS */}
          {activeTab === 'PAYMENTS' && (
            <div className="space-y-3">
              {payments.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  {language === 'hi' ? 'इस ग्राहक की कोई जमा रसीद नहीं है।' : 'No payment receipts found.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold text-[11px]">
                        <th className="pb-2.5">Date</th>
                        <th className="pb-2.5">Method</th>
                        <th className="pb-2.5 text-right">Amount Received</th>
                        <th className="pb-2.5">Txn / Ref</th>
                        <th className="pb-2.5">Collected By</th>
                        <th className="pb-2.5 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {payments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2.5 text-slate-500">
                            {new Date(p.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-2.5">
                            <Badge variant="neutral" size="sm">
                              {p.paymentMethod}
                            </Badge>
                          </td>
                          <td className="py-2.5 text-right text-emerald-600 font-bold text-sm">
                            ₹{Number(p.amount).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-slate-500">{p.referenceNumber || '—'}</td>
                          <td className="py-2.5 text-slate-600 font-sans">{p.recordedByUser?.name || 'Staff'}</td>
                          <td className="py-2.5 text-right font-sans">
                            <Button
                              variant="secondary"
                              size="sm"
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
                            >
                              <Printer className="w-3.5 h-3.5 mr-1" />
                              Slip
                            </Button>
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
        <div className="px-6 py-3 border-t border-slate-100 flex justify-between items-center bg-slate-50/50 text-xs">
          <span className="text-slate-400 font-mono text-[11px]">ID: {customer?.id}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={onClose}
          >
            {language === 'hi' ? 'बंद करें' : 'Close'}
          </Button>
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
