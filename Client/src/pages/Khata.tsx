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
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { RecordPaymentModal } from '../components/RecordPaymentModal.js';
import { PaymentReceiptModal, PaymentReceiptData } from '../components/PaymentReceiptModal.js';
import { CustomerDetailModal } from '../components/CustomerDetailModal.js';

interface KhataData {
  totalUdhaar?: number;
  totalMarketUdhaar?: number;
  totalDebtorsCount?: number;
  todayCreditSales?: number;
  todayCollectionAmount?: number;
  todayPaymentsCollected?: number;
  topDebtors: Array<{
    id: string;
    name: string;
    phone: string;
    currentBalance: number;
    creditLimit: number;
    notes?: string | null;
  }>;
  recentEntries?: Array<{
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
  const { activeShop } = useAuth();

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
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {t('khataTitle')}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
              {language === 'hi' ? 'उधार बही' : 'Credit Ledger'}
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">{t('khataSubtitle')}</p>
        </div>

        <button
          onClick={fetchKhataOverview}
          className="self-start sm:self-auto p-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl border border-slate-800 transition-colors flex items-center space-x-2 text-xs font-semibold"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{language === 'hi' ? 'रिफ्रेश' : 'Refresh'}</span>
        </button>
      </div>

      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Market Udhaar */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden">
          <div className="flex justify-between items-start">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {language === 'hi' ? 'बाज़ार में कुल उधारी' : 'Total Market Udhaar'}
            </span>
            <div className="p-2 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-rose-400 mt-2">
            ₹{Number(khataData?.totalUdhaar ?? khataData?.totalMarketUdhaar ?? 0).toFixed(2)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {language === 'hi' ? 'ग्राहकों से कुल वसूली बाकी' : 'Total customer debt outstanding'}
          </p>
        </div>

        {/* Active Debtors Count */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden">
          <div className="flex justify-between items-start">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {language === 'hi' ? 'उधारी वाले ग्राहक' : 'Active Debtors'}
            </span>
            <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-400 mt-2">
            {khataData?.totalDebtorsCount || 0}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {language === 'hi' ? 'जिन पर बकाया रकम है' : 'Accounts with positive balance'}
          </p>
        </div>

        {/* Today's Credit Sales */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden">
          <div className="flex justify-between items-start">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {language === 'hi' ? 'आज का नया उधार' : "Today's Credit Sales"}
            </span>
            <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-blue-400 mt-2">
            ₹{Number(khataData?.todayCreditSales || 0).toFixed(2)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {language === 'hi' ? 'आज की उधारी बिक्री' : 'Credit extended today'}
          </p>
        </div>

        {/* Today's Collections */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden">
          <div className="flex justify-between items-start">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {language === 'hi' ? 'आज की कुल वसूली' : "Today's Repayments"}
            </span>
            <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-400 mt-2">
            ₹{Number(khataData?.todayCollectionAmount ?? khataData?.todayPaymentsCollected ?? 0).toFixed(2)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {language === 'hi' ? 'आज जमा की गई उधारी रकम' : 'Cash/UPI payments received'}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center space-x-3 text-rose-300 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Tabs Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {/* Navigation & Search header */}
        <div className="px-6 py-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-950/60">
          <div className="flex space-x-6">
            <button
              onClick={() => setActiveTab('DEBTORS')}
              className={`pb-2 text-sm font-semibold border-b-2 transition-colors flex items-center space-x-2 ${
                activeTab === 'DEBTORS'
                  ? 'border-rose-500 text-rose-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{language === 'hi' ? 'उधारी ग्राहक सूची' : 'Debtors Directory'}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                {khataData?.totalDebtorsCount || 0}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('ACTIVITY')}
              className={`pb-2 text-sm font-semibold border-b-2 transition-colors flex items-center space-x-2 ${
                activeTab === 'ACTIVITY'
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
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
                className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          )}
        </div>

        {/* Tab 1: Debtors */}
        {activeTab === 'DEBTORS' && (
          <div>
            {filteredDebtors.length === 0 ? (
              <div className="py-20 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-slate-800 text-slate-500 flex items-center justify-center">
                  <BookOpen className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-white">
                  {language === 'hi' ? 'कोई बकाया उधारी नहीं है!' : 'No Outstanding Debtors!'}
                </h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {language === 'hi'
                    ? 'दुकान की सभी उधारी चुकता है। बहुत बढ़िया!'
                    : 'All customer accounts are settled with zero pending balance.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider font-mono">
                      <th className="py-3 px-4 font-semibold">{language === 'hi' ? 'ग्राहक' : 'Customer'}</th>
                      <th className="py-3 px-4 font-semibold">{language === 'hi' ? 'मोबाइल' : 'Mobile'}</th>
                      <th className="py-3 px-4 font-semibold text-right">{language === 'hi' ? 'उधारी सीमा' : 'Limit'}</th>
                      <th className="py-3 px-4 font-semibold text-right">{language === 'hi' ? 'बकाया उधारी' : 'Amount Due'}</th>
                      <th className="py-3 px-4 font-semibold text-right">{language === 'hi' ? 'त्वरित कार्रवाई' : 'Quick Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-sans">
                    {filteredDebtors.map((c) => (
                      <tr
                        key={c.id}
                        className="hover:bg-slate-800/40 transition-colors group cursor-pointer"
                        onClick={() => {
                          setSelectedCustomerId(c.id);
                          setIsDetailModalOpen(true);
                        }}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white group-hover:text-rose-400 transition-colors">
                            {c.name}
                          </div>
                          {c.notes && <div className="text-[11px] text-slate-500 italic">"{c.notes}"</div>}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-300">{c.phone}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-400">
                          {c.creditLimit > 0 ? `₹${Number(c.creditLimit).toFixed(2)}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          <span className="text-base font-bold text-rose-400">
                            ₹{Number(c.currentBalance).toFixed(2)}
                          </span>
                        </td>
                        <td
                          className="py-3 px-4 text-right space-x-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => handleWhatsAppReminder(c)}
                            className="px-2.5 py-1 bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-800/60 rounded-lg text-xs font-medium transition-colors inline-flex items-center space-x-1"
                            title="Send WhatsApp Reminder"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </button>

                          <button
                            onClick={() => {
                              setPaymentCustomer(c);
                              setIsPaymentModalOpen(true);
                            }}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center space-x-1 shadow-md shadow-emerald-950/40"
                          >
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            <span>{language === 'hi' ? 'जमा करें' : 'Collect'}</span>
                          </button>

                          <button
                            onClick={() => {
                              setSelectedCustomerId(c.id);
                              setIsDetailModalOpen(true);
                            }}
                            className="p-1 text-slate-400 hover:text-white rounded transition-colors inline-block"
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
          </div>
        )}

        {/* Tab 2: Activity */}
        {activeTab === 'ACTIVITY' && (
          <div className="p-6">
            {(khataData?.recentEntries || khataData?.recentActivity || []).length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                {language === 'hi' ? 'हाल में कोई खाता गतिविधि दर्ज नहीं है।' : 'No recent ledger activity recorded.'}
              </div>
            ) : (
              <div className="space-y-3 font-mono text-xs">
                {(khataData?.recentEntries || khataData?.recentActivity || []).map((act) => {
                  const isDebit = act.type === 'CREDIT_SALE' || act.type === 'DEBIT_ADJUSTMENT';
                  const formattedTime = new Date(act.createdAt).toLocaleString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={act.id}
                      className="p-3 bg-slate-950 border border-slate-800/80 rounded-xl flex items-center justify-between hover:border-slate-700 transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                            isDebit
                              ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          }`}
                        >
                          {isDebit ? '+' : '-'}
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-white font-sans">{act.customer.name}</span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">
                              {act.type}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-sans mt-0.5">
                            {act.notes || 'Ledger event'} {act.recordedByUser ? `· By ${act.recordedByUser.name}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div
                          className={`text-sm font-bold ${
                            isDebit ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {isDebit ? '+' : '-'}₹{Number(act.amount).toFixed(2)}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{formattedTime}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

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
    </div>
  );
};
