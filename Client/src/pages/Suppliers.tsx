import React, { useState, useEffect } from 'react';
import {
  Truck,
  Search,
  Plus,
  RefreshCw,
  Phone,
  IndianRupee,
  Edit2,
  AlertCircle,
  FileText,
  Building2,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { Supplier, SupplierModal } from '../components/SupplierModal.js';
import { SupplierDetailModal } from '../components/SupplierDetailModal.js';
import { SupplierPaymentModal } from '../components/SupplierPaymentModal.js';

export const Suppliers: React.FC = () => {
  const { t } = useLanguage();
  const { activeShop } = useAuth();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [summary, setSummary] = useState<{
    totalSuppliers: number;
    suppliersWithDuesCount: number;
    totalPayableBalance: number;
  }>({
    totalSuppliers: 0,
    suppliersWithDuesCount: 0,
    totalPayableBalance: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'due' | 'settled'>('all');

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const [paymentSupplier, setPaymentSupplier] = useState<Supplier | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      if (statusFilter !== 'all') params.append('status', statusFilter);
      params.append('limit', '50');

      const data = await apiRequest<{
        suppliers: Supplier[];
        pagination: { total: number };
        summary: {
          totalSuppliers: number;
          suppliersWithDuesCount: number;
          totalPayableBalance: number;
        };
      }>(`/suppliers?${params.toString()}`);

      setSuppliers(data.suppliers || []);
      setTotalCount(data.pagination?.total || 0);
      if (data.summary) {
        setSummary(data.summary);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuppliers();
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, statusFilter, activeShop]);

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

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Top Banner & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {t('suppliersTitle')} {totalCount > 0 && <span className="text-slate-400 text-lg font-normal">({totalCount})</span>}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
              Phase 5
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {t('suppliersSubtitle')}
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-lg shadow-blue-900/30 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>{t('addSupplier')}</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Payable Balance */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-amber-950/20 border border-slate-800 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Outstanding Payables (देय)
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono text-amber-400 mt-2">
            ₹{summary.totalPayableBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Total amount owed to wholesale vendors
          </p>
        </div>

        {/* Total Registered Suppliers */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-blue-950/20 border border-slate-800 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Registered Suppliers
            </span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono text-white mt-2">
            {summary.totalSuppliers}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Active wholesale partners & dealers
          </p>
        </div>

        {/* Suppliers with Dues */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-rose-950/20 border border-slate-800 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Vendors with Pending Dues
            </span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono text-rose-400 mt-2">
            {summary.suppliersWithDuesCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Suppliers awaiting payment settlement
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-slate-900/70 border border-slate-800 rounded-2xl">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by vendor name, contact person, phone..."
            className="w-full pl-9 pr-4 py-2 bg-slate-800/80 border border-slate-700/80 rounded-xl text-white text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
        </div>

        <div className="flex items-center space-x-2">
          {/* Status Filter */}
          <div className="flex bg-slate-800/80 p-1 rounded-xl border border-slate-700/80 text-xs">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                statusFilter === 'all' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              All Vendors
            </button>
            <button
              onClick={() => setStatusFilter('due')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                statusFilter === 'due' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              Has Dues
            </button>
            <button
              onClick={() => setStatusFilter('settled')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                statusFilter === 'settled' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              Settled
            </button>
          </div>

          <button
            onClick={fetchSuppliers}
            className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/80 text-slate-400 hover:text-white transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Table / List */}
      <div className="border border-slate-800 rounded-2xl bg-slate-900/60 overflow-hidden shadow-xl">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
            Loading suppliers...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-rose-400 text-xs flex items-center justify-center space-x-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        ) : suppliers.length === 0 ? (
          <div className="p-12 text-center text-slate-500 space-y-3">
            <Truck className="w-10 h-10 mx-auto text-slate-600" />
            <p className="text-sm font-semibold text-slate-400">No suppliers found</p>
            <p className="text-xs text-slate-500">
              {searchQuery ? 'Try matching a different keyword.' : 'Register your first wholesale distributor or dealer.'}
            </p>
            {!searchQuery && (
              <button
                onClick={handleOpenAdd}
                className="mt-2 inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Supplier</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800 font-semibold">
                <tr>
                  <th className="py-3.5 px-4">Supplier / Business</th>
                  <th className="py-3.5 px-4">Contact Person</th>
                  <th className="py-3.5 px-4">Mobile & GSTIN</th>
                  <th className="py-3.5 px-4 text-center">Purchases / Disbursed</th>
                  <th className="py-3.5 px-4 text-right">Payable Balance</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {suppliers.map((s) => {
                  const bal = Number(s.currentBalance || 0);
                  const hasDue = bal > 0;

                  return (
                    <tr
                      key={s.id}
                      onClick={() => handleOpenDetails(s.id)}
                      className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      {/* Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-xs uppercase flex-shrink-0">
                            {s.name.slice(0, 2)}
                          </div>
                          <div>
                            <span className="font-bold text-white text-sm hover:text-blue-400 transition-colors">
                              {s.name}
                            </span>
                            {s.address && (
                              <p className="text-[11px] text-slate-400 truncate max-w-[200px]">{s.address}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Contact Person */}
                      <td className="py-3.5 px-4 text-slate-300">
                        {s.contactPerson || <span className="text-slate-600">-</span>}
                      </td>

                      {/* Phone & GSTIN */}
                      <td className="py-3.5 px-4 font-mono">
                        {s.phone ? (
                          <div className="flex items-center space-x-1 text-slate-300">
                            <Phone className="w-3 h-3 text-slate-500" />
                            <span>{s.phone}</span>
                          </div>
                        ) : (
                          <span className="text-slate-600">-</span>
                        )}
                        {s.gstNumber && (
                          <span className="text-[10px] text-slate-400 block mt-0.5">
                            {s.gstNumber}
                          </span>
                        )}
                      </td>

                      {/* Purchases count */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                          {s.totalPurchasesCount || 0} Bills • {s.totalPaymentsCount || 0} Paid
                        </span>
                      </td>

                      {/* Current Balance */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="font-mono text-sm font-bold">
                          {hasDue ? (
                            <span className="text-amber-400">₹{bal.toFixed(2)}</span>
                          ) : (
                            <span className="text-emerald-400">₹0.00</span>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-semibold uppercase px-1.5 py-0.2 rounded ${
                            hasDue
                              ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                              : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                          }`}
                        >
                          {hasDue ? 'Due' : 'Settled'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5" onClick={(e) => e.stopPropagation()}>
                          {hasDue && (
                            <button
                              onClick={(e) => handleOpenPay(s, e)}
                              className="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 text-xs font-semibold transition-all"
                            >
                              Pay
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenDetails(s.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                            title="View Ledger & Purchases"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => handleOpenEdit(s, e)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                            title="Edit Supplier"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Supplier Modal */}
      <SupplierModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchSuppliers}
        supplier={editingSupplier}
      />

      {/* Supplier Ledger / Detail Modal */}
      <SupplierDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        supplierId={selectedSupplierId}
        onRefreshList={fetchSuppliers}
      />

      {/* Payment Modal */}
      <SupplierPaymentModal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        onSuccess={fetchSuppliers}
        supplier={paymentSupplier}
      />
    </div>
  );
};
