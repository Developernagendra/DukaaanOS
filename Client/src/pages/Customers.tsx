import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Plus,
  RefreshCw,
  Phone,
  ArrowDownLeft,
  ChevronRight,
  Edit2,
  AlertCircle,
  CreditCard,
  IndianRupee,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { Customer, CustomerModal } from '../components/CustomerModal.js';
import { CustomerDetailModal } from '../components/CustomerDetailModal.js';
import { RecordPaymentModal } from '../components/RecordPaymentModal.js';
import { PaymentReceiptModal, PaymentReceiptData } from '../components/PaymentReceiptModal.js';

export const Customers: React.FC = () => {
  const { t, language } = useLanguage();
  const { activeShop } = useAuth();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [balanceFilter, setBalanceFilter] = useState<'ALL' | 'HAS_BALANCE' | 'SETTLED'>('ALL');
  const [page, setPage] = useState<number>(1);

  // Modals state
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [paymentCustomer, setPaymentCustomer] = useState<Customer | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const [receiptData, setReceiptData] = useState<PaymentReceiptData | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  // Fetch Customers List
  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      if (balanceFilter === 'HAS_BALANCE') params.append('hasBalance', 'true');
      params.append('page', String(page));
      params.append('limit', '50');

      const data = await apiRequest<{ items?: Customer[]; customers?: Customer[]; pagination: { total: number } }>(
        `/customers?${params.toString()}`
      );

      let list = data.items || data.customers || [];
      if (balanceFilter === 'SETTLED') {
        list = list.filter((c) => Number(c.currentBalance) <= 0);
      }

      setCustomers(list);
      setTotalCount(data.pagination?.total || list.length);
    } catch (err: any) {
      setError(err.message || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers();
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, balanceFilter, page, activeShop]);

  // Derived metrics
  const totalMarketUdhaar = customers.reduce((sum, c) => sum + Number(c.currentBalance || 0), 0);
  const totalDebtors = customers.filter((c) => Number(c.currentBalance) > 0).length;

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {t('customersTitle')}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {totalCount} {language === 'hi' ? 'ग्राहक' : 'Customers'}
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">{t('customersSubtitle')}</p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={fetchCustomers}
            className="p-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl border border-slate-800 transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => {
              setEditingCustomer(null);
              setIsCustomerModalOpen(true);
            }}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold flex items-center space-x-2 transition-colors shadow-lg shadow-emerald-950/40"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addCustomer')}</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Customers */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {language === 'hi' ? 'कुल पंजीकृत ग्राहक' : 'Total Registered Customers'}
            </span>
            <div className="text-2xl font-bold text-white mt-1">{totalCount}</div>
          </div>
          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Active Debtors */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {language === 'hi' ? 'उधारी वाले ग्राहक' : 'Customers with Udhaar'}
            </span>
            <div className="text-2xl font-bold text-rose-400 mt-1">{totalDebtors}</div>
          </div>
          <div className="p-3 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>

        {/* Total Market Udhaar */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              {language === 'hi' ? 'बाज़ार की कुल उधारी' : 'Total Market Credit Due'}
            </span>
            <div className="text-2xl font-bold text-amber-400 mt-1">₹{totalMarketUdhaar.toFixed(2)}</div>
          </div>
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
            <IndianRupee className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={language === 'hi' ? 'नाम या 10-अंकों के मोबाइल से खोजें...' : 'Search by name or mobile...'}
            className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-2 self-stretch sm:self-auto overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setBalanceFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
              balanceFilter === 'ALL'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-slate-950 text-slate-400 border border-slate-800 hover:border-slate-700'
            }`}
          >
            {language === 'hi' ? 'सभी ग्राहक' : 'All Customers'}
          </button>

          <button
            onClick={() => setBalanceFilter('HAS_BALANCE')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
              balanceFilter === 'HAS_BALANCE'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                : 'bg-slate-950 text-slate-400 border border-slate-800 hover:border-slate-700'
            }`}
          >
            {language === 'hi' ? 'उधारी वाले (Debtors)' : 'Has Udhaar'}
          </button>

          <button
            onClick={() => setBalanceFilter('SETTLED')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
              balanceFilter === 'SETTLED'
                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                : 'bg-slate-950 text-slate-400 border border-slate-800 hover:border-slate-700'
            }`}
          >
            {language === 'hi' ? 'चुकता खाते (No Due)' : 'Zero Balance'}
          </button>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center space-x-3 text-rose-300 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Customer List Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {loading && customers.length === 0 ? (
          <div className="py-20 text-center">
            <RefreshCw className="w-8 h-8 mx-auto text-emerald-400 animate-spin" />
            <p className="text-sm text-slate-400 mt-3 font-medium">
              {language === 'hi' ? 'ग्राहक सूची लोड हो रही है...' : 'Loading customers...'}
            </p>
          </div>
        ) : customers.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-800 text-slate-500 flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">
              {language === 'hi' ? 'कोई ग्राहक नहीं मिला' : 'No customers found'}
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {searchQuery
                ? language === 'hi'
                  ? `"${searchQuery}" से मेल खाने वाला कोई ग्राहक नहीं है।`
                  : `No customer matching "${searchQuery}".`
                : language === 'hi'
                ? 'अपनी दुकान के नियमित ग्राहकों को जोड़ें और उधारी खाता बही शुरू करें।'
                : 'Add regular customers to begin tracking credit sales and ledger entries.'}
            </p>
            <button
              onClick={() => {
                setEditingCustomer(null);
                setIsCustomerModalOpen(true);
              }}
              className="mt-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold inline-flex items-center space-x-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t('addCustomer')}</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-950/60 border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider font-mono">
                  <th className="py-3.5 px-4 font-semibold">{language === 'hi' ? 'ग्राहक' : 'Customer'}</th>
                  <th className="py-3.5 px-4 font-semibold">{language === 'hi' ? 'संपर्क' : 'Mobile / Address'}</th>
                  <th className="py-3.5 px-4 font-semibold text-right">{language === 'hi' ? 'उधारी सीमा' : 'Credit Limit'}</th>
                  <th className="py-3.5 px-4 font-semibold text-right">{language === 'hi' ? 'बकाया उधारी' : 'Outstanding Balance'}</th>
                  <th className="py-3.5 px-4 font-semibold text-center">{language === 'hi' ? 'स्थिति' : 'Status'}</th>
                  <th className="py-3.5 px-4 font-semibold text-right">{language === 'hi' ? 'कार्रवाई' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {customers.map((c) => {
                  const bal = Number(c.currentBalance) || 0;
                  const limit = Number(c.creditLimit) || 0;

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-800/40 transition-colors group cursor-pointer"
                      onClick={() => {
                        setSelectedCustomerId(c.id);
                        setIsDetailModalOpen(true);
                      }}
                    >
                      {/* Name */}
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-800 text-emerald-400 font-bold flex items-center justify-center border border-slate-700/60 flex-shrink-0">
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-white group-hover:text-emerald-400 transition-colors">
                              {c.name}
                            </div>
                            {c.notes && (
                              <div className="text-[11px] text-slate-500 italic truncate max-w-xs">
                                "{c.notes}"
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Phone & Address */}
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <div className="font-mono text-xs text-slate-300 flex items-center space-x-1">
                            <Phone className="w-3 h-3 text-slate-500" />
                            <span>{c.phone}</span>
                          </div>
                          {c.address && (
                            <div className="text-[11px] text-slate-500 truncate max-w-xs">{c.address}</div>
                          )}
                        </div>
                      </td>

                      {/* Credit Limit */}
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-400">
                        {limit > 0 ? `₹${limit.toFixed(2)}` : '—'}
                      </td>

                      {/* Outstanding Balance */}
                      <td className="py-3 px-4 text-right font-mono">
                        <span
                          className={`text-sm font-bold ${
                            bal > 0 ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          ₹{bal.toFixed(2)}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            bal > 0
                              ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                              : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                          }`}
                        >
                          {bal > 0 ? (language === 'hi' ? 'उधारी' : 'Due') : (language === 'hi' ? 'चुकता' : 'Settled')}
                        </span>
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3 px-4 text-right space-x-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {bal > 0 && (
                          <button
                            onClick={() => {
                              setPaymentCustomer(c);
                              setIsPaymentModalOpen(true);
                            }}
                            className="px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-semibold transition-colors inline-flex items-center space-x-1"
                            title="Collect Payment"
                          >
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                            <span>{language === 'hi' ? 'जमा' : 'Collect'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setEditingCustomer(c);
                            setIsCustomerModalOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors inline-block"
                          title="Edit Customer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            setSelectedCustomerId(c.id);
                            setIsDetailModalOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 rounded-lg transition-colors inline-block"
                          title="View Ledger"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalCount > 50 && (
          <div className="p-4 border-t border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Page {page} of {Math.ceil(totalCount / 50)}
            </span>
            <div className="flex space-x-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 bg-slate-800 disabled:opacity-40 text-slate-300 rounded hover:bg-slate-700 transition-colors"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= Math.ceil(totalCount / 50)}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 bg-slate-800 disabled:opacity-40 text-slate-300 rounded hover:bg-slate-700 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Customer Modal */}
      <CustomerModal
        isOpen={isCustomerModalOpen}
        onClose={() => {
          setIsCustomerModalOpen(false);
          setEditingCustomer(null);
        }}
        customer={editingCustomer}
        onSuccess={() => fetchCustomers()}
      />

      {/* Customer Detail & Append-Only Ledger Modal */}
      <CustomerDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedCustomerId(null);
        }}
        customerId={selectedCustomerId}
        onCustomerUpdated={() => fetchCustomers()}
      />

      {/* Quick Collect Payment Modal */}
      {paymentCustomer && (
        <RecordPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setPaymentCustomer(null);
          }}
          customer={{
            id: paymentCustomer.id,
            name: paymentCustomer.name,
            phone: paymentCustomer.phone,
            currentBalance: paymentCustomer.currentBalance,
          }}
          onSuccess={(receipt) => {
            setReceiptData(receipt);
            setIsReceiptModalOpen(true);
            fetchCustomers();
          }}
        />
      )}

      {/* Payment Receipt Modal */}
      <PaymentReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        data={receiptData}
      />
    </div>
  );
};
