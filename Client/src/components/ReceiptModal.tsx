import React, { useState, useEffect } from 'react';
import { Printer, X, AlertTriangle, FileText, CheckCircle2, RotateCcw, ExternalLink, Download, MessageCircle } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { ErrorBoundary } from './ErrorBoundary.js';
import { printInvoiceDocument, InvoicePaperFormat } from '../utils/printInvoice.js';
import { WhatsAppInvoiceModal } from './WhatsAppInvoiceModal.js';
import { useLanguage } from '../context/LanguageContext.js';
import { resolveMediaUrl } from '../utils/imageUtils.js';
import {
  toDisplayNumber,
  formatReceiptCurrency as formatCurrency,
  formatDateTime as formatDate,
} from '../utils/format.js';

export interface ReceiptData {
  shop?: {
    id?: string;
    name?: string;
    legalName?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    logoUrl?: string | null;
    gstNumber?: string | null;
    currency?: string;
  } | null;
  sale: {
    id?: string;
    _id?: string;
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
    createdAt?: string;
    customer?: {
      id?: string;
      name: string;
      phone?: string | null;
    } | null;
    createdByUser?: {
      id?: string;
      name: string;
    } | null;
    items?: Array<{
      id?: string;
      _id?: string;
      productName: string;
      sku?: string | null;
      unit?: string | null;
      quantity: number;
      unitPrice: number;
      discount?: number;
      taxRate?: number;
      taxAmount?: number;
      totalPrice: number;
      imageUrl?: string | null;
    }>;
    payments?: Array<{
      id?: string;
      _id?: string;
      amount: number;
      method: string;
      referenceNumber?: string | null;
      notes?: string | null;
      createdAt?: string;
    }>;
  };
}

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  saleId?: string | null;
  receiptData?: ReceiptData | null;
  onNewSale?: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  saleId,
  receiptData: initialReceiptData,
  onNewSale,
}) => {
  const { language, t, tStatus, tPaymentMethod } = useLanguage();
  const [data, setData] = useState<ReceiptData | null>(initialReceiptData || null);
  const [loading, setLoading] = useState<boolean>(!initialReceiptData && !!saleId);
  const [error, setError] = useState<string | null>(null);
  const [paperFormat, setPaperFormat] = useState<InvoicePaperFormat>('a4');
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState<boolean>(false);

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
    } else if (isOpen && !initialReceiptData && !saleId) {
      setLoading(false);
    }
  }, [isOpen, saleId, initialReceiptData]);

  if (!isOpen) return null;

  const handlePrint = () => {
    if (!data?.sale) return;
    setIsPrinting(true);
    try {
      printInvoiceDocument(data, paperFormat, language);
    } finally {
      setTimeout(() => setIsPrinting(false), 300);
    }
  };

  const handleNewSale = () => {
    onClose();
    if (onNewSale) {
      onNewSale();
    }
  };

  const shopName = data?.shop?.name || 'DukaanOS Store';
  const shopLegalName = data?.shop?.legalName;
  const shopAddress = data?.shop?.address;
  const shopPhone = data?.shop?.phone;
  const shopGst = data?.shop?.gstNumber;

  const sale = data?.sale;
  const items = sale?.items || [];
  const payments = sale?.payments || [];

  return (
    <ErrorBoundary fallbackTitle="Unable to display receipt">
      <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
        {/* Fallback print-specific style for direct Cmd/Ctrl+P */}
        <style>{`
          @media print {
            @page {
              size: ${paperFormat === 'thermal58' ? '58mm auto' : paperFormat === 'thermal80' ? '80mm auto' : 'A4'};
              margin: ${paperFormat === 'a4' ? '12mm' : '3mm'};
            }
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
              width: ${paperFormat === 'thermal58' ? '54mm' : paperFormat === 'thermal80' ? '76mm' : '100%'};
              margin: 0;
              padding: ${paperFormat === 'a4' ? '0' : '2mm'};
              background: white !important;
              color: black !important;
              box-shadow: none !important;
              border: none !important;
            }
            .no-print {
              display: none !important;
            }
          }
        `}</style>

      <div className="relative w-full max-w-2xl bg-white border border-slate-200/80 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden sm:my-8 flex flex-col max-h-[94dvh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header toolbar (Hidden in Print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 bg-slate-50 border-b border-slate-200/80 flex-shrink-0">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                <span>{t('pos.receiptTitle')}</span>
                {sale?.status === 'CANCELLED' && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                    {tStatus('CANCELLED')}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 font-mono truncate">
                {t('pos.invoice')} #{sale?.invoiceNumber || '...'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {/* Format toggle */}
            <div className="flex bg-white p-0.5 rounded-lg border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setPaperFormat('thermal58')}
                className={`px-2 py-1.5 sm:py-1 rounded-md font-medium transition-all ${
                  paperFormat === 'thermal58'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => setPaperFormat('thermal80')}
                className={`px-2 py-1.5 sm:py-1 rounded-md font-medium transition-all ${
                  paperFormat === 'thermal80'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                80mm
              </button>
              <button
                type="button"
                onClick={() => setPaperFormat('a4')}
                className={`px-2.5 py-1.5 sm:py-1 rounded-md font-medium transition-all ${
                  paperFormat === 'a4'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                A4 Tax
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handlePrint}
                disabled={loading || !sale || isPrinting}
                className="flex items-center space-x-1 px-2.5 sm:px-3 py-2 sm:py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-sm transition-all"
              >
                <Printer className="w-4 h-4" />
                <span>{isPrinting ? '...' : t('pos.print')}</span>
              </button>

              <button
                onClick={handlePrint}
                disabled={loading || !sale || isPrinting}
                title="Choose 'Save as PDF' in the print dialog"
                className="flex items-center space-x-1 px-2.5 sm:px-3 py-2 sm:py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-sm transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setIsWhatsAppOpen(true)}
                disabled={loading || !sale}
                title="Send Invoice on WhatsApp"
                className="flex items-center space-x-1 px-2.5 sm:px-3 py-2 sm:py-1.5 bg-[#25D366] hover:bg-[#1ebe5d] disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-sm transition-all"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">WhatsApp</span>
              </button>

              {sale?.id && (
                <a
                  href={`/pos/receipt/${sale.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden sm:inline-flex p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 transition-colors"
                  title="Open Dedicated Receipt Page"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}

              <button
                onClick={onClose}
                aria-label="Close receipt"
                className="p-2 sm:p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Modal Body / Printable Receipt Container */}
        <div className="p-3 sm:p-6 flex-1 overflow-y-auto overflow-x-auto bg-slate-50/50">
          {loading ? (
            <div className="py-16 text-center">
              <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-slate-500 font-medium">Generating receipt details...</p>
            </div>
          ) : error ? (
            <div className="py-12 text-center">
              <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto mb-2" />
              <p className="text-rose-600 font-semibold mb-1">{error}</p>
              <p className="text-xs text-slate-500 mb-4">The sale was recorded, but receipt data could not be fetched.</p>
              <div className="flex items-center justify-center space-x-3">
                <button
                  onClick={onClose}
                  className="px-4 py-1.5 text-xs bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 font-medium"
                >
                  Close
                </button>
                {saleId && (
                  <button
                    onClick={() => {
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
                    }}
                    className="px-4 py-1.5 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium flex items-center space-x-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            </div>
          ) : sale ? (
            <div
              id="printable-receipt"
              className={`invoice-print-area mx-auto bg-white text-slate-900 rounded-xl shadow-lg border border-slate-200 transition-all ${
                paperFormat === 'thermal58'
                  ? 'max-w-[58mm] p-3 text-[11px] font-mono'
                  : paperFormat === 'thermal80'
                  ? 'max-w-[80mm] p-4 text-[13px] font-mono'
                  : 'max-w-xl p-4 sm:p-8 text-xs sm:text-sm font-sans'
              }`}
            >
              {/* Receipt Header */}
              <div className="text-center border-b border-dashed border-slate-300 pb-3 mb-3">
                <h1 className="text-lg font-black uppercase tracking-tight text-slate-900">
                  {shopName}
                </h1>
                {shopLegalName && shopLegalName !== shopName && (
                  <p className="text-[11px] text-slate-600 font-sans">({shopLegalName})</p>
                )}
                {shopAddress && (
                  <p className="text-[11px] text-slate-600 mt-0.5 font-sans leading-tight">
                    {shopAddress}
                  </p>
                )}
                {shopPhone && (
                  <p className="text-[11px] text-slate-600 font-sans">
                    Tel: {shopPhone}
                  </p>
                )}
                {shopGst && (
                  <p className="text-[11px] font-bold text-slate-700 mt-0.5">
                    GSTIN: {shopGst}
                  </p>
                )}

                <div className="mt-2 pt-1 border-t border-dotted border-slate-200 flex justify-between text-[11px] text-slate-600">
                  <span>{t('pos.invoice')}</span>
                  <span className="font-bold text-slate-900 font-mono">#{sale.invoiceNumber}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>{t('invoice.date')}: {formatDate(sale.createdAt)}</span>
                  <span>
                    {t('pos.staff')}: {sale.createdByUser?.name || t('pos.cashierLabel')}
                  </span>
                </div>
                {sale.customer && (
                  <div className="flex justify-between text-[11px] text-slate-800 font-semibold pt-1 border-t border-dotted border-slate-200">
                    <span>{t('invoice.customer')}: {sale.customer.name}</span>
                    {sale.customer.phone && <span>{t('pos.mobile')}: {sale.customer.phone}</span>}
                  </div>
                )}
                {sale.status === 'CANCELLED' && (
                  <div className="mt-2 py-1 bg-red-100 text-red-800 font-sans font-bold text-xs rounded border border-red-300 uppercase">
                    *** SALE CANCELLED / बिल रद्द ***
                    {sale.cancellationReason && (
                      <div className="text-[10px] font-normal lowercase">{sale.cancellationReason}</div>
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
                  {items.map((item: any, idx: number) => {
                    const itemQty = toDisplayNumber(item.quantity);
                    const itemTaxRate = toDisplayNumber(item.taxRate);
                    const itemDisc = toDisplayNumber(item.discount);
                    const itemTax = toDisplayNumber(item.taxAmount);

                    return (
                      <div key={item.id || item._id || idx}>
                        <div className="flex justify-between items-start gap-1.5 text-xs">
                          <span className="flex-1 min-w-0 font-medium pr-1 text-slate-900 flex items-start gap-1.5">
                            {paperFormat === 'a4' && item.imageUrl && resolveMediaUrl(item.imageUrl) && (
                              <img
                                src={resolveMediaUrl(item.imageUrl) || ''}
                                alt={item.productName || 'Item'}
                                className="no-print w-7 h-7 rounded border border-slate-200 object-contain shrink-0 bg-white p-0.5"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            )}
                            <span className="min-w-0 break-words">
                              {idx + 1}. {item.productName || 'Product'}
                              {item.sku && <span className="text-[10px] text-slate-400 block font-normal">SKU: {item.sku}</span>}
                            </span>
                          </span>
                          <span className="w-12 text-center font-medium">
                            {itemQty} {(item.unit || 'PCS').toLowerCase()}
                          </span>
                          <span className="w-16 text-right text-slate-700">
                            {formatCurrency(item.unitPrice)}
                          </span>
                          <span className="w-16 text-right font-bold text-slate-900">
                            {formatCurrency(item.totalPrice)}
                          </span>
                        </div>
                        {itemDisc > 0 ? (
                          <div className="text-[10px] text-emerald-700 flex justify-between pr-1 pl-4">
                            <span>Line discount</span>
                            <span>-{formatCurrency(itemDisc)}</span>
                          </div>
                        ) : null}
                        {itemTax > 0 ? (
                          <div className="text-[10px] text-slate-500 flex justify-between pr-1 pl-4">
                            <span>Tax ({itemTaxRate}%)</span>
                            <span>+{formatCurrency(itemTax)}</span>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Financial Totals */}
              <div className="space-y-1 text-xs border-b border-dashed border-slate-300 pb-3 mb-3">
                <div className="flex justify-between text-slate-600">
                  <span>{t('pos.subtotal')}:</span>
                  <span className="font-semibold text-slate-800">{formatCurrency(sale.subtotal)}</span>
                </div>

                {sale.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>{t('pos.totalDiscount')}:</span>
                    <span>-{formatCurrency(sale.discountAmount)}</span>
                  </div>
                )}

                {sale.taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>{t('pos.gstTax')}:</span>
                    <span>+{formatCurrency(sale.taxAmount)}</span>
                  </div>
                )}

                <div className="flex justify-between text-base font-black border-t border-dotted border-slate-300 pt-2 text-slate-950">
                  <span>{t('pos.grandTotal')}:</span>
                  <span className="font-mono">{formatCurrency(sale.totalAmount)}</span>
                </div>
              </div>

              {/* Payments breakdown */}
              <div className="text-xs border-b border-dashed border-slate-300 pb-3 mb-3">
                <div className="font-bold text-[11px] uppercase text-slate-700 mb-1">
                  {t('invoice.paymentMethod')}:
                </div>
                {payments.length > 0 ? (
                  <div className="space-y-1">
                    {payments.map((p, idx) => (
                      <div key={p.id || p._id || idx} className="flex justify-between text-[11px] text-slate-800">
                        <span className="font-medium">
                          {tPaymentMethod(p.method)}
                          {p.referenceNumber && (
                            <span className="text-[10px] text-slate-500 block">Ref: {p.referenceNumber}</span>
                          )}
                        </span>
                        <span className="font-bold font-mono">{formatCurrency(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex justify-between text-[11px]">
                    <span className="font-semibold">{tPaymentMethod(sale.paymentMethod)}</span>
                    <span className="font-bold font-mono">{formatCurrency(sale.totalAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[11px] font-bold mt-1.5 pt-1.5 border-t border-dotted border-slate-300">
                  <span className="text-emerald-800">{t('pos.paid')}: {formatCurrency(sale.paidAmount || (sale.totalAmount - (sale.dueAmount || 0)))}</span>
                  {Number(sale.dueAmount || 0) > 0 && (
                    <span className="text-rose-600">{t('pos.udhaarDue')}: {formatCurrency(sale.dueAmount || 0)}</span>
                  )}
                </div>
                <div className="text-[10px] text-slate-500 font-bold mt-1">
                  {t('invoice.status')}: {tStatus(sale.paymentStatus)}
                </div>
              </div>

              {/* Footer Note */}
              <div className="text-center text-[11px] text-slate-600 space-y-0.5 pt-1">
                <p className="font-semibold text-slate-800">{t('pos.thankYou')}</p>
                <p className="text-[9px] text-slate-400 pt-1 font-mono">{t('pos.poweredBy')} • dukaanos.in</p>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center">
              <FileText className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <p className="text-slate-700 font-semibold mb-1">No receipt data</p>
              <p className="text-xs text-slate-500 mb-4">Please check your sales history for recorded invoices.</p>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl"
              >
                Close
              </button>
            </div>
          )}
        </div>

        {/* Footer buttons (Hidden in Print) */}
        <div className="no-print px-4 sm:px-6 py-3 sm:py-3.5 bg-slate-900 border-t border-slate-800 flex flex-wrap gap-2 items-center justify-between flex-shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <p className="hidden sm:block text-xs text-slate-400">
            {t('pos.tipCtrlP')}
          </p>
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <button
              onClick={handleNewSale}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors flex items-center justify-center space-x-1.5"
            >
              <span>{t('pos.newSale')}</span>
            </button>
            <button
              onClick={handlePrint}
              disabled={loading || !sale || isPrinting}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 transition-all flex items-center justify-center space-x-1.5 shadow-md shadow-emerald-900/30"
            >
              {isPrinting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{t('common.loading')}</span>
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4" />
                  <span>{t('pos.printReceipt')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>

    {data && isWhatsAppOpen && (
      <WhatsAppInvoiceModal
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        receiptData={data}
      />
    )}
    </ErrorBoundary>
  );
};
