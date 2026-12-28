import React, { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  Search,
  FolderPlus,
  Eye,
  Edit2,
  Archive,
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
import { Badge, Button, ConfirmModal, TableSkeleton } from '../components/ui/index.js';
import { resolveMediaUrl } from '../utils/imageUtils.js';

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
  imageUrl?: string | null;
  images?: string[];
  mrp?: number | string | null;
  isMarketplaceListed?: boolean;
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
  const [archiveTarget, setArchiveTarget] = useState<{ id: string; name: string } | null>(null);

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

  const confirmArchive = async () => {
    if (!archiveTarget) return;

    try {
      await apiRequest(`/products/${archiveTarget.id}`, { method: 'DELETE' });
      setStatusBanner({ type: 'success', text: `Product "${archiveTarget.name}" archived successfully.` });
      setArchiveTarget(null);
      fetchProducts();
    } catch (err: any) {
      setStatusBanner({ type: 'error', text: err.message || 'Failed to archive product' });
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center space-x-2">
            <Package className="w-6 h-6 text-indigo-600" />
            <span>{t('productsTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">{t('productsSubtitle')}</p>
        </div>

        <div className="flex items-center space-x-2.5">
          <Button
            variant="secondary"
            size="sm"
            icon={<FolderPlus className="w-4 h-4 text-indigo-600" />}
            onClick={() => setIsCategoryModalOpen(true)}
          >
            {t('manageCategories')}
          </Button>

          {activeRole !== 'CASHIER' && (
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setEditingProduct(null);
                setIsProductModalOpen(true);
              }}
            >
              {t('addProduct')}
            </Button>
          )}
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between shadow-sm ${statusBanner.type === 'success'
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

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200/80 p-3.5 rounded-xl flex flex-col sm:flex-row gap-3 items-center justify-between shadow-sm">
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
            className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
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
            className="bg-white border border-slate-300 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 flex-1 sm:flex-none cursor-pointer"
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
            className="bg-white border border-slate-300 text-slate-700 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 flex-1 sm:flex-none cursor-pointer"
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
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={8} cols={6} />
          </div>
        ) : !productsData || productsData.items.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
              <Package className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              {language === 'hi' ? 'कोई सामान नहीं मिला' : 'No products found'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              {search || selectedCategory || selectedStatus !== 'all'
                ? 'Try adjusting your search query or filters to find what you are looking for.'
                : 'Start building your inventory catalog by adding your first retail product.'}
            </p>
            {activeRole !== 'CASHIER' && (
              <div className="mt-4">
                <Button
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setEditingProduct(null);
                    setIsProductModalOpen(true);
                  }}
                >
                  {t('addProduct')}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs saas-table">
              <thead>
                <tr>
                  <th>{t('productName')}</th>
                  <th>{t('category')}</th>
                  <th className="text-right">{t('purchasePrice')}</th>
                  <th className="text-right">{t('sellingPrice')}</th>
                  <th className="text-center">{t('currentStock')}</th>
                  <th className="text-center">Status</th>
                  <th className="text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productsData.items.map((product) => {
                  const stock = Number(product.currentStock);
                  const threshold = Number(product.lowStockThreshold);
                  const isArchived = !product.isActive;

                  return (
                    <tr
                      key={product.id}
                      className={`hover:bg-slate-50/80 transition-colors ${isArchived ? 'opacity-60 bg-slate-50/40' : ''
                        }`}
                    >
                      {/* Name & Identifiers */}
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0">
                            {product.imageUrl ? (
                              <img
                                src={resolveMediaUrl(product.imageUrl) || ''}
                                alt={product.name}
                                loading="lazy"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                                className="w-full h-full object-contain p-0.5"
                              />
                            ) : (
                              <Package className="w-4 h-4 text-slate-300" />
                            )}
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => setDetailProductId(product.id)}
                              className="font-semibold text-slate-900 hover:text-emerald-700 text-left transition-colors"
                            >
                              {product.name}
                            </button>
                            <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                              {product.sku && <span>SKU: {product.sku}</span>}
                              {product.barcode && <span>• Barcode: {product.barcode}</span>}
                              {Array.isArray(product.images) && product.images.length > 1 && (
                                <span className="text-emerald-600 font-semibold">• {product.images.length} photos</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-medium text-slate-700">
                          {product.category?.name || 'General'}
                        </span>
                      </td>

                      {/* Purchase Rate */}
                      <td className="text-right text-slate-600 font-mono">
                        ₹{Number(product.purchaseCost).toFixed(2)}
                      </td>

                      {/* Selling Price */}
                      <td className="text-right font-bold text-emerald-600 font-mono">
                        ₹{Number(product.sellingPrice).toFixed(2)}
                      </td>

                      {/* Stock Level */}
                      <td className="text-center font-bold text-slate-900 font-mono">
                        {stock} <span className="text-[10px] text-slate-400 font-normal">{product.unit}</span>
                      </td>

                      {/* Status Badge */}
                      <td className="text-center">
                        {isArchived ? (
                          <Badge variant="neutral" size="sm">
                            Archived
                          </Badge>
                        ) : stock <= 0 ? (
                          <Badge variant="danger" size="sm" dot>
                            Out of Stock
                          </Badge>
                        ) : stock <= threshold ? (
                          <Badge variant="warning" size="sm" dot>
                            Low Stock
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm" dot>
                            In Stock
                          </Badge>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => setDetailProductId(product.id)}
                          title="View Details & Movement"
                          className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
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
                                  mrp: product.mrp != null ? Number(product.mrp) : null,
                                  imageUrl: product.imageUrl || null,
                                  images: Array.isArray(product.images) ? product.images : [],
                                  isMarketplaceListed: product.isMarketplaceListed !== false,
                                  expiryDate: product.expiryDate,
                                  batchNumber: product.batchNumber,
                                });
                                setIsProductModalOpen(true);
                              }}
                              title="Edit Product"
                              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            {product.isActive && (
                              <button
                                onClick={() => setArchiveTarget({ id: product.id, name: product.name })}
                                title="Archive Product"
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition-colors"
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
          <div className="p-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-500">
            <div>
              Showing {productsData.items.length} of {productsData.pagination.total} products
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
                Page {page} of {productsData.pagination.totalPages}
              </span>
              <button
                disabled={page >= productsData.pagination.totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Archiving */}
      <ConfirmModal
        isOpen={!!archiveTarget}
        title="Archive Product"
        message={`Are you sure you want to archive "${archiveTarget?.name}"? It will be removed from POS billing, but its previous sales and stock records are preserved.`}
        confirmLabel="Archive"
        variant="danger"
        onClose={() => setArchiveTarget(null)}
        onConfirm={confirmArchive}
      />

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
