import React, { useEffect, useState } from 'react';
import { X, Package, History, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../services/api.js';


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

  useEffect(() => {
    if (!productId) return;

    const fetchDetail = async () => {
      setIsLoading(true);
      try {
        const data = await apiRequest<ProductDetail>(`/products/${productId}`);
        setProduct(data);
      } catch (err) {
        console.error('Failed to load product details', err);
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
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Package className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Product Overview (सामान का विवरण)</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {isLoading || !product ? (
          <div className="p-10 text-center text-xs text-slate-400">Loading details...</div>
        ) : (
          <div className="p-5 overflow-y-auto space-y-5">
            {/* Title & Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">{product.name}</h2>
                <div className="flex items-center space-x-2 mt-1 text-xs text-slate-400">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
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
                  <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-400 text-xs font-bold border border-rose-500/30">
                    Out of Stock
                  </span>
                ) : stock <= threshold ? (
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold border border-amber-500/30 flex items-center space-x-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Low Stock ({stock} left)</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold border border-emerald-500/30">
                    In Stock ({stock} {product.unit})
                  </span>
                )}
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400">Purchase Cost</span>
                <p className="text-sm font-bold text-white mt-0.5">₹{cost.toFixed(2)}</p>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400">Selling Price</span>
                <p className="text-sm font-bold text-emerald-400 mt-0.5">₹{price.toFixed(2)}</p>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400">Margin / Profit</span>
                <p className="text-sm font-bold text-amber-400 mt-0.5">
                  ₹{marginPerUnit.toFixed(2)} ({marginPct}%)
                </p>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-[11px] text-slate-400">Stock Valuation</span>
                <p className="text-sm font-bold text-blue-400 mt-0.5">
                  ₹{(product.stockValuation || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            {/* Extra details */}
            {(product.description || product.batchNumber || product.expiryDate) && (
              <div className="bg-slate-950/50 p-3.5 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-1">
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
                <h4 className="text-xs font-bold text-slate-300 flex items-center space-x-1.5">
                  <History className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Recent Stock Movements (हाल की स्टॉक हलचल)</span>
                </h4>
                {onAdjustStockClick && (
                  <button
                    onClick={() => {
                      onClose();
                      onAdjustStockClick(product.id);
                    }}
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 underline"
                  >
                    Adjust Stock
                  </button>
                )}
              </div>

              {(!product.stockMovements || product.stockMovements.length === 0) ? (
                <p className="text-xs text-slate-400 py-3">No stock movement entries recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden bg-slate-950/60 text-xs">
                  {product.stockMovements.map((m) => (
                    <div key={m.id} className="p-2.5 flex items-center justify-between">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-slate-200">
                            {m.type.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(m.createdAt).toLocaleDateString()}{' '}
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        {m.reason && (
                          <p className="text-[11px] text-slate-400 mt-0.5 italic">"{m.reason}"</p>
                        )}
                      </div>
                      <div className="text-right">
                        <span
                          className={`font-bold ${
                            Number(m.quantity) >= 0 ? 'text-emerald-400' : 'text-rose-400'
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
        <div className="p-3 bg-slate-950/60 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-2 rounded-xl border border-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
