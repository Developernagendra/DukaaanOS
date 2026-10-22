import React, { useState, useEffect } from 'react';
import { X, Package, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api.js';

interface Category {
  id: string;
  name: string;
}

export interface ProductFormData {
  id?: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  categoryId?: string | null;
  unit: 'PCS' | 'PACK' | 'BOX' | 'GM' | 'KG' | 'ML' | 'LTR' | 'DOZEN' | 'METER';
  purchaseCost: number;
  sellingPrice: number;
  openingStock?: number;
  lowStockThreshold: number;
  description?: string | null;
  expiryDate?: string | null;
  batchNumber?: string | null;
}

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: ProductFormData | null;
  categories: Category[];
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialData,
  categories,
}) => {
  const isEdit = !!initialData?.id;

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unit, setUnit] = useState<ProductFormData['unit']>('PCS');
  const [purchaseCost, setPurchaseCost] = useState<number>(0);
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [openingStock, setOpeningStock] = useState<number>(0);
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);
  const [description, setDescription] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [batchNumber, setBatchNumber] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setSku(initialData.sku || '');
      setBarcode(initialData.barcode || '');
      setCategoryId(initialData.categoryId || '');
      setUnit(initialData.unit || 'PCS');
      setPurchaseCost(Number(initialData.purchaseCost) || 0);
      setSellingPrice(Number(initialData.sellingPrice) || 0);
      setLowStockThreshold(Number(initialData.lowStockThreshold) || 5);
      setDescription(initialData.description || '');
      setBatchNumber(initialData.batchNumber || '');
      setExpiryDate(
        initialData.expiryDate
          ? new Date(initialData.expiryDate).toISOString().split('T')[0]
          : ''
      );
    } else {
      setName('');
      setSku('');
      setBarcode('');
      setCategoryId(categories[0]?.id || '');
      setUnit('PCS');
      setPurchaseCost(0);
      setSellingPrice(0);
      setOpeningStock(0);
      setLowStockThreshold(5);
      setDescription('');
      setExpiryDate('');
      setBatchNumber('');
    }
    setError(null);
  }, [initialData, categories, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (isEdit && initialData?.id) {
        await apiRequest(`/products/${initialData.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            sku: sku.trim() || null,
            barcode: barcode.trim() || null,
            categoryId: categoryId || null,
            unit,
            purchaseCost: Number(purchaseCost),
            sellingPrice: Number(sellingPrice),
            lowStockThreshold: Number(lowStockThreshold),
            description: description.trim() || null,
            expiryDate: expiryDate ? new Date(expiryDate) : null,
            batchNumber: batchNumber.trim() || null,
          }),
        });
      } else {
        await apiRequest('/products', {
          method: 'POST',
          body: JSON.stringify({
            name,
            sku: sku.trim() || null,
            barcode: barcode.trim() || null,
            categoryId: categoryId || null,
            unit,
            purchaseCost: Number(purchaseCost),
            sellingPrice: Number(sellingPrice),
            openingStock: Number(openingStock),
            lowStockThreshold: Number(lowStockThreshold),
            description: description.trim() || null,
            expiryDate: expiryDate ? new Date(expiryDate) : null,
            batchNumber: batchNumber.trim() || null,
          }),
        });
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save product');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Package className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">
              {isEdit ? 'Edit Product (सामान का विवरण बदलें)' : 'Add New Product (नया सामान जोड़ें)'}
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
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Product Name (सामान का नाम) *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Aashirvaad Shudh Chakki Atta 5kg"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Category (कैटेगरी)
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="">Uncategorized (सामान्य)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Measurement Unit (इकाई) *
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="PCS">Pieces (Pcs / नग)</option>
                <option value="PACK">Packet (पैकेट)</option>
                <option value="BOX">Box (डिब्बा / पेटी)</option>
                <option value="KG">Kilogram (किलो / kg)</option>
                <option value="GM">Gram (ग्राम / gm)</option>
                <option value="LTR">Litre (लीटर / ltr)</option>
                <option value="ML">Millilitre (ml)</option>
                <option value="DOZEN">Dozen (दर्जन)</option>
                <option value="METER">Meter (मीटर)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Purchase Price / Cost (खरीद रेट ₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Selling Price / MRP (बिक्री रेट ₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {!isEdit && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Opening Stock (शुरुआती स्टॉक)
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={openingStock}
                  onChange={(e) => setOpeningStock(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Low Stock Alert Threshold
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                SKU / Item Code (वैकल्पिक)
              </label>
              <input
                type="text"
                placeholder="e.g. ATT-001"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Barcode / EAN (बारकोड)
              </label>
              <input
                type="text"
                placeholder="Scan or type barcode"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Expiry Date (एक्सपायरी)
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Batch Number (बैच नंबर)
              </label>
              <input
                type="text"
                placeholder="e.g. BATCH-2026A"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Description / Notes (विवरण)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. 5kg pack, stored in rack A2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Actions */}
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
              disabled={isSubmitting}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold px-6 py-2.5 rounded-xl shadow-lg transition-all"
            >
              {isSubmitting ? 'Saving...' : isEdit ? 'Update Product' : 'Add to Catalog'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
