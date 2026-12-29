import React, { useState, useEffect } from 'react';
import { X, Banknote, QrCode, CreditCard, Building2, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { PaymentReceiptData } from './PaymentReceiptModal.js';
import { Button } from './ui/index.js';

interface CustomerSummary {
  id: string;
  name: string;
  phone: string;
  currentBalance: number;
}

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: CustomerSummary | null;
  onSuccess: (receiptData: PaymentReceiptData) => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  customer,
  onSuccess,
}) => {
  const { language } = useLanguage();

  const [amount, setAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE'>('CASH');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (customer) {
      setAmount(customer.currentBalance > 0 ? String(customer.currentBalance) : '');
      setPaymentMethod('CASH');
      setReferenceNumber('');
      setNotes('');
      setError(null);
    }
  }, [customer, isOpen]);

  if (!isOpen || !customer) return null;

  const currentBal = Number(customer.currentBalance) || 0;
  const enteredAmount = parseFloat(amount) || 0;
  const newBalance = Math.max(0, Math.round((currentBal - enteredAmount) * 100) / 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (enteredAmount <= 0) {
      setError(language === 'hi' ? 'जमा राशि शून्य से अधिक होनी चाहिए' : 'Payment amount must be greater than zero');
      return;
    }

    if (enteredAmount > currentBal) {
      setError(
        language === 'hi'
          ? `जमा राशि कुल बकाया ₹${currentBal} से अधिक नहीं हो सकती (Overpayment not permitted)`
          : `Payment amount cannot exceed outstanding balance of ₹${currentBal}`
      );
      return;
    }

    try {
      setLoading(true);

      const idempotencyKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `pay-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      const res = await apiRequest<any>(`/customers/${customer.id}/payments`, {
        method: 'POST',
        headers: {
          'x-idempotency-key': idempotencyKey,
        },
        body: JSON.stringify({
          amount: enteredAmount,
          paymentMethod,
          referenceNumber: referenceNumber.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });

      const receiptPayload: PaymentReceiptData = {
        paymentId: res.payment.id,
        receiptNumber: res.payment.referenceNumber || res.payment.id.substring(0, 8).toUpperCase(),
        referenceNumber: res.payment.referenceNumber,
        date: res.payment.createdAt || new Date().toISOString(),
        customerName: customer.name,
        customerPhone: customer.phone,
        amount: res.payment.amount,
        paymentMethod: res.payment.paymentMethod,
        previousBalance: currentBal,
        newBalance: res.payment.balanceAfter,
        notes: res.payment.notes,
      };

      onSuccess(receiptPayload);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md max-h-[92dvh] overflow-y-auto shadow-xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {language === 'hi' ? 'उधारी जमा करें (रकम वापसी)' : 'Collect Udhaar Payment'}
              </h3>
              <p className="text-xs text-slate-500">
                {customer.name} • <span className="font-mono">{customer.phone}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start space-x-2 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Outstanding Box */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-500">
                {language === 'hi' ? 'वर्तमान कुल उधारी' : 'Current Balance Due'}
              </span>
              <div className="text-xl font-bold text-rose-600 font-mono mt-0.5">
                ₹{currentBal.toFixed(2)}
              </div>
            </div>

            {/* Quick buttons */}
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={() => setAmount(String(currentBal))}
                className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
              >
                {language === 'hi' ? 'पूरा चुकता' : 'Full Clear'}
              </button>
              {currentBal > 500 && (
                <button
                  type="button"
                  onClick={() => setAmount(String(Math.round(currentBal / 2)))}
                  className="px-2.5 py-1 text-xs font-semibold bg-slate-200/70 text-slate-700 hover:bg-slate-300 rounded-lg transition-colors"
                >
                  50%
                </button>
              )}
            </div>
          </div>

          {/* Amount Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              {language === 'hi' ? 'जमा की जा रही राशि (₹) *' : 'Amount Receiving Now (₹) *'}
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-base">₹</span>
              <input
                type="number"
                required
                min="0.01"
                max={currentBal}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full pl-8 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-lg font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 font-mono transition-colors"
              />
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              {language === 'hi' ? 'भुगतान माध्यम' : 'Payment Method'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'CASH', label: 'Cash (नकद)', icon: Banknote },
                { id: 'UPI', label: 'UPI (गूगल पे/फोनपे)', icon: QrCode },
                { id: 'BANK_TRANSFER', label: 'Bank (खाता ट्रांसफर)', icon: Building2 },
                { id: 'CHEQUE', label: 'Cheque (चेक)', icon: CreditCard },
              ].map((m) => {
                const Icon = m.icon;
                const isSelected = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as any)}
                    className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center space-x-2 transition-all ${isSelected
                      ? 'bg-indigo-50 border-indigo-600 text-indigo-700 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* UTR / Ref Number if digital */}
          {paymentMethod !== 'CASH' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {paymentMethod === 'UPI' ? 'UPI UTR / Ref Number' : 'Reference / Cheque Number'}
              </label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. 331456987123"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 font-mono transition-colors"
              />
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              {language === 'hi' ? 'टिप्पणी (वैकल्पिक)' : 'Notes (Optional)'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Received via brother / Weekly settlement"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
            />
          </div>

          {/* Balance Preview After Payment */}
          {enteredAmount > 0 && enteredAmount <= currentBal && (
            <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
              <span className="text-emerald-800 font-medium">
                {language === 'hi' ? 'जमा के बाद शेष उधारी:' : 'Remaining Balance After:'}
              </span>
              <span className="font-bold font-mono text-emerald-800 text-sm">
                ₹{newBalance.toFixed(2)}
              </span>
            </div>
          )}

          {/* Action buttons */}
          <div className="pt-2 flex space-x-3">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={onClose}
            >
              {language === 'hi' ? 'रद्द करें' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="success"
              className="flex-1"
              isLoading={loading}
              disabled={enteredAmount <= 0 || enteredAmount > currentBal}
            >
              {language === 'hi' ? 'जमा पक्की करें' : 'Confirm & Generate Receipt'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
