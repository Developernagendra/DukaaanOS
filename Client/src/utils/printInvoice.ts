import { resolveMediaUrl } from './imageUtils.js';
import { ReceiptData } from '../components/ReceiptModal.js';
import { toDisplayNumber, formatDateTime } from './format.js';

export type InvoicePaperFormat = 'a4' | 'thermal80' | 'thermal58';

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function numberToIndianWords(input: number): string {
  const num = Math.round(Math.abs(input));
  if (!Number.isFinite(num) || num === 0) return 'Zero Rupees Only';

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

  let remaining = num;
  const crore = Math.floor(remaining / 10000000);
  remaining %= 10000000;
  const lakh = Math.floor(remaining / 100000);
  remaining %= 100000;
  const thousand = Math.floor(remaining / 1000);
  remaining %= 1000;
  const rest = remaining;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  return `Rupees ${parts.join(' ')} Only`;
}

function buildInvoiceHtml(
  data: ReceiptData,
  format: InvoicePaperFormat = 'a4',
  lang: 'en' | 'hi' = 'en'
): string {
  const isHi = lang === 'hi';
  const L = {
    invoice: isHi ? 'बिल / इनवॉइस' : 'Invoice',
    invoiceUpper: isHi ? 'इनवॉइस / बिल' : 'INVOICE',
    taxInvoiceUpper: isHi ? 'टैक्स इनवॉइस' : 'TAX INVOICE',
    date: isHi ? 'तारीख' : 'Date',
    customer: isHi ? 'ग्राहक' : 'Customer',
    walkIn: isHi ? 'वॉक-इन ग्राहक' : 'Walk-in Customer',
    mobile: isHi ? 'मोबाइल' : 'Mobile',
    phone: isHi ? 'फ़ोन' : 'Phone',
    email: isHi ? 'ईमेल' : 'Email',
    billedTo: isHi ? 'बिल प्राप्तकर्ता' : 'Billed To',
    paymentDetails: isHi ? 'भुगतान विवरण' : 'Payment Details',
    cashier: isHi ? 'कैशियर' : 'Cashier',
    item: isHi ? 'उत्पाद' : 'Item',
    product: isHi ? 'उत्पाद' : 'Product',
    sku: 'SKU',
    qty: isHi ? 'मात्रा' : 'Qty',
    price: isHi ? 'मूल्य' : 'Price',
    discount: isHi ? 'छूट' : 'Discount',
    tax: isHi ? 'टैक्स' : 'Tax',
    taxGst: isHi ? 'टैक्स / GST' : 'Tax / GST',
    total: isHi ? 'कुल' : 'Total',
    subtotal: isHi ? 'सामान मूल्य' : 'Subtotal',
    taxableAmount: isHi ? 'कर योग्य राशि' : 'Taxable Amount',
    totalGst: isHi ? 'कुल GST' : 'Total GST',
    grandTotal: isHi ? 'कुल देय राशि' : 'Grand Total',
    grandTotalUpper: isHi ? 'कुल देय राशि' : 'GRAND TOTAL',
    paid: isHi ? 'भुगतान' : 'Paid',
    amountPaid: isHi ? 'भुगतान राशि' : 'Amount Paid',
    balanceDue: isHi ? 'बकाया राशि' : 'Balance Due',
    status: isHi ? 'स्थिति' : 'Status',
    payments: isHi ? 'भुगतान' : 'Payments',
    paymentTransactions: isHi ? 'भुगतान लेनदेन' : 'Payment Transactions',
    amountInWords: isHi ? 'शब्दों में राशि' : 'Amount in Words',
    notes: isHi ? 'टिप्पणी' : 'Notes',
    cancellationReason: isHi ? 'रद्द करने का कारण' : 'Cancellation Reason',
    cancelled: isHi ? 'रद्द (CANCELLED)' : 'CANCELLED',
    terms: isHi ? 'नियम एवं शर्तें' : 'Terms & Conditions',
    term1: isHi ? '1. बेचा गया सामान दुकान की नीति के अनुसार ही बदला जाएगा।' : '1. Goods once sold will be exchanged as per store policy.',
    term2: isHi ? '2. किसी भी वारंटी या वापसी दावे के लिए यह बिल दिखाएं।' : '2. Please present this invoice for any warranty or return claim.',
    thankYou: isHi ? 'आपकी खरीदारी के लिए धन्यवाद! फिर पधारें!' : 'Thank you for shopping with us!',
    thankYouBiz: isHi ? 'आपके व्यापार के लिए धन्यवाद!' : 'Thank you for your business!',
    signatory: isHi ? 'अधिकृत हस्ताक्षर' : 'Authorized Signatory',
    poweredBy: isHi ? 'DukaanOS द्वारा संचालित' : 'Powered by DukaanOS',
    forShop: isHi ? `${shopOrDefault()} के लिए` : `For ${shopOrDefault()}`,
  };
  function shopOrDefault() {
    return data.shop?.name || 'DukaanOS Store';
  }
  const shop = data.shop || {};
  const sale = data.sale;
  const items = sale.items || [];
  const payments = sale.payments || [];

  const isThermal = format === 'thermal80' || format === 'thermal58';
  const paperWidth = format === 'thermal58' ? '54mm' : format === 'thermal80' ? '76mm' : '100%';
  const pageRule =
    format === 'thermal58'
      ? '@page { size: 58mm auto; margin: 2mm; }'
      : format === 'thermal80'
      ? '@page { size: 80mm auto; margin: 3mm; }'
      : '@page { size: A4; margin: 12mm; }';

  const logoSrc = resolveMediaUrl((shop as any).logoUrl);
  const fullAddress = [
    shop.address,
    (shop as any).city,
    (shop as any).state,
    (shop as any).pincode,
  ]
    .filter(Boolean)
    .join(', ');

  const subtotal = toDisplayNumber(sale.subtotal);
  const discountAmount = toDisplayNumber(sale.discountAmount);
  const taxAmount = toDisplayNumber(sale.taxAmount);
  const totalAmount = toDisplayNumber(sale.totalAmount);
  const paidAmount =
    sale.paidAmount !== undefined
      ? toDisplayNumber(sale.paidAmount)
      : payments.reduce((acc, p) => acc + toDisplayNumber(p.amount), 0);
  const dueAmount =
    sale.dueAmount !== undefined ? toDisplayNumber(sale.dueAmount) : Math.max(0, totalAmount - paidAmount);
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const halfTax = taxAmount / 2;
  const docTitle = `invoice-${String(sale.invoiceNumber || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '-')}`;

  const itemRows = items
    .map((it) => {
      const qty = toDisplayNumber(it.quantity);
      const price = toDisplayNumber(it.unitPrice);
      const disc = toDisplayNumber(it.discount);
      const tax = toDisplayNumber(it.taxAmount);
      const lineTotal = toDisplayNumber(it.totalPrice);
      if (isThermal) {
        return `
          <tr>
            <td style="padding:3px 0;text-align:left;vertical-align:top;">
              <div style="font-weight:700;">${escapeHtml(it.productName)}</div>
              <div style="font-size:10px;color:#333;">${qty}${it.unit ? ` ${escapeHtml(it.unit)}` : ''} × ${formatInr(price)}${disc > 0 ? ` (-${formatInr(disc)})` : ''}</div>
            </td>
            <td style="padding:3px 0;text-align:right;vertical-align:top;font-weight:700;white-space:nowrap;">${formatInr(lineTotal)}</td>
          </tr>`;
      }
      return `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:600;">${escapeHtml(it.productName)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#475569;">${escapeHtml(it.sku || '—')}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap;">${qty}${it.unit ? ` ${escapeHtml(it.unit)}` : ''}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap;">${formatInr(price)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap;">${disc > 0 ? formatInr(disc) : '—'}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap;">${tax > 0 ? formatInr(tax) : '—'}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;white-space:nowrap;">${formatInr(lineTotal)}</td>
        </tr>`;
    })
    .join('');

  const paymentsHtml = payments.length
    ? payments
        .map(
          (p) =>
            `<div style="display:flex;justify-content:space-between;font-size:${isThermal ? '10px' : '12px'};padding:2px 0;">
              <span>${escapeHtml(p.method)}${p.referenceNumber ? ` (${escapeHtml(p.referenceNumber)})` : ''}</span>
              <span>${formatInr(toDisplayNumber(p.amount))}</span>
            </div>`
        )
        .join('')
    : '';

  return `<!DOCTYPE html>
<html lang="${isHi ? 'hi' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docTitle)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    ${pageRule}
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: ${isThermal ? "'Noto Sans Devanagari', 'Courier New', Courier, monospace" : "'Noto Sans Devanagari', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .invoice-print-area {
      width: ${paperWidth};
      max-width: ${isThermal ? paperWidth : '190mm'};
      margin: 0 auto;
      padding: ${isThermal ? '2mm' : '0'};
      font-size: ${format === 'thermal58' ? '10px' : format === 'thermal80' ? '11.5px' : '12.5px'};
      line-height: 1.4;
    }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    .totals-box { page-break-inside: avoid; break-inside: avoid; }
    .cancelled-stamp {
      display: inline-block;
      margin-top: 4px;
      padding: 2px 8px;
      border: 1.5px solid #dc2626;
      color: #dc2626;
      font-weight: 800;
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
  </style>
</head>
<body>
  <div class="invoice-print-area">
    ${
      isThermal
        ? `
      <div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:6px;margin-bottom:6px;">
        ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="" style="max-height:36px;max-width:120px;object-fit:contain;margin:0 auto 4px;display:block;" />` : ''}
        <div style="font-size:14px;font-weight:800;text-transform:uppercase;">${escapeHtml(shop.name || 'DukaanOS Store')}</div>
        ${shop.legalName && shop.legalName !== shop.name ? `<div>(${escapeHtml(shop.legalName)})</div>` : ''}
        ${fullAddress ? `<div style="font-size:10px;">${escapeHtml(fullAddress)}</div>` : ''}
        ${shop.phone ? `<div>Ph: ${escapeHtml(shop.phone)}</div>` : ''}
        ${shop.email ? `<div style="font-size:10px;">${escapeHtml(shop.email)}</div>` : ''}
        ${shop.gstNumber ? `<div style="font-weight:700;">GSTIN: ${escapeHtml(shop.gstNumber)}</div>` : ''}
        ${sale.status === 'CANCELLED' ? `<div class="cancelled-stamp">${escapeHtml(L.cancelled)}</div>` : ''}
      </div>

      <div style="border-bottom:1px dashed #000;padding-bottom:6px;margin-bottom:6px;font-size:10.5px;">
        <div style="display:flex;justify-content:space-between;"><span>${escapeHtml(L.invoice)}:</span><strong>#${escapeHtml(sale.invoiceNumber)}</strong></div>
        <div style="display:flex;justify-content:space-between;"><span>${escapeHtml(L.date)}:</span><span>${escapeHtml(formatDateTime(sale.createdAt))}</span></div>
        ${sale.customer?.name ? `<div style="display:flex;justify-content:space-between;"><span>${escapeHtml(L.customer)}:</span><span>${escapeHtml(sale.customer.name)}</span></div>` : ''}
        ${sale.customer?.phone ? `<div style="display:flex;justify-content:space-between;"><span>${escapeHtml(L.mobile)}:</span><span>${escapeHtml(sale.customer.phone)}</span></div>` : ''}
      </div>

      <table style="border-bottom:1px dashed #000;margin-bottom:6px;">
        <thead>
          <tr style="border-bottom:1px dashed #000;">
            <th style="text-align:left;padding:3px 0;">${escapeHtml(L.item)}</th>
            <th style="text-align:right;padding:3px 0;">${escapeHtml(L.total)}</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>

      <div class="totals-box" style="border-bottom:1px dashed #000;padding-bottom:6px;margin-bottom:6px;">
        <div style="display:flex;justify-content:space-between;"><span>${escapeHtml(L.subtotal)}</span><span>${formatInr(subtotal)}</span></div>
        ${discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;"><span>${escapeHtml(L.discount)}</span><span>-${formatInr(discountAmount)}</span></div>` : ''}
        ${taxAmount > 0 ? `<div style="display:flex;justify-content:space-between;"><span>${escapeHtml(L.taxGst)}</span><span>${formatInr(taxAmount)}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;border-top:1px solid #000;margin-top:4px;padding-top:4px;">
          <span>${escapeHtml(L.grandTotalUpper)}</span><span>${formatInr(totalAmount)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:2px;"><span>${escapeHtml(L.paid)} (${escapeHtml(sale.paymentMethod)})</span><span>${formatInr(paidAmount)}</span></div>
        ${dueAmount > 0 ? `<div style="display:flex;justify-content:space-between;font-weight:800;"><span>${escapeHtml(L.balanceDue)}</span><span>${formatInr(dueAmount)}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between;"><span>${escapeHtml(L.status)}</span><strong>${escapeHtml(sale.paymentStatus)}</strong></div>
      </div>

      ${paymentsHtml ? `<div style="border-bottom:1px dashed #000;padding-bottom:5px;margin-bottom:6px;"><div style="font-weight:700;font-size:10px;margin-bottom:2px;">${escapeHtml(L.payments)}</div>${paymentsHtml}</div>` : ''}

      <div style="text-align:center;font-size:10px;margin-top:6px;">
        <div style="font-weight:700;">${escapeHtml(L.thankYou)}</div>
        <div>${escapeHtml(L.poweredBy)}</div>
      </div>`
        : `
      <!-- A4 Professional Business / Tax Invoice -->
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:16px;gap:16px;">
        <div style="display:flex;align-items:flex-start;gap:12px;">
          ${logoSrc ? `<img src="${escapeHtml(logoSrc)}" alt="" style="width:56px;height:56px;object-fit:contain;border:1px solid #e2e8f0;border-radius:8px;padding:3px;" />` : ''}
          <div>
            <h1 style="margin:0;font-size:22px;font-weight:800;color:#0f172a;">${escapeHtml(shop.name || 'DukaanOS Store')}</h1>
            ${shop.legalName && shop.legalName !== shop.name ? `<div style="font-size:12px;color:#475569;">${escapeHtml(shop.legalName)}</div>` : ''}
            ${fullAddress ? `<div style="font-size:11.5px;color:#334155;margin-top:3px;max-width:340px;">${escapeHtml(fullAddress)}</div>` : ''}
            <div style="font-size:11.5px;color:#334155;margin-top:3px;">
              ${shop.phone ? `${escapeHtml(L.phone)}: <strong>${escapeHtml(shop.phone)}</strong>` : ''}
              ${shop.email ? ` &nbsp;|&nbsp; ${escapeHtml(L.email)}: ${escapeHtml(shop.email)}` : ''}
            </div>
            ${shop.gstNumber ? `<div style="font-size:12px;color:#0f172a;margin-top:3px;font-weight:700;">GSTIN: ${escapeHtml(shop.gstNumber)}</div>` : ''}
          </div>
        </div>

        <div style="text-align:right;">
          <div style="font-size:18px;font-weight:800;letter-spacing:0.04em;color:#0f172a;text-transform:uppercase;">${taxAmount > 0 && shop.gstNumber ? escapeHtml(L.taxInvoiceUpper) : escapeHtml(L.invoiceUpper)}</div>
          <div style="font-size:13px;font-weight:700;margin-top:4px;">#${escapeHtml(sale.invoiceNumber)}</div>
          <div style="font-size:11.5px;color:#475569;margin-top:2px;">${escapeHtml(L.date)}: ${escapeHtml(formatDateTime(sale.createdAt))}</div>
          ${sale.status === 'CANCELLED' ? `<div class="cancelled-stamp">${escapeHtml(L.cancelled)}</div>` : ''}
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;gap:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;margin-bottom:16px;">
        <div>
          <div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(L.billedTo)}</div>
          <div style="font-size:13px;font-weight:700;margin-top:3px;">${escapeHtml(sale.customer?.name || L.walkIn)}</div>
          ${sale.customer?.phone ? `<div style="font-size:11.5px;color:#475569;">${escapeHtml(L.mobile)}: ${escapeHtml(sale.customer.phone)}</div>` : ''}
        </div>
        <div style="text-align:right;">
          <div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(L.paymentDetails)}</div>
          <div style="font-size:12px;font-weight:700;margin-top:3px;">${escapeHtml(sale.paymentMethod)} • ${escapeHtml(sale.paymentStatus)}</div>
          ${sale.createdByUser?.name ? `<div style="font-size:11px;color:#475569;">${escapeHtml(L.cashier)}: ${escapeHtml(sale.createdByUser.name)}</div>` : ''}
        </div>
      </div>

      <table style="border:1px solid #cbd5e1;margin-bottom:16px;">
        <thead>
          <tr style="background:#0f172a;color:#ffffff;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;">
            <th style="padding:9px 10px;text-align:left;">${escapeHtml(L.product)}</th>
            <th style="padding:9px 10px;text-align:left;">${escapeHtml(L.sku)}</th>
            <th style="padding:9px 10px;text-align:right;">${escapeHtml(L.qty)}</th>
            <th style="padding:9px 10px;text-align:right;">${escapeHtml(L.price)}</th>
            <th style="padding:9px 10px;text-align:right;">${escapeHtml(L.discount)}</th>
            <th style="padding:9px 10px;text-align:right;">${escapeHtml(L.tax)}</th>
            <th style="padding:9px 10px;text-align:right;">${escapeHtml(L.total)}</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      <div class="totals-box" style="display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:18px;">
        <div style="flex:1;">
          <div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;">${escapeHtml(L.amountInWords)}</div>
          <div style="font-size:12px;font-weight:700;color:#0f172a;margin-top:3px;">${escapeHtml(numberToIndianWords(totalAmount))}</div>
          ${sale.notes ? `<div style="font-size:11px;color:#475569;margin-top:8px;"><strong>${escapeHtml(L.notes)}:</strong> ${escapeHtml(sale.notes)}</div>` : ''}
          ${sale.cancellationReason ? `<div style="font-size:11px;color:#dc2626;margin-top:8px;"><strong>${escapeHtml(L.cancellationReason)}:</strong> ${escapeHtml(sale.cancellationReason)}</div>` : ''}
          ${paymentsHtml ? `<div style="margin-top:10px;border:1px solid #e2e8f0;border-radius:6px;padding:8px 10px;"><div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:4px;">${escapeHtml(L.paymentTransactions)}</div>${paymentsHtml}</div>` : ''}
        </div>

        <div style="width:260px;border:1px solid #cbd5e1;border-radius:8px;padding:12px 14px;background:#f8fafc;">
          <div style="display:flex;justify-content:space-between;padding:3px 0;"><span>${escapeHtml(L.subtotal)}</span><span>${formatInr(subtotal)}</span></div>
          ${discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;padding:3px 0;color:#047857;"><span>${escapeHtml(L.discount)}</span><span>-${formatInr(discountAmount)}</span></div>` : ''}
          ${
            taxAmount > 0
              ? `
            <div style="display:flex;justify-content:space-between;padding:3px 0;"><span>${escapeHtml(L.taxableAmount)}</span><span>${formatInr(taxableAmount)}</span></div>
            <div style="display:flex;justify-content:space-between;padding:3px 0;"><span>CGST</span><span>${formatInr(halfTax)}</span></div>
            <div style="display:flex;justify-content:space-between;padding:3px 0;"><span>SGST</span><span>${formatInr(halfTax)}</span></div>
            <div style="display:flex;justify-content:space-between;padding:3px 0;font-weight:600;"><span>${escapeHtml(L.totalGst)}</span><span>${formatInr(taxAmount)}</span></div>`
              : ''
          }
          <div style="display:flex;justify-content:space-between;padding:7px 0 4px;margin-top:6px;border-top:2px solid #0f172a;font-size:15px;font-weight:800;">
            <span>${escapeHtml(L.grandTotal)}</span><span>${formatInr(totalAmount)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;padding:2px 0;font-size:12px;"><span>${escapeHtml(L.amountPaid)}</span><span>${formatInr(paidAmount)}</span></div>
          ${dueAmount > 0 ? `<div style="display:flex;justify-content:space-between;padding:2px 0;font-size:12.5px;font-weight:800;color:#b91c1c;"><span>${escapeHtml(L.balanceDue)}</span><span>${formatInr(dueAmount)}</span></div>` : ''}
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:flex-end;border-top:1px solid #cbd5e1;padding-top:16px;margin-top:20px;page-break-inside:avoid;">
        <div style="font-size:10.5px;color:#475569;max-width:340px;">
          <div style="font-weight:700;color:#0f172a;margin-bottom:3px;">${escapeHtml(L.terms)}</div>
          <div>${escapeHtml(L.term1)}</div>
          <div>${escapeHtml(L.term2)}</div>
          <div style="margin-top:6px;font-weight:700;color:#0f172a;">${escapeHtml(L.thankYouBiz)}</div>
        </div>
        <div style="text-align:center;min-width:170px;">
          <div style="height:36px;"></div>
          <div style="border-top:1px solid #334155;padding-top:4px;font-size:11px;font-weight:700;color:#0f172a;">${escapeHtml(L.signatory)}</div>
          <div style="font-size:10px;color:#64748b;">${escapeHtml(L.forShop)}</div>
        </div>
      </div>`
    }
  </div>
</body>
</html>`;
}

let activePrintFrame: HTMLIFrameElement | null = null;

/**
 * Opens an isolated offscreen iframe print job (prevents blank pages, modal clipping,
 * duplicate windows, and dashboard sidebar/navbar leaks). Works for Print and Save-as-PDF.
 */
export function printInvoiceDocument(
  data: ReceiptData,
  format: InvoicePaperFormat = 'a4',
  lang: 'en' | 'hi' = 'en'
): void {
  const html = buildInvoiceHtml(data, format, lang);

  // Remove any previous print frame so duplicates never accumulate
  if (activePrintFrame && activePrintFrame.parentNode) {
    activePrintFrame.parentNode.removeChild(activePrintFrame);
    activePrintFrame = null;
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
  activePrintFrame = iframe;

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    // Fallback single popup if iframe unavailable
    const win = window.open('', 'dukaanos_invoice_print', 'width=840,height=920');
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 200);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (err) {
      console.error('Invoice print error:', err);
    }
  };

  // Wait briefly for logo image (if any) to decode before opening print dialog
  const imgs = Array.from(doc.images || []);
  if (imgs.length === 0) {
    setTimeout(triggerPrint, 80);
    return;
  }

  let loaded = 0;
  let printed = false;
  const done = () => {
    if (printed) return;
    printed = true;
    setTimeout(triggerPrint, 80);
  };
  imgs.forEach((img) => {
    if (img.complete) {
      loaded += 1;
      if (loaded === imgs.length) done();
    } else {
      img.addEventListener('load', () => {
        loaded += 1;
        if (loaded === imgs.length) done();
      });
      img.addEventListener('error', () => {
        loaded += 1;
        if (loaded === imgs.length) done();
      });
    }
  });
  setTimeout(done, 1200);
}
