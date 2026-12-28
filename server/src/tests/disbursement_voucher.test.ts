import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import {
  SupplierModel,
  SupplierPaymentModel,
  PurchaseModel,
  ProductModel,
  ShopModel,
} from '../models/index.js';
import { numberToIndianWordsWithPaise } from '../modules/suppliers/voucherPdf.js';

describe('Disbursement Voucher API & PDF Generation Tests', () => {
  let ownerAToken = '';
  let shopAId = '';
  let cashierAToken = '';
  let ownerBToken = '';
  let shopBId = '';

  let fullSupplierId = '';
  let minimalSupplierId = '';
  let productId = '';
  let multiItemPurchaseId = '';

  let fullVoucherPaymentId = '';
  let minimalVoucherPaymentId = '';
  let chequePaymentId = '';
  let otherPaymentId = '';
  let decimalPaymentId = '';

  beforeAll(async () => {
    await setupTestDB();

    // Register Shop A Owner
    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'Voucher Test Owner',
      phone: '9820000001',
      email: 'voucher-a@dukaanos.test',
      password: 'password123',
      shopName: 'Shree Balaji Wholesale & Supermart Enterprises Pvt Ltd',
      language: 'hi',
    });
    expect(regA.status).toBe(201);
    ownerAToken = regA.body.data.token;
    shopAId = regA.body.data.shop.id;

    // Set Shop A GSTIN/address/email
    await ShopModel.findByIdAndUpdate(shopAId, {
      $set: {
        address: 'Plot 14, Main Sabzi Mandi Road',
        city: 'Darbhanga',
        state: 'Bihar',
        pincode: '846004',
        gstNumber: '10AAAAA0000A1Z5',
        email: 'billing@balajimart.test',
        currency: 'INR',
      },
    });

    // Add Cashier (should NOT access supplier vouchers -> 403)
    await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Cashier Only',
        phone: '9820000002',
        password: 'password123',
        role: 'CASHIER',
      });
    const cashierLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: '9820000002',
      password: 'password123',
    });
    cashierAToken = cashierLogin.body.data.token;

    // Register Shop B (cross-tenant isolation)
    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Other Shop Owner',
      phone: '9820000010',
      email: 'voucher-b@dukaanos.test',
      password: 'password123',
      shopName: 'Other Shop B',
      language: 'en',
    });
    expect(regB.status).toBe(201);
    ownerBToken = regB.body.data.token;
    shopBId = regB.body.data.shop.id;

    // Create a product for purchase items
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Premium Basmati Rice Bag',
        sku: 'RICE-PREM-25',
        barcode: '8909990000011',
        unit: 'BAG' === 'BAG' ? 'PACK' : 'PCS',
        purchaseCost: 1000,
        sellingPrice: 1350,
        openingStock: 10,
      });
    expect(prodRes.status).toBe(201);
    productId = prodRes.body.data.id;

    // Supplier 1: Complete info + long name
    const sup1 = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'M/s Mahadev Agro Foods & Grain Distributors Private Limited',
        contactPerson: 'Rajesh Agarwal',
        phone: '9820001111',
        email: 'accounts@mahadevagro.test',
        address: 'Godown 7, Industrial Estate',
        city: 'Patna',
        state: 'Bihar',
        pincode: '800001',
        gstNumber: '10BBBBB1111B1Z2',
        openingBalance: 1500000,
      });
    expect(sup1.status).toBe(201);
    fullSupplierId = sup1.body.data.id;

    // Supplier 2: Minimal optional info
    const sup2 = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Local Trader',
        openingBalance: 5000,
      });
    expect(sup2.status).toBe(201);
    minimalSupplierId = sup2.body.data.id;

    // Create a multi-item purchase (24 items to test multi-page PDF pagination!)
    const items = Array.from({ length: 24 }, (_, idx) => ({
      productId,
      productName: `Basmati Grain Lot #${idx + 1} - Export Grade`,
      quantity: 2,
      unitCost: 1000,
      discount: idx % 2 === 0 ? 50 : 0,
      taxRate: 5,
    }));

    const purchaseRes = await request(app)
      .post('/api/v1/purchases')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        supplierId: fullSupplierId,
        supplierInvoiceNumber: 'MAH-2026-0881',
        items,
        paymentMethod: 'CREDIT',
        paidAmount: 0,
        notes: 'Bulk quarterly stock inward.',
      });
    expect(purchaseRes.status).toBe(201);
    multiItemPurchaseId = purchaseRes.body.data.purchase?.id || purchaseRes.body.data.id;
    expect(multiItemPurchaseId).toBeTruthy();

    // Payment 1: Linked to purchase (BANK_TRANSFER)
    const pay1 = await request(app)
      .post(`/api/v1/purchases/${multiItemPurchaseId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 10000,
        method: 'BANK_TRANSFER',
        referenceNumber: 'NEFT2026122699881',
        notes: 'Part payment via NEFT. '.repeat(10).trim(),
      });
    expect(pay1.status).toBe(201);
    fullVoucherPaymentId = pay1.body.data.payment.id;

    // Payment 2: Minimal supplier, CASH
    const pay2 = await request(app)
      .post(`/api/v1/suppliers/${minimalSupplierId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 500,
        method: 'CASH',
      });
    expect(pay2.status).toBe(201);
    minimalVoucherPaymentId = pay2.body.data.payment.id;

    // Payment 3: CHEQUE payment mode
    const pay3 = await request(app)
      .post(`/api/v1/suppliers/${minimalSupplierId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 1000,
        method: 'CHEQUE',
        referenceNumber: 'CHQ-004512',
        notes: 'SBI Cheque dated 26-12-2026',
      });
    expect(pay3.status).toBe(201);
    chequePaymentId = pay3.body.data.payment.id;

    // Payment 4: OTHER payment mode
    const pay4 = await request(app)
      .post(`/api/v1/suppliers/${minimalSupplierId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 250,
        method: 'OTHER',
        referenceNumber: 'DD-9910',
      });
    expect(pay4.status).toBe(201);
    otherPaymentId = pay4.body.data.payment.id;

    // Payment 5: Decimal + large payment (UPI)
    const pay5 = await request(app)
      .post(`/api/v1/suppliers/${fullSupplierId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 1234567.89,
        method: 'UPI',
        referenceNumber: 'UPI445566778899',
        notes: 'Large decimal settlement',
      });
    expect(pay5.status).toBe(201);
    decimalPaymentId = pay5.body.data.payment.id;
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('1. Formats Indian amount in words accurately for large & decimal values', () => {
    expect(numberToIndianWordsWithPaise(0, 'INR')).toBe('Zero Rupees Only');
    expect(numberToIndianWordsWithPaise(450.75, 'INR')).toBe(
      'Rupees Four Hundred Fifty and Seventy Five Paise Only'
    );
    expect(numberToIndianWordsWithPaise(1234567.89, 'INR')).toBe(
      'Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Eighty Nine Paise Only'
    );
  });

  it('2. Returns complete voucher JSON with shop, supplier, purchase items, and authoritative ledger balances', async () => {
    const res = await request(app)
      .get(`/api/v1/suppliers/payments/${fullVoucherPaymentId}/voucher`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const v = res.body.data;
    expect(v.voucherNumber).toMatch(/^DV-[A-F0-9]{8}$/);
    expect(v.amount).toBe(10000);
    expect(v.method).toBe('BANK_TRANSFER');
    expect(v.referenceNumber).toBe('NEFT2026122699881');
    expect(v.shop.gstNumber).toBe('10AAAAA0000A1Z5');
    expect(v.supplier.gstNumber).toBe('10BBBBB1111B1Z2');
    expect(v.supplier.contactPerson).toBe('Rajesh Agarwal');
    expect(v.purchase.id).toBe(multiItemPurchaseId);
    expect(v.purchase.items.length).toBe(24);
    expect(v.balanceBefore).not.toBeNull();
    expect(v.balanceAfter).toBe(Math.round((v.balanceBefore - 10000) * 100) / 100);
    expect(v.preparedBy.name).toBe('Voucher Test Owner');
  });

  it('3. Handles minimal supplier info, CASH, CHEQUE, OTHER, and large decimal UPI vouchers cleanly', async () => {
    const [minRes, chqRes, othRes, decRes] = await Promise.all([
      request(app)
        .get(`/api/v1/suppliers/payments/${minimalVoucherPaymentId}/voucher`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId),
      request(app)
        .get(`/api/v1/suppliers/payments/${chequePaymentId}/voucher`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId),
      request(app)
        .get(`/api/v1/suppliers/payments/${otherPaymentId}/voucher`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId),
      request(app)
        .get(`/api/v1/suppliers/payments/${decimalPaymentId}/voucher`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId),
    ]);

    expect(minRes.status).toBe(200);
    expect(minRes.body.data.supplier.gstNumber).toBeNull();
    expect(minRes.body.data.supplier.email).toBeNull();
    expect(minRes.body.data.purchase).toBeNull();
    expect(minRes.body.data.method).toBe('CASH');

    expect(chqRes.status).toBe(200);
    expect(chqRes.body.data.method).toBe('CHEQUE');
    expect(chqRes.body.data.referenceNumber).toBe('CHQ-004512');

    expect(othRes.status).toBe(200);
    expect(othRes.body.data.method).toBe('OTHER');

    expect(decRes.status).toBe(200);
    expect(decRes.body.data.amount).toBe(1234567.89);
    expect(decRes.body.data.method).toBe('UPI');
  });

  it('4. Generates genuine multi-page A4 PDF for 24-item voucher and valid PDF for minimal voucher', async () => {
    const pdfRes = await request(app)
      .get(`/api/v1/suppliers/payments/${fullVoucherPaymentId}/voucher/pdf`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.headers['content-disposition']).toMatch(
      /attachment; filename="Disbursement-Voucher-DV-[A-F0-9]{8}\.pdf"/
    );
    const buf = pdfRes.body as Buffer;
    expect(buf.length).toBeGreaterThan(2000);
    expect(buf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(buf.subarray(buf.length - 64).toString('ascii')).toContain('%%EOF');
    // Multi-page check: count PDF page objects (`/Type /Page\n` excluding `/Pages`)
    const pdfText = buf.toString('latin1');
    const pageMatches = pdfText.match(/\/Type\s*\/Page\b/g) || [];
    expect(pageMatches.length).toBeGreaterThanOrEqual(2);

    // Minimal PDF
    const minPdfRes = await request(app)
      .get(`/api/v1/suppliers/payments/${minimalVoucherPaymentId}/voucher/pdf`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(minPdfRes.status).toBe(200);
    expect((minPdfRes.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('5. Voucher read and PDF download are strictly read-only (zero mutations)', async () => {
    const [supBefore, purBefore, prodBefore, payCountBefore] = await Promise.all([
      SupplierModel.findById(fullSupplierId).lean(),
      PurchaseModel.findById(multiItemPurchaseId).lean(),
      ProductModel.findById(productId).lean(),
      SupplierPaymentModel.countDocuments({ shopId: shopAId }),
    ]);

    await request(app)
      .get(`/api/v1/suppliers/payments/${fullVoucherPaymentId}/voucher`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    await request(app)
      .get(`/api/v1/suppliers/payments/${fullVoucherPaymentId}/voucher/pdf`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    const [supAfter, purAfter, prodAfter, payCountAfter] = await Promise.all([
      SupplierModel.findById(fullSupplierId).lean(),
      PurchaseModel.findById(multiItemPurchaseId).lean(),
      ProductModel.findById(productId).lean(),
      SupplierPaymentModel.countDocuments({ shopId: shopAId }),
    ]);

    expect(Number(supAfter?.currentBalance)).toBe(Number(supBefore?.currentBalance));
    expect(Number(purAfter?.paidAmount)).toBe(Number(purBefore?.paidAmount));
    expect(Number(purAfter?.dueAmount)).toBe(Number(purBefore?.dueAmount));
    expect(Number(prodAfter?.currentStock)).toBe(Number(prodBefore?.currentStock));
    expect(payCountAfter).toBe(payCountBefore);
  });

  it('6. Rejects invalid voucher ID (404), unauthenticated (401), cashier (403), and cross-shop access (404)', async () => {
    const invalidJson = await request(app)
      .get('/api/v1/suppliers/payments/00000000-0000-4000-8000-000000000999/voucher')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);
    expect(invalidJson.status).toBe(404);

    const invalidPdf = await request(app)
      .get('/api/v1/suppliers/payments/00000000-0000-4000-8000-000000000999/voucher/pdf')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);
    expect(invalidPdf.status).toBe(404);

    const unauth = await request(app)
      .get(`/api/v1/suppliers/payments/${fullVoucherPaymentId}/voucher`)
      .set('x-shop-id', shopAId);
    expect(unauth.status).toBe(401);

    const cashier = await request(app)
      .get(`/api/v1/suppliers/payments/${fullVoucherPaymentId}/voucher`)
      .set('Authorization', `Bearer ${cashierAToken}`)
      .set('x-shop-id', shopAId);
    expect(cashier.status).toBe(403);

    const crossShopJson = await request(app)
      .get(`/api/v1/suppliers/payments/${fullVoucherPaymentId}/voucher`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId);
    expect(crossShopJson.status).toBe(404);

    const crossShopPdf = await request(app)
      .get(`/api/v1/suppliers/payments/${fullVoucherPaymentId}/voucher/pdf`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId);
    expect(crossShopPdf.status).toBe(404);
  });
});
