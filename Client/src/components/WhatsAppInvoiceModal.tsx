import React, { useEffect, useState } from 'react';
import {
  X,
  MessageCircle,
  Download,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  FileText,
  Clock,
} from 'lucide-react';
import { ReceiptData } from './ReceiptModal.js';
import { apiRequest } from '../services/api.js';
import { useToast } from '../context/ToastContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { printInvoiceDocument } from '../utils/printInvoice.js';
import { toDisplayNumber, formatDateTime } from '../utils/format.js';

interface ShareLogItem {
  id: string;
  invoiceNumber: string;
  destinationPhone: string;
  method: 'CLOUD_API' | 'WA_ME_FALLBACK';
  status: string;
  providerMessageId?: string | null;
  failureReason?: string | null;
  createdAt: string;
}

interface WhatsAppInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  receiptData: ReceiptData;
}

function buildDefaultMessage(receiptData: ReceiptData, isHi: boolean): string {
  const shopName = receiptData.shop?.name || 'DukaanOS Store';
  const sale = receiptData.sale;
  const customerName = sale.customer?.name || (isHi ? 'ग्राहक' : 'Customer');
  const total = toDisplayNumber(sale.totalAmount).toFixed(2);
  const due = toDisplayNumber(sale.dueAmount || 0);
  const dateStr = formatDateTime(sale.createdAt);

  if (isHi) {
    return [
      `नमस्ते ${customerName},`,
      '',
      `${shopName} से खरीदारी करने के लिए धन्यवाद!`,
      'आपका बिल (Invoice) तैयार है।',
      '',
      `बिल नं.: ${sale.invoiceNumber}`,
      `तारीख: ${dateStr}`,
      `कुल राशि: ₹${total}`,
      ...(due > 0 ? [`बकाया राशि: ₹${due.toFixed(2)}`] : []),
      `पेमेंट स्थिति: ${sale.paymentStatus}`,
      ...(receiptData.shop?.phone ? ['', `दुकान संपर्क: ${receiptData.shop.phone}`] : []),
      '',
      'कृपया संलग्न PDF बिल देखें। धन्यवाद!',
    ].join('\n');
  }

  return [
    `Hello ${customerName},`,
    '',
    `Thank you for shopping with ${shopName}.`,
    'Your invoice is ready.',
    '',
    `Invoice No: ${sale.invoiceNumber}`,
    `Date: ${dateStr}`,
    `Total Amount: ₹${total}`,
    ...(due > 0 ? [`Balance Due: ₹${due.toFixed(2)}`] : []),
    `Payment Status: ${sale.paymentStatus}`,
    ...(receiptData.shop?.phone ? ['', `Store Contact: ${receiptData.shop.phone}`] : []),
    '',
    'Please find your invoice attached.',
    'Thank you for choosing us!',
  ].join('\n');
}

export const WhatsAppInvoiceModal: React.FC<WhatsAppInvoiceModalProps> = ({
  isOpen,
  onClose,
  receiptData,
}) => {
  const { showToast } = useToast();
  const { language } = useLanguage();
  const isHi = language === 'hi';

  const sale = receiptData.sale;
  const saleId = sale.id || sale._id || '';

  const [phone, setPhone] = useState(sale.customer?.phone || '');
  const [message, setMessage] = useState(() => buildDefaultMessage(receiptData, isHi));
  const [sending, setSending] = useState(false);
  const [cloudConfigured, setCloudConfigured] = useState<boolean | null>(null);
  const [history, setHistory] = useState<ShareLogItem[]>([]);
  const [lastResult, setLastResult] = useState<{
    status: string;
    notice: string;
    whatsappUrl?: string | null;
    providerMessageId?: string | null;
    fallback?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isOpen || !saleId) return;
    setPhone(sale.customer?.phone || '');
    setMessage(buildDefaultMessage(receiptData, isHi));
    setLastResult(null);
    apiRequest<{ configured: boolean; items: ShareLogItem[] }>(
      `/sales/${saleId}/whatsapp/history`
    )
      .then((res) => {
        setCloudConfigured(Boolean(res?.configured));
        setHistory(res?.items || []);
      })
      .catch(() => {
        setCloudConfigured(false);
        setHistory([]);
      });
  }, [isOpen, saleId, isHi]);

  if (!isOpen) return null;

  const digitsOnly = phone.replace(/\D/g, '').slice(-10);
  const isValidIndianPhone = /^[6-9]\d{9}$/.test(digitsOnly);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIndianPhone) {
      showToast(
        isHi
          ? 'कृपया सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।'
          : 'Please enter a valid 10-digit Indian WhatsApp mobile number.',
        'error'
      );
      return;
    }

    setSending(true);
    setLastResult(null);
    try {
      const idempotencyKey = `wa-${saleId}-${digitsOnly}-${Date.now()}`;
      const res = await apiRequest<any>(`/sales/${saleId}/whatsapp`, {
        method: 'POST',
        body: JSON.stringify({
          phone: digitsOnly,
          message: message.trim(),
          idempotencyKey,
        }),
      });

      setLastResult({
        status: res.status,
        notice: res.notice || '',
        whatsappUrl: res.whatsappUrl || null,
        providerMessageId: res.providerMessageId || null,
        fallback: Boolean(res.fallback),
      });

      if (res.fallback && res.whatsappUrl) {
        window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
        showToast(
          isHi
            ? 'WhatsApp खुल गया है। कृपया PDF डाउनलोड करके अटैच करें।'
            : 'WhatsApp opened. Please attach the downloaded invoice PDF manually.',
          'info'
        );
      } else {
        showToast(
          isHi
            ? 'बिल WhatsApp Business API द्वारा सबमिट हो गया!'
            : 'Invoice submitted to WhatsApp Business Cloud API!',
          'success'
        );
      }

      apiRequest<{ configured: boolean; items: ShareLogItem[] }>(
        `/sales/${saleId}/whatsapp/history`
      )
        .then((h) => setHistory(h?.items || []))
        .catch(() => {});
    } catch (err: any) {
      setLastResult({
        status: 'FAILED',
        notice: err.message || 'Could not send invoice on WhatsApp.',
      });
      showToast(err.message || 'WhatsApp send failed', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#075E54] to-[#128C7E] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm">
                {isHi ? 'WhatsApp पर बिल भेजें' : 'Send Invoice on WhatsApp'}
              </h3>
              <p className="text-[11px] text-emerald-100">
                Invoice #{sale.invoiceNumber} • ₹{toDisplayNumber(sale.totalAmount).toFixed(2)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSend} className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Truthful Cloud API Status Notice */}
          {cloudConfigured === false && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isHi
                  ? 'WhatsApp Business Cloud API कॉन्फ़िगर नहीं है। "Send on WhatsApp" दबाने पर wa.me खुलेगा — कृपया पहले Save PDF से बिल डाउनलोड करके मैन्युअल रूप से अटैच करें।'
                  : 'WhatsApp Cloud API credentials are not configured. Clicking Send opens wa.me with a prefilled message — download the PDF first and attach it manually.'}
              </span>
            </div>
          )}

          {/* Attachment Card */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  invoice-{sale.invoiceNumber}.pdf
                </p>
                <p className="text-[10px] text-slate-500">
                  {sale.customer?.name || 'Walk-in Customer'} • {sale.paymentStatus}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => printInvoiceDocument(receiptData, 'a4')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save PDF</span>
            </button>
          </div>

          {/* Customer WhatsApp Number */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {isHi ? 'ग्राहक WhatsApp मोबाइल नंबर' : 'Customer WhatsApp Number'}
            </label>
            <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20">
              <span className="px-3 py-2 text-xs font-bold text-slate-500 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="flex-1 px-3 py-2 text-sm bg-transparent outline-none"
                required
              />
            </div>
            {phone && !isValidIndianPhone && (
              <p className="text-[11px] text-rose-600 font-semibold">
                {isHi ? 'वैध 10 अंकों का भारतीय नंबर दर्ज करें।' : 'Enter a valid 10-digit Indian number (6-9...).'}
              </p>
            )}
          </div>

          {/* Editable Message */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {isHi ? 'WhatsApp संदेश (संपादित करें)' : 'Message Preview (Editable)'}
            </label>
            <textarea
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs leading-relaxed outline-none focus:border-emerald-500"
            />
          </div>

          {/* Result Status */}
          {lastResult && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                lastResult.status === 'SUBMITTED'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : lastResult.status === 'OPENED_WA_ME'
                  ? 'bg-sky-50 border-sky-200 text-sky-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {lastResult.status === 'SUBMITTED' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-bold">Status: {lastResult.status.replace(/_/g, ' ')}</p>
                <p>{lastResult.notice}</p>
                {lastResult.providerMessageId && (
                  <p className="font-mono text-[10px]">Message ID: {lastResult.providerMessageId}</p>
                )}
                {lastResult.whatsappUrl && (
                  <a
                    href={lastResult.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold underline"
                  >
                    Open WhatsApp again <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              {isHi ? 'बंद करें' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={sending || !isValidIndianPhone}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] disabled:opacity-50 text-white text-xs font-extrabold shadow-md"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
              <span>
                {sending
                  ? isHi
                    ? 'भेजा जा रहा है...'
                    : 'Sending...'
                  : cloudConfigured
                  ? isHi
                    ? 'WhatsApp पर भेजें'
                    : 'Send on WhatsApp'
                  : isHi
                  ? 'WhatsApp खोलें (wa.me)'
                  : 'Open in WhatsApp'}
              </span>
            </button>
          </div>

          {/* Share History */}
          {history.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Share History
              </p>
              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70"
                  >
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      +{h.destinationPhone} • {h.method === 'CLOUD_API' ? 'Cloud API' : 'wa.me'}
                    </span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {h.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
