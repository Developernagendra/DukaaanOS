import React, { useRef } from 'react';
import { X, Printer, CheckCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';

export interface SupplierPaymentSlipData {
  paymentId: string;
  supplierName: string;
  contactPerson?: string | null;
  phone?: string | null;
  amount: number;
  method: string;
  referenceNumber?: string | null;
  notes?: string | null;
  createdAt: string;
  balanceBefore: number;
  balanceAfter: number;
  purchaseInvoiceNumber?: string | null;
}

interface SupplierPaymentSlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: SupplierPaymentSlipData | null;
}

export const SupplierPaymentSlipModal: React.FC<SupplierPaymentSlipModalProps> = ({
  isOpen,
  onClose,
  data,
}) => {
  const { activeShop } = useAuth();
  const printAreaRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !data) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/60 print:hidden">
          <div className="flex items-center space-x-2 text-emerald-400">
            <CheckCircle className="w-5 h-5" />
            <span className="font-semibold text-sm">Disbursement Voucher Generated</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Voucher Slip */}
        <div ref={printAreaRef} className="p-6 bg-white text-slate-900 font-sans text-xs space-y-4">
          <div className="text-center border-b pb-3 border-dashed border-slate-300">
            <h1 className="text-base font-bold uppercase tracking-wider">{activeShop?.name || 'DukaanOS Store'}</h1>
            <p className="text-[11px] text-slate-600">{activeShop?.address || ''}</p>
            {activeShop?.phone && <p className="text-[11px] text-slate-600">Tel: {activeShop.phone}</p>}
            {activeShop?.gstNumber && <p className="text-[10px] text-slate-500 font-mono mt-0.5">GSTIN: {activeShop.gstNumber}</p>}
            <div className="mt-2 inline-block px-2.5 py-0.5 bg-slate-100 rounded text-[10px] font-bold text-slate-800 uppercase tracking-wider">
              Supplier Payment Voucher
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] border-b pb-3 border-dashed border-slate-300">
            <div>
              <span className="text-slate-500">Voucher Ref:</span>
              <p className="font-mono font-semibold">{data.paymentId.slice(0, 8).toUpperCase()}</p>
            </div>
            <div className="text-right">
              <span className="text-slate-500">Date & Time:</span>
              <p className="font-mono">{new Date(data.createdAt).toLocaleString('en-IN')}</p>
            </div>
          </div>

          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
            <span className="text-slate-500 text-[10px] uppercase font-semibold">Paid To (Vendor):</span>
            <p className="font-bold text-sm text-slate-900">{data.supplierName}</p>
            {data.contactPerson && <p className="text-slate-600">Attn: {data.contactPerson}</p>}
            {data.phone && <p className="text-slate-600 font-mono">Mobile: {data.phone}</p>}
          </div>

          <div className="space-y-1.5 py-2 border-b border-dashed border-slate-300 text-[11px]">
            <div className="flex justify-between items-center text-sm font-bold bg-emerald-50 text-emerald-900 p-2 rounded">
              <span>Amount Paid:</span>
              <span className="font-mono text-base">₹{data.amount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-slate-500">Payment Mode:</span>
              <span className="font-semibold uppercase">{data.method}</span>
            </div>
            {data.referenceNumber && (
              <div className="flex justify-between">
                <span className="text-slate-500">Bank / Txn Ref:</span>
                <span className="font-mono">{data.referenceNumber}</span>
              </div>
            )}
            {data.purchaseInvoiceNumber && (
              <div className="flex justify-between">
                <span className="text-slate-500">Against Bill #:</span>
                <span className="font-mono">{data.purchaseInvoiceNumber}</span>
              </div>
            )}
            {data.notes && (
              <div className="flex justify-between">
                <span className="text-slate-500">Remarks:</span>
                <span>{data.notes}</span>
              </div>
            )}
          </div>

          {/* Account Balance Reconciliation */}
          <div className="bg-slate-100 p-2.5 rounded text-[11px] space-y-1">
            <div className="flex justify-between text-slate-600">
              <span>Payable Balance Before:</span>
              <span className="font-mono">₹{data.balanceBefore.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Disbursed Now (-):</span>
              <span className="font-mono text-emerald-700 font-bold">₹{data.amount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 border-t border-slate-300 pt-1">
              <span>Remaining Payable Balance:</span>
              <span className="font-mono">₹{data.balanceAfter.toFixed(2)}</span>
            </div>
          </div>

          <div className="pt-4 text-center text-[10px] text-slate-500 space-y-1">
            <p>Authorized Signatory & Seal</p>
            <div className="h-8 border-b border-slate-400 w-32 mx-auto mt-2"></div>
            <p className="italic pt-2">Thank you for your continuous business partnership.</p>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between p-4 border-t border-slate-800 bg-slate-950/60 print:hidden">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 active:scale-95 transition-all shadow-md"
          >
            <Printer className="w-4 h-4" />
            <span>Print Voucher</span>
          </button>
        </div>
      </div>
    </div>
  );
};
