import React, { useState, useEffect } from 'react';
import { X, Scale, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';

interface LedgerAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string;
  customerName: string;
  currentBalance: number;
  entryToReverse?: {
    id: string;
    type: string;
    amount: number;
    referenceNumber?: string | null;
  } | null;
  onSuccess: () => void;
}

export const LedgerAdjustmentModal: React.FC<LedgerAdjustmentModalProps> = ({
  isOpen,
  onClose,
  customerId,
  customerName,
  currentBalance,
  entryToReverse,
  onSuccess,
}) => {
  const { language } = useLanguage();
  const { activeRole } = useAuth();

  const isAuthorized = activeRole === 'OWNER' || activeRole === 'MANAGER';
  const isReversal = Boolean(entryToReverse);

  const [type, setType] = useState<'DEBIT_ADJUSTMENT' | 'CREDIT_ADJUSTMENT'>('CREDIT_ADJUSTMENT');
  const [amount, setAmount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (entryToReverse) {
      setAmount(String(entryToReverse.amount));
      setNotes(`Reversal of ${entryToReverse.type} (${entryToReverse.referenceNumber || entryToReverse.id.substring(0, 8)})`);
    } else {
      setAmount('');
      setNotes('');
      setType('CREDIT_ADJUSTMENT');
    }
    setError(null);
  }, [entryToReverse, isOpen]);

  if (!isOpen) return null;

  const numAmount = parseFloat(amount) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isAuthorized) {
      setError(
        language === 'hi'
          ? 'केवल दुकान मालिक या प्रबंधक ही खाते में बदलाव कर सकते हैं'
          : 'Only shop OWNER or MANAGER can make ledger adjustments'
      );
      return;
    }

    if (numAmount <= 0) {
      setError(language === 'hi' ? 'रकम शून्य से अधिक होनी चाहिए' : 'Amount must be greater than zero');
      return;
    }

    if (!notes.trim() || notes.trim().length < 3) {
      setError(
        language === 'hi'
          ? 'ऑडिट के लिए कारण लिखना अनिवार्य है (कम से कम 3 अक्षर)'
          : 'A mandatory reason is required for audit trail (minimum 3 characters)'
      );
      return;
    }

    try {
      setLoading(true);

      const payload: any = {
        type: isReversal ? (entryToReverse?.type === 'CREDIT_SALE' ? 'CREDIT_ADJUSTMENT' : 'DEBIT_ADJUSTMENT') : type,
        amount: numAmount,
        notes: notes.trim(),
      };

      if (entryToReverse) {
        payload.reversalOfEntryId = entryToReverse.id;
      }

      await apiRequest(`/customers/${customerId}/adjustments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record adjustment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center space-x-2 text-amber-400">
            <Scale className="w-5 h-5" />
            <h3 className="font-semibold text-white text-sm">
              {isReversal
                ? (language === 'hi' ? 'लेनदेन निरस्त करें (Reversal)' : 'Reverse Ledger Entry')
                : (language === 'hi' ? 'खाता एडजस्टमेंट (Audit Adjustment)' : 'Manual Ledger Adjustment')}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Warning & Role Check */}
        {!isAuthorized ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">
                {language === 'hi' ? 'अनुमति नहीं है' : 'Access Restricted'}
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                {language === 'hi'
                  ? 'केवल दुकान मालिक (OWNER) या प्रबंधक (MANAGER) ही खाता सुधार या रिवर्सल कर सकते हैं।'
                  : 'Only OWNER or MANAGER roles can perform ledger corrections and reversals.'}
              </p>
            </div>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 text-slate-200 rounded-xl text-xs font-medium"
            >
              {language === 'hi' ? 'वापस जाएं' : 'Go Back'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
            {/* Customer & Balance info */}
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex justify-between items-center text-xs">
              <div>
                <span className="text-slate-400">{language === 'hi' ? 'ग्राहक:' : 'Customer:'}</span>
                <div className="font-bold text-white text-sm">{customerName}</div>
              </div>
              <div className="text-right">
                <span className="text-slate-400">{language === 'hi' ? 'वर्तमान बकाया:' : 'Current Balance:'}</span>
                <div className="font-bold text-rose-400 text-sm">₹{Number(currentBalance).toFixed(2)}</div>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-start space-x-2 text-rose-300 text-xs">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            {/* Type selector if not reversal */}
            {!isReversal ? (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">
                  {language === 'hi' ? 'एडजस्टमेंट का प्रकार' : 'Adjustment Type'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('CREDIT_ADJUSTMENT')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      type === 'CREDIT_ADJUSTMENT'
                        ? 'bg-emerald-500/10 border-emerald-500 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold text-emerald-400">
                      {language === 'hi' ? 'उधारी घटाएं (Waiver / Discount)' : 'Credit / Reduce Debt'}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {language === 'hi' ? 'बकाया रकम में कटौती / छूट' : 'Lowers outstanding balance'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setType('DEBIT_ADJUSTMENT')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      type === 'DEBIT_ADJUSTMENT'
                        ? 'bg-rose-500/10 border-rose-500 text-rose-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold text-rose-400">
                      {language === 'hi' ? 'उधारी जोड़ें (Debit Charge)' : 'Debit / Add Debt'}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {language === 'hi' ? 'बकाया उधारी बढ़ाएं' : 'Increases outstanding balance'}
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300">
                <span className="font-bold">Reversing Entry:</span> {entryToReverse?.type} of ₹{entryToReverse?.amount}
              </div>
            )}

            {/* Amount */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                {language === 'hi' ? 'एडजस्टमेंट रकम (₹)' : 'Adjustment Amount (₹)'} *
              </label>
              <div className="relative">
                <span className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold">₹</span>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-8 pr-4 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm font-mono text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Mandatory Reason */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex justify-between">
                <span>{language === 'hi' ? 'एडजस्टमेंट का कारण (ऑडिट के लिए अनिवार्य)' : 'Mandatory Reason (Audit Trail)'} *</span>
                <span className="text-[10px] text-amber-400">{language === 'hi' ? 'अपरिवर्तनीय' : 'Append-Only'}</span>
              </label>
              <textarea
                rows={3}
                required
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'जैसे: सामान वापसी पर छूट दी गई / खाता त्रुटि सुधार...'
                    : 'e.g. Goodwill discount on spoiled goods / Ledger correction...'
                }
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Footer */}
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
                disabled={loading || numAmount <= 0 || !notes.trim()}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-sm font-semibold transition-colors shadow-lg shadow-amber-950/40 flex items-center space-x-2 disabled:opacity-50"
              >
                {loading ? (
                  <span>{language === 'hi' ? 'दर्ज कर रहे हैं...' : 'Recording...'}</span>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{language === 'hi' ? 'खाते में दर्ज करें' : 'Record Entry'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
