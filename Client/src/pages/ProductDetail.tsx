import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Package, History, AlertTriangle, Layers, Tag, Barcode } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Badge } from '../components/ui/index.js';
import { useLanguage } from '../context/LanguageContext.js';

interface StockMovement {
  id: string;
  type: string;
  quantity: number | string;
  previousStock: number | string;
  newStock: number | string;
  reason: string | null;
  createdAt: string;
  createdByUser?: {
    name: string;
  };
}

interface ProductDetailData {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  category?: { name: string } | null;
  unit: string;
  purchaseCost: number | string;
  sellingPrice: number | string;
  currentStock: number | string;
  lowStockThreshold: number | string;
  stockValuation: number;
  description: string | null;
  batchNumber: string | null;
  expiryDate: string | null;
  isActive: boolean;
  createdAt: string;
  stockMovements?: StockMovement[];
}

export const ProductDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [product, setProduct] = useState<ProductDetailData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setError('Product ID is missing');
      setIsLoading(false);
      return;
    }

    const fetchDetail = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await apiRequest<ProductDetailData>(`/products/${id}`);
        setProduct(data);
      } catch (err: any) {
        setError(err.message || 'Failed to load product details');
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetail();
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-3">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">{t('common.loading')}</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-2xl mx-auto mt-12 p-8 bg-white rounded-2xl border border-slate-200 shadow-sm text-center">
        <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900 mb-1">Product Not Found</h2>
        <p className="text-sm text-slate-500 mb-6">{error || 'The requested product could not be found.'}</p>
        <Link
          to="/products"
          className="inline-flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Products</span>
        </Link>
      </div>
    );
  }

  const currentStockNum = Number(product.currentStock) || 0;
  const lowStockThresholdNum = Number(product.lowStockThreshold) || 5;
  const isLowStock = currentStockNum <= lowStockThresholdNum;

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/products')}
          className="inline-flex items-center space-x-2 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Products</span>
        </button>
        <Badge variant={product.isActive ? 'success' : 'neutral'}>
          {product.isActive ? 'Active in Catalog' : 'Archived'}
        </Badge>
      </div>

      {/* Main Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <Package className="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{product.name}</h1>
              <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500">
                {product.category?.name && (
                  <span className="flex items-center space-x-1">
                    <Layers className="w-3.5 h-3.5" />
                    <span>{product.category.name}</span>
                  </span>
                )}
                {product.sku && (
                  <span className="flex items-center space-x-1">
                    <Tag className="w-3.5 h-3.5" />
                    <span>SKU: {product.sku}</span>
                  </span>
                )}
                {product.barcode && (
                  <span className="flex items-center space-x-1">
                    <Barcode className="w-3.5 h-3.5" />
                    <span>Barcode: {product.barcode}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to={`/inventory`}
              className="px-4 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl text-xs font-bold transition-colors"
            >
              Adjust Stock in Inventory
            </Link>
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-100">
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/60">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Selling Price</span>
            <span className="text-lg font-bold text-slate-900 mt-1 block">
              ₹{Number(product.sellingPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/60">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Purchase Cost</span>
            <span className="text-lg font-bold text-slate-900 mt-1 block">
              ₹{Number(product.purchaseCost).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className={`rounded-xl p-3 border ${isLowStock ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200/60'}`}>
            <span className={`text-[11px] font-semibold uppercase tracking-wider block ${isLowStock ? 'text-amber-700' : 'text-slate-500'}`}>
              Current Stock
            </span>
            <span className={`text-lg font-bold mt-1 block ${isLowStock ? 'text-amber-900' : 'text-slate-900'}`}>
              {currentStockNum} {product.unit || 'PCS'}
            </span>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/60">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Stock Valuation</span>
            <span className="text-lg font-bold text-slate-900 mt-1 block">
              ₹{(product.stockValuation || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {product.description && (
          <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
            <span className="font-semibold text-slate-700 block mb-1">Description:</span>
            {product.description}
          </div>
        )}
      </div>

      {/* Stock Movement History */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center space-x-2">
          <History className="w-5 h-5 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">Stock Movement Audit Trail</h2>
        </div>

        {product.stockMovements && product.stockMovements.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Date & Time</th>
                  <th className="py-2.5 px-3 font-semibold">Type</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Quantity</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Previous</th>
                  <th className="py-2.5 px-3 font-semibold text-right">New Stock</th>
                  <th className="py-2.5 px-3 font-semibold">Reason</th>
                  <th className="py-2.5 px-3 font-semibold">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {product.stockMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/50">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                      {new Date(m.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-semibold text-slate-900">{m.type}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      {m.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-500">{m.previousStock}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-indigo-600">{m.newStock}</td>
                    <td className="py-2.5 px-3 text-slate-600">{m.reason || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-500">{m.createdByUser?.name || 'Staff'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-slate-400 py-4 text-center">No stock movements recorded yet for this product.</p>
        )}
      </div>
    </div>
  );
};
