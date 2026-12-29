import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Supplier } from './SupplierModal.js';
import { SupplierPaymentSlipModal } from './SupplierPaymentSlipModal.js';
import { Button } from './ui/index.js';

interface SupplierPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  supplier: Supplier | null;
  purchaseId?: string | null;
  purchaseInvoiceNumber?: string | null;
  maxAmount?: number;
}

export const SupplierPaymentModal: React.FC<SupplierPaymentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  supplier,
  purchaseId,
  purchaseInvoiceNumber,
  maxAmount,
}) => {
  const { t } = useLanguage();

  const payableLimit = maxAmount !== undefined ? maxAmount : (supplier ? supplier.currentBalance : 0);

  const [amount, setAmount] = useState<string>('');
  const [method, setMethod] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'CARD' | 'OTHER'>('UPI');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Saved voucher ID (fetched authoritatively from MongoDB inside SupplierPaymentSlipModal)
  const [savedPaymentId, setSavedPaymentId] = useState<string | null>(null);
  const [isSlipOpen, setIsSlipOpen] = useState(false);

  if (!isOpen || !supplier) return null;

  const handlePayFullDue = () => {
    if (payableLimit > 0) {
      setAmount(payableLimit.toString());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid payment amount greater than zero');
      return;
    }

    if (numAmount > payableLimit) {
      setError(`Payment cannot exceed outstanding balance of ₹${payableLimit.toFixed(2)}`);
      return;
    }

    try {
      setLoading(true);

      const endpoint = purchaseId
        ? `/purchases/${purchaseId}/payments`
        : `/suppliers/${supplier.id}/payments`;

      const response = await apiRequest<any>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          amount: numAmount,
          method,
          purchaseId: purchaseId || undefined,
          referenceNumber: referenceNumber.trim() || undefined,
          notes: notes.trim() || undefined,
          idempotencyKey: `pay-supp-${supplier.id}-${Date.now()}`,
        }),
      });

      if (response?.payment?.id) {
        setSavedPaymentId(response.payment.id);
        setIsSlipOpen(true);
      }
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Payment recording failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseAll = () => {
    setIsSlipOpen(false);
    setSavedPaymentId(null);
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-xl flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {t('recordSupplierPayment')}
              </h2>
              <p className="text-xs text-slate-500">
                To: <span className="text-indigo-600 font-semibold">{supplier.name}</span>
                {purchaseInvoiceNumber && ` (Bill #${purchaseInvoiceNumber})`}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="flex items-center space-x-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            {/* Current Balance Banner */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                  Outstanding Payable Balance
                </span>
                <p className="text-lg font-mono font-bold text-amber-600 mt-0.5">
                  ₹{payableLimit.toFixed(2)}
                </p>
              </div>
              {payableLimit > 0 && (
                <button
                  type="button"
                  onClick={handlePayFullDue}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-all"
                >
                  Pay Full Due
                </button>
              )}
            </div>

            {/* Amount Input */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Payment Amount (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-base">
                  ₹
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={payableLimit > 0 ? payableLimit : undefined}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-8 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-mono text-base font-bold placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
                />
              </div>
            </div>

            {/* Payment Method Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                {t('paymentMethod')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { id: 'UPI', label: 'UPI / QR', icon: '⚡' },
                  { id: 'CASH', label: 'Cash (नकद)', icon: '💵' },
                  { id: 'BANK_TRANSFER', label: 'Bank Transfer', icon: '🏦' },
                  { id: 'CHEQUE', label: 'Cheque (चेक)', icon: '🧾' },
                  { id: 'CARD', label: 'Card / Debit', icon: '💳' },
                  { id: 'OTHER', label: 'Other (अन्य)', icon: '📝' },
                ].map((m) => {
                  const isSelected = method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMethod(m.id as any)}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center space-x-2 transition-all ${isSelected
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                    >
                      <span>{m.icon}</span>
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reference Number */}
            {method !== 'CASH' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reference / UTR / Cheque #
                </label>
                <input
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="e.g. UPI-123456789 or Cheque #0045"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 font-mono placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
                />
              </div>
            )}

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Cleared bill for rice stock"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
              />
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-3">
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={loading}
              >
                Confirm Payment
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* Payment Confirmation Voucher Slip (fetched directly from MongoDB) */}
      <SupplierPaymentSlipModal
        isOpen={isSlipOpen}
        onClose={handleCloseAll}
        paymentId={savedPaymentId}
      />
    </>
  );
};
