import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Printer,
  Download,
  CheckCircle,
  AlertCircle,
  Loader2,
  Building2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';
import { useToast } from '../context/ToastContext.js';
import { resolveMediaUrl } from '../utils/imageUtils.js';
import {
  DisbursementVoucherData,
  fetchDisbursementVoucher,
  printDisbursementVoucher,
  downloadDisbursementVoucherPdf,
  formatVoucherCurrency,
  formatVoucherDateTime,
  numberToIndianWordsWithPaise,
  getPaymentMethodLabel,
} from '../utils/printVoucher.js';
import { Button } from './ui/index.js';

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
  paymentId?: string | null;
  data?: SupplierPaymentSlipData | null;
}

export const SupplierPaymentSlipModal: React.FC<SupplierPaymentSlipModalProps> = ({
  isOpen,
  onClose,
  paymentId,
  data,
}) => {
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const effectivePaymentId = paymentId || data?.paymentId || null;

  const [voucher, setVoucher] = useState<DisbursementVoucherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);

  const printGuardRef = useRef(false);
  const pdfGuardRef = useRef(false);

  useEffect(() => {
    if (!isOpen || !effectivePaymentId) {
      setVoucher(null);
      setError(null);
      setLogoBroken(false);
      return;
    }

    let cancelled = false;
    const loadVoucher = async () => {
      try {
        setLoading(true);
        setError(null);
        setLogoBroken(false);
        const fetched = await fetchDisbursementVoucher(effectivePaymentId);
        if (!cancelled) {
          setVoucher(fetched);
        }
      } catch (err: any) {
        if (!cancelled) {
          setVoucher(null);
          setError(
            err?.message ||
              (isHi
                ? 'वाउचर डेटाबेस से लोड नहीं हो सका।'
                : 'Failed to load disbursement voucher from database.')
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadVoucher();
    return () => {
      cancelled = true;
    };
  }, [isOpen, effectivePaymentId, isHi]);

  if (!isOpen) return null;

  const handlePrint = async () => {
    if (!voucher || printGuardRef.current || printing) return;
    printGuardRef.current = true;
    setPrinting(true);
    try {
      await printDisbursementVoucher(voucher);
    } catch (err: any) {
      showToast(
        err?.message ||
          (isHi ? 'प्रिंट प्रीव्यू नहीं खुल सका।' : 'Could not open voucher print preview.'),
        'error'
      );
    } finally {
      printGuardRef.current = false;
      setPrinting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!voucher || pdfGuardRef.current || downloading) return;
    pdfGuardRef.current = true;
    setDownloading(true);
    try {
      const filename = await downloadDisbursementVoucherPdf(
        voucher.paymentId,
        voucher.voucherNumber
      );
      showToast(
        isHi ? `PDF डाउनलोड हो गया: ${filename}` : `Downloaded ${filename}`,
        'success'
      );
    } catch (err: any) {
      showToast(
        err?.message || (isHi ? 'PDF डाउनलोड विफल रहा।' : 'Failed to download voucher PDF.'),
        'error'
      );
    } finally {
      pdfGuardRef.current = false;
      setDownloading(false);
    }
  };

  const currency = voucher?.shop.currency || 'INR';
  const timezone = voucher?.shop.timezone || 'Asia/Kolkata';
  const resolvedLogo = !logoBroken && voucher?.shop.logoUrl ? resolveMediaUrl(voucher.shop.logoUrl) : null;
  const shopAddress = voucher
    ? [voucher.shop.address, voucher.shop.city, voucher.shop.state, voucher.shop.pincode]
        .filter(Boolean)
        .join(', ')
    : '';
  const supplierAddress = voucher?.supplier
    ? [
        voucher.supplier.address,
        voucher.supplier.city,
        voucher.supplier.state,
        voucher.supplier.pincode,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 bg-slate-900/55 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50 flex-shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <CheckCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-slate-900 truncate">
                {isHi ? 'डिसबर्समेंट वाउचर (Disbursement Voucher)' : 'Disbursement Voucher'}
              </h3>
              {voucher && (
                <p className="text-[11px] text-slate-500 font-mono truncate">
                  {voucher.voucherNumber}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 transition-colors"
            aria-label="Close voucher"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Voucher Body */}
        <div className="flex-1 overflow-y-auto bg-slate-100/80 p-3 sm:p-6">
          {loading ? (
            <div className="bg-white rounded-xl border border-slate-200 py-20 text-center space-y-2">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
              <p className="text-xs text-slate-500">
                {isHi ? 'वाउचर लोड हो रहा है...' : 'Loading saved voucher from database...'}
              </p>
            </div>
          ) : error ? (
            <div className="bg-white rounded-xl border border-rose-200 p-8 text-center space-y-3">
              <AlertCircle className="w-9 h-9 text-rose-500 mx-auto" />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {isHi ? 'वाउचर उपलब्ध नहीं है' : 'Unable to Load Voucher'}
                </p>
                <p className="text-xs text-rose-600 mt-1">{error}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={onClose}>
                {isHi ? 'बंद करें' : 'Close'}
              </Button>
            </div>
          ) : voucher ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-7 space-y-5 text-xs text-slate-900">
              {/* Top Emerald Accent */}
              <div className="h-1 w-full bg-emerald-700 rounded-full" />

              {/* Business & Voucher Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
                <div className="flex items-start gap-3 min-w-0">
                  {resolvedLogo ? (
                    <img
                      src={resolvedLogo}
                      alt={voucher.shop.name}
                      onError={() => setLogoBroken(true)}
                      className="w-14 h-14 object-contain border border-slate-200 rounded-xl p-1 bg-white flex-shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 flex-shrink-0">
                      <Building2 className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 break-words leading-tight">
                      {voucher.shop.name}
                    </h1>
                    {voucher.shop.legalName && voucher.shop.legalName !== voucher.shop.name && (
                      <p className="text-[11px] text-slate-500">{voucher.shop.legalName}</p>
                    )}
                    {shopAddress && (
                      <p className="text-[11px] text-slate-600 mt-0.5">{shopAddress}</p>
                    )}
                    {(voucher.shop.phone || voucher.shop.email) && (
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {voucher.shop.phone ? `Phone: ${voucher.shop.phone}` : ''}
                        {voucher.shop.phone && voucher.shop.email ? ' • ' : ''}
                        {voucher.shop.email ? `Email: ${voucher.shop.email}` : ''}
                      </p>
                    )}
                    {voucher.shop.gstNumber && (
                      <p className="text-[11px] font-mono font-bold text-slate-800 mt-0.5">
                        GSTIN: {voucher.shop.gstNumber}
                      </p>
                    )}
                  </div>
                </div>

                <div className="sm:text-right flex-shrink-0 space-y-1">
                  <div className="inline-block bg-slate-900 text-white px-3 py-1 rounded text-[11px] font-extrabold tracking-widest uppercase">
                    Disbursement Voucher
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {isHi ? 'वाउचर नं.: ' : 'Voucher No: '}
                    <strong className="font-mono text-slate-900">{voucher.voucherNumber}</strong>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {isHi ? 'दिनांक: ' : 'Date: '}
                    <span className="font-mono text-slate-900">
                      {formatVoucherDateTime(voucher.paymentDate, timezone)}
                    </span>
                  </div>
                  {voucher.purchase?.invoiceNumber && (
                    <div className="text-[11px] text-slate-600">
                      {isHi ? 'खरीद बिल: ' : 'Purchase Ref: '}
                      <strong className="font-mono text-slate-900">
                        #{voucher.purchase.invoiceNumber}
                      </strong>
                    </div>
                  )}
                  {voucher.referenceNumber && (
                    <div className="text-[11px] text-slate-600">
                      {isHi ? 'पेमेंट रेफ: ' : 'Payment Ref: '}
                      <span className="font-mono text-slate-900">{voucher.referenceNumber}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Payee & Payment Boxes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    {isHi ? 'भुगतान प्राप्तकर्ता / सप्लायर विवरण' : 'Payee / Supplier Details'}
                  </div>
                  <p className="font-bold text-sm text-slate-900 break-words">
                    {voucher.supplier?.name || 'Supplier'}
                  </p>
                  {voucher.supplier?.contactPerson && (
                    <p className="text-[11px] text-slate-600">
                      {isHi ? 'संपर्क: ' : 'Contact: '}
                      <span className="font-medium text-slate-800">{voucher.supplier.contactPerson}</span>
                    </p>
                  )}
                  {voucher.supplier?.phone && (
                    <p className="text-[11px] text-slate-600 font-mono">
                      {isHi ? 'मोबाइल: ' : 'Mobile: '}
                      {voucher.supplier.phone}
                    </p>
                  )}
                  {voucher.supplier?.email && (
                    <p className="text-[11px] text-slate-600">{voucher.supplier.email}</p>
                  )}
                  {supplierAddress && (
                    <p className="text-[11px] text-slate-600">{supplierAddress}</p>
                  )}
                  {voucher.supplier?.gstNumber && (
                    <p className="text-[11px] font-mono font-semibold text-slate-800">
                      GSTIN: {voucher.supplier.gstNumber}
                    </p>
                  )}
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    {isHi ? 'भुगतान विवरण' : 'Payment Details'}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {isHi ? 'भुगतान माध्यम: ' : 'Payment Mode: '}
                    <span className="font-bold text-slate-900">
                      {getPaymentMethodLabel(voucher.method, isHi)}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {isHi ? 'भुगतान दिनांक: ' : 'Payment Date: '}
                    <span className="font-mono text-slate-800">
                      {formatVoucherDateTime(voucher.paymentDate, timezone)}
                    </span>
                  </p>
                  {voucher.referenceNumber && (
                    <p className="text-[11px] text-slate-600">
                      {isHi ? 'ट्रांज़ैक्शन / UTR: ' : 'Txn / Ref ID: '}
                      <span className="font-mono font-semibold text-slate-900">
                        {voucher.referenceNumber}
                      </span>
                    </p>
                  )}
                  {voucher.purchase && (
                    <p className="text-[11px] text-slate-600">
                      {isHi ? 'संबंधित बिल: ' : 'Applied Purchase: '}
                      <span className="font-mono font-semibold text-slate-900">
                        #{voucher.purchase.invoiceNumber}
                      </span>
                      {voucher.purchase.supplierInvoiceNumber && (
                        <span className="text-slate-500">
                          {' '}
                          (Vendor: {voucher.purchase.supplierInvoiceNumber})
                        </span>
                      )}
                    </p>
                  )}
                  {voucher.notes && (
                    <p className="text-[11px] text-slate-600">
                      {isHi ? 'उद्देश्य: ' : 'Purpose: '}
                      <span className="text-slate-800 break-words">{voucher.notes}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Amount Paid Highlight Band */}
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 block">
                    {isHi ? 'शब्दों में रकम (Amount in Words)' : 'Amount in Words'}
                  </span>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 break-words">
                    {numberToIndianWordsWithPaise(voucher.amount, currency)}
                  </p>
                </div>
                <div className="sm:text-right flex-shrink-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 block">
                    {isHi ? 'भुगतान की गई रकम' : 'Amount Paid'}
                  </span>
                  <p className="text-xl sm:text-2xl font-mono font-extrabold text-emerald-700">
                    {formatVoucherCurrency(voucher.amount, currency)}
                  </p>
                </div>
              </div>

              {/* Related Purchase Items Table */}
              {voucher.purchase && voucher.purchase.items.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800">
                    {isHi
                      ? `संबंधित खरीद आइटम — बिल #${voucher.purchase.invoiceNumber}`
                      : `Related Purchase Items — Bill #${voucher.purchase.invoiceNumber}`}
                  </h4>
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-900 text-white uppercase text-[10px]">
                        <tr>
                          <th className="py-2 px-3">Item Description</th>
                          <th className="py-2 px-3 text-right">Qty</th>
                          <th className="py-2 px-3 text-right">Rate</th>
                          <th className="py-2 px-3 text-right">Disc</th>
                          <th className="py-2 px-3 text-right">GST %</th>
                          <th className="py-2 px-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {voucher.purchase.items.map((it, idx) => (
                          <tr key={`${it.productName}-${idx}`} className={idx % 2 === 1 ? 'bg-slate-50/60' : ''}>
                            <td className="py-2 px-3 font-sans">
                              <span className="font-semibold text-slate-900 block">{it.productName}</span>
                              {it.sku && (
                                <span className="text-[10px] font-mono text-slate-400">SKU: {it.sku}</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              {it.quantity}
                              {it.unit ? ` ${it.unit}` : ''}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              {formatVoucherCurrency(it.unitCost, currency)}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap text-slate-500">
                              {it.discount > 0 ? formatVoucherCurrency(it.discount, currency) : '—'}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap text-slate-500">
                              {it.taxRate > 0 ? `${it.taxRate}%` : '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-bold whitespace-nowrap">
                              {formatVoucherCurrency(it.totalCost, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Remarks + Amount Summary */}
              <div className={`grid grid-cols-1 ${voucher.notes ? 'sm:grid-cols-2' : ''} gap-3`}>
                {voucher.notes && (
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                      {isHi ? 'टिप्पणी / विवरण' : 'Remarks / Notes'}
                    </span>
                    <p className="text-[11px] text-slate-700 whitespace-pre-wrap break-words">
                      {voucher.notes}
                    </p>
                  </div>
                )}

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-[11px]">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                    {isHi ? 'राशि सारांश' : 'Amount Summary'}
                  </span>
                  {voucher.purchase && (
                    <div className="flex justify-between gap-2 text-slate-600">
                      <span>{isHi ? 'कुल खरीद राशि:' : 'Total Purchase Amount:'}</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {formatVoucherCurrency(voucher.purchase.totalAmount, currency)}
                      </span>
                    </div>
                  )}
                  {voucher.balanceBefore !== null && voucher.balanceBefore !== undefined && (
                    <div className="flex justify-between gap-2 text-slate-600">
                      <span>{isHi ? 'पिछला बकाया:' : 'Previous Outstanding:'}</span>
                      <span className="font-mono">
                        {formatVoucherCurrency(voucher.balanceBefore, currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 font-bold text-emerald-700">
                    <span>{isHi ? 'इस वाउचर से भुगतान:' : 'Amount Paid (This Voucher):'}</span>
                    <span className="font-mono">
                      {formatVoucherCurrency(voucher.amount, currency)}
                    </span>
                  </div>
                  {voucher.balanceAfter !== null && voucher.balanceAfter !== undefined && (
                    <div className="flex justify-between gap-2 font-bold text-xs border-t border-slate-200 pt-1.5 mt-1">
                      <span className="text-slate-900">
                        {isHi ? 'शेष सप्लायर बैलेंस:' : 'Remaining Supplier Balance:'}
                      </span>
                      <span
                        className={`font-mono ${
                          voucher.balanceAfter > 0 ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatVoucherCurrency(voucher.balanceAfter, currency)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t border-slate-200 text-center">
                <div>
                  <div className="h-9 border-b border-slate-400 mx-4 mb-1.5" />
                  <p className="text-[11px] font-bold text-slate-800">
                    {isHi ? 'तैयारकर्ता' : 'Prepared By'}
                  </p>
                  {voucher.preparedBy?.name && (
                    <p className="text-[10px] text-slate-500">{voucher.preparedBy.name}</p>
                  )}
                </div>
                <div>
                  <div className="h-9 border-b border-slate-400 mx-4 mb-1.5" />
                  <p className="text-[11px] font-bold text-slate-800">
                    {isHi ? 'अधिकृत हस्ताक्षर' : 'Authorized Signature'}
                  </p>
                  <p className="text-[10px] text-slate-500">For {voucher.shop.name}</p>
                </div>
                <div>
                  <div className="h-9 border-b border-slate-400 mx-4 mb-1.5" />
                  <p className="text-[11px] font-bold text-slate-800">
                    {isHi ? 'सप्लायर पावती हस्ताक्षर' : 'Supplier Acknowledgement'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {voucher.supplier?.name || 'Receiver Signature'}
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-dashed border-slate-200 flex flex-col sm:flex-row justify-between gap-1 text-[10px] text-slate-400">
                <span>
                  {voucher.shop.name}
                  {voucher.shop.phone ? ` • ${voucher.shop.phone}` : ''}
                </span>
                <span>Voucher {voucher.voucherNumber} • Generated by DukaanOS</span>
              </div>
            </div>
          ) : null}
        </div>

        {/* Action Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          <Button variant="secondary" size="sm" onClick={onClose}>
            {isHi ? 'बंद करें' : 'Close'}
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!voucher || loading || downloading}
              isLoading={downloading}
              onClick={handleDownloadPdf}
            >
              <Download className="w-4 h-4 mr-1.5" />
              <span>{isHi ? 'PDF डाउनलोड करें' : 'Download PDF'}</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              disabled={!voucher || loading || printing}
              isLoading={printing}
              onClick={handlePrint}
            >
              <Printer className="w-4 h-4 mr-1.5" />
              <span>{isHi ? 'वाउचर प्रिंट करें' : 'Print Voucher'}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
