import { uuidv4, toNumber } from '../../config/database.js';
import { InvoiceShareLogModel, ShopModel } from '../../models/index.js';
import { getSaleById } from './sales.service.js';

export function normalizeIndianWhatsAppNumber(raw: string): string | null {
  const digits = String(raw || '').replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  if (/^91[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  if (/^0[6-9]\d{9}$/.test(digits)) {
    return `91${digits.slice(1)}`;
  }
  return null;
}

export function isWhatsAppCloudApiConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );
}

export function buildDefaultInvoiceWhatsAppMessage(opts: {
  customerName?: string | null;
  shopName: string;
  invoiceNumber: string;
  createdAt?: string | Date;
  totalAmount: number;
  paidAmount?: number;
  dueAmount?: number;
  paymentStatus: string;
  shopPhone?: string | null;
}): string {
  const name = opts.customerName?.trim() || 'Customer';
  const dateStr = opts.createdAt
    ? new Date(opts.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN');

  const lines = [
    `Hello ${name},`,
    '',
    `Thank you for shopping with ${opts.shopName}.`,
    'Your invoice is ready.',
    '',
    `Invoice No: ${opts.invoiceNumber}`,
    `Date: ${dateStr}`,
    `Total Amount: ₹${Number(opts.totalAmount || 0).toFixed(2)}`,
    ...(opts.paidAmount !== undefined && opts.dueAmount && opts.dueAmount > 0
      ? [
          `Paid Amount: ₹${Number(opts.paidAmount).toFixed(2)}`,
          `Balance Due: ₹${Number(opts.dueAmount).toFixed(2)}`,
        ]
      : []),
    `Payment Status: ${opts.paymentStatus}`,
    ...(opts.shopPhone ? ['', `Store Contact: ${opts.shopPhone}`] : []),
    '',
    'Please find your invoice attached.',
    'Thank you for choosing us!',
  ];
  return lines.join('\n');
}

export async function sendInvoiceOnWhatsApp(
  shopId: string,
  userId: string,
  saleId: string,
  input: {
    phone: string;
    message?: string;
    idempotencyKey?: string | null;
  }
) {
  const normalizedPhone = normalizeIndianWhatsAppNumber(input.phone);
  if (!normalizedPhone) {
    throw Object.assign(
      new Error('Please enter a valid 10-digit Indian WhatsApp mobile number.'),
      { statusCode: 400 }
    );
  }

  const [sale, shop] = await Promise.all([
    getSaleById(shopId, saleId),
    ShopModel.findOne({ $or: [{ _id: shopId }, { id: shopId }] })
      .select('_id name phone')
      .lean(),
  ]);

  if (!sale) {
    throw Object.assign(new Error('Invoice not found for this shop.'), { statusCode: 404 });
  }

  // Deduplicate identical requests via idempotencyKey
  const cleanKey = input.idempotencyKey?.trim() || undefined;
  if (cleanKey) {
    const existing = await InvoiceShareLogModel.findOne({
      shopId,
      idempotencyKey: cleanKey,
    }).lean();
    if (existing) {
      return {
        id: String(existing._id),
        configured: existing.method === 'CLOUD_API',
        fallback: existing.method === 'WA_ME_FALLBACK',
        status: existing.status,
        destinationPhone: existing.destinationPhone,
        messageText: existing.messageText,
        providerMessageId: existing.providerMessageId || null,
        whatsappUrl:
          existing.method === 'WA_ME_FALLBACK'
            ? `https://wa.me/${existing.destinationPhone}?text=${encodeURIComponent(existing.messageText)}`
            : null,
        duplicate: true,
      };
    }
  }

  const totalAmount = toNumber(sale.totalAmount);
  const paidAmount = toNumber((sale as any).paidAmount);
  const dueAmount = toNumber((sale as any).dueAmount);

  const messageText =
    input.message?.trim() ||
    buildDefaultInvoiceWhatsAppMessage({
      customerName: sale.customer?.name || null,
      shopName: shop?.name || 'DukaanOS Store',
      invoiceNumber: sale.invoiceNumber,
      createdAt: sale.createdAt,
      totalAmount,
      paidAmount,
      dueAmount,
      paymentStatus: sale.paymentStatus,
      shopPhone: shop?.phone || null,
    });

  // Fallback path when official WhatsApp Cloud API credentials are not configured
  if (!isWhatsAppCloudApiConfigured()) {
    const log = await InvoiceShareLogModel.create({
      _id: uuidv4(),
      shopId,
      saleId: sale.id || saleId,
      customerId: sale.customer?.id || null,
      invoiceNumber: sale.invoiceNumber,
      destinationPhone: normalizedPhone,
      method: 'WA_ME_FALLBACK',
      status: 'OPENED_WA_ME',
      messageText,
      idempotencyKey: cleanKey,
      sentByUserId: userId,
    });

    const whatsappUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(messageText)}`;
    return {
      id: String(log._id),
      configured: false,
      fallback: true,
      status: 'OPENED_WA_ME',
      destinationPhone: normalizedPhone,
      messageText,
      whatsappUrl,
      providerMessageId: null,
      notice:
        'WhatsApp Cloud API is not configured. Opening WhatsApp directly — please attach the downloaded invoice PDF manually.',
    };
  }

  // Official Meta WhatsApp Business Cloud API flow
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN!.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
  const apiVersion = (process.env.WHATSAPP_API_VERSION || 'v21.0').trim();

  const log = await InvoiceShareLogModel.create({
    _id: uuidv4(),
    shopId,
    saleId: sale.id || saleId,
    customerId: sale.customer?.id || null,
    invoiceNumber: sale.invoiceNumber,
    destinationPhone: normalizedPhone,
    method: 'CLOUD_API',
    status: 'INITIATED',
    messageText,
    idempotencyKey: cleanKey,
    sentByUserId: userId,
  });

  try {
    const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    const templateName = process.env.WHATSAPP_INVOICE_TEMPLATE_NAME?.trim();

    const payload = templateName
      ? {
          messaging_product: 'whatsapp',
          to: normalizedPhone,
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'en' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: sale.customer?.name || 'Customer' },
                  { type: 'text', text: shop?.name || 'Store' },
                  { type: 'text', text: sale.invoiceNumber },
                  { type: 'text', text: `₹${totalAmount.toFixed(2)}` },
                  { type: 'text', text: sale.paymentStatus },
                ],
              },
            ],
          },
        }
      : {
          messaging_product: 'whatsapp',
          to: normalizedPhone,
          type: 'text',
          text: {
            preview_url: false,
            body: messageText,
          },
        };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const body: any = await response.json().catch(() => ({}));
    if (!response.ok || !body?.messages?.[0]?.id) {
      const reason =
        body?.error?.message ||
        `WhatsApp Cloud API returned HTTP ${response.status}.`;
      log.status = 'FAILED';
      log.failureReason = reason;
      await log.save();
      throw Object.assign(new Error(reason), { statusCode: 502 });
    }

    const providerMessageId = String(body.messages[0].id);
    log.status = 'SUBMITTED';
    log.providerMessageId = providerMessageId;
    await log.save();

    return {
      id: String(log._id),
      configured: true,
      fallback: false,
      status: 'SUBMITTED',
      destinationPhone: normalizedPhone,
      messageText,
      providerMessageId,
      whatsappUrl: null,
      notice: 'Message submitted to WhatsApp Business Cloud API.',
    };
  } catch (err: any) {
    if (log.status === 'INITIATED') {
      log.status = 'FAILED';
      log.failureReason = err?.message || 'Unknown WhatsApp delivery failure';
      await log.save().catch(() => {});
    }
    throw err;
  }
}

export async function listInvoiceWhatsAppHistory(shopId: string, saleId: string) {
  const sale = await getSaleById(shopId, saleId);
  if (!sale) {
    throw Object.assign(new Error('Invoice not found for this shop.'), { statusCode: 404 });
  }

  const logs = await InvoiceShareLogModel.find({
    shopId,
    saleId: sale.id || saleId,
  })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  return {
    configured: isWhatsAppCloudApiConfigured(),
    items: logs.map((l: any) => ({
      id: String(l._id),
      invoiceNumber: l.invoiceNumber,
      destinationPhone: l.destinationPhone,
      method: l.method,
      status: l.status,
      providerMessageId: l.providerMessageId || null,
      failureReason: l.failureReason || null,
      createdAt: l.createdAt,
    })),
  };
}
