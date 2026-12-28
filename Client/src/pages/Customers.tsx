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
  CheckCircle2,
  MessageCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { Customer, CustomerModal } from '../components/CustomerModal.js';
import { CustomerDetailModal } from '../components/CustomerDetailModal.js';
import { RecordPaymentModal } from '../components/RecordPaymentModal.js';
import { PaymentReceiptModal, PaymentReceiptData } from '../components/PaymentReceiptModal.js';
import { Badge, Button, Card, EmptyState } from '../components/ui/index.js';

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
  const totalMarketUdhaar = customers.reduce((sum, c) => sum + (Number(c.outstandingTotal ?? c.currentBalance) || 0), 0);
  const totalDebtors = customers.filter((c) => (Number(c.outstandingTotal ?? c.currentBalance) || 0) > 0).length;

  const openWhatsAppChat = (customer: Customer) => {
    const cleanPhone = (customer.phone || '').replace(/\D/g, '').slice(-10);
    if (!cleanPhone) return;
    const shopName = activeShop?.name || 'our store';
    const due = Number(customer.outstandingTotal ?? customer.currentBalance) || 0;
    const msg =
      due > 0
        ? `Hello ${customer.name}, thank you for shopping with ${shopName}. Your pending payment balance is ₹${due.toFixed(2)}.`
        : `Hello ${customer.name}, thank you for shopping with ${shopName}! Feel free to reply here for any assistance or new orders.`;
    window.open(`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {t('customersTitle')}
            </h1>
            <Badge variant="neutral">
              {totalCount} {language === 'hi' ? 'ग्राहक' : 'Customers'}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">{t('customersSubtitle')}</p>
        </div>

        <div className="flex items-center space-x-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchCustomers}
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>

          <Button
            variant="primary"
            onClick={() => {
              setEditingCustomer(null);
              setIsCustomerModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            <span>{t('addCustomer')}</span>
          </Button>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Customers */}
        <Card className="p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {language === 'hi' ? 'कुल पंजीकृत ग्राहक' : 'Total Customers'}
            </span>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">{totalCount}</div>
            <p className="text-[11px] text-slate-400 mt-0.5">Directory count</p>
          </div>
          <div className="w-11 h-11 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </Card>

        {/* Active Debtors */}
        <Card className="p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {language === 'hi' ? 'उधारी वाले ग्राहक' : 'Active Debtors'}
            </span>
            <div className="text-2xl font-bold text-rose-600 mt-0.5">{totalDebtors}</div>
            <p className="text-[11px] text-slate-400 mt-0.5">Pending settlement</p>
          </div>
          <div className="w-11 h-11 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
        </Card>

        {/* Total Market Udhaar */}
        <Card className="p-4 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {language === 'hi' ? 'बाज़ार की कुल उधारी' : 'Market Credit Due'}
            </span>
            <div className="text-2xl font-bold text-amber-600 font-mono mt-0.5">
              ₹{totalMarketUdhaar.toFixed(2)}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">To collect from customers</p>
          </div>
          <div className="w-11 h-11 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
            <IndianRupee className="w-5 h-5" />
          </div>
        </Card>
      </div>

      {/* Search and Filters Bar */}
      <Card className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={language === 'hi' ? 'नाम या 10-अंकों के मोबाइल से खोजें...' : 'Search by name or mobile...'}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-2 self-stretch sm:self-auto overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setBalanceFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
              balanceFilter === 'ALL'
                ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            {language === 'hi' ? 'सभी ग्राहक' : 'All Customers'}
          </button>

          <button
            onClick={() => setBalanceFilter('HAS_BALANCE')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
              balanceFilter === 'HAS_BALANCE'
                ? 'bg-rose-600 text-white shadow-sm font-semibold'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            {language === 'hi' ? 'उधारी वाले (Debtors)' : 'Has Udhaar'}
          </button>

          <button
            onClick={() => setBalanceFilter('SETTLED')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
              balanceFilter === 'SETTLED'
                ? 'bg-emerald-600 text-white shadow-sm font-semibold'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            {language === 'hi' ? 'चुकता खाते (No Due)' : 'Zero Balance'}
          </button>
        </div>
      </Card>

      {/* Error alert */}
      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center space-x-3 text-rose-700 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Customer List Table */}
      <Card className="overflow-hidden">
        {loading && customers.length === 0 ? (
          <div className="py-20 text-center">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-slate-500 font-medium">
              {language === 'hi' ? 'ग्राहक सूची लोड हो रही है...' : 'Loading customers...'}
            </p>
          </div>
        ) : customers.length === 0 ? (
          <div className="py-16">
            <EmptyState
              icon={<Users className="w-10 h-10 text-slate-400" />}
              title={language === 'hi' ? 'कोई ग्राहक नहीं मिला' : 'No Customers Found'}
              description={
                searchQuery
                  ? language === 'hi'
                    ? `"${searchQuery}" से मेल खाने वाला कोई ग्राहक नहीं है।`
                    : `No customer matching "${searchQuery}".`
                  : language === 'hi'
                  ? 'अपनी दुकान के नियमित ग्राहकों को जोड़ें और उधारी खाता बही शुरू करें।'
                  : 'Add regular customers to begin tracking credit sales and ledger entries.'
              }
              action={{
                label: t('addCustomer'),
                onClick: () => {
                  setEditingCustomer(null);
                  setIsCustomerModalOpen(true);
                }
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                  <th className="py-3 px-4">{language === 'hi' ? 'ग्राहक' : 'Customer'}</th>
                  <th className="py-3 px-4">{language === 'hi' ? 'संपर्क' : 'Mobile / Address'}</th>
                  <th className="py-3 px-4 text-right">{language === 'hi' ? 'कुल खरीदारी' : 'Total Purchases'}</th>
                  <th className="py-3 px-4 text-right">{language === 'hi' ? 'बकाया राशि' : 'Outstanding'}</th>
                  <th className="py-3 px-4 text-center">{language === 'hi' ? 'स्थिति' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{language === 'hi' ? 'कार्रवाई' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => {
                  const bal = Number(c.currentBalance) || 0;
                  const pendingOrd = Number(c.pendingOrderAmount) || 0;
                  const totalOut = Number(c.outstandingTotal ?? bal + pendingOrd) || 0;
                  const totalPurch = Number(c.totalPurchases) || 0;
                  const onlineCount = Number(c.onlineOrdersCount) || 0;

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                      onClick={() => {
                        setSelectedCustomerId(c.id);
                        setIsDetailModalOpen(true);
                      }}
                    >
                      {/* Name */}
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 text-indigo-700 font-bold flex items-center justify-center flex-shrink-0">
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors">
                                {c.name}
                              </span>
                              {onlineCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                  {onlineCount} Online Order{onlineCount > 1 ? 's' : ''}
                                </span>
                              )}
                            </div>
                            {c.notes && (
                              <div className="text-[11px] text-slate-400 italic truncate max-w-xs">
                                "{c.notes}"
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Phone & Address */}
                      <td className="py-3 px-4">
                        <div className="space-y-0.5">
                          <div className="font-mono text-xs text-slate-600 flex items-center space-x-1.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{c.phone || '—'}</span>
                            {c.isPhoneVerified && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-sans font-bold">
                                <CheckCircle2 className="w-2.5 h-2.5" /> Verified
                              </span>
                            )}
                          </div>
                          {c.address && (
                            <div className="text-[11px] text-slate-400 truncate max-w-xs">{c.address}</div>
                          )}
                        </div>
                      </td>

                      {/* Total Purchases */}
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-700">
                        ₹{totalPurch.toFixed(2)}
                      </td>

                      {/* Outstanding Balance */}
                      <td className="py-3 px-4 text-right font-mono">
                        <span
                          className={`text-sm font-bold ${
                            totalOut > 0 ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          ₹{totalOut.toFixed(2)}
                        </span>
                        {pendingOrd > 0 && (
                          <div className="text-[10px] text-amber-600 font-sans">
                            Online due: ₹{pendingOrd.toFixed(2)}
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        <Badge variant={totalOut > 0 ? 'danger' : 'success'} dot>
                          {totalOut > 0 ? (language === 'hi' ? 'उधारी / देय' : 'Due') : (language === 'hi' ? 'चुकता' : 'Settled')}
                        </Badge>
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3 px-4 text-right space-x-1 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {c.phone && (
                          <button
                            type="button"
                            onClick={() => openWhatsAppChat(c)}
                            className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors inline-flex items-center space-x-1"
                            title="Contact on WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span className="hidden xl:inline">WhatsApp</span>
                          </button>
                        )}
                        {bal > 0 && (
                          <button
                            onClick={() => {
                              setPaymentCustomer(c);
                              setIsPaymentModalOpen(true);
                            }}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors inline-flex items-center space-x-1"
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
                          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors inline-block"
                          title="Edit Customer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            setSelectedCustomerId(c.id);
                            setIsDetailModalOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors inline-block"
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
          <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page {page} of {Math.ceil(totalCount / 50)}
            </span>
            <div className="flex space-x-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= Math.ceil(totalCount / 50)}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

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
