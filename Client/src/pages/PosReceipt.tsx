import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Printer,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ShoppingBag,
  ExternalLink,
  Download,
  MessageCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { ReceiptData } from '../components/ReceiptModal.js';
import { WhatsAppInvoiceModal } from '../components/WhatsAppInvoiceModal.js';
import { printInvoiceDocument, InvoicePaperFormat } from '../utils/printInvoice.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Button } from '../components/ui/Button.js';
import { ErrorBoundary } from '../components/ErrorBoundary.js';
import {
  toDisplayNumber,
  formatReceiptCurrency as formatCurrency,
  formatDateTime as formatDate,
} from '../utils/format.js';

export const PosReceipt: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { language, t, tStatus, tPaymentMethod } = useLanguage();

  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paperFormat, setPaperFormat] = useState<InvoicePaperFormat>('a4');
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState<boolean>(false);

  const fetchReceipt = async () => {
    if (!id) {
      setError('Invoice ID is missing');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<ReceiptData>(`/sales/${id}/receipt`);
      setReceiptData(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load receipt');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceipt();
  }, [id]);

  const handlePrint = () => {
    if (!receiptData?.sale) return;
    setIsPrinting(true);
    try {
      printInvoiceDocument(receiptData, paperFormat, language);
    } finally {
      setTimeout(() => setIsPrinting(false), 300);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 space-y-4">
        <div className="w-12 h-12 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold text-slate-600">Loading invoice details...</p>
      </div>
    );
  }

  if (error || !receiptData?.sale) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 bg-white border border-slate-200 rounded-2xl shadow-sm text-center space-y-4">
        <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Unable to Load Receipt</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          {error || 'The requested sale invoice could not be found or you do not have permission to view it.'}
        </p>
        <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
          <Button variant="secondary" size="sm" onClick={() => fetchReceipt()} icon={<RotateCcw className="w-4 h-4" />}>
            Retry
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/pos')} icon={<ShoppingBag className="w-4 h-4" />}>
            Back to POS
          </Button>
        </div>
      </div>
    );
  }

  const { shop, sale } = receiptData;
  const items = sale.items || [];
  const payments = sale.payments || [];

  return (
    <ErrorBoundary fallbackTitle="Error rendering receipt">
      <div className="max-w-4xl mx-auto py-4 sm:py-6 px-3 sm:px-4 space-y-4 sm:space-y-6">
      {/* Fallback print styles for direct Cmd/Ctrl+P */}
      <style>{`
        @media print {
          @page {
            size: ${paperFormat === 'thermal58' ? '58mm auto' : paperFormat === 'thermal80' ? '80mm auto' : 'A4'};
            margin: ${paperFormat === 'a4' ? '12mm' : '3mm'};
          }
          body * {
            visibility: hidden;
          }
          #pos-receipt-print-area, #pos-receipt-print-area * {
            visibility: visible;
          }
          #pos-receipt-print-area {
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

      {/* Top Banner (Hidden in Print) */}
      <div className="no-print bg-emerald-50 border border-emerald-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center flex-shrink-0 shadow-md shadow-emerald-500/20">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-base sm:text-lg font-bold text-emerald-950">
                {t('pos.checkoutCompleted')}
              </h1>
              <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                {tStatus(sale.paymentStatus)}
              </span>
            </div>
            <p className="text-xs text-emerald-700 mt-0.5 font-mono">
              {t('pos.invoice')} #{sale.invoiceNumber} • {formatDate(sale.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => navigate('/pos')}
            className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-0 px-3 py-2 bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100/60 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 shadow-sm"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>{t('pos.newSale')}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsWhatsAppOpen(true)}
            className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-0 px-3 py-2 bg-[#25D366] hover:bg-[#1ebe5d] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 shadow-sm"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{t('pos.whatsapp')}</span>
          </button>
          <button
            onClick={handlePrint}
            disabled={isPrinting}
            className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-0 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 shadow-sm"
            title="Select 'Save as PDF' in the print dialog"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{t('pos.savePdf')}</span>
          </button>
          <button
            onClick={handlePrint}
            disabled={isPrinting}
            className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-0 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 shadow-md shadow-emerald-900/20 active:scale-95"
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

      {/* Format Switcher & Navigation Toolbar (Hidden in Print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 text-xs text-slate-600">
        <Link
          to="/pos"
          className="inline-flex items-center space-x-1 text-slate-500 hover:text-slate-800 transition-colors font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('pos.backToPos')}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Link
            to="/sales"
            className="inline-flex items-center space-x-1 text-indigo-600 hover:text-indigo-800 font-semibold"
          >
            <span>{t('pos.viewSalesHistory')}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <div className="flex bg-slate-200/70 p-0.5 rounded-lg border border-slate-300">
            <button
              onClick={() => setPaperFormat('thermal58')}
              className={`px-2 py-1 rounded-md font-semibold transition-all ${
                paperFormat === 'thermal58'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              58mm
            </button>
            <button
              onClick={() => setPaperFormat('thermal80')}
              className={`px-2 py-1 rounded-md font-semibold transition-all ${
                paperFormat === 'thermal80'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              80mm
            </button>
            <button
              onClick={() => setPaperFormat('a4')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                paperFormat === 'a4'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              A4 Tax Invoice
            </button>
          </div>
        </div>
      </div>

      {/* Printable Receipt Container */}
      <div className="overflow-x-auto pb-2">
      <div
        id="pos-receipt-print-area"
        className={`invoice-print-area mx-auto bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 transition-all ${
          paperFormat === 'thermal58'
            ? 'max-w-[58mm] p-3 text-[11px] font-mono'
            : paperFormat === 'thermal80'
            ? 'max-w-[80mm] p-4 text-[13px] font-mono'
            : 'max-w-2xl p-4 sm:p-8 text-xs sm:text-sm font-sans'
        }`}
      >
        {/* Receipt Header */}
        <div className="text-center border-b border-dashed border-slate-300 pb-3 mb-3">
          <h2 className="text-lg font-black uppercase tracking-tight text-slate-900">
            {shop?.name || 'DukaanOS Store'}
          </h2>
          {shop?.legalName && shop.legalName !== shop.name && (
            <p className="text-[11px] text-slate-600 font-sans">({shop.legalName})</p>
          )}
          {shop?.address && (
            <p className="text-[11px] text-slate-600 mt-0.5 font-sans leading-tight">
              {shop.address}
            </p>
          )}
          {shop?.phone && (
            <p className="text-[11px] text-slate-600 font-sans">
              Tel: {shop.phone}
            </p>
          )}
          {shop?.gstNumber && (
            <p className="text-[11px] font-bold text-slate-700 mt-0.5 font-sans">
              GSTIN: {shop.gstNumber}
            </p>
          )}

          <div className="mt-2 pt-1 border-t border-dotted border-slate-200 flex justify-between text-[11px] text-slate-600">
            <span>INVOICE / बिल</span>
            <span className="font-bold text-slate-900 font-mono">#{sale.invoiceNumber}</span>
          </div>
          <div className="flex justify-between text-[11px] text-slate-600">
            <span>DATE: {formatDate(sale.createdAt)}</span>
            <span>STAFF: {sale.createdByUser?.name || 'Cashier'}</span>
          </div>
          {sale.customer && (
            <div className="flex justify-between text-[11px] text-slate-800 font-semibold pt-1 border-t border-dotted border-slate-200">
              <span>CUSTOMER: {sale.customer.name}</span>
              {sale.customer.phone && <span>Ph: {sale.customer.phone}</span>}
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
                  <div className="flex justify-between items-start text-xs">
                    <span className="flex-1 font-medium pr-1 text-slate-900">
                      {idx + 1}. {item.productName || 'Item'}
                      {item.sku && <span className="text-[10px] text-slate-400 block font-normal">SKU: {item.sku}</span>}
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
            <span className="text-emerald-800">
              {t('pos.paid')}: {formatCurrency(sale.paidAmount || (sale.totalAmount - (sale.dueAmount || 0)))}
            </span>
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
      </div>
    </div>

    {receiptData && isWhatsAppOpen && (
      <WhatsAppInvoiceModal
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        receiptData={receiptData}
      />
    )}
    </ErrorBoundary>
  );
};
