import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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
  X,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { ReceiptModal } from '../components/ReceiptModal.js';
import { Badge, Button, Card, EmptyState } from '../components/ui/index.js';
import { formatDateTime as formatDate } from '../utils/format.js';
import { useLanguage } from '../context/LanguageContext.js';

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
  const { t } = useLanguage();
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

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Page Title & Subtitle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
            <span>{t('shopkeeper.salesHistoryTitle')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t('shopkeeper.salesHistorySubtitle')}
          </p>
        </div>

        <Link
          to="/pos"
          className="inline-flex items-center space-x-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all self-start sm:self-auto"
        >
          <TrendingUp className="w-4 h-4" />
          <span>{t('pos.title')}</span>
        </Link>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Invoices on Page</span>
            <FileText className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{sales.length}</div>
          <p className="text-[11px] text-slate-400 mt-1">Total {pagination.total} recorded</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Completed Revenue</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600">₹{totalRevenue.toFixed(2)}</div>
          <p className="text-[11px] text-slate-400 mt-1">From active completed sales</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Cash Collected</span>
            <Banknote className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">₹{totalCash.toFixed(2)}</div>
          <p className="text-[11px] text-slate-400 mt-1">Pure cash sales on page</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">UPI / QR Collected</span>
            <QrCode className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">₹{totalUpi.toFixed(2)}</div>
          <p className="text-[11px] text-slate-400 mt-1">Direct digital payments</p>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Invoice search */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by invoice number (e.g. INV-1) or customer phone..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
            />
          </div>

          {/* Status & Payment selects */}
          <div className="flex items-center space-x-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-600"
            >
              <option value="ALL">All Status</option>
              <option value="COMPLETED">Completed Only</option>
              <option value="CANCELLED">Cancelled Only</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-600"
            >
              <option value="ALL">All Methods</option>
              <option value="CASH">Cash (नकद)</option>
              <option value="UPI">UPI (क्यूआर)</option>
              <option value="SPLIT">Split (मिश्रित)</option>
              <option value="CREDIT">Udhaar (उधार)</option>
            </select>
          </div>
        </div>

        {/* Date Filter Pills */}
        <div className="flex items-center space-x-2 pt-1 overflow-x-auto text-xs scrollbar-none">
          <span className="text-slate-500 text-[11px] font-medium flex items-center mr-1">
            <Calendar className="w-3.5 h-3.5 mr-1 text-slate-400" /> Date:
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
              className={`px-3 py-1 rounded-xl whitespace-nowrap text-xs font-medium transition-all ${
                dateRange === pill.id
                  ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Sales Invoices Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="py-20 text-center">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-slate-500 font-medium">Loading sales history...</p>
          </div>
        ) : error ? (
          <div className="py-16 text-center text-rose-600">
            <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-rose-500" />
            <p className="font-semibold text-sm">{error}</p>
          </div>
        ) : sales.length === 0 ? (
          <div className="py-16">
            <EmptyState
              icon={<History className="w-10 h-10 text-slate-400" />}
              title="No Invoices Found"
              description="No sales invoices match your active filters. Create your first bill at the POS counter."
              action={{
                label: 'Create First Bill',
                onClick: () => { window.location.href = '/pos'; }
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Customer / Staff</th>
                  <th className="py-3 px-4 text-center">Items</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Amount (₹)</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      #{sale.invoiceNumber}
                    </td>

                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="flex items-center space-x-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDate(sale.createdAt)}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        {sale.customer ? (
                          <div className="font-medium text-slate-900">{sale.customer.name}</div>
                        ) : (
                          <div className="text-slate-400 italic">Walk-in Customer</div>
                        )}
                        <div className="flex items-center space-x-1 text-[11px] text-slate-500">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{sale.createdByUser?.name || 'Staff'}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full text-[11px] font-semibold">
                        {sale._count.items}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          sale.paymentMethod === 'UPI'
                            ? 'info'
                            : sale.paymentMethod === 'CASH'
                            ? 'success'
                            : sale.paymentMethod === 'CREDIT'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {sale.paymentMethod}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-right font-bold text-slate-900 text-sm">
                      ₹{sale.totalAmount.toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {sale.status === 'COMPLETED' ? (
                        <Badge variant="success" dot>COMPLETED</Badge>
                      ) : (
                        <Badge variant="danger" dot title={sale.cancellationReason || 'Cancelled'}>
                          CANCELLED
                        </Badge>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => handleOpenReceipt(sale.id)}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 rounded-lg transition-colors"
                          title="View & Print Receipt"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

                        {sale.status === 'COMPLETED' && (
                          <button
                            onClick={() => handleOpenCancel(sale)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-lg transition-colors"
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
          <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing {(pagination.page - 1) * pagination.limit + 1} to{' '}
              {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
              {pagination.total} invoices
            </span>

            <div className="flex items-center space-x-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchSales(pagination.page - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="font-semibold text-slate-800">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchSales(pagination.page + 1)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* CANCEL SALE CONFIRMATION MODAL */}
      {saleToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Cancel Sale #{saleToCancel.invoiceNumber}</h3>
                  <p className="text-xs text-slate-500">Amount: ₹{saleToCancel.totalAmount.toFixed(2)}</p>
                </div>
              </div>
              <button
                onClick={() => setSaleToCancel(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancel} className="p-6 space-y-4">
              <div className="p-3 bg-rose-50 border border-rose-200/80 rounded-xl text-xs text-rose-800">
                <p className="font-semibold mb-0.5">Restores Stock Automatically:</p>
                Cancelling this invoice will immediately restore the exact product quantities back into your inventory and write audit ledger records.
              </div>

              {cancelError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                  {cancelError}
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Reason for Cancellation (अनिवार्य कारण) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Customer returned items / Cashier billing mistake / Payment failed"
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                />
              </div>

              <div className="pt-2 flex space-x-3">
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setSaleToCancel(null)}
                >
                  Close
                </Button>
                <Button
                  type="submit"
                  variant="danger"
                  className="flex-1"
                  isLoading={cancelling}
                >
                  Confirm & Cancel
                </Button>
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
