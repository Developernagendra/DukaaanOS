import React, { useState, useEffect } from 'react';
import {
  ShoppingCart,
  Search,
  Plus,
  RefreshCw,
  AlertCircle,
  Eye,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { NewPurchaseModal } from '../components/NewPurchaseModal.js';
import { PurchaseDetailModal } from '../components/PurchaseDetailModal.js';

export const Purchases: React.FC = () => {
  const { t } = useLanguage();
  const { activeShop } = useAuth();

  const [purchases, setPurchases] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [summary, setSummary] = useState<{
    totalCompletedPurchases: number;
    totalPurchasedAmount: number;
    totalPaidAmount: number;
    totalDueAmount: number;
  }>({
    totalCompletedPurchases: 0,
    totalPurchasedAmount: 0,
    totalPaidAmount: 0,
    totalDueAmount: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modals state
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const fetchPurchases = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      if (paymentStatus !== 'all') params.append('paymentStatus', paymentStatus);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      params.append('limit', '50');

      const data = await apiRequest<{
        purchases: any[];
        pagination: { total: number };
        summary: {
          totalCompletedPurchases: number;
          totalPurchasedAmount: number;
          totalPaidAmount: number;
          totalDueAmount: number;
        };
      }>(`/purchases?${params.toString()}`);

      setPurchases(data.purchases || []);
      setTotalCount(data.pagination?.total || 0);
      if (data.summary) {
        setSummary(data.summary);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load purchase records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPurchases();
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, paymentStatus, statusFilter, startDate, endDate, activeShop]);

  const handleOpenDetail = (id: string) => {
    setSelectedPurchaseId(id);
    setIsDetailOpen(true);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {t('purchasesTitle')} {totalCount > 0 && <span className="text-slate-400 text-lg font-normal">({totalCount})</span>}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
              Phase 5
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {t('purchasesSubtitle')}
          </p>
        </div>

        <button
          onClick={() => setIsNewModalOpen(true)}
          className="flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-lg shadow-blue-900/30 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>{t('newPurchase')}</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {/* Total Purchases Value */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-blue-950/20 border border-slate-800 shadow-xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Purchased (कुल खरीद)
          </span>
          <p className="text-2xl font-bold font-mono text-white mt-1">
            ₹{summary.totalPurchasedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-xs text-slate-400 mt-1 block">
            {summary.totalCompletedPurchases} confirmed bills
          </span>
        </div>

        {/* Total Paid */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-emerald-950/20 border border-slate-800 shadow-xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Paid (रुपये दिए)
          </span>
          <p className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            ₹{summary.totalPaidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-xs text-slate-400 mt-1 block">
            Disbursed at billing or settlement
          </span>
        </div>

        {/* Total Outstanding Due */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-amber-950/20 border border-slate-800 shadow-xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Pending Vendor Dues
          </span>
          <p className="text-2xl font-bold font-mono text-amber-400 mt-1">
            ₹{summary.totalDueAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-xs text-slate-400 mt-1 block">
            Remaining credit to pay
          </span>
        </div>

        {/* Total Confirmed Invoices */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-indigo-950/20 border border-slate-800 shadow-xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Received Stock Bills
          </span>
          <p className="text-2xl font-bold font-mono text-indigo-300 mt-1">
            {summary.totalCompletedPurchases}
          </p>
          <span className="text-xs text-slate-400 mt-1 block">
            Stock movements audited
          </span>
        </div>
      </div>

      {/* Search & Filters Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-3 bg-slate-900/70 border border-slate-800 rounded-2xl">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search invoice #, vendor name..."
            className="w-full pl-9 pr-4 py-2 bg-slate-800/80 border border-slate-700/80 rounded-xl text-white text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Payment Status Dropdown */}
          <select
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs"
          >
            <option value="all">All Payments</option>
            <option value="PAID">Fully Paid</option>
            <option value="PARTIAL">Partially Paid</option>
            <option value="UNPAID">Unpaid (Credit)</option>
          </select>

          {/* Status Dropdown */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs"
          >
            <option value="all">All Status</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {/* Date Range Inputs */}
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs"
            title="Start Date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs"
            title="End Date"
          />

          <button
            onClick={fetchPurchases}
            className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 hover:text-white transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="border border-slate-800 rounded-2xl bg-slate-900/60 overflow-hidden shadow-xl">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
            Loading purchase records...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-rose-400 text-xs flex items-center justify-center space-x-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        ) : purchases.length === 0 ? (
          <div className="p-12 text-center text-slate-500 space-y-3">
            <ShoppingCart className="w-10 h-10 mx-auto text-slate-600" />
            <p className="text-sm font-semibold text-slate-400">No purchase records found</p>
            <p className="text-xs text-slate-500">
              Record new inventory arrivals by entering your vendor purchase bills.
            </p>
            <button
              onClick={() => setIsNewModalOpen(true)}
              className="mt-2 inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Record First Purchase</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800 font-semibold">
                <tr>
                  <th className="py-3.5 px-4">Bill # & Vendor Ref</th>
                  <th className="py-3.5 px-4">Supplier</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Bill Total</th>
                  <th className="py-3.5 px-4 text-right">Paid</th>
                  <th className="py-3.5 px-4 text-right">Due Balance</th>
                  <th className="py-3.5 px-4 text-center">Payment Status</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {purchases.map((p) => {
                  const isCancelled = p.status === 'CANCELLED';

                  return (
                    <tr
                      key={p.id}
                      onClick={() => handleOpenDetail(p.id)}
                      className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-blue-400 hover:underline block text-sm">
                          #{p.invoiceNumber}
                        </span>
                        {p.supplierInvoiceNumber && (
                          <span className="text-[10px] text-slate-400 font-sans block">
                            Ref: {p.supplierInvoiceNumber}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-sans">
                        <span className="font-semibold text-white block">
                          {p.supplier?.name || 'Direct Cash Vendor'}
                        </span>
                        {p.supplier?.phone && (
                          <span className="text-[11px] text-slate-500 font-mono">
                            {p.supplier.phone}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-400">
                        {new Date(p.purchaseDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold text-white text-sm">
                        ₹{Number(p.totalAmount).toFixed(2)}
                      </td>

                      <td className="py-3.5 px-4 text-right text-emerald-400">
                        ₹{Number(p.paidAmount).toFixed(2)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold">
                        {Number(p.dueAmount) > 0 ? (
                          <span className="text-amber-400">₹{Number(p.dueAmount).toFixed(2)}</span>
                        ) : (
                          <span className="text-slate-500">₹0.00</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center font-sans">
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

                      <td className="py-3.5 px-4 text-center font-sans">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            isCancelled
                              ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                              : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-sans">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDetail(p.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                          title="View Bill Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Purchase Modal */}
      <NewPurchaseModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onSuccess={fetchPurchases}
      />

      {/* Purchase Detail Modal */}
      <PurchaseDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        purchaseId={selectedPurchaseId}
        onRefreshList={fetchPurchases}
      />
    </div>
  );
};
