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
  ArrowUpDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';
import { StockAdjustmentModal } from '../components/StockAdjustmentModal.js';
import { Badge, Button, TableSkeleton } from '../components/ui/index.js';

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

  const handleOpenAdjust = async (prodId?: string) => {
    // If overview hasn't loaded yet, wait for it before opening the modal
    // so StockAdjustmentModal always receives a populated products list.
    if (!overviewData) {
      await fetchOverview();
    }
    setSelectedProductId(prodId || null);
    setIsAdjustModalOpen(true);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center space-x-2">
            <Layers className="w-6 h-6 text-indigo-600" />
            <span>{t('inventoryTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">{t('inventorySubtitle')}</p>
        </div>

        {activeRole !== 'CASHIER' && (
          <Button
            variant="primary"
            size="sm"
            icon={<PlusCircle className="w-4 h-4" />}
            onClick={() => handleOpenAdjust()}
          >
            {t('adjustStock')}
          </Button>
        )}
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between shadow-sm ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
            )}
            <span className="font-medium">{statusBanner.text}</span>
          </div>
          <button
            onClick={() => setStatusBanner(null)}
            className="text-slate-400 hover:text-slate-700 text-xs ml-4 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Overview Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Stock Valuation */}
        <div className="bg-white border border-slate-200/80 p-4 sm:p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('totalValuation')}</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold text-slate-900">
            ₹{Number(overviewData?.summary.totalValuation || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Based on purchase costs</p>
        </div>

        {/* Total Products */}
        <div className="bg-white border border-slate-200/80 p-4 sm:p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t('totalItems')}</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold text-slate-900">
            {overviewData?.summary.totalProducts || 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Active inventory items</p>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white border border-slate-200/80 p-4 sm:p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Low Stock</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold text-amber-600">
            {overviewData?.summary.lowStockCount || 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Under alert threshold</p>
        </div>

        {/* Out of Stock */}
        <div className="bg-white border border-slate-200/80 p-4 sm:p-5 rounded-xl shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Out of Stock</span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <MinusCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold text-rose-600">
            {overviewData?.summary.outOfStockCount || 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Zero or depleted items</p>
        </div>
      </div>

      {/* Tabs Control */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => {
            setActiveTab('register');
            setPage(1);
          }}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'register'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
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
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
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
          <div className="bg-white border border-slate-200/80 p-3.5 rounded-xl flex flex-col sm:flex-row gap-3 items-center justify-between shadow-sm">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                placeholder={t('searchPlaceholder')}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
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
                className="bg-white border border-slate-300 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 flex-1 sm:flex-none cursor-pointer"
              >
                <option value="all">{t('allStatus')}</option>
                <option value="in_stock">{t('inStock')}</option>
                <option value="low_stock">{t('lowStock')}</option>
                <option value="out_of_stock">{t('outOfStock')}</option>
              </select>
            </div>
          </div>

          {/* Inventory Items Table */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
            {isLoading ? (
              <div className="p-4">
                <TableSkeleton rows={8} cols={7} />
              </div>
            ) : !overviewData || overviewData.items.length === 0 ? (
              <div className="text-center py-16 px-4">
                <Package className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                <p className="text-xs text-slate-700 font-semibold">No inventory items found</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Add items to your catalog in Products to track inventory levels here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs saas-table">
                  <thead>
                    <tr>
                      <th>{t('productName')}</th>
                      <th className="text-right">{t('purchasePrice')}</th>
                      <th className="text-center">{t('currentStock')}</th>
                      <th className="text-center">Alert Level</th>
                      <th className="text-center">Status</th>
                      <th className="text-right">{t('valuation')}</th>
                      <th className="text-right">{t('actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overviewData.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                        <td>
                          <p className="font-semibold text-slate-900">{item.name}</p>
                          <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                            <span>{item.category?.name || 'General'}</span>
                            {item.sku && <span>• SKU: {item.sku}</span>}
                          </div>
                        </td>

                        <td className="text-right text-slate-600 font-mono">
                          ₹{item.purchaseCost.toFixed(2)}
                        </td>

                        <td className="text-center font-bold text-slate-900 font-mono">
                          {item.currentStock} <span className="text-[10px] text-slate-400 font-normal">{item.unit}</span>
                        </td>

                        <td className="text-center text-slate-500 font-mono">
                          ≤ {item.lowStockThreshold} {item.unit}
                        </td>

                        <td className="text-center">
                          {item.stockStatus === 'out_of_stock' ? (
                            <Badge variant="danger" size="sm" dot>
                              Out of Stock
                            </Badge>
                          ) : item.stockStatus === 'low_stock' ? (
                            <Badge variant="warning" size="sm" dot>
                              Low Stock
                            </Badge>
                          ) : (
                            <Badge variant="success" size="sm" dot>
                              In Stock
                            </Badge>
                          )}
                        </td>

                        <td className="text-right font-bold text-indigo-600 font-mono">
                          ₹{Number(item.stockValuation).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>

                        <td className="text-right whitespace-nowrap">
                          {activeRole !== 'CASHIER' && (
                            <button
                              onClick={() => handleOpenAdjust(item.id)}
                              className="text-indigo-600 hover:text-indigo-800 text-xs font-semibold px-2 py-1 rounded hover:bg-indigo-50"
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

            {/* Pagination */}
            {overviewData && overviewData.pagination.totalPages > 1 && (
              <div className="p-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-500">
                <div>
                  Showing {overviewData.items.length} of {overviewData.pagination.total} products
                </div>
                <div className="flex items-center space-x-1">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2.5 py-1 font-semibold text-slate-700">
                    Page {page} of {overviewData.pagination.totalPages}
                  </span>
                  <button
                    disabled={page >= overviewData.pagination.totalPages}
                    onClick={() => setPage(page + 1)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MOVEMENT HISTORY */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          {/* Movement Type Filter */}
          <div className="bg-white border border-slate-200/80 p-3.5 rounded-xl flex items-center justify-between shadow-sm">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-semibold text-slate-500">Filter Type:</span>
              <select
                value={movementType}
                onChange={(e) => {
                  setMovementType(e.target.value);
                  setPage(1);
                }}
                className="bg-white border border-slate-300 text-slate-700 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-indigo-600 cursor-pointer"
              >
                <option value="">All Movement Types</option>
                <option value="OPENING_STOCK">Opening Stock</option>
                <option value="SALE">Sale (बिक्री)</option>
                <option value="PURCHASE">Purchase (खरीदारी)</option>
                <option value="ADJUSTMENT_ADD">Manual Add (+)</option>
                <option value="ADJUSTMENT_REDUCE">Manual Reduce (-)</option>
                <option value="DAMAGED_EXPIRED">Damaged / Expired</option>
                <option value="RECOUNT">Recount</option>
              </select>
            </div>
          </div>

          {/* Movements Ledger Table */}
          <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
            {isLoading ? (
              <div className="p-4">
                <TableSkeleton rows={8} cols={6} />
              </div>
            ) : !movementsData || movementsData.items.length === 0 ? (
              <div className="text-center py-16 px-4">
                <ArrowUpDown className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                <p className="text-xs text-slate-700 font-semibold">No stock movement history recorded</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Stock changes from sales, purchases, and manual adjustments will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs saas-table">
                  <thead>
                    <tr>
                      <th>Date & Time</th>
                      <th>Product</th>
                      <th>Movement Type</th>
                      <th>Reason / Note</th>
                      <th className="text-right">Qty Change</th>
                      <th className="text-right">Stock Before → After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movementsData.items.map((m) => {
                      const qty = Number(m.quantity);
                      const isPositive = qty > 0;

                      return (
                        <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                          <td className="text-slate-500 whitespace-nowrap">
                            {new Date(m.createdAt).toLocaleDateString()}{' '}
                            <span className="text-[10px] text-slate-400">
                              {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </td>

                          <td>
                            <p className="font-semibold text-slate-900">{m.product.name}</p>
                            {m.createdByUser && (
                              <p className="text-[10px] text-slate-400">By: {m.createdByUser.name}</p>
                            )}
                          </td>

                          <td>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-medium text-slate-700">
                              {m.type.replace(/_/g, ' ')}
                            </span>
                          </td>

                          <td className="text-slate-600 max-w-xs truncate">
                            {m.reason || '—'}
                          </td>

                          <td className="text-right font-bold font-mono">
                            <span className={isPositive ? 'text-emerald-600' : 'text-rose-600'}>
                              {isPositive ? `+${qty}` : qty} {m.product.unit}
                            </span>
                          </td>

                          <td className="text-right text-slate-600 font-mono whitespace-nowrap">
                            {m.previousStock} → <strong className="text-slate-900">{m.newStock}</strong> {m.product.unit}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {movementsData && movementsData.pagination.totalPages > 1 && (
              <div className="p-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-500">
                <div>
                  Showing {movementsData.items.length} of {movementsData.pagination.total} movements
                </div>
                <div className="flex items-center space-x-1">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2.5 py-1 font-semibold text-slate-700">
                    Page {page} of {movementsData.pagination.totalPages}
                  </span>
                  <button
                    disabled={page >= movementsData.pagination.totalPages}
                    onClick={() => setPage(page + 1)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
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
        onSuccess={() => {
          setStatusBanner({ type: 'success', text: 'Stock adjustment saved successfully!' });
          if (activeTab === 'register') fetchOverview();
          else fetchMovements();
        }}
        selectedProductId={selectedProductId}
        products={overviewData?.items || []}
      />
    </div>
  );
};
