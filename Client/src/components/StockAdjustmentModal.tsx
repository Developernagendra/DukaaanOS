import React, { useState, useEffect } from 'react';
import { X, Layers, AlertCircle, ArrowRight } from 'lucide-react';
import { apiRequest } from '../services/api.js';

interface ProductItem {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
}

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  selectedProductId?: string | null;
  products: ProductItem[];
}

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  selectedProductId,
  products,
}) => {
  const [productId, setProductId] = useState('');
  const [action, setAction] = useState<'ADD' | 'REDUCE' | 'DAMAGED_EXPIRED' | 'SET_COUNT'>('ADD');
  const [quantity, setQuantity] = useState<number>(1);
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedProductId) {
      setProductId(selectedProductId);
    } else if (products.length > 0 && !productId) {
      setProductId(products[0].id);
    }
  }, [selectedProductId, products, isOpen]);

  const currentProduct = products.find((p) => p.id === productId);
  const currentStock = currentProduct ? Number(currentProduct.currentStock) : 0;

  let calculatedNewStock = currentStock;
  if (action === 'ADD') {
    calculatedNewStock = currentStock + (quantity || 0);
  } else if (action === 'REDUCE' || action === 'DAMAGED_EXPIRED') {
    calculatedNewStock = currentStock - (quantity || 0);
  } else if (action === 'SET_COUNT') {
    calculatedNewStock = quantity || 0;
  }

  const isNegative = calculatedNewStock < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) return;
    if (!reason.trim()) {
      setError('Please provide a reason for this stock adjustment');
      return;
    }
    if (isNegative) {
      setError(`Stock cannot become negative (${calculatedNewStock}). Current stock is ${currentStock}.`);
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      await apiRequest('/inventory/adjustments', {
        method: 'POST',
        body: JSON.stringify({
          productId,
          action,
          quantity: Number(quantity),
          reason: reason.trim(),
        }),
      });

      onSuccess();
      onClose();
      setQuantity(1);
      setReason('');
    } catch (err: any) {
      setError(err.message || 'Failed to adjust stock');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Layers className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">
              Adjust Stock (स्टॉक एडजस्टमेंट)
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Select Product */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Select Product (सामान चुनें) *
            </label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Current: {p.currentStock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          {/* Adjustment Action */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Adjustment Type (एडजस्टमेंट का कारण) *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAction('ADD')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all text-left ${
                  action === 'ADD'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800/40'
                }`}
              >
                🟢 Stock In (+ आया माल)
              </button>
              <button
                type="button"
                onClick={() => setAction('REDUCE')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all text-left ${
                  action === 'REDUCE'
                    ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800/40'
                }`}
              >
                🔻 Reduction (- कम हुआ)
              </button>
              <button
                type="button"
                onClick={() => setAction('DAMAGED_EXPIRED')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all text-left ${
                  action === 'DAMAGED_EXPIRED'
                    ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800/40'
                }`}
              >
                ⚠️ Damaged / Expired (- खराब)
              </button>
              <button
                type="button"
                onClick={() => setAction('SET_COUNT')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all text-left ${
                  action === 'SET_COUNT'
                    ? 'bg-blue-500/20 border-blue-500 text-blue-300'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800/40'
                }`}
              >
                🔄 Physical Count (नया कुल स्टॉक)
              </button>
            </div>
          </div>

          {/* Quantity Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              {action === 'SET_COUNT' ? 'New Exact Stock Count' : 'Quantity to Adjust'} (मात्रा) *
            </label>
            <input
              type="number"
              step="0.001"
              min="0.001"
              required
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Stock Preview Banner */}
          <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800 flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-400">Current Stock:</span>{' '}
              <span className="font-bold text-white">{currentStock} {currentProduct?.unit}</span>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
            <div>
              <span className="text-slate-400">New Stock:</span>{' '}
              <span
                className={`font-black ${
                  isNegative ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {calculatedNewStock} {currentProduct?.unit}
              </span>
            </div>
          </div>

          {/* Reason Input (Mandatory) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Reason for Adjustment (कारण) *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Received shipment invoice #402, or Bag torn during transit"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Submit */}
          <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold px-4 py-2.5 rounded-xl border border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isNegative}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold px-5 py-2.5 rounded-xl shadow-lg transition-all"
            >
              {isSubmitting ? 'Adjusting...' : 'Record Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
