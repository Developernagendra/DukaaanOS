import fs from 'fs';
import PDFDocument from 'pdfkit';
import { resolveLocalMediaFile } from '../media/media.service.js';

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

const METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  UPI: 'UPI / QR',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank Transfer (NEFT/RTGS/IMPS)',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
  SPLIT: 'Split Payment',
  CREDIT: 'Credit',
};

function formatPdfMoney(amount: number, currency = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const prefix = currency === 'INR' ? 'Rs. ' : `${currency} `;
  return `${prefix}${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatVoucherDate(iso: string, timezone = 'Asia/Kolkata'): string {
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

/**
 * Safely strips non-WinAnsi characters (e.g. Devanagari glyphs when using Helvetica)
 * so PDFKit never emits mojibake or crashes. Preserves printable Latin-1 & punctuation.
 */
function pdfSafeText(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/₹/g, 'Rs. ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '')
    .trim();
}

function isSupportedImageBuffer(buf: Buffer): boolean {
  if (buf.length < 8) return false;
  // JPEG magic: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG magic: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return true;
  }
  return false;
}

async function fetchShopLogoBuffer(logoUrl?: string | null): Promise<Buffer | null> {
  if (!logoUrl || typeof logoUrl !== 'string') return null;
  const trimmed = logoUrl.trim();
  if (!trimmed) return null;

  try {
    const localMatch = trimmed.match(/^\/api\/v1\/media\/files\/([^/]+)\/([^/]+)\/([^/?#]+)$/);
    if (localMatch) {
      const [, shopId, folder, filename] = localMatch;
      const resolved = await resolveLocalMediaFile(shopId, folder, filename);
      const buf = await fs.promises.readFile(resolved.filePath);
      return isSupportedImageBuffer(buf) ? buf : null;
    }

    if (/^https?:\/\//i.test(trimmed)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        let fetchUrl = trimmed;
        // Request PNG format for Cloudinary WebP/AVIF assets so PDFKit can embed them
        if (
          fetchUrl.includes('res.cloudinary.com/') &&
          fetchUrl.includes('/image/upload/') &&
          !fetchUrl.includes('/f_png')
        ) {
          fetchUrl = fetchUrl.replace('/image/upload/', '/image/upload/f_png,w_200,h_200,c_limit/');
        }
        const res = await fetch(fetchUrl, { signal: controller.signal });
        if (!res.ok) return null;
        const len = Number(res.headers.get('content-length') || 0);
        if (len > 3 * 1024 * 1024) return null;
        const arr = await res.arrayBuffer();
        const buf = Buffer.from(arr);
        if (buf.length > 3 * 1024 * 1024) return null;
        return isSupportedImageBuffer(buf) ? buf : null;
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function generateDisbursementVoucherPdf(
  voucher: DisbursementVoucherData
): Promise<Buffer> {
  const logoBuffer = await fetchShopLogoBuffer(voucher.shop.logoUrl);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
      bufferPages: true,
      info: {
        Title: `Disbursement Voucher ${voucher.voucherNumber}`,
        Author: pdfSafeText(voucher.shop.name) || 'DukaanOS',
        Subject: `Disbursement Voucher ${voucher.voucherNumber}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width; // 595.28
    const pageHeight = doc.page.height; // 841.89
    const margin = 40;
    const contentWidth = pageWidth - margin * 2;
    const bottomLimit = pageHeight - 60;
    const currency = voucher.shop.currency || 'INR';
    const timezone = voucher.shop.timezone || 'Asia/Kolkata';

    const ensureSpace = (needed: number) => {
      if (doc.y + needed > bottomLimit) {
        doc.addPage();
      }
    };

    // Colors
    const slate900 = '#0f172a';
    const slate600 = '#475569';
    const slate500 = '#64748b';
    const slate200 = '#e2e8f0';
    const slate50 = '#f8fafc';
    const emerald700 = '#047857';
    const emerald50 = '#ecfdf5';
    const emerald200 = '#a7f3d0';
    const amber700 = '#b45309';

    // Top Accent Bar
    doc.rect(margin, margin, contentWidth, 4).fill(emerald700);
    let y = margin + 16;

    // Header: Business Info (Left) + Voucher Info (Right)
    const leftX = margin;
    let infoX = leftX;
    let leftTextWidth = 310;

    if (logoBuffer) {
      try {
        doc.roundedRect(leftX, y, 52, 52, 6).strokeColor(slate200).lineWidth(1).stroke();
        doc.image(logoBuffer, leftX + 4, y + 4, { fit: [44, 44], align: 'center', valign: 'center' });
        infoX = leftX + 64;
        leftTextWidth = 246;
      } catch {
        // Ignore corrupt image bytes
      }
    }

    const shopName = pdfSafeText(voucher.shop.name) || 'DukaanOS Store';
    doc.fillColor(slate900).font('Helvetica-Bold').fontSize(16).text(shopName, infoX, y, {
      width: leftTextWidth,
    });
    let leftY = doc.y + 2;

    if (voucher.shop.legalName && voucher.shop.legalName !== voucher.shop.name) {
      doc.fillColor(slate600).font('Helvetica').fontSize(9).text(pdfSafeText(voucher.shop.legalName), infoX, leftY, {
        width: leftTextWidth,
      });
      leftY = doc.y + 1;
    }

    const shopAddress = [voucher.shop.address, voucher.shop.city, voucher.shop.state, voucher.shop.pincode]
      .filter(Boolean)
      .map((s) => pdfSafeText(s))
      .filter(Boolean)
      .join(', ');
    if (shopAddress) {
      doc.fillColor(slate600).font('Helvetica').fontSize(8.5).text(shopAddress, infoX, leftY, {
        width: leftTextWidth,
      });
      leftY = doc.y + 1;
    }

    const contactParts: string[] = [];
    if (voucher.shop.phone) contactParts.push(`Phone: ${pdfSafeText(voucher.shop.phone)}`);
    if (voucher.shop.email) contactParts.push(`Email: ${pdfSafeText(voucher.shop.email)}`);
    if (contactParts.length > 0) {
      doc.fillColor(slate600).font('Helvetica').fontSize(8.5).text(contactParts.join(' | '), infoX, leftY, {
        width: leftTextWidth,
      });
      leftY = doc.y + 1;
    }

    if (voucher.shop.gstNumber) {
      doc.fillColor(slate900).font('Helvetica-Bold').fontSize(8.5).text(`GSTIN: ${pdfSafeText(voucher.shop.gstNumber)}`, infoX, leftY, {
        width: leftTextWidth,
      });
      leftY = doc.y + 2;
    }

    // Right Column: Voucher Meta
    const rightX = margin + contentWidth - 190;
    doc.roundedRect(rightX + 20, y, 170, 22, 4).fill(slate900);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9.5).text('DISBURSEMENT VOUCHER', rightX + 20, y + 6.5, {
      width: 170,
      align: 'center',
    });

    let rightY = y + 29;
    const drawRightMeta = (label: string, val: string) => {
      doc.fillColor(slate500).font('Helvetica').fontSize(8).text(`${label}: `, rightX, rightY, {
        width: 190,
        align: 'right',
        continued: true,
      });
      doc.fillColor(slate900).font('Helvetica-Bold').fontSize(8.5).text(val, { align: 'right' });
      rightY = doc.y + 2;
    };

    drawRightMeta('Voucher No', voucher.voucherNumber);
    drawRightMeta('Date', formatVoucherDate(voucher.paymentDate, timezone));
    if (voucher.purchase?.invoiceNumber) {
      drawRightMeta('Purchase Ref', `#${pdfSafeText(voucher.purchase.invoiceNumber)}`);
    }
    if (voucher.referenceNumber) {
      drawRightMeta('Payment Ref', pdfSafeText(voucher.referenceNumber));
    }

    y = Math.max(leftY, rightY, y + 58) + 12;
    doc.moveTo(margin, y).lineTo(margin + contentWidth, y).strokeColor(slate900).lineWidth(1.5).stroke();
    y += 14;

    // Two-column Box: Payee / Supplier Details & Payment Details
    const boxGap = 14;
    const boxW = (contentWidth - boxGap) / 2;

    // Pre-calculate lines so both boxes match height
    const supplierLines: Array<{ label?: string; text: string; bold?: boolean }> = [];
    if (voucher.supplier) {
      supplierLines.push({ text: pdfSafeText(voucher.supplier.name), bold: true });
      if (voucher.supplier.contactPerson) {
        supplierLines.push({ label: 'Contact', text: pdfSafeText(voucher.supplier.contactPerson) });
      }
      if (voucher.supplier.phone) {
        supplierLines.push({ label: 'Phone', text: pdfSafeText(voucher.supplier.phone) });
      }
      if (voucher.supplier.email) {
        supplierLines.push({ label: 'Email', text: pdfSafeText(voucher.supplier.email) });
      }
      const supAddr = [
        voucher.supplier.address,
        voucher.supplier.city,
        voucher.supplier.state,
        voucher.supplier.pincode,
      ]
        .filter(Boolean)
        .map((s) => pdfSafeText(s))
        .filter(Boolean)
        .join(', ');
      if (supAddr) supplierLines.push({ label: 'Address', text: supAddr });
      if (voucher.supplier.gstNumber) {
        supplierLines.push({ label: 'GSTIN', text: pdfSafeText(voucher.supplier.gstNumber) });
      }
    } else {
      supplierLines.push({ text: 'Supplier record unavailable', bold: true });
    }

    const modeLabel = METHOD_LABELS[voucher.method] || voucher.method;
    const paymentLines: Array<{ label: string; text: string; bold?: boolean }> = [
      { label: 'Payment Mode', text: modeLabel, bold: true },
      { label: 'Payment Date', text: formatVoucherDate(voucher.paymentDate, timezone) },
    ];
    if (voucher.referenceNumber) {
      paymentLines.push({ label: 'Txn / Ref ID', text: pdfSafeText(voucher.referenceNumber) });
    }
    if (voucher.purchase?.invoiceNumber) {
      paymentLines.push({
        label: 'Purchase Bill',
        text: `#${pdfSafeText(voucher.purchase.invoiceNumber)}${
          voucher.purchase.supplierInvoiceNumber ? ` (Vendor: ${pdfSafeText(voucher.purchase.supplierInvoiceNumber)})` : ''
        }`,
      });
    }
    if (voucher.notes) {
      paymentLines.push({ label: 'Purpose', text: pdfSafeText(voucher.notes) });
    }

    const measureBox = (lines: Array<{ label?: string; text: string; bold?: boolean }>, innerW: number) => {
      let h = 26; // padding + heading
      for (const line of lines) {
        const str = line.label ? `${line.label}: ${line.text}` : line.text;
        doc.font(line.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(line.bold && !line.label ? 10 : 8.5);
        h += doc.heightOfString(str, { width: innerW }) + 3;
      }
      return h + 8;
    };

    const boxH = Math.max(
      measureBox(supplierLines, boxW - 20),
      measureBox(paymentLines, boxW - 20),
      84
    );

    const drawInfoBox = (
      x: number,
      title: string,
      lines: Array<{ label?: string; text: string; bold?: boolean }>
    ) => {
      doc.roundedRect(x, y, boxW, boxH, 6).fillAndStroke(slate50, slate200);
      doc.fillColor(slate500).font('Helvetica-Bold').fontSize(7.5).text(title.toUpperCase(), x + 10, y + 9, {
        width: boxW - 20,
      });
      let cy = y + 23;
      for (const line of lines) {
        if (line.label) {
          doc.fillColor(slate500).font('Helvetica').fontSize(8.5).text(`${line.label}: `, x + 10, cy, {
            width: boxW - 20,
            continued: true,
          });
          doc.fillColor(slate900).font(line.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).text(line.text || '-', {
            width: boxW - 20,
          });
        } else {
          doc.fillColor(slate900).font(line.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).text(line.text || '-', x + 10, cy, {
            width: boxW - 20,
          });
        }
        cy = doc.y + 3;
      }
    };

    drawInfoBox(margin, 'Payee / Supplier Details', supplierLines);
    drawInfoBox(margin + boxW + boxGap, 'Payment Details', paymentLines);

    y += boxH + 14;

    // Highlighted Amount Paid & Amount in Words Band
    const words = numberToIndianWordsWithPaise(voucher.amount, currency);
    doc.font('Helvetica').fontSize(8.5);
    const wordsHeight = doc.heightOfString(words, { width: contentWidth - 190 });
    const amountBandH = Math.max(54, wordsHeight + 30);

    doc.roundedRect(margin, y, contentWidth, amountBandH, 6).fillAndStroke(emerald50, emerald200);
    doc.fillColor(emerald700).font('Helvetica-Bold').fontSize(8).text('AMOUNT PAID (IN WORDS)', margin + 12, y + 10);
    doc.fillColor(slate900).font('Helvetica-Bold').fontSize(9.5).text(words, margin + 12, y + 22, {
      width: contentWidth - 200,
    });

    doc.fillColor(emerald700).font('Helvetica-Bold').fontSize(8).text('TOTAL DISBURSED', margin + contentWidth - 175, y + 10, {
      width: 163,
      align: 'right',
    });
    doc.fillColor(emerald700).font('Helvetica-Bold').fontSize(17).text(formatPdfMoney(voucher.amount, currency), margin + contentWidth - 175, y + 23, {
      width: 163,
      align: 'right',
    });

    y += amountBandH + 16;
    doc.y = y;

    // Related Purchase Items Table (with automatic pagination & repeating header)
    if (voucher.purchase && voucher.purchase.items.length > 0) {
      ensureSpace(64);
      doc.fillColor(slate900).font('Helvetica-Bold').fontSize(9.5).text(
        `RELATED PURCHASE ITEMS — BILL #${pdfSafeText(voucher.purchase.invoiceNumber)}`,
        margin,
        doc.y
      );
      doc.y += 6;

      const cols = [
        { label: 'Item Description', w: 225, align: 'left' as const },
        { label: 'Qty', w: 68, align: 'right' as const },
        { label: 'Unit Rate', w: 74, align: 'right' as const },
        { label: 'Disc', w: 50, align: 'right' as const },
        { label: 'GST %', w: 40, align: 'right' as const },
        { label: 'Line Total', w: contentWidth - 457, align: 'right' as const },
      ];

      const drawTableHeader = () => {
        const hy = doc.y;
        doc.rect(margin, hy, contentWidth, 22).fill(slate900);
        let cx = margin;
        for (const col of cols) {
          doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8).text(col.label, cx + 6, hy + 7, {
            width: col.w - 12,
            align: col.align,
          });
          cx += col.w;
        }
        doc.y = hy + 22;
      };

      drawTableHeader();

      for (let i = 0; i < voucher.purchase.items.length; i++) {
        const item = voucher.purchase.items[i];
        const desc = `${pdfSafeText(item.productName)}${item.sku ? `\nSKU: ${pdfSafeText(item.sku)}` : ''}`;
        doc.font('Helvetica').fontSize(8);
        const rowH = Math.max(22, doc.heightOfString(desc, { width: cols[0].w - 12 }) + 10);

        if (doc.y + rowH > bottomLimit) {
          doc.addPage();
          drawTableHeader();
        }

        const ry = doc.y;
        if (i % 2 === 1) {
          doc.rect(margin, ry, contentWidth, rowH).fill(slate50);
        }
        doc.moveTo(margin, ry + rowH).lineTo(margin + contentWidth, ry + rowH).strokeColor(slate200).lineWidth(0.5).stroke();

        const cells = [
          desc,
          `${item.quantity}${item.unit ? ` ${pdfSafeText(item.unit)}` : ''}`,
          formatPdfMoney(item.unitCost, currency),
          item.discount > 0 ? formatPdfMoney(item.discount, currency) : '-',
          item.taxRate > 0 ? `${item.taxRate}%` : '-',
          formatPdfMoney(item.totalCost, currency),
        ];

        let cx = margin;
        for (let c = 0; c < cols.length; c++) {
          doc
            .fillColor(slate900)
            .font(c === 0 || c === 5 ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(8)
            .text(cells[c], cx + 6, ry + 6, {
              width: cols[c].w - 12,
              align: cols[c].align,
            });
          cx += cols[c].w;
        }
        doc.y = ry + rowH;
      }

      doc.y += 14;
    }

    // Amount Summary & Remarks (kept together)
    const summaryRows: Array<{ label: string; value: string; bold?: boolean; color?: string }> = [];
    if (voucher.purchase) {
      summaryRows.push({
        label: `Total Purchase Amount (#${pdfSafeText(voucher.purchase.invoiceNumber)})`,
        value: formatPdfMoney(voucher.purchase.totalAmount, currency),
      });
    }
    if (voucher.balanceBefore !== null && voucher.balanceBefore !== undefined) {
      summaryRows.push({
        label: 'Previous Outstanding Payable',
        value: formatPdfMoney(voucher.balanceBefore, currency),
      });
    }
    summaryRows.push({
      label: 'Amount Paid (This Voucher)',
      value: formatPdfMoney(voucher.amount, currency),
      bold: true,
      color: emerald700,
    });
    if (voucher.balanceAfter !== null && voucher.balanceAfter !== undefined) {
      summaryRows.push({
        label: 'Remaining Supplier Balance',
        value: formatPdfMoney(voucher.balanceAfter, currency),
        bold: true,
        color: voucher.balanceAfter > 0 ? amber700 : emerald700,
      });
    }

    const summaryBoxW = 275;
    const summaryH = summaryRows.length * 18 + 26;
    const remarksText = voucher.notes ? pdfSafeText(voucher.notes) : '';
    doc.font('Helvetica').fontSize(8.5);
    const remarksH = remarksText
      ? Math.max(54, doc.heightOfString(remarksText, { width: contentWidth - summaryBoxW - 36 }) + 30)
      : 0;
    const blockH = Math.max(summaryH, remarksH) + 8;

    ensureSpace(blockH + 90);
    const blockY = doc.y;

    if (remarksText) {
      const remW = contentWidth - summaryBoxW - 14;
      doc.roundedRect(margin, blockY, remW, Math.max(remarksH, summaryH), 6).fillAndStroke(slate50, slate200);
      doc.fillColor(slate500).font('Helvetica-Bold').fontSize(7.5).text('REMARKS / NOTES', margin + 10, blockY + 9);
      doc.fillColor(slate900).font('Helvetica').fontSize(8.5).text(remarksText, margin + 10, blockY + 23, {
        width: remW - 20,
      });
    }

    const sumX = margin + contentWidth - summaryBoxW;
    doc.roundedRect(sumX, blockY, summaryBoxW, summaryH, 6).fillAndStroke(slate50, slate200);
    doc.fillColor(slate500).font('Helvetica-Bold').fontSize(7.5).text('AMOUNT SUMMARY', sumX + 12, blockY + 9);

    let sy = blockY + 24;
    for (const row of summaryRows) {
      doc.fillColor(row.bold ? slate900 : slate600).font(row.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).text(row.label, sumX + 12, sy, {
        width: 155,
      });
      doc.fillColor(row.color || slate900).font(row.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).text(row.value, sumX + 165, sy, {
        width: 98,
        align: 'right',
      });
      sy += 18;
    }

    doc.y = blockY + Math.max(summaryH, remarksH) + 28;

    // Authorization Signatures Block (never split across pages)
    ensureSpace(78);
    const sigY = doc.y;
    doc.moveTo(margin, sigY).lineTo(margin + contentWidth, sigY).strokeColor(slate200).lineWidth(1).stroke();

    const sigLabels = [
      {
        title: 'Prepared By',
        sub: voucher.preparedBy?.name ? pdfSafeText(voucher.preparedBy.name) : '',
      },
      {
        title: 'Authorized Signature',
        sub: `For ${shopName}`,
      },
      {
        title: 'Supplier Acknowledgement',
        sub: voucher.supplier?.name ? pdfSafeText(voucher.supplier.name) : 'Receiver Signature',
      },
    ];

    const sigColW = contentWidth / 3;
    sigLabels.forEach((s, idx) => {
      const sx = margin + idx * sigColW;
      doc.moveTo(sx + 16, sigY + 42).lineTo(sx + sigColW - 16, sigY + 42).strokeColor(slate500).lineWidth(0.75).stroke();
      doc.fillColor(slate900).font('Helvetica-Bold').fontSize(8.5).text(s.title, sx + 8, sigY + 47, {
        width: sigColW - 16,
        align: 'center',
      });
      if (s.sub) {
        doc.fillColor(slate500).font('Helvetica').fontSize(7.5).text(s.sub, sx + 8, sigY + 59, {
          width: sigColW - 16,
          align: 'center',
        });
      }
    });

    // Stamp Page Footer on every rendered page
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const fy = pageHeight - 36;
      doc.moveTo(margin, fy - 6).lineTo(margin + contentWidth, fy - 6).strokeColor(slate200).lineWidth(0.5).stroke();
      doc.fillColor(slate500).font('Helvetica').fontSize(7.5).text(
        `${shopName}  |  Voucher ${voucher.voucherNumber}  |  Generated by DukaanOS`,
        margin,
        fy,
        { width: contentWidth - 80, lineBreak: false }
      );
      doc.fillColor(slate500).font('Helvetica').fontSize(7.5).text(
        `Page ${i + 1} of ${range.count}`,
        margin + contentWidth - 75,
        fy,
        { width: 75, align: 'right', lineBreak: false }
      );
    }

    doc.end();
  });
}
