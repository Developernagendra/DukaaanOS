import React, { useState, useEffect } from 'react';
import {
  History,
  Search,
  Calendar,
  Printer,
  XCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Banknote,
  QrCode,
  FileText,
  Clock,
  User,
  CheckCircle2,
  X,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { ReceiptModal } from '../components/ReceiptModal.js';

interface SaleListItem {
  id: string;
  invoiceNumber: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  status: 'COMPLETED' | 'CANCELLED';
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  createdByUser?: { id: string; name: string } | null;
  customer?: { id: string; name: string; phone?: string | null } | null;
  _count: { items: number };
}

interface SalesListResponse {
  items: SaleListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const Sales: React.FC = () => {
  // State
  const [sales, setSales] = useState<SaleListItem[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH'>('ALL');

  // Receipt Modal State
  const [selectedSaleId, setSelectedSaleId] = useState<string | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState<boolean>(false);

  // Cancel Modal State
  const [saleToCancel, setSaleToCancel] = useState<SaleListItem | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelling, setCancelling] = useState<boolean>(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Calculate Date Filters
  const getDateRangeQuery = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (dateRange === 'TODAY') {
      return {
        startDate: today.toISOString(),
      };
    }
    if (dateRange === 'YESTERDAY') {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const endYesterday = new Date(today);
      endYesterday.setMilliseconds(-1);
      return {
        startDate: yesterday.toISOString(),
        endDate: endYesterday.toISOString(),
      };
    }
    if (dateRange === 'WEEK') {
      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 7);
      return {
        startDate: weekAgo.toISOString(),
      };
    }
    if (dateRange === 'MONTH') {
      const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      return {
        startDate: firstOfMonth.toISOString(),
      };
    }
    return {};
  };

  const fetchSales = async (page = 1) => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      params.append('page', page.toString());
      params.append('limit', '15');

      if (searchQuery.trim()) {
        params.append('search', searchQuery.trim());
      }
      if (statusFilter !== 'ALL') {
        params.append('status', statusFilter);
      }
      if (paymentFilter !== 'ALL') {
        params.append('paymentMethod', paymentFilter);
      }

      const dateQuery = getDateRangeQuery();
      if (dateQuery.startDate) params.append('startDate', dateQuery.startDate);
      if (dateQuery.endDate) params.append('endDate', dateQuery.endDate);

      const res = await apiRequest<SalesListResponse>(`/sales?${params.toString()}`);
      setSales(res.items);
      setPagination(res.pagination);
    } catch (err: any) {
      setError(err.message || 'Failed to load sales history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSales(1);
  }, [dateRange, statusFilter, paymentFilter]);

  // Debounced Search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSales(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleOpenReceipt = (saleId: string) => {
    setSelectedSaleId(saleId);
    setIsReceiptOpen(true);
  };

  const handleOpenCancel = (sale: SaleListItem) => {
    setSaleToCancel(sale);
    setCancelReason('');
    setCancelError(null);
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleToCancel) return;

    if (!cancelReason.trim()) {
      setCancelError('Please enter a cancellation reason / कारण लिखें');
      return;
    }

    try {
      setCancelling(true);
      setCancelError(null);

      await apiRequest(`/sales/${saleToCancel.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });

      // Update state in place
      setSales((prev) =>
        prev.map((s) =>
          s.id === saleToCancel.id
            ? {
                ...s,
                status: 'CANCELLED',
                cancellationReason: cancelReason.trim(),
                cancelledAt: new Date().toISOString(),
              }
            : s
        )
      );

      setSaleToCancel(null);
    } catch (err: any) {
      setCancelError(err.message || 'Failed to cancel sale. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  // Metrics
  const activeCompletedSales = sales.filter((s) => s.status === 'COMPLETED');
  const totalRevenue = activeCompletedSales.reduce((acc, s) => acc + s.totalAmount, 0);
  const totalCash = activeCompletedSales
    .filter((s) => s.paymentMethod === 'CASH')
    .reduce((acc, s) => acc + s.totalAmount, 0);
  const totalUpi = activeCompletedSales
    .filter((s) => s.paymentMethod === 'UPI')
    .reduce((acc, s) => acc + s.totalAmount, 0);

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Page Title & Subtitle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2.5">
            <History className="w-7 h-7 text-emerald-400" />
            <span>Sales & Invoices History (बिक्री रजिस्टर)</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Browse all invoices, re-print customer receipts, or execute stock-safe sale cancellations
          </p>
        </div>

        <a
          href="/pos"
          className="inline-flex items-center space-x-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-900/30 transition-all self-start sm:self-auto"
        >
          <TrendingUp className="w-4 h-4" />
          <span>Go to POS Counter (बिल बनाएं)</span>
        </a>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Invoices (Page)</span>
            <FileText className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">{sales.length}</div>
          <p className="text-[11px] text-slate-500 mt-1">Total {pagination.total} across all time</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Completed Revenue</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400">₹{totalRevenue.toFixed(2)}</div>
          <p className="text-[11px] text-slate-500 mt-1">From active completed sales</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Cash Collected</span>
            <Banknote className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">₹{totalCash.toFixed(2)}</div>
          <p className="text-[11px] text-slate-500 mt-1">Pure cash sales</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">UPI Collected</span>
            <QrCode className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">₹{totalUpi.toFixed(2)}</div>
          <p className="text-[11px] text-slate-500 mt-1">Direct digital QR payments</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Invoice search */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by invoice number (e.g. INV-1) or customer phone..."
              className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Status & Payment selects */}
          <div className="flex items-center space-x-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-slate-950 border border-slate-700 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="COMPLETED">Completed Only</option>
              <option value="CANCELLED">Cancelled Only</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="bg-slate-950 border border-slate-700 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none"
            >
              <option value="ALL">All Methods</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="SPLIT">Split</option>
            </select>
          </div>
        </div>

        {/* Date Filter Pills */}
        <div className="flex items-center space-x-2 pt-1 overflow-x-auto text-xs scrollbar-none">
          <span className="text-slate-400 text-[11px] font-medium flex items-center mr-1">
            <Calendar className="w-3.5 h-3.5 mr-1" /> Date:
          </span>
          {[
            { id: 'ALL', label: 'All Time' },
            { id: 'TODAY', label: 'Today (आज)' },
            { id: 'YESTERDAY', label: 'Yesterday (कल)' },
            { id: 'WEEK', label: 'Last 7 Days' },
            { id: 'MONTH', label: 'This Month' },
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setDateRange(pill.id as any)}
              className={`px-3 py-1 rounded-xl whitespace-nowrap transition-all ${
                dateRange === pill.id
                  ? 'bg-emerald-600 text-white font-bold shadow-md shadow-emerald-900/30'
                  : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sales Invoices Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="py-20 text-center">
            <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-slate-400">Loading sales history...</p>
          </div>
        ) : error ? (
          <div className="py-16 text-center text-red-400">
            <AlertTriangle className="w-10 h-10 mx-auto mb-2 text-red-400" />
            <p className="font-semibold">{error}</p>
          </div>
        ) : sales.length === 0 ? (
          <div className="py-20 text-center text-slate-500">
            <History className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-base font-semibold text-slate-400">No invoices found</p>
            <p className="text-xs text-slate-600 mt-1">
              Start billing from the POS counter to generate customer invoices
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/70 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                <tr>
                  <th className="py-3.5 px-4">Invoice #</th>
                  <th className="py-3.5 px-4">Date & Time</th>
                  <th className="py-3.5 px-4">Cashier</th>
                  <th className="py-3.5 px-4 text-center">Items</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4 text-right">Amount (₹)</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-800/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-white">
                      #{sale.invoiceNumber}
                    </td>

                    <td className="py-3.5 px-4 text-slate-400">
                      <div className="flex items-center space-x-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        <span>{formatDate(sale.createdAt)}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-slate-300">
                      <div className="flex items-center space-x-1.5">
                        <User className="w-3.5 h-3.5 text-slate-500" />
                        <span>{sale.createdByUser?.name || 'Staff'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="bg-slate-800 px-2 py-0.5 rounded text-slate-300 font-medium">
                        {sale._count.items}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          sale.paymentMethod === 'UPI'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : sale.paymentMethod === 'CASH'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                        }`}
                      >
                        {sale.paymentMethod}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-bold text-white text-sm">
                      ₹{sale.totalAmount.toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {sale.status === 'COMPLETED' ? (
                        <span className="inline-flex items-center text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          COMPLETED
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20"
                          title={sale.cancellationReason || 'Cancelled'}
                        >
                          <XCircle className="w-3 h-3 mr-1" />
                          CANCELLED
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => handleOpenReceipt(sale.id)}
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors"
                          title="View & Print Receipt"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

                        {sale.status === 'COMPLETED' && (
                          <button
                            onClick={() => handleOpenCancel(sale)}
                            className="p-1.5 bg-red-950/40 hover:bg-red-900/60 text-red-400 hover:text-red-300 border border-red-800/40 rounded-lg transition-colors"
                            title="Cancel Sale & Restore Stock"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination controls */}
        {pagination.totalPages > 1 && (
          <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>
              Showing {(pagination.page - 1) * pagination.limit + 1} to{' '}
              {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
              {pagination.total} invoices
            </span>

            <div className="flex items-center space-x-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchSales(pagination.page - 1)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white rounded-lg transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-semibold text-white">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchSales(pagination.page + 1)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white rounded-lg transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CANCEL SALE CONFIRMATION MODAL */}
      {saleToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-950/60 border-b border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Cancel Sale #{saleToCancel.invoiceNumber}</h3>
                  <p className="text-xs text-slate-400">Amount: ₹{saleToCancel.totalAmount.toFixed(2)}</p>
                </div>
              </div>
              <button
                onClick={() => setSaleToCancel(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancel} className="p-6 space-y-4">
              <div className="p-3 bg-red-950/30 border border-red-800/40 rounded-xl text-xs text-red-300">
                <p className="font-bold mb-1">Restores Stock Automatically:</p>
                Cancelling this invoice will immediately restore the exact product quantities back into your inventory and write audit ledger records.
              </div>

              {cancelError && (
                <div className="p-2.5 bg-red-950/50 border border-red-800 rounded-lg text-xs text-red-300">
                  {cancelError}
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Reason for Cancellation (अनिवार्य कारण) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Customer returned items / Cashier billing mistake / Payment failed"
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="pt-2 flex space-x-3">
                <button
                  type="button"
                  onClick={() => setSaleToCancel(null)}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-500 disabled:opacity-50 transition-colors flex items-center justify-center space-x-1.5"
                >
                  {cancelling ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span>Confirm & Cancel</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECEIPT MODAL */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => {
          setIsReceiptOpen(false);
          setSelectedSaleId(null);
        }}
        saleId={selectedSaleId}
      />
    </div>
  );
};
