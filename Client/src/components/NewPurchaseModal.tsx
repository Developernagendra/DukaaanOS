import React, { useState, useEffect } from 'react';
import {
  X,
  ShoppingCart,
  Plus,
  Trash2,
  AlertCircle,
  Save,
  Building2,
  Calendar,
  FileText,
  PackageCheck,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Supplier } from './SupplierModal.js';
import { Button } from './ui/index.js';

interface PurchaseItemInput {
  productId?: string | null;
  productName: string;
  sku?: string | null;
  barcode?: string | null;
  unit: string;
  quantity: number;
  unitCost: number;
  sellingPrice?: number | null;
  discount: number;
  taxRate: number;
}

interface NewPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const NewPurchaseModal: React.FC<NewPurchaseModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { t } = useLanguage();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [existingProducts, setExistingProducts] = useState<any[]>([]);

  // Form Fields
  const [supplierId, setSupplierId] = useState<string>('');
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState<string>('');
  const [purchaseDate, setPurchaseDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [items, setItems] = useState<PurchaseItemInput[]>([
    {
      productId: null,
      productName: '',
      sku: '',
      barcode: '',
      unit: 'PCS',
      quantity: 1,
      unitCost: 0,
      sellingPrice: 0,
      discount: 0,
      taxRate: 0,
    },
  ]);
  const [discountAmount, setDiscountAmount] = useState<string>('0');
  const [taxAmount, setTaxAmount] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<
    'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CARD' | 'CREDIT'
  >('CASH');
  const [orderStatus, setOrderStatus] = useState<'COMPLETED' | 'ORDERED' | 'DRAFT'>('COMPLETED');
  const [paidAmount, setPaidAmount] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load suppliers and products on open
  useEffect(() => {
    if (isOpen) {
      apiRequest<{ suppliers: Supplier[] }>('/suppliers?limit=100')
        .then((data) => setSuppliers(data.suppliers || []))
        .catch((err) => console.error(err));

      apiRequest<{ products?: any[]; items?: any[] }>('/products?limit=100')
        .then((data) => setExistingProducts(data.products || data.items || []))
        .catch((err) => console.error(err));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Add line item
  const handleAddItem = () => {
    setItems([
      ...items,
      {
        productId: null,
        productName: '',
        sku: '',
        barcode: '',
        unit: 'PCS',
        quantity: 1,
        unitCost: 0,
        sellingPrice: 0,
        discount: 0,
        taxRate: 0,
      },
    ]);
  };

  // Remove line item
  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  // Update line item
  const handleUpdateItem = (index: number, field: keyof PurchaseItemInput, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  // Select existing product
  const handleSelectProduct = (index: number, prodId: string) => {
    if (!prodId) {
      handleUpdateItem(index, 'productId', null);
      return;
    }
    const found = existingProducts.find((p) => p.id === prodId);
    if (found) {
      const updated = [...items];
      updated[index] = {
        ...updated[index],
        productId: found.id,
        productName: found.name,
        sku: found.sku || '',
        barcode: found.barcode || '',
        unit: found.unit || 'PCS',
        unitCost: Number(found.costPrice || 0),
        sellingPrice: Number(found.sellingPrice || 0),
      };
      setItems(updated);
    }
  };

  // Calculations
  const subtotal = items.reduce((acc, it) => {
    const gross = (Number(it.quantity) || 0) * (Number(it.unitCost) || 0);
    const disc = Number(it.discount) || 0;
    return acc + Math.max(0, gross - disc);
  }, 0);

  const totalLineTax = items.reduce((acc, it) => {
    const gross = (Number(it.quantity) || 0) * (Number(it.unitCost) || 0);
    const disc = Number(it.discount) || 0;
    const taxable = Math.max(0, gross - disc);
    return acc + taxable * ((Number(it.taxRate) || 0) / 100);
  }, 0);

  const billDiscount = parseFloat(discountAmount) || 0;
  const billTax = parseFloat(taxAmount) || 0;
  const totalTax = totalLineTax + billTax;
  const finalTotal = Math.max(0, subtotal - billDiscount + totalTax);

  const numPaid = parseFloat(paidAmount) || 0;
  const dueAmount = Math.max(0, finalTotal - numPaid);

  const handleFullPayment = () => {
    setPaidAmount(finalTotal.toFixed(2));
  };

  const handleFullCredit = () => {
    setPaidAmount('0');
    setPaymentMethod('CREDIT');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.productName.trim()) {
        setError(`Item #${i + 1}: Product name is required`);
        return;
      }
      if (Number(it.quantity) <= 0) {
        setError(`Item #${i + 1}: Quantity must be greater than zero`);
        return;
      }
      if (Number(it.unitCost) < 0) {
        setError(`Item #${i + 1}: Unit cost cannot be negative`);
        return;
      }
    }

    if (!supplierId && numPaid < finalTotal) {
      setError(
        'Direct cash purchases without a registered supplier cannot be bought on credit. Please select a supplier or pay in full.'
      );
      return;
    }

    try {
      setLoading(true);

      await apiRequest('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          supplierId: supplierId || null,
          supplierInvoiceNumber: supplierInvoiceNumber.trim() || null,
          purchaseDate,
          items: items.map((it) => ({
            productId: it.productId || null,
            productName: it.productName.trim(),
            sku: it.sku?.trim() || null,
            barcode: it.barcode?.trim() || null,
            unit: it.unit,
            quantity: Number(it.quantity),
            unitCost: Number(it.unitCost),
            sellingPrice: it.sellingPrice ? Number(it.sellingPrice) : null,
            discount: Number(it.discount || 0),
            taxRate: Number(it.taxRate || 0),
          })),
          discountAmount: billDiscount,
          taxAmount: billTax,
          paymentMethod,
          paidAmount: orderStatus === 'COMPLETED' ? numPaid : 0,
          status: orderStatus,
          notes: notes.trim() || null,
          idempotencyKey: `purch-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        }),
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record purchase bill');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-5xl bg-white border border-slate-200/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95dvh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {t('newPurchase')} (खरीद बिल दर्ज करें)
              </h2>
              <p className="text-xs text-slate-500">
                Receive stock into inventory, update rates and generate vendor purchase bill
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {error && (
            <div className="flex items-center space-x-2 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Top Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
            {/* Supplier Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>{t('navSuppliers')}</span>
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              >
                <option value="">-- Direct Cash Vendor (No Supplier) --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.phone ? `(${s.phone})` : ''} — Bal: ₹{Number(s.currentBalance).toFixed(0)}
                  </option>
                ))}
              </select>
            </div>

            {/* Order Workflow / Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <PackageCheck className="w-3.5 h-3.5 text-slate-400" />
                <span>Workflow / Status</span>
              </label>
              <select
                value={orderStatus}
                onChange={(e) => setOrderStatus(e.target.value as any)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs font-semibold focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              >
                <option value="COMPLETED">Direct Received Bill (Adds Stock Now)</option>
                <option value="ORDERED">Issue Purchase Order (Receive Stock Later)</option>
                <option value="DRAFT">Save as Draft Order</option>
              </select>
            </div>

            {/* Supplier Invoice Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                <span>Vendor Bill / Invoice #</span>
              </label>
              <input
                type="text"
                value={supplierInvoiceNumber}
                onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                placeholder="e.g. BILL-2026-9812"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>

            {/* Purchase Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{t('purchaseDate')}</span>
              </label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
              />
            </div>
          </div>

          {/* Line Items Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Product Line Items ({items.length})
              </span>
              <button
                type="button"
                onClick={handleAddItem}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            </div>

            <div className="border border-slate-200/80 rounded-xl overflow-x-auto bg-white">
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider border-b border-slate-200 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 w-[260px]">Product / Item</th>
                    <th className="py-2.5 px-3 w-[90px]">Unit</th>
                    <th className="py-2.5 px-3 w-[90px]">Qty</th>
                    <th className="py-2.5 px-3 w-[110px]">Cost / Unit (₹)</th>
                    <th className="py-2.5 px-3 w-[90px]">Discount (₹)</th>
                    <th className="py-2.5 px-3 w-[90px]">GST Tax %</th>
                    <th className="py-2.5 px-3 text-right">Line Total (₹)</th>
                    <th className="py-2.5 px-2 text-center w-[40px]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {items.map((item, idx) => {
                    const gross = (Number(item.quantity) || 0) * (Number(item.unitCost) || 0);
                    const disc = Number(item.discount) || 0;
                    const tax = Math.max(0, gross - disc) * ((Number(item.taxRate) || 0) / 100);
                    const lineTotal = Math.max(0, gross - disc + tax);

                    return (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        {/* Product selection or name */}
                        <td className="py-2 px-3 font-sans">
                          {existingProducts.length > 0 && (
                            <select
                              value={item.productId || ''}
                              onChange={(e) => handleSelectProduct(idx, e.target.value)}
                              className="w-full mb-1 px-2 py-1 bg-slate-50 border border-slate-300 rounded text-slate-700 text-[11px]"
                            >
                              <option value="">-- Choose Existing or Type Below --</option>
                              {existingProducts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.sku || p.unit})
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            type="text"
                            required
                            value={item.productName}
                            onChange={(e) => handleUpdateItem(idx, 'productName', e.target.value)}
                            placeholder="Product Name *"
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                          />
                        </td>

                        {/* Unit */}
                        <td className="py-2 px-3 font-sans">
                          <select
                            value={item.unit}
                            onChange={(e) => handleUpdateItem(idx, 'unit', e.target.value)}
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 text-xs"
                          >
                            {['PCS', 'KG', 'GM', 'LTR', 'ML', 'PACK', 'BOX', 'DOZEN', 'METER'].map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Qty */}
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            step="any"
                            min="0.001"
                            required
                            value={item.quantity}
                            onChange={(e) => handleUpdateItem(idx, 'quantity', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 text-xs font-mono"
                          />
                        </td>

                        {/* Unit Cost */}
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            value={item.unitCost}
                            onChange={(e) => handleUpdateItem(idx, 'unitCost', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 text-xs font-mono text-right"
                          />
                        </td>

                        {/* Discount */}
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.discount}
                            onChange={(e) => handleUpdateItem(idx, 'discount', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 text-xs font-mono text-right"
                          />
                        </td>

                        {/* Tax Rate */}
                        <td className="py-2 px-3">
                          <select
                            value={item.taxRate}
                            onChange={(e) => handleUpdateItem(idx, 'taxRate', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 text-xs"
                          >
                            <option value="0">0%</option>
                            <option value="5">5%</option>
                            <option value="12">12%</option>
                            <option value="18">18%</option>
                            <option value="28">28%</option>
                          </select>
                        </td>

                        {/* Line Total */}
                        <td className="py-2 px-3 text-right font-bold text-slate-900 font-mono">
                          ₹{lineTotal.toFixed(2)}
                        </td>

                        {/* Remove */}
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            disabled={items.length <= 1}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals & Payments Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Payment & Credit Details */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                Payment Disbursement
              </span>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {t('paymentMethod')}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs"
                  >
                    <option value="CASH">Cash (नकद)</option>
                    <option value="UPI">UPI / QR Code</option>
                    <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                    <option value="CARD">Card / Cheque</option>
                    <option value="CREDIT">Full Credit (उधार)</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-600">
                      Paid Now (₹)
                    </label>
                    <div className="flex items-center space-x-1">
                      <button
                        type="button"
                        onClick={handleFullPayment}
                        className="text-[10px] text-indigo-600 hover:underline font-semibold"
                      >
                        Full
                      </button>
                      <span className="text-slate-300">•</span>
                      <button
                        type="button"
                        onClick={handleFullCredit}
                        className="text-[10px] text-amber-600 hover:underline font-semibold"
                      >
                        Credit
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={finalTotal}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono text-sm font-bold text-right"
                  />
                </div>
              </div>

              {/* Due Amount Highlight */}
              <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between text-xs">
                <span className="text-slate-600">Balance Due (Payable to Supplier):</span>
                <span className={`font-mono font-bold ${dueAmount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  ₹{dueAmount.toFixed(2)}
                </span>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Purchase Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Delivered by truck MH-12-AB-1234"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs placeholder-slate-400"
                />
              </div>
            </div>

            {/* Bill Summary Box */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
              <span className="font-bold text-slate-900 uppercase tracking-wider block border-b border-slate-200 pb-2">
                Bill Financial Breakdown
              </span>

              <div className="flex justify-between text-slate-600">
                <span>Items Gross Subtotal:</span>
                <span className="font-mono text-slate-900 font-semibold">₹{subtotal.toFixed(2)}</span>
              </div>

              <div className="flex justify-between items-center text-slate-600">
                <span>Extra Bill Discount:</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-24 px-2 py-1 bg-white border border-slate-300 rounded text-right font-mono text-slate-900 text-xs"
                />
              </div>

              <div className="flex justify-between items-center text-slate-600">
                <span>Extra Bill Tax / Cess:</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={taxAmount}
                  onChange={(e) => setTaxAmount(e.target.value)}
                  className="w-24 px-2 py-1 bg-white border border-slate-300 rounded text-right font-mono text-slate-900 text-xs"
                />
              </div>

              <div className="flex justify-between items-center text-slate-600">
                <span>Total Tax Amount (GST):</span>
                <span className="font-mono text-slate-900 font-semibold">₹{totalTax.toFixed(2)}</span>
              </div>

              <div className="border-t border-slate-200 pt-2 flex justify-between items-center text-sm font-bold text-slate-900">
                <span>Final Purchase Total:</span>
                <span className="font-mono text-lg text-emerald-600">₹{finalTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-3 flex items-center justify-end space-x-3 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={loading}
            >
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={loading}
              isLoading={loading}
            >
              <Save className="w-4 h-4 mr-1.5" />
              <span>
                {loading
                  ? 'Saving...'
                  : orderStatus === 'COMPLETED'
                  ? 'Confirm Purchase & Receive Stock'
                  : orderStatus === 'ORDERED'
                  ? 'Issue Purchase Order'
                  : 'Save Draft Order'}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
