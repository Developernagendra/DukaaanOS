import React, { useRef } from 'react';
import { X, Printer, CheckCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Button } from './ui/index.js';

export interface PaymentReceiptData {
  paymentId: string;
  receiptNumber?: string;
  referenceNumber?: string | null;
  date: string;
  customerName: string;
  customerPhone: string;
  amount: number;
  paymentMethod: string;
  previousBalance: number;
  remainingBalance?: number;
  newBalance?: number;
  notes?: string | null;
  receivedBy?: string;
}

interface PaymentReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: PaymentReceiptData | null;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  isOpen,
  onClose,
  data,
}) => {
  const { activeShop, user } = useAuth();
  const { language } = useLanguage();
  const receiptRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !data) return null;

  const handlePrint = () => {
    window.print();
  };

  const formattedDate = new Date(data.date).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const finalBalance = data.remainingBalance !== undefined ? data.remainingBalance : (data.newBalance ?? 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-xl overflow-hidden flex flex-col max-h-[95dvh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center space-x-2 text-emerald-600">
            <CheckCircle className="w-5 h-5" />
            <h3 className="font-bold text-slate-900 text-sm">
              {language === 'hi' ? 'भुगतान रसीद' : 'Payment Receipt'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Receipt Container */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
          <div
            ref={receiptRef}
            className="p-5 bg-white text-slate-900 rounded-xl shadow-sm font-mono text-xs border border-slate-200"
          >
            {/* Shop Header */}
            <div className="text-center pb-3 border-b border-dashed border-slate-300 space-y-1">
              <h2 className="text-base font-bold text-slate-950 uppercase tracking-tight">
                {activeShop?.name || 'DUKAANOS STORE'}
              </h2>
              {activeShop?.address && <p className="text-[11px] text-slate-600">{activeShop.address}</p>}
              <p className="text-[11px] text-slate-600">
                Ph: {activeShop?.phone || 'N/A'} {activeShop?.gstNumber ? `| GSTIN: ${activeShop.gstNumber}` : ''}
              </p>
              <div className="inline-block px-2.5 py-0.5 mt-1 bg-emerald-50 text-emerald-700 font-bold rounded text-[10px] border border-emerald-200">
                UDHAAR PAYMENT RECEIPT / जमा पर्ची
              </div>
            </div>

            {/* Receipt Meta */}
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt Ref:</span>
                <span className="font-semibold text-slate-800">
                  {data.receiptNumber || data.referenceNumber || data.paymentId.substring(0, 8).toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date & Time:</span>
                <span>{formattedDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Received By:</span>
                <span>{data.receivedBy || user?.name || 'Cashier'}</span>
              </div>
            </div>

            {/* Customer Details */}
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer:</span>
                <span className="font-bold text-slate-900">{data.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Mobile:</span>
                <span>{data.customerPhone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode:</span>
                <span className="font-semibold text-slate-800">{data.paymentMethod}</span>
              </div>
              {data.referenceNumber && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Txn/UTR:</span>
                  <span className="font-mono text-[10px]">{data.referenceNumber}</span>
                </div>
              )}
            </div>

            {/* Payment Numbers */}
            <div className="py-3 border-b border-dashed border-slate-300 space-y-1.5">
              <div className="flex justify-between text-slate-600">
                <span>Previous Balance / पुरानी उधारी:</span>
                <span>₹{Number(data.previousBalance).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-bold text-sm bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-100">
                <span>AMOUNT RECEIVED / जमा रकम:</span>
                <span>₹{Number(data.amount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-900 font-bold text-sm pt-1">
                <span>REMAINING BALANCE / बाकी रकम:</span>
                <span className={Number(finalBalance) > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                  ₹{Number(finalBalance).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Notes if any */}
            {data.notes && (
              <div className="py-2 text-[10px] text-slate-500 italic border-b border-dashed border-slate-300">
                Note: {data.notes}
              </div>
            )}

            {/* Footer */}
            <div className="text-center pt-3 space-y-1">
              <p className="font-semibold text-[11px] text-slate-800">
                {language === 'hi' ? 'धन्यवाद! आपका दिन शुभ हो।' : 'Thank You! Visit Again.'}
              </p>
              <div className="flex items-center justify-center space-x-1 text-[9px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Digitally Verified & Ledger Recorded</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-white">
          <Button
            variant="secondary"
            size="sm"
            onClick={onClose}
          >
            {language === 'hi' ? 'बंद करें' : 'Close'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handlePrint}
          >
            <Printer className="w-4 h-4 mr-1.5" />
            <span>{language === 'hi' ? 'पर्ची प्रिंट करें' : 'Print Receipt'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
