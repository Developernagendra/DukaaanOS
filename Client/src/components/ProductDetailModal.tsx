import React, { useEffect, useState } from 'react';
import { X, Package, History, ExternalLink } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Badge, Button } from './ui/index.js';
import { resolveMediaUrl } from '../utils/imageUtils.js';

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

interface ProductDetail {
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
  imageUrl?: string | null;
  images?: string[];
  batchNumber: string | null;
  expiryDate: string | null;
  isActive: boolean;
  createdAt: string;
  stockMovements?: StockMovement[];
}

interface ProductDetailModalProps {
  productId: string | null;
  onClose: () => void;
  onAdjustStockClick?: (productId: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  productId,
  onClose,
  onAdjustStockClick,
}) => {
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) {
      setProduct(null);
      setFetchError(null);
      return;
    }

    const fetchDetail = async () => {
      setIsLoading(true);
      setFetchError(null);
      setProduct(null);
      try {
        const data = await apiRequest<ProductDetail>(`/products/${productId}`);
        setProduct(data);
      } catch (err: any) {
        setFetchError(err.message || 'Failed to load product details');
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetail();
  }, [productId]);

  if (!productId) return null;

  const stock = Number(product?.currentStock || 0);
  const threshold = Number(product?.lowStockThreshold || 0);
  const cost = Number(product?.purchaseCost || 0);
  const price = Number(product?.sellingPrice || 0);
  const marginPerUnit = price - cost;
  const marginPct = cost > 0 ? ((marginPerUnit / cost) * 100).toFixed(1) : '100';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200/80 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Product Overview</h3>
              <p className="text-xs text-slate-500">सामान का विस्तृत विवरण</p>
            </div>
          </div>
          <div className="flex items-center space-x-1">
            <a
              href={`/products/${productId}`}
              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 transition-colors"
              title="Open full page"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {isLoading ? (
          <div className="p-10 text-center text-xs text-slate-400">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            Loading details...
          </div>
        ) : fetchError ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-rose-500 font-semibold text-sm">{fetchError}</div>
            <p className="text-xs text-slate-500">Unable to load product details. Please try again.</p>
            <button
              onClick={onClose}
              className="mt-3 px-4 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 rounded-lg font-medium text-slate-700"
            >
              Close
            </button>
          </div>
        ) : !product ? (
          <div className="p-10 text-center text-xs text-slate-400">No product data available.</div>
        ) : (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
            {/* Title & Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{product.name}</h2>
                <div className="flex items-center space-x-2 mt-1 text-xs text-slate-500 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                    {product.category?.name || 'General Kirana'}
                  </span>
                  <span>•</span>
                  <span>Unit: {product.unit}</span>
                  {product.sku && <span>• SKU: {product.sku}</span>}
                  {product.barcode && <span>• Barcode: {product.barcode}</span>}
                </div>
              </div>

              <div>
                {stock <= 0 ? (
                  <Badge variant="danger" size="md" dot>
                    Out of Stock
                  </Badge>
                ) : stock <= threshold ? (
                  <Badge variant="warning" size="md" dot>
                    Low Stock ({stock} left)
                  </Badge>
                ) : (
                  <Badge variant="success" size="md" dot>
                    In Stock ({stock} {product.unit})
                  </Badge>
                )}
              </div>
            </div>

            {/* Product Photos Strip */}
            {(product.imageUrl || (product.images && product.images.length > 0)) && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {Array.from(new Set([product.imageUrl, ...(product.images || [])].filter((u): u is string => Boolean(u)))).map((url, idx) => (
                  <div key={url + idx} className="w-20 h-20 rounded-xl border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center">
                    <img
                      src={resolveMediaUrl(url) || ''}
                      alt={`${product.name} ${idx + 1}`}
                      className="w-full h-full object-contain p-1"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                <span className="text-[11px] text-slate-500 font-medium">Purchase Cost</span>
                <p className="text-base font-bold text-slate-800 mt-0.5">₹{cost.toFixed(2)}</p>
              </div>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                <span className="text-[11px] text-slate-500 font-medium">Selling Price</span>
                <p className="text-base font-bold text-emerald-600 mt-0.5">₹{price.toFixed(2)}</p>
              </div>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                <span className="text-[11px] text-slate-500 font-medium">Margin / Profit</span>
                <p className="text-base font-bold text-indigo-600 mt-0.5">
                  ₹{marginPerUnit.toFixed(2)} ({marginPct}%)
                </p>
              </div>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                <span className="text-[11px] text-slate-500 font-medium">Stock Valuation</span>
                <p className="text-base font-bold text-slate-900 mt-0.5">
                  ₹{(product.stockValuation || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            {/* Extra details */}
            {(product.description || product.batchNumber || product.expiryDate) && (
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 text-xs text-slate-600 space-y-1">
                {product.description && <p><strong>Description:</strong> {product.description}</p>}
                {product.batchNumber && <p><strong>Batch:</strong> {product.batchNumber}</p>}
                {product.expiryDate && (
                  <p><strong>Expiry:</strong> {new Date(product.expiryDate).toLocaleDateString()}</p>
                )}
              </div>
            )}

            {/* Recent Movement History */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
                  <History className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Recent Stock Movements (हाल की स्टॉक हलचल)</span>
                </h4>
                {onAdjustStockClick && (
                  <button
                    onClick={() => {
                      onClose();
                      onAdjustStockClick(product.id);
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 underline"
                  >
                    Adjust Stock
                  </button>
                )}
              </div>

              {(!product.stockMovements || product.stockMovements.length === 0) ? (
                <p className="text-xs text-slate-500 py-3">No stock movement entries recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden bg-white text-xs">
                  {product.stockMovements.map((m) => (
                    <div key={m.id} className="p-3 flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-slate-800">
                            {m.type.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(m.createdAt).toLocaleDateString()}{' '}
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        {m.reason && (
                          <p className="text-[11px] text-slate-500 mt-0.5 italic">"{m.reason}"</p>
                        )}
                      </div>
                      <div className="text-right">
                        <span
                          className={`font-bold ${
                            Number(m.quantity) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {Number(m.quantity) > 0 ? `+${m.quantity}` : m.quantity} {product.unit}
                        </span>
                        <p className="text-[10px] text-slate-400">
                          {m.previousStock} → {m.newStock}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
