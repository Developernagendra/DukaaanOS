import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Scale,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ArrowLeft,
  Calendar,
  FileText,
  Hash,
  Users,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from '../context/ToastContext.js';
import { Button } from './ui/index.js';

interface ShopCustomerOption {
  id: string;
  name: string;
  phone?: string | null;
  currentBalance: number;
}

interface LedgerAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerId?: string | null;
  customerName?: string | null;
  currentBalance?: number | null;
  entryToReverse?: {
    id: string;
    type: string;
    amount: number;
    referenceNumber?: string | null;
    notes?: string | null;
  } | null;
  onSuccess: () => void;
}

type FieldErrors = Partial<
  Record<'customerId' | 'type' | 'amount' | 'adjustmentDate' | 'reason' | 'referenceNumber' | 'notes', string>
>;

function getTodayInputDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ladj-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function roundPaise(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function isDebitLikeOriginalEntry(type?: string): boolean {
  return type === 'CREDIT_SALE' || type === 'DEBIT_ADJUSTMENT' || type === 'OPENING_BALANCE';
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
  const { activeRole, activeShop } = useAuth();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const isAuthorized = activeRole === 'OWNER' || activeRole === 'MANAGER';
  const isReversal = Boolean(entryToReverse);
  const isCustomerLocked = Boolean(customerId);

  const [customers, setCustomers] = useState<ShopCustomerOption[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customerId || '');

  const [type, setType] = useState<'DEBIT_ADJUSTMENT' | 'CREDIT_ADJUSTMENT'>('CREDIT_ADJUSTMENT');
  const [amount, setAmount] = useState<string>('');
  const [adjustmentDate, setAdjustmentDate] = useState<string>(getTodayInputDate());
  const [reason, setReason] = useState<string>('');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [step, setStep] = useState<'FORM' | 'CONFIRM'>('FORM');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());

  // Reset form when modal opens or target entry changes
  useEffect(() => {
    if (!isOpen) return;
    setSelectedCustomerId(customerId || '');
    setAdjustmentDate(getTodayInputDate());
    setReferenceNumber('');
    setNotes('');
    setFieldErrors({});
    setError(null);
    setStep('FORM');
    idempotencyKeyRef.current = generateIdempotencyKey();
    submittingRef.current = false;

    if (entryToReverse) {
      setAmount(String(roundPaise(Number(entryToReverse.amount) || 0)));
      const label = entryToReverse.referenceNumber || entryToReverse.id.substring(0, 8);
      setReason(`Reversal of ${entryToReverse.type} (${label})`);
    } else {
      setAmount('');
      setReason('');
      setType('CREDIT_ADJUSTMENT');
    }
  }, [isOpen, customerId, entryToReverse]);

  // Load shop customers when modal opens without a pre-selected customer
  useEffect(() => {
    if (!isOpen || !isAuthorized || isCustomerLocked) return;
    let cancelled = false;
    const loadCustomers = async () => {
      try {
        setCustomersLoading(true);
        const res = await apiRequest<{ items?: ShopCustomerOption[]; customers?: ShopCustomerOption[] }>(
          '/customers?limit=100'
        );
        if (!cancelled) {
          setCustomers(res.items || res.customers || []);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(
            err?.message ||
              (isHi ? 'ग्राहकों की सूची लोड नहीं हो सकी' : 'Failed to load shop customers')
          );
        }
      } finally {
        if (!cancelled) setCustomersLoading(false);
      }
    };
    loadCustomers();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthorized, isCustomerLocked, activeShop?.id, isHi]);

  if (!isOpen) return null;

  const selectedCustomerObj = isCustomerLocked
    ? {
        id: customerId!,
        name: customerName || (isHi ? 'ग्राहक' : 'Customer'),
        currentBalance: Number(currentBalance) || 0,
      }
    : customers.find((c) => c.id === selectedCustomerId) || null;

  const activeBalance = roundPaise(Number(selectedCustomerObj?.currentBalance) || 0);
  const rawAmount = amount.trim();
  const parsedAmount = rawAmount === '' ? NaN : Number(rawAmount);
  const hasValidAmountNumber = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const roundedAmount = hasValidAmountNumber ? roundPaise(parsedAmount) : 0;

  // Determine signed balance delta
  const isReducingBalance = isReversal
    ? isDebitLikeOriginalEntry(entryToReverse?.type)
    : type === 'CREDIT_ADJUSTMENT';

  const expectedNewBalance = selectedCustomerObj
    ? hasValidAmountNumber
      ? roundPaise(isReducingBalance ? activeBalance - roundedAmount : activeBalance + roundedAmount)
      : activeBalance
    : null;

  const wouldBeNegative = expectedNewBalance !== null && expectedNewBalance < -0.001;

  // Reset idempotency key when user edits form inputs so a new distinct adjustment gets a fresh key
  const resetKey = () => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateForm = (): FieldErrors => {
    const errors: FieldErrors = {};

    if (!selectedCustomerObj?.id) {
      errors.customerId = isHi
        ? 'कृपया एक ग्राहक चुनें (Please select a customer)'
        : 'Please select a customer (कृपया ग्राहक चुनें)';
    }

    if (!isReversal && type !== 'DEBIT_ADJUSTMENT' && type !== 'CREDIT_ADJUSTMENT') {
      errors.type = isHi
        ? 'कृपया सही एडजस्टमेंट प्रकार चुनें'
        : 'Please choose a valid adjustment type';
    }

    if (rawAmount === '') {
      errors.amount = isHi
        ? 'रकम दर्ज करना अनिवार्य है (Amount is required)'
        : 'Amount is required (रकम दर्ज करें)';
    } else if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      errors.amount = isHi
        ? 'रकम शून्य से अधिक होनी चाहिए (Must be greater than 0)'
        : 'Amount must be greater than zero (शून्य से अधिक रकम दर्ज करें)';
    } else if (Math.abs(parsedAmount * 100 - Math.round(parsedAmount * 100)) >= 1e-6) {
      errors.amount = isHi
        ? 'रकम में अधिकतम 2 दशमलव स्थान मान्य हैं'
        : 'Amount can have at most 2 decimal places';
    } else if (selectedCustomerObj && isReducingBalance && roundedAmount > activeBalance) {
      errors.amount = isHi
        ? `क्रेडिट एडजस्टमेंट (₹${roundedAmount.toFixed(2)}) बकाया उधारी (₹${activeBalance.toFixed(2)}) से अधिक नहीं हो सकता`
        : `Credit adjustment (₹${roundedAmount.toFixed(2)}) cannot exceed outstanding balance of ₹${activeBalance.toFixed(2)}`;
    }

    if (!adjustmentDate.trim()) {
      errors.adjustmentDate = isHi
        ? 'कृपया सही तारीख चुनें (Adjustment date is required)'
        : 'Adjustment date is required (तारीख चुनें)';
    } else {
      const todayStr = getTodayInputDate();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(adjustmentDate.trim())) {
        errors.adjustmentDate = isHi
          ? 'तारीख का प्रारूप अमान्य है'
          : 'Invalid date format';
      } else if (adjustmentDate.trim() > todayStr) {
        errors.adjustmentDate = isHi
          ? 'भविष्य की तारीख मान्य नहीं है'
          : 'Adjustment date cannot be in the future';
      }
    }

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      errors.reason = isHi
        ? 'कारण / विवरण लिखना अनिवार्य है (Reason is required)'
        : 'Reason / description is required (कारण लिखना अनिवार्य है)';
    } else if (trimmedReason.length < 3) {
      errors.reason = isHi
        ? 'कृपया कम से कम 3 अक्षरों का स्पष्ट कारण लिखें'
        : 'Please enter a clear reason (at least 3 characters)';
    } else if (trimmedReason.length > 255) {
      errors.reason = isHi
        ? 'कारण 255 अक्षरों से अधिक नहीं हो सकता'
        : 'Reason must be 255 characters or less';
    }

    if (referenceNumber.trim().length > 100) {
      errors.referenceNumber = isHi
        ? 'रेफरेंस नंबर 100 अक्षरों से कम होना चाहिए'
        : 'Reference number must be 100 characters or less';
    }

    if (notes.trim().length > 500) {
      errors.notes = isHi
        ? 'नोट्स 500 अक्षरों से कम होने चाहिए'
        : 'Notes must be 500 characters or less';
    }

    return errors;
  };

  const handleReviewSummary = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isAuthorized) {
      setError(
        isHi
          ? 'केवल दुकान मालिक या प्रबंधक ही खाते में बदलाव कर सकते हैं'
          : 'Only shop OWNER or MANAGER can make ledger adjustments'
      );
      return;
    }

    const errors = validateForm();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setStep('CONFIRM');
  };

  const handleConfirmSave = async () => {
    if (submittingRef.current || loading || !selectedCustomerObj) return;
    setError(null);

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setStep('FORM');
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      const payload: Record<string, any> = {
        type: isReversal ? 'REVERSAL' : type,
        amount: roundedAmount,
        reason: reason.trim(),
        adjustmentDate: adjustmentDate.trim(),
        referenceNumber: referenceNumber.trim() || null,
        notes: notes.trim() || null,
      };

      if (isReversal && entryToReverse) {
        payload.reversalOfEntryId = entryToReverse.id;
      }

      const response = await apiRequest<{
        entry: any;
        customer: { id: string; name: string; currentBalance: number };
      }>(`/customers/${selectedCustomerObj.id}/adjustments`, {
        method: 'POST',
        headers: {
          'x-idempotency-key': idempotencyKeyRef.current,
        },
        body: JSON.stringify(payload),
      });

      const updatedBal = Number(response?.customer?.currentBalance ?? expectedNewBalance ?? 0);
      showToast(
        isHi
          ? `एडजस्टमेंट दर्ज हो गया! नया बकाया: ₹${updatedBal.toFixed(2)}`
          : `Ledger adjustment recorded! New balance: ₹${updatedBal.toFixed(2)}`,
        'success'
      );

      // Prepare fresh key for next entry & refresh parent views
      idempotencyKeyRef.current = generateIdempotencyKey();
      onSuccess();
      onClose();
    } catch (err: any) {
      // Extract Zod field errors if returned by backend
      const errData = err?.errors || err?.data || err?.details;
      if (errData && typeof errData === 'object') {
        const mapped: FieldErrors = {};
        const fields: Array<keyof FieldErrors> = [
          'type',
          'amount',
          'adjustmentDate',
          'reason',
          'referenceNumber',
          'notes',
        ];
        for (const f of fields) {
          const msg = errData[f]?._errors?.[0];
          if (typeof msg === 'string' && msg) {
            mapped[f] = msg;
          }
        }
        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped);
          setStep('FORM');
        }
      }

      const message =
        err?.message ||
        (isHi ? 'एडजस्टमेंट दर्ज नहीं हो सका। कृपया पुनः प्रयास करें।' : 'Failed to record ledger adjustment');
      setError(message);
      showToast(message, 'error');
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const adjustmentTypeLabel = isReversal
    ? isHi
      ? 'लेनदेन निरस्त करें (Reversal)'
      : 'Reversal (लेनदेन रिवर्सल)'
    : type === 'DEBIT_ADJUSTMENT'
    ? isHi
      ? 'डेबिट — उधार बढ़ाएं (Debit)'
      : 'Debit — Increase Udhaar (उधार बढ़ाएं)'
    : isHi
    ? 'क्रेडिट — उधार कम करें (Credit)'
    : 'Credit — Reduce Udhaar (उधार कम करें)';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 flex-shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                {isReversal
                  ? isHi
                    ? 'लेनदेन निरस्त करें (Reversal)'
                    : 'Reverse Ledger Entry'
                  : isHi
                  ? 'मैनुअल खाता एडजस्टमेंट'
                  : 'Manual Ledger Adjustment'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {step === 'CONFIRM'
                  ? isHi
                    ? 'कृपया दर्ज करने से पहले विवरण जांचें'
                    : 'Review details carefully before saving'
                  : isHi
                  ? 'उधार खाते में ऑडिट-योग्य समायोजन'
                  : 'Audit-tracked Khata balance adjustment'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Role Check */}
        {!isAuthorized ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                {isHi ? 'अनुमति नहीं है' : 'Access Restricted'}
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                {isHi
                  ? 'केवल दुकान मालिक (OWNER) या प्रबंधक (MANAGER) ही खाता सुधार या रिवर्सल कर सकते हैं।'
                  : 'Only OWNER or MANAGER roles can perform ledger adjustments and reversals.'}
              </p>
            </div>
            <Button variant="secondary" onClick={onClose}>
              {isHi ? 'वापस जाएं' : 'Go Back'}
            </Button>
          </div>
        ) : step === 'CONFIRM' ? (
          /* STEP 2: CONFIRMATION SUMMARY */
          <div className="p-5 space-y-4 overflow-y-auto flex-1">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start space-x-2 text-rose-700 text-xs">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
              <div className="flex justify-between items-center pb-2.5 border-b border-slate-200">
                <span className="text-slate-500">{isHi ? 'ग्राहक:' : 'Customer:'}</span>
                <span className="font-bold text-slate-900">{selectedCustomerObj?.name}</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500">{isHi ? 'प्रकार:' : 'Adjustment Type:'}</span>
                <span
                  className={`font-bold px-2 py-0.5 rounded-md ${
                    isReducingBalance
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {adjustmentTypeLabel}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500">{isHi ? 'एडजस्टमेंट रकम:' : 'Amount:'}</span>
                <span
                  className={`font-mono font-bold text-sm ${
                    isReducingBalance ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {isReducingBalance ? '-' : '+'}₹{roundedAmount.toFixed(2)}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-500">{isHi ? 'तारीख:' : 'Adjustment Date:'}</span>
                <span className="font-mono font-semibold text-slate-800">{adjustmentDate}</span>
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-1">
                <span className="text-slate-500 block">{isHi ? 'कारण / विवरण:' : 'Reason / Description:'}</span>
                <p className="text-slate-800 font-medium bg-white p-2.5 rounded-lg border border-slate-200">
                  {reason.trim()}
                </p>
              </div>

              {referenceNumber.trim() && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{isHi ? 'रेफरेंस नंबर:' : 'Reference #:'}</span>
                  <span className="font-mono text-slate-800">{referenceNumber.trim()}</span>
                </div>
              )}

              {notes.trim() && (
                <div className="space-y-1">
                  <span className="text-slate-500 block">{isHi ? 'अतिरिक्त नोट्स:' : 'Notes:'}</span>
                  <p className="text-slate-700 bg-white p-2 rounded-lg border border-slate-200">
                    {notes.trim()}
                  </p>
                </div>
              )}

              <div className="mt-2 pt-3 border-t border-slate-200 grid grid-cols-2 gap-3">
                <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-center">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    {isHi ? 'वर्तमान बकाया' : 'Current Balance'}
                  </span>
                  <span className="text-sm font-bold font-mono text-slate-800">
                    ₹{activeBalance.toFixed(2)}
                  </span>
                </div>
                <div
                  className={`p-2.5 border rounded-lg text-center ${
                    isReducingBalance
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-rose-50 border-rose-200'
                  }`}
                >
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    {isHi ? 'नया बकाया' : 'New Balance'}
                  </span>
                  <span
                    className={`text-sm font-bold font-mono ${
                      isReducingBalance ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    ₹{(expectedNewBalance ?? activeBalance).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800">
              {isHi
                ? 'यह एंट्री खाते में स्थायी (append-only) रूप से दर्ज होगी। इसे बाद में केवल रिवर्सल द्वारा बदला जा सकता है।'
                : 'This ledger entry is immutable (append-only) and audited. Future corrections require a reversal entry.'}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setStep('FORM')}
                disabled={loading}
              >
                <ArrowLeft className="w-4 h-4 mr-1" />
                <span>{isHi ? 'वापस' : 'Back'}</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                isLoading={loading}
                disabled={loading}
                onClick={handleConfirmSave}
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                <span>
                  {isHi ? 'पुष्टि करें और दर्ज करें' : 'Confirm & Save'}
                </span>
              </Button>
            </div>
          </div>
        ) : (
          /* STEP 1: ADJUSTMENT FORM */
          <form onSubmit={handleReviewSummary} noValidate className="p-5 space-y-4 overflow-y-auto flex-1">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start space-x-2 text-rose-700 text-xs">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            {/* Customer Selection or Locked Summary */}
            {isCustomerLocked ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center text-xs">
                <div className="min-w-0 pr-2">
                  <span className="text-slate-500">{isHi ? 'ग्राहक:' : 'Customer:'}</span>
                  <div className="font-bold text-slate-900 text-sm truncate">
                    {selectedCustomerObj?.name}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-slate-500">{isHi ? 'वर्तमान बकाया:' : 'Current Balance:'}</span>
                  <div
                    className={`font-bold text-sm font-mono ${
                      activeBalance > 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    ₹{activeBalance.toFixed(2)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isHi ? 'ग्राहक चुनें (Select Customer)' : 'Select Customer'} *</span>
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => {
                    setSelectedCustomerId(e.target.value);
                    clearFieldError('customerId');
                    clearFieldError('amount');
                    resetKey();
                  }}
                  disabled={customersLoading}
                  className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs text-slate-900 focus:outline-none focus:bg-white focus:ring-1 transition-colors ${
                    fieldErrors.customerId
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                      : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600'
                  }`}
                >
                  <option value="">
                    {customersLoading
                      ? isHi
                        ? 'ग्राहक लोड हो रहे हैं...'
                        : 'Loading customers...'
                      : isHi
                      ? '-- दुकान का ग्राहक चुनें --'
                      : '-- Choose a customer --'}
                  </option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.phone ? ` (${c.phone})` : ''} — ₹{Number(c.currentBalance || 0).toFixed(2)}
                    </option>
                  ))}
                </select>
                {fieldErrors.customerId && (
                  <p className="text-[11px] text-rose-600 font-medium">{fieldErrors.customerId}</p>
                )}
              </div>
            )}

            {/* Adjustment Type Selector (hidden when reversing) */}
            {!isReversal ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {isHi ? 'एडजस्टमेंट का प्रकार (Adjustment Type)' : 'Adjustment Type'} *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setType('DEBIT_ADJUSTMENT');
                      clearFieldError('type');
                      clearFieldError('amount');
                      resetKey();
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      type === 'DEBIT_ADJUSTMENT'
                        ? 'bg-rose-50 border-rose-500 ring-1 ring-rose-500/30 shadow-xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-rose-700">
                      {isHi ? 'डेबिट (उधार बढ़ाएं) +' : 'Debit (उधार बढ़ाएं) +'}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {isHi ? 'ग्राहक का बकाया उधार बढ़ाता है' : 'Increases outstanding balance'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setType('CREDIT_ADJUSTMENT');
                      clearFieldError('type');
                      clearFieldError('amount');
                      resetKey();
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      type === 'CREDIT_ADJUSTMENT'
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500/30 shadow-xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-emerald-700">
                      {isHi ? 'क्रेडिट (उधार कम करें) −' : 'Credit (उधार कम करें) −'}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {isHi ? 'बकाया रकम घटाता है (छूट/सुधार)' : 'Decreases outstanding balance'}
                    </div>
                  </button>
                </div>
                {fieldErrors.type && (
                  <p className="text-[11px] text-rose-600 font-medium">{fieldErrors.type}</p>
                )}
              </div>
            ) : (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 space-y-0.5">
                <div className="font-bold">
                  {isHi ? 'निरस्त की जाने वाली प्रविष्टि:' : 'Reversing Original Entry:'}
                </div>
                <div>
                  {entryToReverse?.type} — ₹{roundPaise(Number(entryToReverse?.amount) || 0).toFixed(2)}
                  {isDebitLikeOriginalEntry(entryToReverse?.type)
                    ? isHi
                      ? ' (बकाया घटेगा)'
                      : ' (reduces balance)'
                    : isHi
                    ? ' (बकाया बढ़ेगा)'
                    : ' (increases balance)'}
                </div>
              </div>
            )}

            {/* Amount & Date Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Amount */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {isHi ? 'रकम (₹ Amount)' : 'Amount (₹)'} *
                </label>
                <div className="relative">
                  <span className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    readOnly={isReversal}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      clearFieldError('amount');
                      resetKey();
                    }}
                    placeholder="0.00"
                    className={`w-full pl-8 pr-3 py-2 border rounded-xl text-xs font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 transition-colors ${
                      isReversal ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50 focus:bg-white'
                    } ${
                      fieldErrors.amount
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                        : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600'
                    }`}
                  />
                </div>
                {fieldErrors.amount && (
                  <p className="text-[11px] text-rose-600 font-medium">{fieldErrors.amount}</p>
                )}
              </div>

              {/* Adjustment Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isHi ? 'तारीख (Date)' : 'Adjustment Date'} *</span>
                </label>
                <input
                  type="date"
                  max={getTodayInputDate()}
                  value={adjustmentDate}
                  onChange={(e) => {
                    setAdjustmentDate(e.target.value);
                    clearFieldError('adjustmentDate');
                    resetKey();
                  }}
                  className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:bg-white focus:ring-1 transition-colors ${
                    fieldErrors.adjustmentDate
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                      : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600'
                  }`}
                />
                {fieldErrors.adjustmentDate && (
                  <p className="text-[11px] text-rose-600 font-medium">
                    {fieldErrors.adjustmentDate}
                  </p>
                )}
              </div>
            </div>

            {/* Live Balance Calculation Preview */}
            {selectedCustomerObj && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  wouldBeNegative
                    ? 'bg-rose-50 border-rose-300 text-rose-800'
                    : 'bg-indigo-50/60 border-indigo-200 text-slate-800'
                }`}
              >
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    {isHi ? 'वर्तमान बकाया' : 'Current Balance'}
                  </span>
                  <span className="font-mono font-bold">₹{activeBalance.toFixed(2)}</span>
                </div>
                <div className="text-center font-mono text-[11px] font-bold">
                  {hasValidAmountNumber ? (
                    <span className={isReducingBalance ? 'text-emerald-700' : 'text-rose-700'}>
                      {isReducingBalance ? '−' : '+'} ₹{roundedAmount.toFixed(2)}
                    </span>
                  ) : (
                    <span className="text-slate-400">→</span>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">
                    {isHi ? 'अनुमानित नया बकाया' : 'Expected New Balance'}
                  </span>
                  <span
                    className={`font-mono font-bold text-sm ${
                      wouldBeNegative
                        ? 'text-rose-700'
                        : expectedNewBalance! > 0
                        ? 'text-slate-900'
                        : 'text-emerald-700'
                    }`}
                  >
                    ₹{(expectedNewBalance ?? activeBalance).toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {/* Required Reason / Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                <span>
                  {isHi ? 'कारण / विवरण (Reason)' : 'Reason / Description'} *
                </span>
                <span className="text-[10px] text-amber-600 font-semibold">
                  {isHi ? 'ऑडिट के लिए अनिवार्य' : 'Required · Append-Only'}
                </span>
              </label>
              <textarea
                rows={2}
                maxLength={255}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  clearFieldError('reason');
                  resetKey();
                }}
                placeholder={
                  isHi
                    ? 'जैसे: बिल त्रुटि सुधार / त्योहार की छूट / खराब सामान समायोजन...'
                    : 'e.g. Bill calculation correction / Goodwill waiver / Spoiled item adjustment...'
                }
                className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-1 transition-colors ${
                  fieldErrors.reason
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600'
                }`}
              />
              {fieldErrors.reason && (
                <p className="text-[11px] text-rose-600 font-medium">{fieldErrors.reason}</p>
              )}
            </div>

            {/* Optional Reference Number & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {isHi ? 'रेफरेंस नंबर (वैकल्पिक)' : 'Reference # (Optional)'}
                  </span>
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={referenceNumber}
                  onChange={(e) => {
                    setReferenceNumber(e.target.value);
                    clearFieldError('referenceNumber');
                    resetKey();
                  }}
                  placeholder={isHi ? 'जैसे: ADJ-001 / बिल नं.' : 'e.g. ADJ-001 / Slip #'}
                  className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-1 transition-colors ${
                    fieldErrors.referenceNumber
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                      : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600'
                  }`}
                />
                {fieldErrors.referenceNumber && (
                  <p className="text-[11px] text-rose-600 font-medium">
                    {fieldErrors.referenceNumber}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isHi ? 'अतिरिक्त नोट्स (वैकल्पिक)' : 'Notes (Optional)'}</span>
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    clearFieldError('notes');
                    resetKey();
                  }}
                  placeholder={isHi ? 'कोई अतिरिक्त जानकारी...' : 'Any extra details...'}
                  className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-1 transition-colors ${
                    fieldErrors.notes
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                      : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600'
                  }`}
                />
                {fieldErrors.notes && (
                  <p className="text-[11px] text-rose-600 font-medium">{fieldErrors.notes}</p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2.5">
              <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
                {isHi ? 'रद्द करें' : 'Cancel'}
              </Button>
              <Button type="submit" variant="primary" disabled={loading}>
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                <span>{isHi ? 'समीक्षा करें' : 'Review Summary'}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
