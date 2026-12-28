import { apiRequest } from '../services/api.js';
import { resolveMediaUrl } from './imageUtils.js';

const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/v1`
  : '/api/v1';

export interface DisbursementVoucherData {
  voucherNumber: string;
  paymentId: string;
  paymentDate: string;
  method: string;
  amount: number;
  referenceNumber?: string | null;
  notes?: string | null;
  balanceBefore?: number | null;
  balanceAfter?: number | null;
  shop: {
    id: string;
    name: string;
    legalName?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    gstNumber?: string | null;
    logoUrl?: string | null;
    currency: string;
    timezone: string;
  };
  supplier: {
    id: string;
    name: string;
    contactPerson?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    gstNumber?: string | null;
    currentBalance: number;
  } | null;
  purchase: {
    id: string;
    invoiceNumber: string;
    supplierInvoiceNumber?: string | null;
    purchaseDate: string;
    totalAmount: number;
    paidAmount: number;
    dueAmount: number;
    paymentStatus: string;
    status: string;
    items: Array<{
      productName: string;
      sku?: string | null;
      unit?: string | null;
      quantity: number;
      unitCost: number;
      discount: number;
      taxRate: number;
      totalCost: number;
    }>;
  } | null;
  preparedBy: {
    id: string;
    name: string;
  } | null;
}

export function getPaymentMethodLabel(method: string, isHi = false): string {
  const map: Record<string, { en: string; hi: string }> = {
    CASH: { en: 'Cash', hi: 'नकद (Cash)' },
    UPI: { en: 'UPI / QR', hi: 'UPI / QR' },
    BANK_TRANSFER: { en: 'Bank Transfer (NEFT/RTGS/IMPS)', hi: 'बैंक ट्रांसफर (NEFT/RTGS)' },
    CHEQUE: { en: 'Cheque', hi: 'चेक (Cheque)' },
    CARD: { en: 'Card', hi: 'कार्ड (Card)' },
    OTHER: { en: 'Other', hi: 'अन्य (Other)' },
    SPLIT: { en: 'Split Payment', hi: 'विभाजित भुगतान (Split)' },
  };
  const found = map[method];
  if (!found) return method || 'Other';
  return isHi ? found.hi : found.en;
}

export function formatVoucherCurrency(amount: number, currency = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `₹${safe.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

export function formatVoucherDateTime(iso: string, timezone = 'Asia/Kolkata'): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso || '';
  try {
    return d.toLocaleString('en-IN', {
      timeZone: timezone || 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}

export function numberToIndianWordsWithPaise(input: number, currency = 'INR'): string {
  const abs = Math.abs(Number.isFinite(input) ? input : 0);
  const rounded = Math.round(abs * 100) / 100;
  const whole = Math.floor(rounded);
  const paise = Math.round((rounded - whole) * 100);

  const unitWord = currency === 'INR' ? 'Rupees' : currency;
  const subUnitWord = currency === 'INR' ? 'Paise' : 'Cents';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`;
  };
  const threeDigits = (n: number): string => {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return `${h ? `${ones[h]} Hundred${r ? ' ' : ''}` : ''}${r ? twoDigits(r) : ''}`;
  };

  const toWords = (n: number): string => {
    if (n === 0) return 'Zero';
    let remaining = n;
    const crore = Math.floor(remaining / 10000000);
    remaining %= 10000000;
    const lakh = Math.floor(remaining / 100000);
    remaining %= 100000;
    const thousand = Math.floor(remaining / 1000);
    remaining %= 1000;
    const parts: string[] = [];
    if (crore) parts.push(`${toWords(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (remaining) parts.push(threeDigits(remaining));
    return parts.join(' ');
  };

  if (whole === 0 && paise === 0) return `Zero ${unitWord} Only`;
  const parts: string[] = [];
  if (whole > 0) parts.push(`${unitWord} ${toWords(whole)}`);
  if (paise > 0) parts.push(`${parts.length ? 'and ' : ''}${twoDigits(paise)} ${subUnitWord}`);
  return `${parts.join(' ')} Only`;
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function fetchDisbursementVoucher(paymentId: string): Promise<DisbursementVoucherData> {
  return apiRequest<DisbursementVoucherData>(`/suppliers/payments/${encodeURIComponent(paymentId)}/voucher`);
}

export async function downloadDisbursementVoucherPdf(
  paymentId: string,
  voucherNumber?: string
): Promise<string> {
  const token = localStorage.getItem('dukaanos_token');
  const activeShopId = localStorage.getItem('dukaanos_active_shop_id');
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (activeShopId) headers['x-shop-id'] = activeShopId;

  const response = await fetch(
    `${API_BASE}/suppliers/payments/${encodeURIComponent(paymentId)}/voucher/pdf`,
    {
      method: 'GET',
      credentials: 'include',
      headers,
    }
  );

  if (!response.ok) {
    let errMsg = 'Failed to download Disbursement Voucher PDF';
    try {
      const json = await response.json();
      if (json?.message) errMsg = json.message;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(errMsg);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/pdf')) {
    throw new Error('Server did not return a valid PDF document.');
  }

  const blob = await response.blob();
  if (!blob || blob.size === 0) {
    throw new Error('Downloaded PDF file is empty.');
  }

  const safeVoucher = (voucherNumber || paymentId.slice(0, 8).toUpperCase()).replace(
    /[^a-zA-Z0-9_-]/g,
    '-'
  );
  const filename = `Disbursement-Voucher-${safeVoucher}.pdf`;

  const objectUrl = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => window.URL.revokeObjectURL(objectUrl), 10000);
  return filename;
}

function buildDisbursementVoucherHtml(voucher: DisbursementVoucherData): string {
  const { shop, supplier, purchase, preparedBy } = voucher;
  const currency = shop.currency || 'INR';
  const timezone = shop.timezone || 'Asia/Kolkata';
  const logoSrc = resolveMediaUrl(shop.logoUrl);

  const shopAddress = [shop.address, shop.city, shop.state, shop.pincode].filter(Boolean).join(', ');
  const supplierAddress = supplier
    ? [supplier.address, supplier.city, supplier.state, supplier.pincode].filter(Boolean).join(', ')
    : '';
  const modeLabel = getPaymentMethodLabel(voucher.method, false);
  const docTitle = `Disbursement-Voucher-${voucher.voucherNumber.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const amountWords = numberToIndianWordsWithPaise(voucher.amount, currency);

  const purchaseItemsHtml =
    purchase && purchase.items.length > 0
      ? `
      <div class="section-block" style="margin-top:16px;">
        <div class="section-title">Related Purchase Items &mdash; Bill #${escapeHtml(purchase.invoiceNumber)}</div>
        <table>
          <thead>
            <tr>
              <th style="text-align:left;">Item Description</th>
              <th style="text-align:right;width:82px;">Qty</th>
              <th style="text-align:right;width:90px;">Unit Rate</th>
              <th style="text-align:right;width:72px;">Discount</th>
              <th style="text-align:right;width:58px;">GST %</th>
              <th style="text-align:right;width:98px;">Line Total</th>
            </tr>
          </thead>
          <tbody>
            ${purchase.items
              .map(
                (it, idx) => `
              <tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
                <td>
                  <div style="font-weight:600;color:#0f172a;">${escapeHtml(it.productName)}</div>
                  ${it.sku ? `<div style="font-size:10px;color:#64748b;font-family:monospace;">SKU: ${escapeHtml(it.sku)}</div>` : ''}
                </td>
                <td style="text-align:right;white-space:nowrap;font-family:monospace;">${it.quantity}${it.unit ? ` ${escapeHtml(it.unit)}` : ''}</td>
                <td style="text-align:right;white-space:nowrap;font-family:monospace;">${escapeHtml(formatVoucherCurrency(it.unitCost, currency))}</td>
                <td style="text-align:right;white-space:nowrap;font-family:monospace;">${it.discount > 0 ? escapeHtml(formatVoucherCurrency(it.discount, currency)) : '—'}</td>
                <td style="text-align:right;white-space:nowrap;font-family:monospace;">${it.taxRate > 0 ? `${it.taxRate}%` : '—'}</td>
                <td style="text-align:right;white-space:nowrap;font-weight:700;font-family:monospace;">${escapeHtml(formatVoucherCurrency(it.totalCost, currency))}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      font-size: 12px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .voucher-sheet {
      width: 100%;
      max-width: 186mm;
      margin: 0 auto;
      background: #ffffff;
    }
    .top-bar { height: 4px; background: #047857; margin-bottom: 14px; border-radius: 2px; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 14px;
      break-inside: avoid;
    }
    .brand { display: flex; align-items: flex-start; gap: 12px; flex: 1; min-width: 0; }
    .logo {
      width: 56px;
      height: 56px;
      object-fit: contain;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 3px;
      background: #fff;
      flex-shrink: 0;
    }
    .voucher-badge {
      display: inline-block;
      background: #0f172a;
      color: #ffffff;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      padding: 5px 12px;
      border-radius: 4px;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 14px;
      break-inside: avoid;
    }
    .info-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 11px 13px;
      break-inside: avoid;
    }
    .box-label {
      font-size: 9.5px;
      font-weight: 800;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      margin-bottom: 6px;
    }
    .kv-row { font-size: 11.5px; margin-bottom: 2px; word-break: break-word; }
    .kv-key { color: #64748b; }
    .kv-val { color: #0f172a; font-weight: 600; }
    .amount-band {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      padding: 12px 14px;
      break-inside: avoid;
    }
    .section-title {
      font-size: 10px;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 6px;
    }
    table { width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; }
    thead { display: table-header-group; }
    th {
      background: #0f172a;
      color: #ffffff;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 8px 9px;
    }
    td {
      border-bottom: 1px solid #e2e8f0;
      padding: 7px 9px;
      font-size: 11px;
      vertical-align: top;
    }
    tr { page-break-inside: avoid; break-inside: avoid; }
    .summary-row {
      display: grid;
      grid-template-columns: ${voucher.notes ? '1fr 270px' : '1fr'};
      gap: 14px;
      margin-top: 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .sum-line {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      font-size: 11.5px;
      gap: 10px;
    }
    .sum-line.total {
      border-top: 1.5px solid #cbd5e1;
      margin-top: 4px;
      padding-top: 7px;
      font-weight: 800;
      font-size: 12.5px;
    }
    .sig-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 18px;
      margin-top: 32px;
      padding-top: 16px;
      border-top: 1px solid #cbd5e1;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .sig-col { text-align: center; }
    .sig-line {
      border-bottom: 1px solid #475569;
      height: 36px;
      margin: 0 12px 6px;
    }
    .footer {
      margin-top: 18px;
      padding-top: 8px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #64748b;
      break-inside: avoid;
    }
  </style>
</head>
<body>
  <div class="voucher-sheet">
    <div class="top-bar"></div>

    <div class="header">
      <div class="brand">
        ${logoSrc ? `<img class="logo" src="${escapeHtml(logoSrc)}" alt="" />` : ''}
        <div style="min-width:0;">
          <h1 style="margin:0;font-size:19px;font-weight:800;color:#0f172a;word-break:break-word;">${escapeHtml(shop.name || 'DukaanOS Store')}</h1>
          ${shop.legalName && shop.legalName !== shop.name ? `<div style="font-size:11px;color:#475569;">${escapeHtml(shop.legalName)}</div>` : ''}
          ${shopAddress ? `<div style="font-size:11px;color:#334155;margin-top:2px;">${escapeHtml(shopAddress)}</div>` : ''}
          ${shop.phone || shop.email ? `<div style="font-size:11px;color:#334155;margin-top:2px;">${shop.phone ? `Phone: <strong>${escapeHtml(shop.phone)}</strong>` : ''}${shop.phone && shop.email ? ' &nbsp;|&nbsp; ' : ''}${shop.email ? `Email: ${escapeHtml(shop.email)}` : ''}</div>` : ''}
          ${shop.gstNumber ? `<div style="font-size:11px;font-weight:700;color:#0f172a;margin-top:2px;font-family:monospace;">GSTIN: ${escapeHtml(shop.gstNumber)}</div>` : ''}
        </div>
      </div>

      <div style="text-align:right;flex-shrink:0;">
        <div class="voucher-badge">Disbursement Voucher</div>
        <div class="kv-row"><span class="kv-key">Voucher No:</span> <strong style="font-family:monospace;">${escapeHtml(voucher.voucherNumber)}</strong></div>
        <div class="kv-row"><span class="kv-key">Date:</span> <span style="font-family:monospace;">${escapeHtml(formatVoucherDateTime(voucher.paymentDate, timezone))}</span></div>
        ${purchase?.invoiceNumber ? `<div class="kv-row"><span class="kv-key">Purchase Ref:</span> <strong style="font-family:monospace;">#${escapeHtml(purchase.invoiceNumber)}</strong></div>` : ''}
        ${voucher.referenceNumber ? `<div class="kv-row"><span class="kv-key">Payment Ref:</span> <span style="font-family:monospace;">${escapeHtml(voucher.referenceNumber)}</span></div>` : ''}
      </div>
    </div>

    <div class="meta-grid">
      <div class="info-box">
        <div class="box-label">Payee / Supplier Details</div>
        <div style="font-size:13.5px;font-weight:800;color:#0f172a;margin-bottom:3px;word-break:break-word;">${escapeHtml(supplier?.name || 'Supplier')}</div>
        ${supplier?.contactPerson ? `<div class="kv-row"><span class="kv-key">Contact:</span> <span class="kv-val">${escapeHtml(supplier.contactPerson)}</span></div>` : ''}
        ${supplier?.phone ? `<div class="kv-row"><span class="kv-key">Mobile:</span> <span class="kv-val" style="font-family:monospace;">${escapeHtml(supplier.phone)}</span></div>` : ''}
        ${supplier?.email ? `<div class="kv-row"><span class="kv-key">Email:</span> <span class="kv-val">${escapeHtml(supplier.email)}</span></div>` : ''}
        ${supplierAddress ? `<div class="kv-row"><span class="kv-key">Address:</span> <span class="kv-val">${escapeHtml(supplierAddress)}</span></div>` : ''}
        ${supplier?.gstNumber ? `<div class="kv-row"><span class="kv-key">GSTIN:</span> <span class="kv-val" style="font-family:monospace;">${escapeHtml(supplier.gstNumber)}</span></div>` : ''}
      </div>

      <div class="info-box">
        <div class="box-label">Payment Details</div>
        <div class="kv-row"><span class="kv-key">Payment Mode:</span> <span class="kv-val">${escapeHtml(modeLabel)}</span></div>
        <div class="kv-row"><span class="kv-key">Payment Date:</span> <span class="kv-val" style="font-family:monospace;">${escapeHtml(formatVoucherDateTime(voucher.paymentDate, timezone))}</span></div>
        ${voucher.referenceNumber ? `<div class="kv-row"><span class="kv-key">Txn / Ref ID:</span> <span class="kv-val" style="font-family:monospace;">${escapeHtml(voucher.referenceNumber)}</span></div>` : ''}
        ${purchase ? `<div class="kv-row"><span class="kv-key">Related Purchase:</span> <span class="kv-val" style="font-family:monospace;">#${escapeHtml(purchase.invoiceNumber)}${purchase.supplierInvoiceNumber ? ` (Vendor: ${escapeHtml(purchase.supplierInvoiceNumber)})` : ''}</span></div>` : ''}
        ${voucher.notes ? `<div class="kv-row"><span class="kv-key">Purpose:</span> <span class="kv-val">${escapeHtml(voucher.notes)}</span></div>` : ''}
      </div>
    </div>

    <div class="amount-band">
      <div style="flex:1;min-width:0;">
        <div style="font-size:9.5px;font-weight:800;color:#047857;text-transform:uppercase;letter-spacing:0.06em;">Amount in Words</div>
        <div style="font-size:12.5px;font-weight:700;color:#0f172a;margin-top:2px;">${escapeHtml(amountWords)}</div>
      </div>
      <div style="text-align:right;flex-shrink:0;">
        <div style="font-size:9.5px;font-weight:800;color:#047857;text-transform:uppercase;letter-spacing:0.06em;">Amount Paid</div>
        <div style="font-size:21px;font-weight:800;color:#047857;font-family:monospace;">${escapeHtml(formatVoucherCurrency(voucher.amount, currency))}</div>
      </div>
    </div>

    ${purchaseItemsHtml}

    <div class="summary-row">
      ${
        voucher.notes
          ? `<div class="info-box">
              <div class="box-label">Remarks / Notes</div>
              <div style="font-size:11.5px;color:#334155;white-space:pre-wrap;word-break:break-word;">${escapeHtml(voucher.notes)}</div>
            </div>`
          : ''
      }
      <div class="info-box" style="${voucher.notes ? '' : 'max-width:300px;margin-left:auto;width:100%;'}">
        <div class="box-label">Amount Summary</div>
        ${purchase ? `<div class="sum-line"><span>Total Purchase Amount</span><span style="font-family:monospace;font-weight:600;">${escapeHtml(formatVoucherCurrency(purchase.totalAmount, currency))}</span></div>` : ''}
        ${voucher.balanceBefore !== null && voucher.balanceBefore !== undefined ? `<div class="sum-line"><span>Previous Outstanding</span><span style="font-family:monospace;">${escapeHtml(formatVoucherCurrency(voucher.balanceBefore, currency))}</span></div>` : ''}
        <div class="sum-line" style="color:#047857;font-weight:700;"><span>Amount Paid (This Voucher)</span><span style="font-family:monospace;">${escapeHtml(formatVoucherCurrency(voucher.amount, currency))}</span></div>
        ${voucher.balanceAfter !== null && voucher.balanceAfter !== undefined ? `<div class="sum-line total"><span>Remaining Supplier Balance</span><span style="font-family:monospace;color:${voucher.balanceAfter > 0 ? '#b45309' : '#047857'};">${escapeHtml(formatVoucherCurrency(voucher.balanceAfter, currency))}</span></div>` : ''}
      </div>
    </div>

    <div class="sig-grid">
      <div class="sig-col">
        <div class="sig-line"></div>
        <div style="font-size:11px;font-weight:700;color:#0f172a;">Prepared By</div>
        ${preparedBy?.name ? `<div style="font-size:10px;color:#64748b;">${escapeHtml(preparedBy.name)}</div>` : ''}
      </div>
      <div class="sig-col">
        <div class="sig-line"></div>
        <div style="font-size:11px;font-weight:700;color:#0f172a;">Authorized Signature</div>
        <div style="font-size:10px;color:#64748b;">For ${escapeHtml(shop.name || 'DukaanOS Store')}</div>
      </div>
      <div class="sig-col">
        <div class="sig-line"></div>
        <div style="font-size:11px;font-weight:700;color:#0f172a;">Supplier Acknowledgement</div>
        <div style="font-size:10px;color:#64748b;">${escapeHtml(supplier?.name || 'Receiver Signature')}</div>
      </div>
    </div>

    <div class="footer">
      <span>${escapeHtml(shop.name || 'DukaanOS Store')}${shop.phone ? ` &bull; ${escapeHtml(shop.phone)}` : ''}</span>
      <span>Voucher ${escapeHtml(voucher.voucherNumber)} &bull; Generated by DukaanOS</span>
    </div>
  </div>
</body>
</html>`;
}

let activeVoucherFrame: HTMLIFrameElement | null = null;

/**
 * Waits for every image inside the print iframe to finish loading (or fail),
 * bounded by a timeout so unreachable logos never block printing indefinitely.
 */
async function waitForImages(doc: Document, timeoutMs = 4000): Promise<void> {
  const imgs = Array.from(doc.images || []);
  if (imgs.length === 0) return;

  const perImage = imgs.map((img) => {
    if (img.complete) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = () => resolve();
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    });
  });

  await Promise.race([
    Promise.all(perImage),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/**
 * Prints ONLY the Disbursement Voucher in an isolated offscreen A4 iframe.
 * Never prints sidebar, navbar, modal backdrop, or unrelated dashboard content.
 */
export async function printDisbursementVoucher(
  voucher: DisbursementVoucherData
): Promise<void> {
  const html = buildDisbursementVoucherHtml(voucher);

  if (activeVoucherFrame && activeVoucherFrame.parentNode) {
    activeVoucherFrame.parentNode.removeChild(activeVoucherFrame);
    activeVoucherFrame = null;
  }

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  document.body.appendChild(iframe);
  activeVoucherFrame = iframe;

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    throw new Error('Could not initialize print preview frame.');
  }

  doc.open();
  doc.write(html);
  doc.close();

  await waitForImages(doc, 4000);
  await new Promise<void>((resolve) =>
    win.requestAnimationFrame(() => win.requestAnimationFrame(() => resolve()))
  );

  win.focus();
  win.print();
}
