import React, { useState, useEffect } from 'react';
import {
  Layers,
  History,
  AlertTriangle,
  Package,
  IndianRupee,
  Search,
  PlusCircle,
  MinusCircle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';
import { StockAdjustmentModal } from '../components/StockAdjustmentModal.js';


interface InventoryItem {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  category?: { name: string } | null;
  unit: string;
  purchaseCost: number;
  sellingPrice: number;
  currentStock: number;
  lowStockThreshold: number;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  stockValuation: number;
  updatedAt: string;
}

interface InventoryOverviewResponse {
  summary: {
    totalProducts: number;
    totalValuation: number;
    inStockCount: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  items: InventoryItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface StockMovementItem {
  id: string;
  type: string;
  quantity: number | string;
  previousStock: number | string;
  newStock: number | string;
  reason: string | null;
  createdAt: string;
  product: {
    id: string;
    name: string;
    sku: string | null;
    unit: string;
  };
  createdByUser?: {
    name: string;
  } | null;
}

interface MovementsResponse {
  items: StockMovementItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const Inventory: React.FC = () => {
  const { activeShop, activeRole } = useAuth();
  const { t } = useLanguage();

  const [activeTab, setActiveTab] = useState<'register' | 'movements'>('register');

  const [overviewData, setOverviewData] = useState<InventoryOverviewResponse | null>(null);
  const [movementsData, setMovementsData] = useState<MovementsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [stockStatus, setStockStatus] = useState<string>('all');
  const [movementType, setMovementType] = useState<string>('');
  const [page, setPage] = useState(1);

  // Adjustment Modal
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchOverview = async () => {
    if (!activeShop) return;
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: '15',
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(stockStatus !== 'all' ? { stockStatus } : {}),
      });

      const data = await apiRequest<InventoryOverviewResponse>(`/inventory?${queryParams.toString()}`);
      setOverviewData(data);
    } catch (err: any) {
      console.error('Failed to load inventory', err);
      setStatusBanner({ type: 'error', text: err.message || 'Failed to load inventory' });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMovements = async () => {
    if (!activeShop) return;
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        ...(movementType ? { type: movementType } : {}),
      });

      const data = await apiRequest<MovementsResponse>(`/inventory/movements?${queryParams.toString()}`);
      setMovementsData(data);
    } catch (err: any) {
      console.error('Failed to load stock movements', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'register') {
      fetchOverview();
    } else {
      fetchMovements();
    }
  }, [activeShop, activeTab, page, search, stockStatus, movementType]);

  const handleOpenAdjust = (prodId?: string) => {
    setSelectedProductId(prodId || null);
    setIsAdjustModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center space-x-2">
            <Layers className="w-5 h-5 text-emerald-400" />
            <span>{t('inventoryTitle')}</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">{t('inventorySubtitle')}</p>
        </div>

        {activeRole !== 'CASHIER' && (
          <button
            onClick={() => handleOpenAdjust()}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center space-x-1.5 shadow-md shadow-emerald-900/30 transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t('adjustStock')}</span>
          </button>
        )}
      </div>

      {statusBanner && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center justify-between ${
            statusBanner.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
          }`}
        >
          <div className="flex items-center space-x-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
          <button
            onClick={() => setStatusBanner(null)}
            className="text-slate-400 hover:text-white text-xs ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Overview Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Stock Valuation */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">{t('totalValuation')}</span>
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-black text-blue-400">
            ₹{Number(overviewData?.summary.totalValuation || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Based on purchase costs</p>
        </div>

        {/* Total Products */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">{t('totalItems')}</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-black text-white">
            {overviewData?.summary.totalProducts || 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Active inventory items</p>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Low Stock Items</span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-black text-amber-400">
            {overviewData?.summary.lowStockCount || 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Under alert threshold</p>
        </div>

        {/* Out of Stock */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Out of Stock</span>
            <div className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center">
              <MinusCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-black text-rose-400">
            {overviewData?.summary.outOfStockCount || 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Zero or depleted items</p>
        </div>
      </div>

      {/* Tabs Control */}
      <div className="flex items-center space-x-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => {
            setActiveTab('register');
            setPage(1);
          }}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'register'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>{t('stockRegister')}</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('movements');
            setPage(1);
          }}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'movements'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <History className="w-4 h-4" />
          <span>{t('movementHistory')}</span>
        </button>
      </div>

      {/* TAB 1: STOCK REGISTER */}
      {activeTab === 'register' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                placeholder={t('searchPlaceholder')}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>

            <div className="flex items-center space-x-2 w-full sm:w-auto">
              <select
                value={stockStatus}
                onChange={(e) => {
                  setStockStatus(e.target.value);
                  setPage(1);
                }}
                className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500 flex-1 sm:flex-none"
              >
                <option value="all">{t('allStatus')}</option>
                <option value="in_stock">{t('inStock')}</option>
                <option value="low_stock">{t('lowStock')}</option>
                <option value="out_of_stock">{t('outOfStock')}</option>
              </select>
            </div>
          </div>

          {/* Inventory Items Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            {isLoading ? (
              <div className="py-20 text-center text-xs text-slate-400">Loading inventory register...</div>
            ) : !overviewData || overviewData.items.length === 0 ? (
              <div className="text-center py-16 px-4">
                <Package className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                <p className="text-xs text-slate-300 font-semibold">No inventory items found</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Add items to your catalog in Products to track inventory levels here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4">{t('productName')}</th>
                      <th className="py-3 px-4 text-right">{t('purchasePrice')}</th>
                      <th className="py-3 px-4 text-center">{t('currentStock')}</th>
                      <th className="py-3 px-4 text-center">Alert Level</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">{t('valuation')}</th>
                      <th className="py-3 px-4 text-right">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {overviewData.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-100">{item.name}</p>
                          <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                            <span>{item.category?.name || 'General'}</span>
                            {item.sku && <span>• SKU: {item.sku}</span>}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right text-slate-300 font-mono">
                          ₹{item.purchaseCost.toFixed(2)}
                        </td>

                        <td className="py-3 px-4 text-center font-bold text-white font-mono">
                          {item.currentStock} <span className="text-[10px] text-slate-400 font-normal">{item.unit}</span>
                        </td>

                        <td className="py-3 px-4 text-center text-slate-400 font-mono">
                          ≤ {item.lowStockThreshold} {item.unit}
                        </td>

                        <td className="py-3 px-4 text-center">
                          {item.stockStatus === 'out_of_stock' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                              Out of Stock
                            </span>
                          ) : item.stockStatus === 'low_stock' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 inline-flex items-center space-x-1">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Low Stock</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                              In Stock
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right font-bold text-blue-400 font-mono">
                          ₹{item.stockValuation.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>

                        <td className="py-3 px-4 text-right">
                          {activeRole !== 'CASHIER' && (
                            <button
                              onClick={() => handleOpenAdjust(item.id)}
                              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors"
                            >
                              Adjust
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {overviewData && overviewData.pagination.totalPages > 1 && (
              <div className="p-3 border-t border-slate-800 bg-slate-950/40 flex items-center justify-between text-xs text-slate-400">
                <div>
                  Showing {overviewData.items.length} of {overviewData.pagination.total} items
                </div>
                <div className="flex items-center space-x-1">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                    className="p-1.5 rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 py-1 font-semibold text-slate-200">
                    Page {page} of {overviewData.pagination.totalPages}
                  </span>
                  <button
                    disabled={page >= overviewData.pagination.totalPages}
                    onClick={() => setPage(page + 1)}
                    className="p-1.5 rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: STOCK MOVEMENT HISTORY */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          {/* Movement Type Filter */}
          <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              Filter by Movement Type:
            </span>
            <select
              value={movementType}
              onChange={(e) => {
                setMovementType(e.target.value);
                setPage(1);
              }}
              className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500"
            >
              <option value="">All Movement Types</option>
              <option value="OPENING_STOCK">Opening Stock</option>
              <option value="ADJUSTMENT_UP">Stock In / Added</option>
              <option value="ADJUSTMENT_DOWN">Stock Reduction</option>
              <option value="DAMAGED_EXPIRED">Damaged / Expired</option>
            </select>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            {isLoading ? (
              <div className="py-20 text-center text-xs text-slate-400">Loading stock movement ledger...</div>
            ) : !movementsData || movementsData.items.length === 0 ? (
              <div className="text-center py-16 px-4">
                <History className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                <p className="text-xs text-slate-300 font-semibold">No stock movements recorded yet</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Stock adjustments, purchases and sales will automatically record tamper-proof audit trails here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4">Timestamp</th>
                      <th className="py-3 px-4">Product</th>
                      <th className="py-3 px-4">Movement Type</th>
                      <th className="py-3 px-4 text-center">Change (Delta)</th>
                      <th className="py-3 px-4 text-center">Stock Audit</th>
                      <th className="py-3 px-4">Reason / Notes</th>
                      <th className="py-3 px-4 text-right">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {movementsData.items.map((m) => {
                      const delta = Number(m.quantity);
                      return (
                        <tr key={m.id} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                            {new Date(m.createdAt).toLocaleDateString()}{' '}
                            <span className="text-[10px]">
                              {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-bold text-slate-100">{m.product.name}</span>
                            {m.product.sku && (
                              <span className="text-[10px] text-slate-400 block">SKU: {m.product.sku}</span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 text-slate-300 border border-slate-700">
                              {m.type.replace(/_/g, ' ')}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-center font-mono font-black">
                            <span className={delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              {delta > 0 ? `+${delta}` : delta} {m.product.unit}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-center font-mono text-slate-400">
                            {m.previousStock} → <span className="text-white font-bold">{m.newStock}</span>
                          </td>

                          <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                            {m.reason || '—'}
                          </td>

                          <td className="py-3 px-4 text-right text-slate-400 whitespace-nowrap">
                            {m.createdByUser?.name || 'System / Auto'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {movementsData && movementsData.pagination.totalPages > 1 && (
              <div className="p-3 border-t border-slate-800 bg-slate-950/40 flex items-center justify-between text-xs text-slate-400">
                <div>
                  Showing {movementsData.items.length} of {movementsData.pagination.total} movements
                </div>
                <div className="flex items-center space-x-1">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                    className="p-1.5 rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 py-1 font-semibold text-slate-200">
                    Page {page} of {movementsData.pagination.totalPages}
                  </span>
                  <button
                    disabled={page >= movementsData.pagination.totalPages}
                    onClick={() => setPage(page + 1)}
                    className="p-1.5 rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      <StockAdjustmentModal
        isOpen={isAdjustModalOpen}
        onClose={() => setIsAdjustModalOpen(false)}
        selectedProductId={selectedProductId}
        products={overviewData?.items.map((i) => ({
          id: i.id,
          name: i.name,
          unit: i.unit,
          currentStock: i.currentStock,
        })) || []}
        onSuccess={() => {
          if (activeTab === 'register') {
            fetchOverview();
          } else {
            fetchMovements();
          }
          setStatusBanner({ type: 'success', text: 'Stock adjustment recorded successfully!' });
        }}
      />
    </div>
  );
};
