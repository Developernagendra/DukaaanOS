import React, { useState, useEffect } from 'react';
import { Printer, X, AlertTriangle, FileText } from 'lucide-react';
import { apiRequest } from '../services/api.js';

export interface ReceiptData {
  shop: {
    id: string;
    name: string;
    legalName?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    gstNumber?: string | null;
    currency?: string;
  };
  sale: {
    id: string;
    invoiceNumber: string;
    subtotal: number;
    discountType?: string | null;
    discountValue?: number;
    discountAmount: number;
    taxRate?: number;
    taxAmount: number;
    totalAmount: number;
    paymentStatus: string;
    paymentMethod: string;
    status: 'COMPLETED' | 'CANCELLED';
    cancellationReason?: string | null;
    notes?: string | null;
    paidAmount?: number;
    dueAmount?: number;
    createdAt: string;
    customer?: {
      id: string;
      name: string;
      phone: string;
    } | null;
    createdByUser?: {
      id: string;
      name: string;
    } | null;
    items: Array<{
      id: string;
      productName: string;
      sku?: string | null;
      unit: string;
      quantity: number;
      unitPrice: number;
      discount: number;
      taxRate: number;
      taxAmount: number;
      totalPrice: number;
    }>;
    payments: Array<{
      id: string;
      amount: number;
      method: string;
      referenceNumber?: string | null;
      notes?: string | null;
      createdAt: string;
    }>;
  };
}

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  saleId?: string | null;
  receiptData?: ReceiptData | null;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  saleId,
  receiptData: initialReceiptData,
}) => {
  const [data, setData] = useState<ReceiptData | null>(initialReceiptData || null);
  const [loading, setLoading] = useState<boolean>(!initialReceiptData && !!saleId);
  const [error, setError] = useState<string | null>(null);
  const [paperFormat, setPaperFormat] = useState<'thermal' | 'standard'>('thermal');

  useEffect(() => {
    if (initialReceiptData) {
      setData(initialReceiptData);
      setLoading(false);
      setError(null);
      return;
    }

    if (isOpen && saleId) {
      setLoading(true);
      setError(null);
      apiRequest<ReceiptData>(`/sales/${saleId}/receipt`)
        .then((res) => {
          setData(res);
          setLoading(false);
        })
        .catch((err) => {
          setError(err.message || 'Failed to load receipt details');
          setLoading(false);
        });
    }
  }, [isOpen, saleId, initialReceiptData]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const formatCurrency = (val: number | string | undefined) => {
    const num = Number(val || 0);
    return `₹${num.toFixed(2)}`;
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      {/* Print-specific style tag injection */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-receipt, #printable-receipt * {
            visibility: visible;
          }
          #printable-receipt {
            position: absolute;
            left: 0;
            top: 0;
            width: ${paperFormat === 'thermal' ? '80mm' : '100%'};
            margin: 0;
            padding: ${paperFormat === 'thermal' ? '4mm' : '10mm'};
            background: white !important;
            color: black !important;
            font-size: ${paperFormat === 'thermal' ? '12px' : '14px'};
            line-height: 1.3;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-8">
        {/* Header toolbar (Hidden in Print) */}
        <div className="no-print flex items-center justify-between px-6 py-4 bg-slate-950/60 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Sale Receipt / रसीद
                {data?.sale?.status === 'CANCELLED' && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
                    CANCELLED / रद्द
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">
                Invoice #{data?.sale?.invoiceNumber || '...'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Format toggle */}
            <div className="flex bg-slate-800/80 p-0.5 rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setPaperFormat('thermal')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  paperFormat === 'thermal'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                80mm Thermal
              </button>
              <button
                type="button"
                onClick={() => setPaperFormat('standard')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  paperFormat === 'standard'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Standard (A4)
              </button>
            </div>

            <button
              onClick={handlePrint}
              disabled={loading || !data}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-md transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Print (प्रिंट)</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body / Printable Receipt Container */}
        <div className="p-6 max-h-[75vh] overflow-y-auto bg-slate-900">
          {loading ? (
            <div className="py-16 text-center">
              <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-slate-400">Generating receipt...</p>
            </div>
          ) : error ? (
            <div className="py-12 text-center">
              <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-2" />
              <p className="text-red-400 font-medium mb-1">{error}</p>
              <button
                onClick={onClose}
                className="mt-3 px-4 py-1.5 text-xs bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          ) : data ? (
            <div
              id="printable-receipt"
              className={`mx-auto bg-white text-slate-900 rounded-xl shadow-lg border border-slate-200 transition-all font-mono ${
                paperFormat === 'thermal' ? 'max-w-[80mm] p-4 text-[13px]' : 'max-w-xl p-8 text-sm'
              }`}
            >
              {/* Receipt Header */}
              <div className="text-center border-b border-dashed border-slate-300 pb-3 mb-3">
                <h1 className="text-lg font-black uppercase tracking-tight text-slate-900">
                  {data.shop.name}
                </h1>
                {data.shop.legalName && data.shop.legalName !== data.shop.name && (
                  <p className="text-[11px] text-slate-600 font-sans">({data.shop.legalName})</p>
                )}
                {data.shop.address && (
                  <p className="text-[11px] text-slate-600 mt-0.5 font-sans leading-tight">
                    {data.shop.address}
                  </p>
                )}
                {data.shop.phone && (
                  <p className="text-[11px] text-slate-600 font-sans">
                    Tel: {data.shop.phone}
                  </p>
                )}
                {data.shop.gstNumber && (
                  <p className="text-[11px] font-bold text-slate-700 mt-0.5">
                    GSTIN: {data.shop.gstNumber}
                  </p>
                )}

                <div className="mt-2 pt-1 border-t border-dotted border-slate-200 flex justify-between text-[11px] text-slate-600">
                  <span>INVOICE / बिल</span>
                  <span className="font-bold text-slate-900">#{data.sale.invoiceNumber}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>DATE: {formatDate(data.sale.createdAt)}</span>
                  <span>
                    STAFF: {data.sale.createdByUser?.name || 'Cashier'}
                  </span>
                </div>
                {data.sale.customer && (
                  <div className="flex justify-between text-[11px] text-slate-800 font-semibold pt-1 border-t border-dotted border-slate-200">
                    <span>CUSTOMER: {data.sale.customer.name}</span>
                    <span>Ph: {data.sale.customer.phone}</span>
                  </div>
                )}
                {data.sale.status === 'CANCELLED' && (
                  <div className="mt-2 py-1 bg-red-100 text-red-800 font-sans font-bold text-xs rounded border border-red-300 uppercase">
                    *** SALE CANCELLED / बिल रद्द ***
                    {data.sale.cancellationReason && (
                      <div className="text-[10px] font-normal lowercase">{data.sale.cancellationReason}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Items Table */}
              <div className="border-b border-dashed border-slate-300 pb-3 mb-3">
                <div className="flex font-bold text-[11px] uppercase border-b border-slate-200 pb-1 mb-1 text-slate-700">
                  <span className="flex-1">Item</span>
                  <span className="w-12 text-center">Qty</span>
                  <span className="w-16 text-right">Rate</span>
                  <span className="w-16 text-right">Amt</span>
                </div>
                <div className="space-y-1.5 pt-1">
                  {data.sale.items.map((item, idx) => (
                    <div key={item.id || idx}>
                      <div className="flex justify-between items-start text-xs">
                        <span className="flex-1 font-medium pr-1 text-slate-900">
                          {idx + 1}. {item.productName}
                          {item.sku && <span className="text-[10px] text-slate-400 block font-normal">SKU: {item.sku}</span>}
                        </span>
                        <span className="w-12 text-center font-medium">
                          {item.quantity} {item.unit.toLowerCase()}
                        </span>
                        <span className="w-16 text-right text-slate-700">
                          {formatCurrency(item.unitPrice)}
                        </span>
                        <span className="w-16 text-right font-bold text-slate-900">
                          {formatCurrency(item.totalPrice)}
                        </span>
                      </div>
                      {item.discount > 0 && (
                        <div className="text-[10px] text-emerald-700 flex justify-between pr-1 pl-4">
                          <span>Line discount</span>
                          <span>-{formatCurrency(item.discount)}</span>
                        </div>
                      )}
                      {item.taxAmount > 0 && (
                        <div className="text-[10px] text-slate-500 flex justify-between pr-1 pl-4">
                          <span>Tax ({item.taxRate}%)</span>
                          <span>+{formatCurrency(item.taxAmount)}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Totals */}
              <div className="space-y-1 text-xs border-b border-dashed border-slate-300 pb-3 mb-3">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal / सामान मूल्य:</span>
                  <span className="font-semibold text-slate-800">{formatCurrency(data.sale.subtotal)}</span>
                </div>

                {data.sale.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Discount / कुल छूट:</span>
                    <span>-{formatCurrency(data.sale.discountAmount)}</span>
                  </div>
                )}

                {data.sale.taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>GST / कुल टैक्स:</span>
                    <span>+{formatCurrency(data.sale.taxAmount)}</span>
                  </div>
                )}

                <div className="flex justify-between text-base font-black border-t border-dotted border-slate-300 pt-2 text-slate-950">
                  <span>GRAND TOTAL:</span>
                  <span>{formatCurrency(data.sale.totalAmount)}</span>
                </div>
              </div>

              {/* Payments breakdown */}
              <div className="text-xs border-b border-dashed border-slate-300 pb-3 mb-3">
                <div className="font-bold text-[11px] uppercase text-slate-700 mb-1">
                  Payment Mode / भुगतान:
                </div>
                {data.sale.payments && data.sale.payments.length > 0 ? (
                  <div className="space-y-1">
                    {data.sale.payments.map((p, idx) => (
                      <div key={p.id || idx} className="flex justify-between text-[11px] text-slate-800">
                        <span className="font-medium">
                          {p.method}
                          {p.referenceNumber && (
                            <span className="text-[10px] text-slate-500 block">Ref: {p.referenceNumber}</span>
                          )}
                        </span>
                        <span className="font-bold">{formatCurrency(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex justify-between text-[11px]">
                    <span className="font-semibold">{data.sale.paymentMethod}</span>
                    <span className="font-bold">{formatCurrency(data.sale.totalAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[11px] font-bold mt-1.5 pt-1.5 border-t border-dotted border-slate-300">
                  <span className="text-emerald-800">PAID: {formatCurrency(data.sale.paidAmount || (data.sale.totalAmount - (data.sale.dueAmount || 0)))}</span>
                  {Number(data.sale.dueAmount || 0) > 0 && (
                    <span className="text-rose-600">UDHAAR DUE: {formatCurrency(data.sale.dueAmount || 0)}</span>
                  )}
                </div>
                <div className="text-[10px] text-slate-500 font-bold mt-1">
                  STATUS: {data.sale.paymentStatus}
                </div>
              </div>

              {/* Footer Note */}
              <div className="text-center text-[11px] text-slate-600 space-y-0.5 pt-1">
                <p className="font-semibold text-slate-800">धन्यवाद! फिर पधारें!</p>
                <p>Thank you for your visit!</p>
                <p className="text-[9px] text-slate-400 pt-1">Powered by DukaanOS • dukaanos.in</p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer buttons (Hidden in Print) */}
        <div className="no-print px-6 py-3.5 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between">
          <p className="text-xs text-slate-400">
            Tip: Press <kbd className="px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded text-[10px] font-mono border border-slate-700">Ctrl+P</kbd> or click Print for receipt
          </p>
          <div className="flex space-x-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors"
            >
              Close (बंद करें)
            </button>
            <button
              onClick={handlePrint}
              disabled={loading || !data}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 transition-all flex items-center space-x-1.5 shadow-md shadow-emerald-900/30"
            >
              <Printer className="w-4 h-4" />
              <span>Print Receipt (प्रिंट)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
