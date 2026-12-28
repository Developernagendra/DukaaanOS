import React, { useState, useEffect } from 'react';
import {
  Truck,
  Search,
  Plus,
  RefreshCw,
  Phone,
  IndianRupee,
  Edit2,
  Trash2,
  AlertCircle,
  FileText,
  ChevronDown,
  ChevronUp,
  PackageCheck,
  CheckCircle2,
  X,
  CreditCard,
  Layers,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from '../context/ToastContext.js';
import { Supplier, SupplierModal } from '../components/SupplierModal.js';
import { SupplierDetailModal } from '../components/SupplierDetailModal.js';
import { SupplierPaymentModal } from '../components/SupplierPaymentModal.js';
import { Badge, Button, Card, EmptyState } from '../components/ui/index.js';

interface SupplierMetrics {
  totalSuppliers: number;
  activeSuppliers: number;
  inactiveSuppliers: number;
  suppliersAddedThisMonth: number;
  totalPurchaseOrders: number;
  draftPurchaseOrders: number;
  pendingDeliveries: number;
  partiallyReceivedOrders: number;
  fullyReceivedOrders: number;
  totalOutstandingSupplierPayable: number;
  paymentsMadePeriod: number;
  paymentsCountPeriod: number;
}

export const Suppliers: React.FC = () => {
  const { t } = useLanguage();
  const { activeShop } = useAuth();
  const { showToast } = useToast();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [metrics, setMetrics] = useState<SupplierMetrics | null>(null);
  const [showAllMetrics, setShowAllMetrics] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'due' | 'settled'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const [paymentSupplier, setPaymentSupplier] = useState<Supplier | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  // Delete / Archive confirmation modal state
  const [deletingSupplier, setDeletingSupplier] = useState<Supplier | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);

  const fetchMetrics = async () => {
    try {
      const data = await apiRequest<SupplierMetrics>('/suppliers/metrics');
      setMetrics(data);
    } catch (err) {
      console.error('Failed to load supplier metrics', err);
    }
  };

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (categoryFilter !== 'all') params.append('category', categoryFilter);
      params.append('limit', '100');

      const data = await apiRequest<{
        suppliers: Supplier[];
        pagination: { total: number };
      }>(`/suppliers?${params.toString()}`);

      const loadedSuppliers = data.suppliers || [];
      setSuppliers(loadedSuppliers);
      setTotalCount(data.pagination?.total || 0);

      // Extract unique categories
      const cats = Array.from(
        new Set(
          loadedSuppliers
            .map((s) => s.category)
            .filter((c): c is string => Boolean(c && c.trim()))
        )
      );
      setAvailableCategories(cats);
    } catch (err: any) {
      setError(err.message || 'Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, [activeShop]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuppliers();
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, statusFilter, categoryFilter, activeShop]);

  const handleOpenAdd = () => {
    setEditingSupplier(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (sup: Supplier, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingSupplier(sup);
    setIsModalOpen(true);
  };

  const handleOpenDetails = (supplierId: string) => {
    setSelectedSupplierId(supplierId);
    setIsDetailOpen(true);
  };

  const handleOpenPay = (sup: Supplier, e: React.MouseEvent) => {
    e.stopPropagation();
    setPaymentSupplier(sup);
    setIsPaymentOpen(true);
  };

  const handleDeletePrompt = (sup: Supplier, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingSupplier(sup);
    setDeleteFeedback(null);
  };

  const confirmDeleteOrArchive = async () => {
    if (!deletingSupplier) return;
    try {
      setDeleteLoading(true);
      const res = await apiRequest<{ archived?: boolean; deleted?: boolean; message: string }>(
        `/suppliers/${deletingSupplier.id}`,
        { method: 'DELETE' }
      );
      setDeleteFeedback(res.message);
      setTimeout(() => {
        setDeletingSupplier(null);
        setDeleteFeedback(null);
        fetchSuppliers();
        fetchMetrics();
      }, 1500);
    } catch (err: any) {
      showToast(err.message || 'Failed to delete/archive supplier', 'error');
      setDeleteLoading(false);
    }
  };

  const payableTotal = metrics?.totalOutstandingSupplierPayable ?? 0;

  return (
    <div className="p-3 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {t('suppliersTitle')} & Vendors
                </h1>
                <Badge variant="neutral" size="sm">
                  {totalCount} Total
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-slate-500">
                Procurement directory, purchase orders, goods receipts (GRN), and running financial ledgers
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              fetchSuppliers();
              fetchMetrics();
            }}
            title="Refresh All Data"
          >
            <RefreshCw className="w-4 h-4 mr-1.5" />
            <span>Refresh</span>
          </Button>

          <Button
            variant="primary"
            onClick={handleOpenAdd}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            <span>{t('addSupplier')}</span>
          </Button>
        </div>
      </div>

      {/* Responsive Metrics Dashboard: 11 Authoritative Database KPIs */}
      <Card className="p-4 bg-gradient-to-br from-slate-50 via-white to-indigo-50/20 border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2">
            <Layers className="w-4 h-4 text-indigo-600" />
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Procurement & Payables Dashboard
            </h2>
          </div>
          <button
            onClick={() => setShowAllMetrics(!showAllMetrics)}
            className="flex items-center space-x-1 text-xs text-indigo-600 hover:text-indigo-800 font-semibold transition-colors"
          >
            <span>{showAllMetrics ? 'Show Core KPIs' : 'View All 11 Metrics'}</span>
            {showAllMetrics ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {/* Primary 4 Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3">
          {/* Outstanding Payables */}
          <div className="p-3.5 rounded-xl bg-white border border-amber-200/80 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                Outstanding Payables
              </span>
              <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <IndianRupee className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-amber-600 mt-1">
              ₹{payableTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">Authoritative balance owed</p>
          </div>

          {/* Payments Made in Period */}
          <div className="p-3.5 rounded-xl bg-white border border-emerald-200/80 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Payments Disbursed
              </span>
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 mt-1">
              ₹{(metrics?.paymentsMadePeriod ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {metrics?.paymentsCountPeriod ?? 0} settlement transactions
            </p>
          </div>

          {/* Active Suppliers */}
          <div className="p-3.5 rounded-xl bg-white border border-indigo-200/80 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                Active Suppliers
              </span>
              <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Truck className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1">
              {metrics?.activeSuppliers ?? 0}{' '}
              <span className="text-xs font-normal text-slate-400">/ {metrics?.totalSuppliers ?? 0}</span>
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              +{metrics?.suppliersAddedThisMonth ?? 0} added this month
            </p>
          </div>

          {/* Total Purchase Orders */}
          <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                Total Orders (PO)
              </span>
              <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                <PackageCheck className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1">
              {metrics?.totalPurchaseOrders ?? 0}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {metrics?.pendingDeliveries ?? 0} in transit
            </p>
          </div>
        </div>

        {/* Extended 7 Metrics Accordion */}
        {showAllMetrics && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 pt-3 mt-3 border-t border-slate-100 animate-fade-in text-xs">
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 block uppercase font-medium">Total Suppliers</span>
              <span className="text-base font-bold font-mono text-slate-900">{metrics?.totalSuppliers ?? 0}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 block uppercase font-medium">Inactive Suppliers</span>
              <span className="text-base font-bold font-mono text-slate-500">{metrics?.inactiveSuppliers ?? 0}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 block uppercase font-medium">Added This Month</span>
              <span className="text-base font-bold font-mono text-indigo-600">{metrics?.suppliersAddedThisMonth ?? 0}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 block uppercase font-medium">Draft POs</span>
              <span className="text-base font-bold font-mono text-amber-600">{metrics?.draftPurchaseOrders ?? 0}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 block uppercase font-medium">Pending Deliveries</span>
              <span className="text-base font-bold font-mono text-blue-600">{metrics?.pendingDeliveries ?? 0}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 block uppercase font-medium">Partially Received</span>
              <span className="text-base font-bold font-mono text-purple-600">{metrics?.partiallyReceivedOrders ?? 0}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
              <span className="text-[10px] text-slate-400 block uppercase font-medium">Fully Received</span>
              <span className="text-base font-bold font-mono text-emerald-600">{metrics?.fullyReceivedOrders ?? 0}</span>
            </div>
          </div>
        )}
      </Card>

      {/* Search, Filter & View Controls */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by vendor name, contact person, mobile, GSTIN, city..."
              className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Category Filter */}
            {availableCategories.length > 0 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 font-medium focus:outline-none focus:border-indigo-600"
              >
                <option value="all">All Categories</option>
                {availableCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}

            {/* Status Pills */}
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-medium overflow-x-auto">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-lg transition-all ${statusFilter === 'all'
                  ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                All
              </button>
              <button
                onClick={() => setStatusFilter('due')}
                className={`px-2.5 py-1 rounded-lg transition-all ${statusFilter === 'due'
                  ? 'bg-amber-600 text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                Has Dues
              </button>
              <button
                onClick={() => setStatusFilter('settled')}
                className={`px-2.5 py-1 rounded-lg transition-all ${statusFilter === 'settled'
                  ? 'bg-emerald-600 text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                Settled
              </button>
              <button
                onClick={() => setStatusFilter('active')}
                className={`px-2.5 py-1 rounded-lg transition-all ${statusFilter === 'active'
                  ? 'bg-slate-800 text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                Active
              </button>
              <button
                onClick={() => setStatusFilter('inactive')}
                className={`px-2.5 py-1 rounded-lg transition-all ${statusFilter === 'inactive'
                  ? 'bg-rose-700 text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                Archived
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Main Content: Responsive Desktop Table & Mobile Cards */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
            Loading suppliers & balances from database...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-rose-600 text-xs flex flex-col items-center justify-center space-y-2">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={fetchSuppliers}>Retry</Button>
          </div>
        ) : suppliers.length === 0 ? (
          <div className="py-16">
            <EmptyState
              icon={<Truck className="w-10 h-10 text-slate-400" />}
              title="No Suppliers Found"
              description={searchQuery ? 'Try adjusting your search query or status filter.' : 'Register your first wholesale vendor or distributor.'}
              action={!searchQuery ? {
                label: 'Register First Supplier',
                onClick: handleOpenAdd,
              } : undefined}
            />
          </div>
        ) : (
          <>
            {/* Desktop Table View (md and above) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider border-b border-slate-200 text-[11px] font-semibold">
                  <tr>
                    <th className="py-3 px-4">Supplier / Business</th>
                    <th className="py-3 px-4">Category & Terms</th>
                    <th className="py-3 px-4">Contact Person</th>
                    <th className="py-3 px-4">Mobile & GSTIN</th>
                    <th className="py-3 px-4 text-center">Orders / Bills</th>
                    <th className="py-3 px-4 text-right">Payable Balance</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliers.map((s) => {
                    const bal = Number(s.currentBalance || 0);
                    const hasDue = bal > 0;
                    const isArchived = s.isActive === false;

                    return (
                      <tr
                        key={s.id}
                        onClick={() => handleOpenDetails(s.id)}
                        className={`hover:bg-slate-50/80 cursor-pointer transition-colors ${isArchived ? 'opacity-65 bg-slate-50/50' : ''
                          }`}
                      >
                        {/* Supplier Info */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center space-x-2.5">
                            <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase flex-shrink-0">
                              {s.name.slice(0, 2)}
                            </div>
                            <div>
                              <div className="flex items-center space-x-1.5">
                                <span className="font-bold text-slate-900 text-sm hover:text-indigo-600 transition-colors">
                                  {s.name}
                                </span>
                                {isArchived && (
                                  <Badge variant="neutral" size="sm">Archived</Badge>
                                )}
                              </div>
                              {(s.city || s.address) && (
                                <p className="text-[11px] text-slate-400 truncate max-w-[220px]">
                                  {s.city ? `${s.city}${s.state ? `, ${s.state}` : ''}` : s.address}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Category & Terms */}
                        <td className="py-3.5 px-4">
                          {s.category ? (
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">
                              {s.category}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {s.paymentTerms && (
                            <p className="text-[10px] text-slate-400 mt-0.5">{s.paymentTerms}</p>
                          )}
                        </td>

                        {/* Contact Person */}
                        <td className="py-3.5 px-4 text-slate-600">
                          {s.contactPerson || <span className="text-slate-400">—</span>}
                        </td>

                        {/* Phone & GSTIN */}
                        <td className="py-3.5 px-4 font-mono">
                          {s.phone ? (
                            <div className="flex items-center space-x-1 text-slate-600">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{s.phone}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {s.gstNumber && (
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                              {s.gstNumber}
                            </span>
                          )}
                        </td>

                        {/* Purchases count */}
                        <td className="py-3.5 px-4 text-center">
                          <span className="inline-block px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                            {s.totalPurchasesCount || 0} Bills • {s.totalPaymentsCount || 0} Paid
                          </span>
                        </td>

                        {/* Current Balance */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="font-mono text-sm font-bold">
                            {hasDue ? (
                              <span className="text-amber-600">₹{bal.toFixed(2)}</span>
                            ) : (
                              <span className="text-emerald-600">₹0.00</span>
                            )}
                          </div>
                          <Badge
                            variant={hasDue ? 'warning' : 'success'}
                            size="sm"
                            dot
                          >
                            {hasDue ? 'Owed' : 'Settled'}
                          </Badge>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1.5" onClick={(e) => e.stopPropagation()}>
                            {hasDue && !isArchived && (
                              <button
                                onClick={(e) => handleOpenPay(s, e)}
                                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold transition-all"
                              >
                                Pay
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenDetails(s.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                              title="View Ledger & Purchase History"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => handleOpenEdit(s, e)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                              title="Edit Supplier"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => handleDeletePrompt(s, e)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Archive or Delete Supplier"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {suppliers.map((s) => {
                const bal = Number(s.currentBalance || 0);
                const hasDue = bal > 0;
                const isArchived = s.isActive === false;

                return (
                  <div
                    key={s.id}
                    onClick={() => handleOpenDetails(s.id)}
                    className="p-4 space-y-3 cursor-pointer active:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs uppercase flex-shrink-0">
                          {s.name.slice(0, 2)}
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm">{s.name}</h3>
                          {s.contactPerson && (
                            <p className="text-xs text-slate-500">Attn: {s.contactPerson}</p>
                          )}
                        </div>
                      </div>

                      <div className="text-right">
                        <p className={`font-mono text-sm font-bold ${hasDue ? 'text-amber-600' : 'text-emerald-600'}`}>
                          ₹{bal.toFixed(2)}
                        </p>
                        <Badge variant={hasDue ? 'warning' : 'success'} size="sm" dot>
                          {hasDue ? 'Due' : 'Settled'}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                      {s.phone && (
                        <div className="flex items-center space-x-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{s.phone}</span>
                        </div>
                      )}
                      {s.gstNumber && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {s.gstNumber}
                        </span>
                      )}
                      {s.category && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                          {s.category}
                        </span>
                      )}
                    </div>

                    {/* Touch Friendly Action Buttons */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center space-x-1.5">
                        <button
                          onClick={() => handleOpenDetails(s.id)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center space-x-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Ledger</span>
                        </button>
                        <button
                          onClick={(e) => handleOpenEdit(s, e)}
                          className="px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDeletePrompt(s, e)}
                          className="px-2 py-1.5 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {hasDue && !isArchived && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={(e) => handleOpenPay(s, e)}
                        >
                          <CreditCard className="w-3.5 h-3.5 mr-1" />
                          <span>Pay ₹{bal.toFixed(0)}</span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {/* Delete / Safe Archive Modal */}
      {deletingSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Deactivate / Delete Supplier</h3>
                <p className="text-xs text-slate-500">{deletingSupplier.name}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              If this supplier has existing purchase orders, goods receipts, payments, or ledger transactions,
              they will be <strong>safely archived/deactivated</strong> to preserve legal and accounting audit trails.
              Suppliers with zero history will be permanently deleted.
            </p>

            {deleteFeedback && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{deleteFeedback}</span>
              </div>
            )}

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDeletingSupplier(null)}
                disabled={deleteLoading}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={confirmDeleteOrArchive}
                disabled={deleteLoading}
                isLoading={deleteLoading}
              >
                Confirm Deactivate / Delete
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Supplier Modal */}
      <SupplierModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          fetchSuppliers();
          fetchMetrics();
        }}
        supplier={editingSupplier}
      />

      {/* Supplier Ledger / Detail Modal */}
      <SupplierDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        supplierId={selectedSupplierId}
        onRefreshList={() => {
          fetchSuppliers();
          fetchMetrics();
        }}
      />

      {/* Payment Modal */}
      <SupplierPaymentModal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        onSuccess={() => {
          fetchSuppliers();
          fetchMetrics();
        }}
        supplier={paymentSupplier}
      />
    </div>
  );
};

