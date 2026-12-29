import React, { useState } from 'react';
import { X, PackageCheck, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { Button } from './ui/index.js';

interface ReceiveGoodsModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchase: any;
  onSuccess: () => void;
}

export const ReceiveGoodsModal: React.FC<ReceiveGoodsModalProps> = ({
  isOpen,
  onClose,
  purchase,
  onSuccess,
}) => {
  const [itemsToReceive, setItemsToReceive] = useState<
    Array<{
      productId: string;
      productName: string;
      unit: string;
      orderedQty: number;
      previouslyReceived: number;
      pendingQty: number;
      quantityReceived: number;
      quantityRejected: number;
    }>
  >(() => {
    if (!purchase?.items) return [];
    return purchase.items
      .filter((it: any) => it.productId)
      .map((it: any) => {
        const ordered = Number(it.quantity) || 0;
        const prev = Number(it.receivedQuantity) || 0;
        const pending = Math.max(0, ordered - prev);
        return {
          productId: it.productId,
          productName: it.productName,
          unit: it.unit || 'PCS',
          orderedQty: ordered,
          previouslyReceived: prev,
          pendingQty: pending,
          quantityReceived: pending, // default to remaining
          quantityRejected: 0,
        };
      });
  });

  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !purchase) return null;

  const handleQtyChange = (
    index: number,
    field: 'quantityReceived' | 'quantityRejected',
    val: number
  ) => {
    const updated = [...itemsToReceive];
    updated[index] = { ...updated[index], [field]: Math.max(0, val) };
    setItemsToReceive(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate at least one item has quantityReceived > 0
    const validItems = itemsToReceive
      .filter((it) => it.quantityReceived > 0)
      .map((it) => ({
        productId: it.productId,
        quantityReceived: Number(it.quantityReceived),
        quantityRejected: Number(it.quantityRejected) || 0,
      }));

    if (validItems.length === 0) {
      setError('Please specify at least one product with a received quantity greater than 0.');
      return;
    }

    try {
      setLoading(true);
      await apiRequest(`/purchases/${purchase.id}/receive`, {
        method: 'POST',
        body: JSON.stringify({
          items: validItems,
          notes: notes.trim() || undefined,
        }),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record goods receipt');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl bg-white border border-slate-200/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600">
              <PackageCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Receive Goods (GRN Entry)
              </h2>
              <p className="text-xs text-slate-500">
                Purchase #{purchase.invoiceNumber} • {purchase.supplier?.name || 'Direct Vendor'}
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

          <div className="bg-amber-50/60 border border-amber-200/60 rounded-xl p-3 text-xs text-amber-800">
            Stock will be credited to inventory <span className="font-semibold">only</span> for accepted quantities. Vendor ledger payables will update accordingly.
          </div>

          {/* Items Table */}
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3 text-center">Ordered</th>
                  <th className="py-2.5 px-3 text-center">Prev. Recv</th>
                  <th className="py-2.5 px-3 text-center w-28">Receive Qty</th>
                  <th className="py-2.5 px-3 text-center w-24">Damaged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {itemsToReceive.map((item, idx) => (
                  <tr key={item.productId} className="hover:bg-slate-50/50">
                    <td className="py-2.5 px-3 font-sans">
                      <span className="font-semibold text-slate-900 block">{item.productName}</span>
                      <span className="text-[10px] text-slate-400">Pending: {item.pendingQty} {item.unit}</span>
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-600">
                      {item.orderedQty} {item.unit}
                    </td>
                    <td className="py-2.5 px-3 text-center text-emerald-600">
                      {item.previouslyReceived}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="number"
                        min="0"
                        max={item.pendingQty}
                        step="any"
                        value={item.quantityReceived}
                        onChange={(e) =>
                          handleQtyChange(idx, 'quantityReceived', parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-2 py-1 text-center font-mono text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.quantityRejected}
                        onChange={(e) =>
                          handleQtyChange(idx, 'quantityRejected', parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-2 py-1 text-center font-mono text-xs border border-rose-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-500 bg-white text-rose-600"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Delivery Remarks / Inspection Notes
            </label>
            <input
              type="text"
              placeholder="e.g. Delivered via Delhivery, boxes intact, inspected by store manager"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600"
            />
          </div>

          <div className="pt-2 flex justify-end space-x-2">
            <Button variant="secondary" size="sm" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={loading}>
              <PackageCheck className="w-3.5 h-3.5 mr-1.5" />
              <span>Confirm & Receive Stock</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
