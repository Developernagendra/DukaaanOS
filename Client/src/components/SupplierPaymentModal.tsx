import React, { useState } from 'react';
import { X, AlertCircle, ArrowRight } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Supplier } from './SupplierModal.js';
import { SupplierPaymentSlipModal, SupplierPaymentSlipData } from './SupplierPaymentSlipModal.js';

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
  const [method, setMethod] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CARD'>('UPI');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Slip modal state
  const [slipData, setSlipData] = useState<SupplierPaymentSlipData | null>(null);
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

      // Prepare slip data
      setSlipData({
        paymentId: response.payment?.id || 'PAY-' + Date.now(),
        supplierName: supplier.name,
        contactPerson: supplier.contactPerson,
        phone: supplier.phone,
        amount: numAmount,
        method,
        referenceNumber: referenceNumber.trim() || null,
        notes: notes.trim() || null,
        createdAt: new Date().toISOString(),
        balanceBefore: supplier.currentBalance,
        balanceAfter: supplier.currentBalance - numAmount,
        purchaseInvoiceNumber,
      });

      setIsSlipOpen(true);
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Payment recording failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseAll = () => {
    setIsSlipOpen(false);
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/60">
            <div>
              <h2 className="text-base font-bold text-white flex items-center space-x-2">
                <span>{t('recordSupplierPayment')}</span>
              </h2>
              <p className="text-xs text-slate-400">
                To: <span className="text-blue-400 font-semibold">{supplier.name}</span>
                {purchaseInvoiceNumber && ` (Bill #${purchaseInvoiceNumber})`}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {error && (
              <div className="flex items-center space-x-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Current Balance Banner */}
            <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Outstanding Payable Balance
                </span>
                <p className="text-lg font-mono font-bold text-amber-400 mt-0.5">
                  ₹{payableLimit.toFixed(2)}
                </p>
              </div>
              {payableLimit > 0 && (
                <button
                  type="button"
                  onClick={handlePayFullDue}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition-all"
                >
                  Pay Full Due
                </button>
              )}
            </div>

            {/* Amount Input */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Payment Amount (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 font-bold text-sm">
                  ₹
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={payableLimit > 0 ? payableLimit : undefined}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-8 pr-4 py-2.5 bg-slate-800/90 border border-slate-700 rounded-xl text-white font-mono text-base font-bold placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                />
              </div>
            </div>

            {/* Payment Method Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                {t('paymentMethod')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'UPI', label: 'UPI / QR', icon: '⚡' },
                  { id: 'CASH', label: 'Cash (नकद)', icon: '💵' },
                  { id: 'BANK_TRANSFER', label: 'Bank (NEFT/RTGS)', icon: '🏦' },
                  { id: 'CARD', label: 'Cheque / Card', icon: '💳' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMethod(item.id as any)}
                    className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      method === item.id
                        ? 'bg-blue-600/20 border-blue-500 text-blue-300 shadow-sm'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Reference Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Bank UTR / Txn Reference # (Optional)
              </label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. UTR1289471928 or Cheque #5501"
                className="w-full px-3.5 py-2 bg-slate-800/80 border border-slate-700 rounded-xl text-white text-xs placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Disbursement Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Settlement for October consignment"
                className="w-full px-3.5 py-2 bg-slate-800/80 border border-slate-700 rounded-xl text-white text-xs placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
            </div>

            {/* Buttons */}
            <div className="pt-2 flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 active:scale-95 transition-all shadow-lg shadow-blue-900/30 disabled:opacity-50"
              >
                <span>{loading ? 'Disbursing...' : 'Confirm Payment'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>

      <SupplierPaymentSlipModal
        isOpen={isSlipOpen}
        onClose={handleCloseAll}
        data={slipData}
      />
    </>
  );
};
