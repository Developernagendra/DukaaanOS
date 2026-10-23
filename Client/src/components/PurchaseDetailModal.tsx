import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Printer,
  ShoppingCart,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { SupplierPaymentModal } from './SupplierPaymentModal.js';

interface PurchaseDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchaseId: string | null;
  onRefreshList?: () => void;
}

export const PurchaseDetailModal: React.FC<PurchaseDetailModalProps> = ({
  isOpen,
  onClose,
  purchaseId,
  onRefreshList,
}) => {
  const { activeShop } = useAuth();
  const printRef = useRef<HTMLDivElement>(null);

  const [purchase, setPurchase] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cancellation state
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);

  // Payment modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const fetchPurchaseDetails = async () => {
    if (!purchaseId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await apiRequest<any>(`/purchases/${purchaseId}`);
      setPurchase(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load purchase details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && purchaseId) {
      fetchPurchaseDetails();
    }
  }, [isOpen, purchaseId]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleCancelPurchase = async () => {
    if (!cancelReason.trim()) {
      alert('Please provide a valid cancellation reason.');
      return;
    }

    try {
      setCancelLoading(true);
      await apiRequest(`/purchases/${purchaseId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      setIsCancelConfirmOpen(false);
      fetchPurchaseDetails();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      alert(err.message || 'Failed to cancel purchase');
    } finally {
      setCancelLoading(false);
    }
  };

  const isCancelled = purchase?.status === 'CANCELLED';
  const hasDue = purchase && Number(purchase.dueAmount) > 0;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between print:hidden">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h2 className="text-lg font-bold text-white">
                    Purchase Bill #{purchase?.invoiceNumber || '...'}
                  </h2>
                  {purchase && (
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        isCancelled
                          ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                          : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                      }`}
                    >
                      {purchase.status}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  {purchase?.supplier?.name ? `Vendor: ${purchase.supplier.name}` : 'Direct Cash Vendor'}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={handlePrint}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Bill</span>
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {loading ? (
              <div className="text-center py-12 text-slate-400 text-xs">Loading purchase bill...</div>
            ) : error ? (
              <div className="p-4 text-center text-rose-400 text-xs">{error}</div>
            ) : purchase ? (
              <div ref={printRef} className="space-y-6">
                {/* Cancellation Alert Banner */}
                {isCancelled && (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <div>
                      <span className="font-bold">Bill Cancelled: </span>
                      <span>{purchase.cancellationReason || 'No reason provided'}</span>
                      <span className="block text-[11px] text-rose-400/80 mt-0.5">
                        Cancelled on {new Date(purchase.cancelledAt).toLocaleString('en-IN')}. Stock has been reversed from inventory.
                      </span>
                    </div>
                  </div>
                )}

                {/* Bill Header Info Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                      Store & Vendor Information
                    </span>
                    <p className="font-bold text-sm text-white">{activeShop?.name || 'DukaanOS Store'}</p>
                    <div className="mt-2 text-slate-300 space-y-0.5">
                      <p>
                        <span className="text-slate-500">Supplier: </span>
                        <span className="font-semibold text-blue-400">
                          {purchase.supplier?.name || 'Cash Counter Dealer (No Account)'}
                        </span>
                      </p>
                      {purchase.supplier?.contactPerson && (
                        <p><span className="text-slate-500">Contact: </span>{purchase.supplier.contactPerson}</p>
                      )}
                      {purchase.supplier?.phone && (
                        <p><span className="text-slate-500">Mobile: </span>{purchase.supplier.phone}</p>
                      )}
                      {purchase.supplier?.gstNumber && (
                        <p><span className="text-slate-500">GSTIN: </span>{purchase.supplier.gstNumber}</p>
                      )}
                    </div>
                  </div>

                  <div className="sm:text-right space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                      Purchase Order Details
                    </span>
                    <p><span className="text-slate-500">Bill Number: </span><span className="font-mono font-bold text-white">#{purchase.invoiceNumber}</span></p>
                    {purchase.supplierInvoiceNumber && (
                      <p><span className="text-slate-500">Vendor Ref #: </span><span className="font-mono font-bold text-white">{purchase.supplierInvoiceNumber}</span></p>
                    )}
                    <p><span className="text-slate-500">Date: </span><span className="font-mono text-slate-300">{new Date(purchase.purchaseDate).toLocaleDateString('en-IN')}</span></p>
                    <p><span className="text-slate-500">Payment Mode: </span><span className="font-semibold text-slate-300">{purchase.paymentMethod}</span></p>
                    {purchase.createdByUser?.name && (
                      <p><span className="text-slate-500">Received By: </span><span>{purchase.createdByUser.name}</span></p>
                    )}
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/40">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider border-b border-slate-800 font-semibold">
                      <tr>
                        <th className="py-2.5 px-3">Item Description</th>
                        <th className="py-2.5 px-3 text-right">Received Qty</th>
                        <th className="py-2.5 px-3 text-right">Unit Rate (₹)</th>
                        <th className="py-2.5 px-3 text-right">Discount (₹)</th>
                        <th className="py-2.5 px-3 text-right">GST %</th>
                        <th className="py-2.5 px-3 text-right">Total (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {purchase.items?.map((it: any) => (
                        <tr key={it.id} className="hover:bg-slate-800/20">
                          <td className="py-2.5 px-3 font-sans">
                            <span className="font-semibold text-white block">{it.productName}</span>
                            {it.sku && <span className="text-[10px] text-slate-500">SKU: {it.sku}</span>}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-300">
                            {it.quantity} {it.unit}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-300">
                            ₹{Number(it.unitCost).toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-400">
                            ₹{Number(it.discount).toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-400">
                            {Number(it.taxRate)}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-white">
                            ₹{Number(it.totalCost).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Financial Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {purchase.notes && (
                    <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800 text-xs text-slate-400">
                      <span className="font-semibold text-slate-300 block mb-1">Remarks / Delivery Notes:</span>
                      <p>{purchase.notes}</p>
                    </div>
                  )}

                  <div className="sm:ml-auto w-full sm:max-w-xs p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-xs space-y-2">
                    <div className="flex justify-between text-slate-400">
                      <span>Subtotal:</span>
                      <span className="font-mono text-white">₹{Number(purchase.subtotal).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Discounts:</span>
                      <span className="font-mono text-emerald-400">-₹{Number(purchase.discountAmount).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>GST Tax:</span>
                      <span className="font-mono text-white">+₹{Number(purchase.taxAmount).toFixed(2)}</span>
                    </div>
                    <div className="border-t border-slate-800 pt-2 flex justify-between font-bold text-sm text-white">
                      <span>Bill Total:</span>
                      <span className="font-mono text-base text-white">₹{Number(purchase.totalAmount).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-400 font-semibold">
                      <span>Amount Paid:</span>
                      <span className="font-mono">₹{Number(purchase.paidAmount).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-amber-400 font-bold border-t border-slate-800/80 pt-1.5">
                      <span>Balance Due:</span>
                      <span className="font-mono">₹{Number(purchase.dueAmount).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between print:hidden">
            <div>
              {!isCancelled && (
                <button
                  onClick={() => setIsCancelConfirmOpen(true)}
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs font-semibold transition-all"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Cancel Bill / Return Goods</span>
                </button>
              )}
            </div>

            <div className="flex items-center space-x-3">
              {hasDue && purchase?.supplier && !isCancelled && (
                <button
                  onClick={() => setIsPaymentModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-900/30 transition-all active:scale-95"
                >
                  Pay Balance (₹{Number(purchase.dueAmount).toFixed(2)})
                </button>
              )}
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Cancel Confirmation Prompt */}
      {isCancelConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center space-x-2 text-rose-400 font-bold text-sm">
              <RotateCcw className="w-4 h-4" />
              <span>Cancel Purchase Order #{purchase?.invoiceNumber}</span>
            </div>
            <p className="text-xs text-slate-300">
              Cancelling this purchase will automatically reduce product inventory by the received quantities and reverse the supplier ledger debt. This action is irreversible.
            </p>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Reason for cancellation <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Defective batch, expired goods, or duplicate entry"
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCancelConfirmOpen(false)}
                disabled={cancelLoading}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={handleCancelPurchase}
                disabled={cancelLoading || !cancelReason.trim()}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-md disabled:opacity-50"
              >
                {cancelLoading ? 'Cancelling...' : 'Confirm Reversal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {isPaymentModalOpen && purchase?.supplier && (
        <SupplierPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          onSuccess={() => {
            fetchPurchaseDetails();
            if (onRefreshList) onRefreshList();
          }}
          supplier={purchase.supplier}
          purchaseId={purchase.id}
          purchaseInvoiceNumber={purchase.invoiceNumber}
          maxAmount={Number(purchase.dueAmount)}
        />
      )}
    </>
  );
};
