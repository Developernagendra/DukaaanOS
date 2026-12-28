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
import { Badge, Button, Card, EmptyState } from '../components/ui/index.js';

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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {t('purchasesTitle')}
            </h1>
            <Badge variant="neutral">
              {totalCount} Bills
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t('purchasesSubtitle')}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => setIsNewModalOpen(true)}
        >
          <Plus className="w-4 h-4 mr-1.5" />
          <span>{t('newPurchase')}</span>
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {/* Total Purchases Value */}
        <Card className="p-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Purchased (कुल खरीद)
          </span>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
            ₹{summary.totalPurchasedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {summary.totalCompletedPurchases} confirmed bills
          </span>
        </Card>

        {/* Total Paid */}
        <Card className="p-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Paid (रुपये दिए)
          </span>
          <p className="text-2xl font-bold font-mono text-emerald-600 mt-1">
            ₹{summary.totalPaidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Disbursed at billing or settlement
          </span>
        </Card>

        {/* Total Outstanding Due */}
        <Card className="p-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pending Vendor Dues
          </span>
          <p className="text-2xl font-bold font-mono text-amber-600 mt-1">
            ₹{summary.totalDueAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Remaining credit to pay
          </span>
        </Card>

        {/* Total Confirmed Invoices */}
        <Card className="p-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Stock Bills Received
          </span>
          <p className="text-2xl font-bold font-mono text-indigo-600 mt-1">
            {summary.totalCompletedPurchases}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Stock movements audited
          </span>
        </Card>
      </div>

      {/* Search & Filters Bar */}
      <Card className="p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search invoice #, vendor name..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Payment Status Dropdown */}
          <select
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 text-xs focus:outline-none focus:border-indigo-600"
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
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 text-xs focus:outline-none focus:border-indigo-600"
          >
            <option value="all">All Order Status</option>
            <option value="ORDERED">Ordered (Pending Receipt)</option>
            <option value="PARTIALLY_RECEIVED">Partially Received</option>
            <option value="COMPLETED">Completed (Fully Received)</option>
            <option value="DRAFT">Draft Order</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {/* Date Range Inputs */}
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 text-xs focus:outline-none focus:border-indigo-600"
            title="Start Date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 text-xs focus:outline-none focus:border-indigo-600"
            title="End Date"
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={fetchPurchases}
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {/* Main Table / Mobile Cards */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
            Loading purchase records...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-rose-600 text-xs flex items-center justify-center space-x-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        ) : purchases.length === 0 ? (
          <div className="py-16">
            <EmptyState
              icon={<ShoppingCart className="w-10 h-10 text-slate-400" />}
              title="No Purchase Records Found"
              description="Record new inventory arrivals by entering your vendor purchase bills."
              action={{
                label: 'Record First Purchase',
                onClick: () => setIsNewModalOpen(true)
              }}
            />
          </div>
        ) : (
          <>
            {/* Desktop / Tablet Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200 text-[11px] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Bill # & Vendor Ref</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Bill Total</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Due Balance</th>
                    <th className="py-3 px-4 text-center">Payment Status</th>
                    <th className="py-3 px-4 text-center">Order Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {purchases.map((p) => {
                    return (
                      <tr
                        key={p.id}
                        onClick={() => handleOpenDetail(p.id)}
                        className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-indigo-600 hover:underline block text-sm">
                            #{p.invoiceNumber}
                          </span>
                          {p.supplierInvoiceNumber && (
                            <span className="text-[10px] text-slate-400 font-sans block">
                              Ref: {p.supplierInvoiceNumber}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 font-sans">
                          <span className="font-semibold text-slate-900 block">
                            {p.supplier?.name || 'Direct Cash Vendor'}
                          </span>
                          {p.supplier?.phone && (
                            <span className="text-[11px] text-slate-500 font-mono">
                              {p.supplier.phone}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-slate-500">
                          {new Date(p.purchaseDate).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>

                        <td className="py-3.5 px-4 text-right font-bold text-slate-900 text-sm">
                          ₹{Number(p.totalAmount).toFixed(2)}
                        </td>

                        <td className="py-3.5 px-4 text-right text-emerald-600">
                          ₹{Number(p.paidAmount).toFixed(2)}
                        </td>

                        <td className="py-3.5 px-4 text-right font-bold">
                          {Number(p.dueAmount) > 0 ? (
                            <span className="text-amber-600">₹{Number(p.dueAmount).toFixed(2)}</span>
                          ) : (
                            <span className="text-slate-400">₹0.00</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-center font-sans">
                          <Badge
                            variant={
                              p.paymentStatus === 'PAID'
                                ? 'success'
                                : p.paymentStatus === 'PARTIAL'
                                ? 'warning'
                                : 'danger'
                            }
                            size="sm"
                          >
                            {p.paymentStatus}
                          </Badge>
                        </td>

                        <td className="py-3.5 px-4 text-center font-sans">
                          <Badge
                            variant={
                              p.status === 'COMPLETED'
                                ? 'success'
                                : p.status === 'ORDERED'
                                ? 'warning'
                                : p.status === 'PARTIALLY_RECEIVED'
                                ? 'indigo'
                                : p.status === 'CANCELLED'
                                ? 'danger'
                                : 'neutral'
                            }
                            size="sm"
                            dot
                          >
                            {p.status}
                          </Badge>
                        </td>

                        <td className="py-3.5 px-4 text-right font-sans">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDetail(p.id);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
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

            {/* Mobile Card List View */}
            <div className="md:hidden divide-y divide-slate-100">
              {purchases.map((p) => {
                return (
                  <div
                    key={p.id}
                    onClick={() => handleOpenDetail(p.id)}
                    className="p-4 space-y-3 cursor-pointer hover:bg-slate-50 active:bg-slate-100 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-indigo-600 block text-sm">
                          #{p.invoiceNumber}
                        </span>
                        <span className="font-sans font-semibold text-slate-900 text-xs">
                          {p.supplier?.name || 'Direct Cash Vendor'}
                        </span>
                      </div>
                      <Badge
                        variant={
                          p.status === 'COMPLETED'
                            ? 'success'
                            : p.status === 'ORDERED'
                            ? 'warning'
                            : p.status === 'PARTIALLY_RECEIVED'
                            ? 'indigo'
                            : p.status === 'CANCELLED'
                            ? 'danger'
                            : 'neutral'
                        }
                        size="sm"
                        dot
                      >
                        {p.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-xl text-center text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block uppercase">Total</span>
                        <span className="font-mono font-bold text-slate-900">₹{Number(p.totalAmount).toFixed(0)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block uppercase">Paid</span>
                        <span className="font-mono font-semibold text-emerald-600">₹{Number(p.paidAmount).toFixed(0)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block uppercase">Due</span>
                        <span className={`font-mono font-bold ${Number(p.dueAmount) > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
                          ₹{Number(p.dueAmount).toFixed(0)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-sans">
                      <span>{new Date(p.purchaseDate).toLocaleDateString('en-IN')}</span>
                      <Badge
                        variant={
                          p.paymentStatus === 'PAID'
                            ? 'success'
                            : p.paymentStatus === 'PARTIAL'
                            ? 'warning'
                            : 'danger'
                        }
                        size="sm"
                      >
                        {p.paymentStatus}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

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
