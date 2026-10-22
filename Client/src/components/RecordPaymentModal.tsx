import React, { useState, useEffect } from 'react';
import { X, Banknote, QrCode, CreditCard, Building2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { PaymentReceiptData } from './PaymentReceiptModal.js';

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
        previousBalance: res.previousBalance !== undefined ? res.previousBalance : currentBal,
        remainingBalance: res.newBalance !== undefined ? res.newBalance : newBalance,
        notes: res.payment.notes,
        receivedBy: res.payment.recordedByUser?.name,
      };

      onSuccess(receiptPayload);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Payment collection failed. Please check ledger balance.');
    } finally {
      setLoading(false);
    }
  };

  const setQuickAmount = (val: number) => {
    const safeVal = Math.min(val, currentBal);
    setAmount(String(safeVal));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div>
            <h3 className="text-base font-semibold text-white">
              {language === 'hi' ? 'उधारी जमा करें (Record Repayment)' : 'Record Payment / Udhaar Collection'}
            </h3>
            <p className="text-xs text-slate-400">
              {language === 'hi' ? 'ग्राहक के खाते में वसूली दर्ज करें' : 'Record repayment toward outstanding debt'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Customer Balance Summary Banner */}
        <div className="px-6 py-3.5 bg-slate-950/60 border-b border-slate-800/80 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-white">{customer.name}</h4>
            <p className="text-xs text-slate-400 font-mono">{customer.phone}</p>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              {language === 'hi' ? 'कुल बकाया उधारी' : 'Current Due'}
            </span>
            <div className="text-lg font-bold text-rose-400">₹{currentBal.toFixed(2)}</div>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-start space-x-2 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Amount Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>{language === 'hi' ? 'जमा रकम (₹)' : 'Amount Received (₹)'} *</span>
              <span className="text-[11px] text-emerald-400">
                {language === 'hi' ? 'नया बकाया' : 'Remaining'}: ₹{newBalance.toFixed(2)}
              </span>
            </label>
            <div className="relative">
              <span className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 text-base font-bold">₹</span>
              <input
                type="number"
                required
                min="1"
                max={currentBal}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-lg font-bold text-emerald-400 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Quick Amount Buttons */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setQuickAmount(currentBal)}
              className="px-2.5 py-1 text-xs bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-lg font-medium transition-colors"
            >
              {language === 'hi' ? 'पूरा चुकता' : 'Full Payment'} (₹{currentBal})
            </button>
            {[100, 200, 500, 1000, 2000].map((val) => {
              if (val >= currentBal) return null;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQuickAmount(val)}
                  className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-lg transition-colors font-mono"
                >
                  ₹{val}
                </button>
              );
            })}
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-1.5 pt-2">
            <label className="text-xs font-medium text-slate-300">
              {language === 'hi' ? 'भुगतान का माध्यम' : 'Payment Method'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-medium transition-all ${
                  paymentMethod === 'CASH'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <Banknote className="w-4 h-4 mb-1" />
                <span>{language === 'hi' ? 'नकद' : 'Cash'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('UPI')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-medium transition-all ${
                  paymentMethod === 'UPI'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <QrCode className="w-4 h-4 mb-1" />
                <span>UPI (QR)</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('BANK_TRANSFER')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-medium transition-all ${
                  paymentMethod === 'BANK_TRANSFER'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <Building2 className="w-4 h-4 mb-1" />
                <span>Bank/NEFT</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('CHEQUE')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-medium transition-all ${
                  paymentMethod === 'CHEQUE'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <CreditCard className="w-4 h-4 mb-1" />
                <span>Cheque</span>
              </button>
            </div>
          </div>

          {/* Reference / UTR Number */}
          {paymentMethod !== 'CASH' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                {language === 'hi' ? 'ट्रांजेक्शन / UTR नंबर' : 'Txn / UTR Reference Number'}
              </label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. 329048192834"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
              />
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {language === 'hi' ? 'टिप्पणी / विवरण (वैकल्पिक)' : 'Notes / Remarks (Optional)'}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={language === 'hi' ? 'जैसे: पिछले महीने का हिसाब चुकता' : 'Optional repayment remark...'}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-sm font-medium transition-colors"
            >
              {language === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={loading || enteredAmount <= 0 || enteredAmount > currentBal}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold transition-colors shadow-lg shadow-emerald-950/50 flex items-center space-x-2 disabled:opacity-50"
            >
              {loading ? (
                <span>{language === 'hi' ? 'जमा कर रहे हैं...' : 'Recording Payment...'}</span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {language === 'hi' ? `₹${enteredAmount || 0} जमा करें` : `Collect ₹${enteredAmount || 0}`}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
