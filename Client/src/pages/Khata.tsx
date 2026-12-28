import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  IndianRupee,
  Users,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Clock,
  Share2,
  ChevronRight,
  AlertCircle,
  Search,
  Scale,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { RecordPaymentModal } from '../components/RecordPaymentModal.js';
import { PaymentReceiptModal, PaymentReceiptData } from '../components/PaymentReceiptModal.js';
import { CustomerDetailModal } from '../components/CustomerDetailModal.js';
import { LedgerAdjustmentModal } from '../components/LedgerAdjustmentModal.js';
import { Badge, Button, Card, EmptyState } from '../components/ui/index.js';

interface KhataData {
  totalUdhaar?: number;
  totalMarketUdhaar?: number;
  totalDebtorsCount?: number;
  onlinePendingTotal?: number;
  onlineDebtorsCount?: number;
  todayCreditSales?: number;
  todayCollectionAmount?: number;
  todayPaymentsCollected?: number;
  topDebtors: Array<{
    id: string;
    name: string;
    phone: string;
    currentBalance: number;
    pendingOrderAmount?: number;
    creditLimit: number;
    notes?: string | null;
  }>;
  onlineOrderDebtors?: Array<{
    id: string;
    name: string;
    phone: string;
    currentBalance: number;
    pendingOrderAmount: number;
    totalPurchases: number;
    onlineOrdersCount: number;
  }>;
  recentEntries?: Array<{
    id: string;
    type: string;
    referenceType?: string | null;
    referenceNumber?: string | null;
    reason?: string | null;
    adjustmentDate?: string | null;
    amount: number;
    balanceBefore?: number;
    balanceAfter: number;
    notes?: string | null;
    createdAt: string;
    customer: {
      id: string;
      name: string;
      phone: string;
    } | null;
    createdByUser?: {
      id: string;
      name: string;
    } | null;
    recordedByUser?: {
      id: string;
      name: string;
    } | null;
  }>;
  recentActivity?: Array<{
    id: string;
    type: string;
    amount: number;
    balanceAfter: number;
    notes?: string | null;
    createdAt: string;
    customer: {
      id: string;
      name: string;
      phone: string;
    };
    recordedByUser?: {
      id: string;
      name: string;
    } | null;
  }>;
}

export const Khata: React.FC = () => {
  const { t, language } = useLanguage();
  const { activeShop, activeRole } = useAuth();
  const canAdjustLedger = activeRole === 'OWNER' || activeRole === 'MANAGER';

  const [khataData, setKhataData] = useState<KhataData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'DEBTORS' | 'ACTIVITY'>('DEBTORS');
  const [searchFilter, setSearchFilter] = useState('');

  // Modals
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [paymentCustomer, setPaymentCustomer] = useState<{
    id: string;
    name: string;
    phone: string;
    currentBalance: number;
  } | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const [receiptData, setReceiptData] = useState<PaymentReceiptData | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustCustomer, setAdjustCustomer] = useState<{
    id: string;
    name: string;
    currentBalance: number;
  } | null>(null);

  const fetchKhataOverview = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiRequest<KhataData>('/khata');
      setKhataData(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load Khata overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKhataOverview();
  }, [activeShop]);

  const handleWhatsAppReminder = (customer: { name: string; phone: string; currentBalance: number }) => {
    const shopName = activeShop?.name || 'हमारी दुकान';
    const message =
      language === 'hi'
        ? `नमस्ते ${customer.name} जी, ${shopName} पर आपका कुल बकाया उधारी हिसाब ₹${Number(customer.currentBalance).toFixed(2)} है। कृपया समय पर भुगतान करने का कष्ट करें। धन्यवाद!`
        : `Dear ${customer.name}, your total outstanding balance at ${shopName} is ₹${Number(customer.currentBalance).toFixed(2)}. Kindly settle the payment at your earliest convenience. Thank you!`;
    const cleanPhone = customer.phone.replace(/\D/g, '');
    const url = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const filteredDebtors = (khataData?.topDebtors || []).filter(
    (c) =>
      c.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      c.phone.includes(searchFilter.trim())
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {t('khataTitle')}
            </h1>
            <Badge variant="danger" dot>
              {language === 'hi' ? 'उधार बही' : 'Credit Ledger'}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">{t('khataSubtitle')}</p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {canAdjustLedger && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setAdjustCustomer(null);
                setIsAdjustModalOpen(true);
              }}
            >
              <Scale className="w-4 h-4 mr-1.5" />
              <span>{language === 'hi' ? 'एडजस्ट (Adjust)' : 'Adjust'}</span>
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchKhataOverview}
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{language === 'hi' ? 'रिफ्रेश' : 'Refresh'}</span>
          </Button>
        </div>
      </div>

      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Market Udhaar */}
        <Card className="p-4">
          <div className="flex justify-between items-start">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {language === 'hi' ? 'बाज़ार में कुल उधारी' : 'Market Udhaar'}
            </span>
            <div className="w-9 h-9 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-rose-600 font-mono mt-1">
            ₹{Number(khataData?.totalUdhaar ?? khataData?.totalMarketUdhaar ?? 0).toFixed(2)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {khataData?.onlinePendingTotal && khataData.onlinePendingTotal > 0
              ? `+ ₹${khataData.onlinePendingTotal.toFixed(2)} online pending`
              : language === 'hi'
              ? 'ग्राहकों से कुल वसूली बाकी'
              : 'Customer debt outstanding'}
          </p>
        </Card>

        {/* Active Debtors Count */}
        <Card className="p-4">
          <div className="flex justify-between items-start">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {language === 'hi' ? 'उधारी वाले ग्राहक' : 'Active Debtors'}
            </span>
            <div className="w-9 h-9 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-600 mt-1">
            {khataData?.totalDebtorsCount || 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {language === 'hi' ? 'जिन पर बकाया रकम है' : 'Accounts with balance'}
          </p>
        </Card>

        {/* Today's Credit Sales */}
        <Card className="p-4">
          <div className="flex justify-between items-start">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {language === 'hi' ? 'आज का नया उधार' : "Today's Credit"}
            </span>
            <div className="w-9 h-9 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono mt-1">
            ₹{Number(khataData?.todayCreditSales || 0).toFixed(2)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {language === 'hi' ? 'आज की उधारी बिक्री' : 'Credit extended today'}
          </p>
        </Card>

        {/* Today's Collections */}
        <Card className="p-4">
          <div className="flex justify-between items-start">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {language === 'hi' ? 'आज की वसूली' : "Today's Repayments"}
            </span>
            <div className="w-9 h-9 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-600 font-mono mt-1">
            ₹{Number(khataData?.todayCollectionAmount ?? khataData?.todayPaymentsCollected ?? 0).toFixed(2)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {language === 'hi' ? 'आज जमा की गई रकम' : 'Payments received'}
          </p>
        </Card>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center space-x-3 text-rose-700 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Tabs Card */}
      <Card className="overflow-hidden">
        {/* Navigation & Search header */}
        <div className="px-6 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
          <div className="flex space-x-6">
            <button
              onClick={() => setActiveTab('DEBTORS')}
              className={`pb-3 pt-1 text-xs font-bold border-b-2 transition-colors flex items-center space-x-2 ${
                activeTab === 'DEBTORS'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{language === 'hi' ? 'उधारी ग्राहक सूची' : 'Debtors Directory'}</span>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700 font-mono">
                {khataData?.totalDebtorsCount || 0}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('ACTIVITY')}
              className={`pb-3 pt-1 text-xs font-bold border-b-2 transition-colors flex items-center space-x-2 ${
                activeTab === 'ACTIVITY'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{language === 'hi' ? 'हाल की हलचल (Ledger Feed)' : 'Recent Ledger Activity'}</span>
            </button>
          </div>

          {activeTab === 'DEBTORS' && (
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder={language === 'hi' ? 'ग्राहक खोजें...' : 'Filter debtors...'}
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
              />
            </div>
          )}
        </div>

        {/* Tab 1: Debtors */}
        {activeTab === 'DEBTORS' && (
          <div>
            {filteredDebtors.length === 0 ? (
              <div className="py-16">
                <EmptyState
                  icon={<BookOpen className="w-10 h-10 text-slate-400" />}
                  title={language === 'hi' ? 'कोई बकाया उधारी नहीं है!' : 'No Outstanding Debtors!'}
                  description={
                    language === 'hi'
                      ? 'दुकान की सभी उधारी चुकता है। बहुत बढ़िया!'
                      : 'All customer accounts are settled with zero pending balance.'
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                      <th className="py-3 px-4">{language === 'hi' ? 'ग्राहक' : 'Customer'}</th>
                      <th className="py-3 px-4">{language === 'hi' ? 'मोबाइल' : 'Mobile'}</th>
                      <th className="py-3 px-4 text-right">{language === 'hi' ? 'उधारी सीमा' : 'Limit'}</th>
                      <th className="py-3 px-4 text-right">{language === 'hi' ? 'बकाया उधारी' : 'Amount Due'}</th>
                      <th className="py-3 px-4 text-right">{language === 'hi' ? 'त्वरित कार्रवाई' : 'Quick Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDebtors.map((c) => (
                      <tr
                        key={c.id}
                        className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                        onClick={() => {
                          setSelectedCustomerId(c.id);
                          setIsDetailModalOpen(true);
                        }}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors">
                            {c.name}
                          </div>
                          {c.notes && <div className="text-[11px] text-slate-400 italic">"{c.notes}"</div>}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">{c.phone}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-500">
                          {c.creditLimit > 0 ? `₹${Number(c.creditLimit).toFixed(2)}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          <span className="text-sm font-bold text-rose-600">
                            ₹{Number(c.currentBalance).toFixed(2)}
                          </span>
                        </td>
                        <td
                          className="py-3 px-4 text-right space-x-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => handleWhatsAppReminder(c)}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors inline-flex items-center space-x-1"
                            title="Send WhatsApp Reminder"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </button>

                          {canAdjustLedger && (
                            <button
                              onClick={() => {
                                setAdjustCustomer({
                                  id: c.id,
                                  name: c.name,
                                  currentBalance: Number(c.currentBalance) || 0,
                                });
                                setIsAdjustModalOpen(true);
                              }}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg text-xs font-semibold transition-colors inline-flex items-center space-x-1"
                              title={language === 'hi' ? 'खाता एडजस्ट करें' : 'Manual Ledger Adjustment'}
                            >
                              <Scale className="w-3.5 h-3.5" />
                              <span>{language === 'hi' ? 'एडजस्ट' : 'Adjust'}</span>
                            </button>
                          )}

                          <button
                            onClick={() => {
                              setPaymentCustomer(c);
                              setIsPaymentModalOpen(true);
                            }}
                            className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center space-x-1 shadow-sm"
                          >
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            <span>{language === 'hi' ? 'जमा करें' : 'Collect'}</span>
                          </button>

                          <button
                            onClick={() => {
                              setSelectedCustomerId(c.id);
                              setIsDetailModalOpen(true);
                            }}
                            className="p-1 text-slate-400 hover:text-indigo-600 rounded transition-colors inline-block"
                            title="View Full Ledger"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {khataData?.onlineOrderDebtors && khataData.onlineOrderDebtors.length > 0 && (
              <div className="border-t border-slate-200 p-4 sm:p-6 space-y-3 bg-indigo-50/30">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {language === 'hi' ? 'ऑनलाइन ऑर्डर बकाया (COD / Pending)' : 'Pending Online Order Payments'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Customers from online orders with pending payment collection
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-amber-700">
                    ₹{(khataData.onlinePendingTotal || 0).toFixed(2)}
                  </span>
                </div>
                <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                        <th className="py-2.5 px-4">Customer</th>
                        <th className="py-2.5 px-4">Mobile</th>
                        <th className="py-2.5 px-4 text-right">Online Orders</th>
                        <th className="py-2.5 px-4 text-right">Pending Payment</th>
                        <th className="py-2.5 px-4 text-right">Reminder</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {khataData.onlineOrderDebtors.map((oc) => (
                        <tr
                          key={oc.id}
                          onClick={() => {
                            setSelectedCustomerId(oc.id);
                            setIsDetailModalOpen(true);
                          }}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-2.5 px-4 font-semibold text-slate-900">{oc.name}</td>
                          <td className="py-2.5 px-4 font-mono">{oc.phone || '—'}</td>
                          <td className="py-2.5 px-4 text-right">{oc.onlineOrdersCount}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-amber-700">
                            ₹{oc.pendingOrderAmount.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            {oc.phone && (
                              <button
                                onClick={() =>
                                  handleWhatsAppReminder({
                                    name: oc.name,
                                    phone: oc.phone,
                                    currentBalance: oc.pendingOrderAmount,
                                  })
                                }
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold inline-flex items-center space-x-1"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Activity */}
        {activeTab === 'ACTIVITY' && (
          <div className="p-6">
            {(khataData?.recentEntries || khataData?.recentActivity || []).length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                {language === 'hi' ? 'हाल में कोई खाता गतिविधि दर्ज नहीं है।' : 'No recent ledger activity recorded.'}
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                {(khataData?.recentEntries || khataData?.recentActivity || []).map((act) => {
                  const prevBal = Number((act as any).balanceBefore ?? act.balanceAfter);
                  const newBal = Number(act.balanceAfter);
                  const isDebit =
                    act.type === 'CREDIT_SALE' ||
                    act.type === 'DEBIT_ADJUSTMENT' ||
                    (act.type === 'REVERSAL' && newBal >= prevBal);
                  const author = (act as any).createdByUser || act.recordedByUser;
                  const description = (act as any).reason || act.notes || 'Ledger event';
                  const refNum = (act as any).referenceNumber;
                  const isOpening = (act as any).referenceType === 'OPENING_BALANCE';
                  const formattedTime = new Date(act.createdAt).toLocaleString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={act.id}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 hover:bg-slate-100/60 transition-colors"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                            isDebit
                              ? 'bg-rose-50 text-rose-600 border border-rose-200'
                              : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                          }`}
                        >
                          {isDebit ? '+' : '-'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="font-bold text-slate-900">
                              {act.customer?.name || 'Customer'}
                            </span>
                            <Badge variant={isDebit ? 'danger' : 'success'} size="sm">
                              {isOpening ? 'OPENING_BALANCE' : act.type}
                            </Badge>
                            {refNum && (
                              <span className="text-[10px] font-mono text-indigo-600">
                                Ref: {refNum}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {description}
                            {author?.name ? ` · ${language === 'hi' ? 'द्वारा' : 'By'} ${author.name}` : ''}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            ₹{prevBal.toFixed(2)} → ₹{newBal.toFixed(2)}
                          </div>
                        </div>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <div
                          className={`text-sm font-bold font-mono ${
                            isDebit ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {isDebit ? '+' : '-'}₹{Number(act.amount).toFixed(2)}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{formattedTime}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {khataData?.onlineOrderDebtors && khataData.onlineOrderDebtors.length > 0 && (
              <div className="border-t border-slate-200 p-4 sm:p-6 space-y-3 bg-indigo-50/30">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {language === 'hi' ? 'ऑनलाइन ऑर्डर बकाया (COD / Pending)' : 'Pending Online Order Payments'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Customers from online orders with pending payment collection
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-amber-700">
                    ₹{(khataData.onlinePendingTotal || 0).toFixed(2)}
                  </span>
                </div>
                <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                        <th className="py-2.5 px-4">Customer</th>
                        <th className="py-2.5 px-4">Mobile</th>
                        <th className="py-2.5 px-4 text-right">Online Orders</th>
                        <th className="py-2.5 px-4 text-right">Pending Payment</th>
                        <th className="py-2.5 px-4 text-right">Reminder</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {khataData.onlineOrderDebtors.map((oc) => (
                        <tr
                          key={oc.id}
                          onClick={() => {
                            setSelectedCustomerId(oc.id);
                            setIsDetailModalOpen(true);
                          }}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-2.5 px-4 font-semibold text-slate-900">{oc.name}</td>
                          <td className="py-2.5 px-4 font-mono">{oc.phone || '—'}</td>
                          <td className="py-2.5 px-4 text-right">{oc.onlineOrdersCount}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-amber-700">
                            ₹{oc.pendingOrderAmount.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            {oc.phone && (
                              <button
                                onClick={() =>
                                  handleWhatsAppReminder({
                                    name: oc.name,
                                    phone: oc.phone,
                                    currentBalance: oc.pendingOrderAmount,
                                  })
                                }
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold inline-flex items-center space-x-1"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Child Modals */}
      <CustomerDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedCustomerId(null);
        }}
        customerId={selectedCustomerId}
        onCustomerUpdated={() => fetchKhataOverview()}
      />

      {paymentCustomer && (
        <RecordPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setPaymentCustomer(null);
          }}
          customer={paymentCustomer}
          onSuccess={(receipt) => {
            setReceiptData(receipt);
            setIsReceiptModalOpen(true);
            fetchKhataOverview();
          }}
        />
      )}

      <PaymentReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        data={receiptData}
      />

      <LedgerAdjustmentModal
        isOpen={isAdjustModalOpen}
        onClose={() => {
          setIsAdjustModalOpen(false);
          setAdjustCustomer(null);
        }}
        customerId={adjustCustomer?.id || null}
        customerName={adjustCustomer?.name || null}
        currentBalance={adjustCustomer?.currentBalance ?? null}
        onSuccess={() => fetchKhataOverview()}
      />
    </div>
  );
};
