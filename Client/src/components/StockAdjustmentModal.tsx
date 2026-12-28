import React, { useState, useEffect } from 'react';
import { X, Layers, AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Button } from './ui/Button.js';

export interface ProductItem {
  id?: string;
  _id?: string;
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

const ACTION_PRESET_REASONS: Record<'ADD' | 'REDUCE' | 'DAMAGED_EXPIRED' | 'SET_COUNT', string[]> = {
  ADD: [
    'Supplier restock / shipment received',
    'Inventory audit recount excess',
    'Customer return goods in good condition',
    'Internal inventory transfer',
  ],
  REDUCE: [
    'Physical stock audit shortage',
    'Internal store usage / display sample',
    'Write-off shortage',
    'Manual stock correction',
  ],
  DAMAGED_EXPIRED: [
    'Damaged packaging / Rat bite in storage',
    'Expired shelf life goods removal',
    'Broken or leaked containers in store',
    'Water or moisture damage',
  ],
  SET_COUNT: [
    'Monthly physical store audit recount',
    'Year-end inventory reconciliation',
    'Opening physical count verification',
    'Supervisor stock audit check',
  ],
};

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  selectedProductId,
  products,
}) => {
  const getProdId = (p: ProductItem): string => p.id || p._id || '';

  const [productId, setProductId] = useState('');
  const [action, setAction] = useState<'ADD' | 'REDUCE' | 'DAMAGED_EXPIRED' | 'SET_COUNT'>('ADD');
  const [quantity, setQuantity] = useState<string | number>(1);
  const [reason, setReason] = useState('Supplier restock / shipment received');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extraProducts, setExtraProducts] = useState<ProductItem[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);

  // Combine parent-provided products with any fetched products
  const combinedProductsMap = new Map<string, ProductItem>();
  products.forEach((p) => {
    const id = getProdId(p);
    if (id) combinedProductsMap.set(id, p);
  });
  extraProducts.forEach((p) => {
    const id = getProdId(p);
    if (id && !combinedProductsMap.has(id)) combinedProductsMap.set(id, p);
  });
  const allProducts = Array.from(combinedProductsMap.values());

  // If products prop is empty or selectedProductId not found, fetch active products
  useEffect(() => {
    if (!isOpen) return;

    const needFetch =
      products.length === 0 ||
      (Boolean(selectedProductId) && !products.some((p) => getProdId(p) === selectedProductId));

    if (needFetch) {
      setIsLoadingProducts(true);
      apiRequest<{ items: any[] }>('/products?limit=100&status=active')
        .then((res) => {
          if (res && Array.isArray(res.items)) {
            setExtraProducts(res.items);
          }
        })
        .catch((err) => {
          console.error('Failed to fetch product list for adjustment', err);
        })
        .finally(() => {
          setIsLoadingProducts(false);
        });
    }
  }, [isOpen, selectedProductId, products.length]);

  // Synchronize state when modal opens or products change
  useEffect(() => {
    if (isOpen) {
      setError(null);
      setIsSubmitting(false);

      if (selectedProductId) {
        setProductId(selectedProductId);
      } else if (allProducts.length > 0) {
        const currentSelectedStillExists = allProducts.some((p) => getProdId(p) === productId);
        if (!currentSelectedStillExists) {
          setProductId(getProdId(allProducts[0]));
        }
      } else {
        setProductId('');
      }

      setQuantity(1);
      setAction('ADD');
      setReason(ACTION_PRESET_REASONS.ADD[0]);
    }
  }, [isOpen, selectedProductId, allProducts.length]);

  const currentProduct = allProducts.find((p) => getProdId(p) === productId);
  const currentStock = currentProduct ? Number(currentProduct.currentStock) : 0;
  const numQty = quantity === '' ? 0 : Number(quantity);

  let calculatedNewStock = currentStock;
  if (action === 'ADD') {
    calculatedNewStock = currentStock + (numQty || 0);
  } else if (action === 'REDUCE' || action === 'DAMAGED_EXPIRED') {
    calculatedNewStock = currentStock - (numQty || 0);
  } else if (action === 'SET_COUNT') {
    calculatedNewStock = numQty || 0;
  }

  // Round calculated stock to avoid floating-point display artifacts
  calculatedNewStock = Math.round(calculatedNewStock * 10000) / 10000;
  const isNegative = calculatedNewStock < 0;

  const handleActionChange = (newAction: 'ADD' | 'REDUCE' | 'DAMAGED_EXPIRED' | 'SET_COUNT') => {
    setAction(newAction);
    setError(null);
    // Suggest appropriate default reason for selected action
    const currentIsPreset = Object.values(ACTION_PRESET_REASONS)
      .flat()
      .includes(reason);
    if (!reason || currentIsPreset) {
      setReason(ACTION_PRESET_REASONS[newAction][0]);
    }
    // If switching to SET_COUNT, default quantity to current stock
    if (newAction === 'SET_COUNT') {
      setQuantity(currentStock);
    } else if (action === 'SET_COUNT') {
      setQuantity(1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!productId) {
      setError('Please select a product to adjust.');
      return;
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError('Please provide a reason for this stock adjustment.');
      return;
    }
    if (trimmedReason.length < 3) {
      setError('Reason must be at least 3 characters long.');
      return;
    }

    if (quantity === '' || isNaN(Number(quantity)) || !Number.isFinite(Number(quantity))) {
      setError('Please enter a valid numeric quantity.');
      return;
    }

    const parsedQty = Number(quantity);

    if (action !== 'SET_COUNT' && parsedQty <= 0) {
      setError('Adjustment quantity must be greater than zero.');
      return;
    }

    if (action === 'SET_COUNT' && parsedQty < 0) {
      setError('Exact physical stock count cannot be negative.');
      return;
    }

    if (isNegative) {
      setError(
        `Stock cannot be adjusted below zero. Resulting stock would be ${calculatedNewStock} ${currentProduct?.unit || 'units'}.`
      );
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      await apiRequest(`/inventory/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          productId,
          action,
          quantity: parsedQty,
          reason: trimmedReason,
        }),
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      let message = err.message || 'Failed to adjust stock';
      if (err.errors) {
        const fieldErrors: string[] = [];
        Object.entries(err.errors).forEach(([field, value]: [string, any]) => {
          if (field === '_errors' && Array.isArray(value) && value.length > 0) {
            fieldErrors.push(...value);
          } else if (value?._errors && Array.isArray(value._errors) && value._errors.length > 0) {
            fieldErrors.push(`${field}: ${value._errors.join(', ')}`);
          } else if (Array.isArray(value)) {
            fieldErrors.push(`${field}: ${value.join(', ')}`);
          }
        });
        if (fieldErrors.length > 0) {
          message = fieldErrors.join(' | ');
        }
      }
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200/80 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Adjust Stock (स्टॉक सुधार)</h3>
              <p className="text-xs text-slate-500">Record stock addition, breakage, audit recount or write-offs</p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-rose-700 text-xs animate-in fade-in">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {/* Product Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Product (सामान चुनें) *
            </label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              disabled={allProducts.length === 0 || isLoadingProducts}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 cursor-pointer disabled:bg-slate-100"
            >
              {isLoadingProducts && <option value="">Loading products...</option>}
              {!isLoadingProducts && allProducts.length === 0 && <option value="">No products available</option>}
              {allProducts.map((p) => {
                const pId = getProdId(p);
                return (
                  <option key={pId} value={pId}>
                    {p.name} (Current: {p.currentStock} {p.unit})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Adjustment Action Types */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Adjustment Type (सुधार का प्रकार) *
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleActionChange('ADD')}
                className={`py-2 px-3 rounded-xl border font-semibold transition-all text-left flex items-center justify-between ${
                  action === 'ADD'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>+ Add Stock (जोड़ें)</span>
                {action === 'ADD' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 ml-1 flex-shrink-0" />}
              </button>
              <button
                type="button"
                onClick={() => handleActionChange('REDUCE')}
                className={`py-2 px-3 rounded-xl border font-semibold transition-all text-left flex items-center justify-between ${
                  action === 'REDUCE'
                    ? 'bg-amber-50 text-amber-700 border-amber-300 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>- Reduce Stock (घटाएं)</span>
                {action === 'REDUCE' && <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 ml-1 flex-shrink-0" />}
              </button>
              <button
                type="button"
                onClick={() => handleActionChange('DAMAGED_EXPIRED')}
                className={`py-2 px-3 rounded-xl border font-semibold transition-all text-left flex items-center justify-between ${
                  action === 'DAMAGED_EXPIRED'
                    ? 'bg-rose-50 text-rose-700 border-rose-300 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>Damaged / Expired (खराब)</span>
                {action === 'DAMAGED_EXPIRED' && <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 ml-1 flex-shrink-0" />}
              </button>
              <button
                type="button"
                onClick={() => handleActionChange('SET_COUNT')}
                className={`py-2 px-3 rounded-xl border font-semibold transition-all text-left flex items-center justify-between ${
                  action === 'SET_COUNT'
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-300 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>Recount Physical (गिनती)</span>
                {action === 'SET_COUNT' && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 ml-1 flex-shrink-0" />}
              </button>
            </div>
          </div>

          {/* Quantity Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {action === 'SET_COUNT' ? 'New Exact Stock Count (सटीक गिनती)' : 'Quantity (मात्रा)'} *
            </label>
            <div className="relative">
              <input
                type="number"
                min="0"
                step="any"
                required
                value={quantity}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuantity(val === '' ? '' : val);
                  if (error) setError(null);
                }}
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 font-mono focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
              <span className="absolute right-3.5 top-2 text-xs font-semibold text-slate-400">
                {currentProduct?.unit || 'units'}
              </span>
            </div>
          </div>

          {/* Resulting Stock Preview Box */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Current: <strong>{currentStock}</strong> {currentProduct?.unit}
            </span>
            <ArrowRight className="w-4 h-4 text-slate-400" />
            <span className={`font-bold ${isNegative ? 'text-rose-600' : 'text-emerald-600'}`}>
              New Stock: {calculatedNewStock} {currentProduct?.unit}
            </span>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason / Remark (वजह / विवरण) *
            </label>
            <input
              type="text"
              required
              minLength={3}
              placeholder="e.g. Monthly physical audit count adjustment / Rat bite damage"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
            />
            {/* Quick Reason Preset Chips */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ACTION_PRESET_REASONS[action].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setReason(preset);
                    if (error) setError(null);
                  }}
                  className={`text-[11px] px-2 py-0.5 rounded-lg border transition-colors ${
                    reason === preset
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-medium'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
            <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              isLoading={isSubmitting}
              disabled={isSubmitting || isNegative || !productId}
            >
              Confirm Adjustment
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
