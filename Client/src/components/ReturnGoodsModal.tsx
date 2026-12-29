import React, { useState } from 'react';
import { X, RotateCcw, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Button } from './ui/index.js';

interface ReturnGoodsModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchase: any;
  onSuccess: () => void;
}

export const ReturnGoodsModal: React.FC<ReturnGoodsModalProps> = ({
  isOpen,
  onClose,
  purchase,
  onSuccess,
}) => {
  const [itemsToReturn, setItemsToReturn] = useState<
    Array<{
      productId: string;
      productName: string;
      unit: string;
      unitCost: number;
      receivedQty: number;
      returnQty: number;
      itemReason: string;
    }>
  >(() => {
    if (!purchase?.items) return [];
    return purchase.items
      .filter((it: any) => it.productId && Number(it.receivedQuantity || 0) > 0)
      .map((it: any) => ({
        productId: it.productId,
        productName: it.productName,
        unit: it.unit || 'PCS',
        unitCost: Number(it.unitCost) || 0,
        receivedQty: Number(it.receivedQuantity || 0),
        returnQty: 0,
        itemReason: '',
      }));
  });

  const [generalReason, setGeneralReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !purchase) return null;

  const handleQtyChange = (index: number, val: number) => {
    const updated = [...itemsToReturn];
    const max = updated[index].receivedQty;
    updated[index] = { ...updated[index], returnQty: Math.min(max, Math.max(0, val)) };
    setItemsToReturn(updated);
  };

  const handleItemReasonChange = (index: number, val: string) => {
    const updated = [...itemsToReturn];
    updated[index] = { ...updated[index], itemReason: val };
    setItemsToReturn(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!generalReason.trim() || generalReason.trim().length < 3) {
      setError('Please provide a clear return reason (minimum 3 characters).');
      return;
    }

    const validItems = itemsToReturn
      .filter((it) => it.returnQty > 0)
      .map((it) => ({
        productId: it.productId,
        quantity: Number(it.returnQty),
        reason: it.itemReason.trim() || undefined,
      }));

    if (validItems.length === 0) {
      setError('Please select at least one item with a return quantity greater than 0.');
      return;
    }

    try {
      setLoading(true);
      await apiRequest(`/purchases/${purchase.id}/returns`, {
        method: 'POST',
        body: JSON.stringify({
          items: validItems,
          reason: generalReason.trim(),
        }),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to process purchase return');
    } finally {
      setLoading(false);
    }
  };

  const totalReturnVal = itemsToReturn.reduce(
    (acc, it) => acc + it.returnQty * it.unitCost,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl bg-white border border-slate-200/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-600">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Purchase Return (PR Voucher)
              </h2>
              <p className="text-xs text-slate-500">
                Bill #{purchase.invoiceNumber} • {purchase.supplier?.name || 'Direct Vendor'}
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
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="bg-rose-50/60 border border-rose-200/60 rounded-xl p-3 text-xs text-rose-800">
            Returning goods will <span className="font-semibold">deduct inventory</span> and book a <span className="font-semibold">credit reduction</span> on your supplier payable ledger.
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Return Reason <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Expired batch received, packaging damaged in transit, wrong SKU"
              value={generalReason}
              onChange={(e) => setGeneralReason(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-rose-600"
            />
          </div>

          {/* Items Table */}
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3 text-center">Unit Cost</th>
                  <th className="py-2.5 px-3 text-center">Received Qty</th>
                  <th className="py-2.5 px-3 text-center w-28">Return Qty</th>
                  <th className="py-2.5 px-3 w-36">Specific Item Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {itemsToReturn.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-slate-400 font-sans text-xs">
                      No received products available for return on this purchase.
                    </td>
                  </tr>
                ) : (
                  itemsToReturn.map((item, idx) => (
                    <tr key={item.productId} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-sans">
                        <span className="font-semibold text-slate-900 block">{item.productName}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-600">
                        ₹{item.unitCost.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-center text-emerald-600">
                        {item.receivedQty} {item.unit}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          min="0"
                          max={item.receivedQty}
                          step="any"
                          value={item.returnQty}
                          onChange={(e) =>
                            handleQtyChange(idx, parseFloat(e.target.value) || 0)
                          }
                          className="w-full px-2 py-1 text-center font-mono text-xs border border-rose-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500 bg-white"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-sans">
                        <input
                          type="text"
                          placeholder="Condition..."
                          value={item.itemReason}
                          onChange={(e) => handleItemReasonChange(idx, e.target.value)}
                          className="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-rose-400 bg-white"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalReturnVal > 0 && (
            <div className="flex justify-between items-center p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <span className="font-semibold text-slate-700">Estimated Return Credit:</span>
              <span className="font-mono font-bold text-rose-600 text-sm">
                ₹{totalReturnVal.toFixed(2)}
              </span>
            </div>
          )}

          <div className="pt-2 flex justify-end space-x-2">
            <Button variant="secondary" size="sm" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              type="submit"
              isLoading={loading}
              disabled={itemsToReturn.length === 0}
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              <span>Issue Return Voucher</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
