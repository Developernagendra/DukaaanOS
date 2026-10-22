import React, { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  Search,
  FolderPlus,
  Eye,
  Edit2,
  Archive,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';
import { ProductFormModal, ProductFormData } from '../components/ProductFormModal.js';
import { CategoryModal } from '../components/CategoryModal.js';
import { ProductDetailModal } from '../components/ProductDetailModal.js';

interface Category {
  id: string;
  name: string;
}

interface ProductItem {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  category?: { id: string; name: string } | null;
  unit: 'PCS' | 'PACK' | 'BOX' | 'GM' | 'KG' | 'ML' | 'LTR' | 'DOZEN' | 'METER';
  purchaseCost: number;
  sellingPrice: number;
  currentStock: number;
  lowStockThreshold: number;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  stockValuation: number;
  isActive: boolean;
  description: string | null;
  batchNumber: string | null;
  expiryDate: string | null;
}

interface PaginatedProducts {
  items: ProductItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const Products: React.FC = () => {
  const { activeShop, activeRole } = useAuth();
  const { language, t } = useLanguage();

  const [productsData, setProductsData] = useState<PaginatedProducts | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [page, setPage] = useState(1);

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductFormData | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [detailProductId, setDetailProductId] = useState<string | null>(null);

  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchCategories = async () => {
    try {
      const data = await apiRequest<Category[]>('/categories');
      setCategories(data);
    } catch (err) {
      console.error('Failed to load categories', err);
    }
  };

  const fetchProducts = async () => {
    if (!activeShop) return;
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: '15',
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(selectedCategory ? { categoryId: selectedCategory } : {}),
        ...(selectedStatus !== 'all' ? { status: selectedStatus } : {}),
      });

      const data = await apiRequest<PaginatedProducts>(`/products?${queryParams.toString()}`);
      setProductsData(data);
    } catch (err: any) {
      console.error('Failed to load products', err);
      setStatusBanner({ type: 'error', text: err.message || 'Failed to load products' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, [activeShop]);

  useEffect(() => {
    fetchProducts();
  }, [activeShop, page, search, selectedCategory, selectedStatus]);

  const handleArchive = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to archive "${name}"? It will be removed from active billing but inventory history is preserved.`)) {
      return;
    }

    try {
      await apiRequest(`/products/${id}`, { method: 'DELETE' });
      setStatusBanner({ type: 'success', text: `Product "${name}" archived successfully.` });
      fetchProducts();
    } catch (err: any) {
      setStatusBanner({ type: 'error', text: err.message || 'Failed to archive product' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center space-x-2">
            <Package className="w-5 h-5 text-emerald-400" />
            <span>{t('productsTitle')}</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">{t('productsSubtitle')}</p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3.5 py-2.5 rounded-xl border border-slate-700 flex items-center space-x-1.5 transition-colors"
          >
            <FolderPlus className="w-4 h-4 text-emerald-400" />
            <span>{t('manageCategories')}</span>
          </button>

          {activeRole !== 'CASHIER' && (
            <button
              onClick={() => {
                setEditingProduct(null);
                setIsProductModalOpen(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center space-x-1.5 shadow-md shadow-emerald-900/30 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{t('addProduct')}</span>
            </button>
          )}
        </div>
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

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex flex-col sm:flex-row gap-3 items-center justify-between shadow-sm">
        {/* Search Input */}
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

        {/* Filter Dropdowns */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500 flex-1 sm:flex-none"
          >
            <option value="">{t('allCategories')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Stock Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500 flex-1 sm:flex-none"
          >
            <option value="all">{t('allStatus')}</option>
            <option value="in_stock">{t('inStock')}</option>
            <option value="low_stock">{t('lowStock')}</option>
            <option value="out_of_stock">{t('outOfStock')}</option>
            <option value="archived">{t('archived')}</option>
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="py-20 text-center text-xs text-slate-400 flex flex-col items-center space-y-2">
            <div className="w-6 h-6 border-2 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
            <span>Loading products catalog...</span>
          </div>
        ) : !productsData || productsData.items.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Package className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-200">
              {language === 'hi' ? 'कोई सामान नहीं मिला' : 'No products found'}
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
              {search || selectedCategory || selectedStatus !== 'all'
                ? 'Try adjusting your search query or filters to find what you are looking for.'
                : 'Start building your inventory catalog by adding your first retail product.'}
            </p>
            {activeRole !== 'CASHIER' && (
              <button
                onClick={() => {
                  setEditingProduct(null);
                  setIsProductModalOpen(true);
                }}
                className="mt-4 inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2 rounded-xl transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('addProduct')}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">{t('productName')}</th>
                  <th className="py-3 px-4">{t('category')}</th>
                  <th className="py-3 px-4 text-right">{t('purchasePrice')}</th>
                  <th className="py-3 px-4 text-right">{t('sellingPrice')}</th>
                  <th className="py-3 px-4 text-center">{t('currentStock')}</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {productsData.items.map((product) => {
                  const stock = Number(product.currentStock);
                  const threshold = Number(product.lowStockThreshold);
                  const isArchived = !product.isActive;

                  return (
                    <tr
                      key={product.id}
                      className={`hover:bg-slate-800/40 transition-colors ${
                        isArchived ? 'opacity-60 bg-slate-950/30' : ''
                      }`}
                    >
                      {/* Name & Identifiers */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-100">{product.name}</div>
                        <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                          {product.sku && <span>SKU: {product.sku}</span>}
                          {product.barcode && <span>• Barcode: {product.barcode}</span>}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-4 text-slate-300">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-medium">
                          {product.category?.name || 'General'}
                        </span>
                      </td>

                      {/* Purchase Rate */}
                      <td className="py-3 px-4 text-right text-slate-300 font-mono">
                        ₹{Number(product.purchaseCost).toFixed(2)}
                      </td>

                      {/* Selling Price */}
                      <td className="py-3 px-4 text-right font-bold text-emerald-400 font-mono">
                        ₹{Number(product.sellingPrice).toFixed(2)}
                      </td>

                      {/* Stock Level */}
                      <td className="py-3 px-4 text-center font-bold text-white font-mono">
                        {stock} <span className="text-[10px] text-slate-400 font-normal">{product.unit}</span>
                      </td>

                      {/* Status Badge */}
                      <td className="py-3 px-4 text-center">
                        {isArchived ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                            Archived
                          </span>
                        ) : stock <= 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                            Out of Stock
                          </span>
                        ) : stock <= threshold ? (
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

                      {/* Actions */}
                      <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => setDetailProductId(product.id)}
                          title="View Details & Movement"
                          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {activeRole !== 'CASHIER' && (
                          <>
                            <button
                              onClick={() => {
                                setEditingProduct({
                                  id: product.id,
                                  name: product.name,
                                  sku: product.sku,
                                  barcode: product.barcode,
                                  categoryId: product.category?.id || null,
                                  unit: product.unit,
                                  purchaseCost: Number(product.purchaseCost),
                                  sellingPrice: Number(product.sellingPrice),
                                  lowStockThreshold: Number(product.lowStockThreshold),
                                  description: product.description,
                                  expiryDate: product.expiryDate,
                                  batchNumber: product.batchNumber,
                                });
                                setIsProductModalOpen(true);
                              }}
                              title="Edit Product"
                              className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 rounded-lg transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {product.isActive && (
                              <button
                                onClick={() => handleArchive(product.id, product.name)}
                                title="Archive Product"
                                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {productsData && productsData.pagination.totalPages > 1 && (
          <div className="p-3 border-t border-slate-800 bg-slate-950/40 flex items-center justify-between text-xs text-slate-400">
            <div>
              Showing {productsData.items.length} of {productsData.pagination.total} products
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
                Page {page} of {productsData.pagination.totalPages}
              </span>
              <button
                disabled={page >= productsData.pagination.totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <ProductFormModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onSuccess={() => {
          fetchProducts();
          setStatusBanner({ type: 'success', text: 'Product saved successfully!' });
        }}
        initialData={editingProduct}
        categories={categories}
      />

      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        onCategoryChanged={() => {
          fetchCategories();
          fetchProducts();
        }}
      />

      <ProductDetailModal
        productId={detailProductId}
        onClose={() => setDetailProductId(null)}
      />
    </div>
  );
};
