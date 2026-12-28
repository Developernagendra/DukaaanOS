import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { ProductModel, StockMovementModel, CustomerModel, PaymentModel } from '../models/index.js';

describe('DukaanOS POS Billing End-to-End System Tests', () => {
  let ownerToken = '';
  let shopId = '';
  let cashierToken = '';
  let customerId = '';

  let attaProdId = '';
  let gheeProdId = '';
  let sugarProdId = '';

  beforeAll(async () => {
    await setupTestDB();

    // 1. Register Shop Owner
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Gopal Kirana Owner',
        phone: '9988776655',
        email: 'gopal@kirana.in',
        password: 'password123',
        shopName: 'Gopal Super Kirana',
        language: 'hi',
      });
    ownerToken = regRes.body.data.token;
    shopId = regRes.body.data.shop.id;

    // 2. Add Cashier staff member
    const staffRes = await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-shop-id', shopId)
      .send({
        name: 'Ramu Cashier',
        phone: '9988776656',
        password: 'cashierpass123',
        role: 'CASHIER',
      });
    expect(staffRes.status).toBe(201);

    // Login as Cashier
    const cashierLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: '9988776656',
        password: 'cashierpass123',
      });
    cashierToken = cashierLogin.body.data.token;

    // 3. Create regular customer
    const custRes = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId)
      .send({
        name: 'Vikas Gupta',
        phone: '9822334455',
        creditLimit: 5000,
      });
    expect(custRes.status).toBe(201);
    customerId = custRes.body.data.id;

    // 4. Create products
    const p1 = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-shop-id', shopId)
      .send({
        name: 'Chakki Fresh Atta 10kg',
        sku: 'ATTA-10KG',
        barcode: '8901234567890',
        unit: 'PACK',
        purchaseCost: 380,
        sellingPrice: 450,
        openingStock: 30,
        lowStockThreshold: 5,
      });
    expect(p1.status).toBe(201);
    attaProdId = p1.body.data.id;

    const p2 = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-shop-id', shopId)
      .send({
        name: 'Amul Pure Ghee 1L',
        sku: 'GHEE-1L',
        barcode: '8901234567891',
        unit: 'LTR',
        purchaseCost: 520,
        sellingPrice: 620,
        openingStock: 15,
        lowStockThreshold: 3,
      });
    expect(p2.status).toBe(201);
    gheeProdId = p2.body.data.id;

    const p3 = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-shop-id', shopId)
      .send({
        name: 'Madhur Pure Sugar 1kg',
        sku: 'SUGAR-1KG',
        barcode: '8901234567892',
        unit: 'KG',
        purchaseCost: 40,
        sellingPrice: 48,
        openingStock: 50,
        lowStockThreshold: 10,
      });
    expect(p3.status).toBe(201);
    sugarProdId = p3.body.data.id;
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  /* ---------------- PRODUCT SEARCH & BARCODE ---------------- */

  it('GET /api/v1/pos/products should search products by exact barcode', async () => {
    const res = await request(app)
      .get('/api/v1/pos/products?search=8901234567890')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].barcode).toBe('8901234567890');
    expect(res.body.data[0].name).toBe('Chakki Fresh Atta 10kg');
  });

  it('GET /api/v1/pos/products should search products by name or SKU', async () => {
    const res = await request(app)
      .get('/api/v1/pos/products?search=GHEE')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].sku).toBe('GHEE-1L');
  });

  /* ---------------- CASH BILLING & EXACT STOCK DEDUCTION ---------------- */

  it('POST /api/v1/sales should complete CASH checkout with server-calculated totals and stock deduction', async () => {
    const attaBefore = await ProductModel.findById(attaProdId);
    const stockBefore = Number(attaBefore?.currentStock);

    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId)
      .send({
        items: [{ productId: attaProdId, quantity: 2 }],
        paymentMethod: 'CASH',
        payments: [
          {
            amount: 900,
            method: 'CASH',
            notes: 'Tendered: ₹1000, Change: ₹100',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const sale = res.body.data;
    expect(sale.totalAmount).toBe(900);
    expect(sale.paymentStatus).toBe('PAID');
    expect(sale.invoiceNumber).toMatch(/^INV-/);

    // Verify stock deduction
    const attaAfter = await ProductModel.findById(attaProdId);
    expect(Number(attaAfter?.currentStock)).toBe(stockBefore - 2);

    // Verify stock movement
    const movement = await StockMovementModel.findOne({
      referenceId: sale.id,
      type: 'SALE_OUT',
    });
    expect(movement).toBeDefined();
    expect(movement?.quantity).toBe(-2);
  });

  /* ---------------- CARD PAYMENT METHOD ---------------- */

  it('POST /api/v1/sales should record CARD payment with network, reference and last 4 digits', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId)
      .send({
        items: [{ productId: gheeProdId, quantity: 1 }],
        paymentMethod: 'CARD',
        payments: [
          {
            amount: 620,
            method: 'CARD',
            referenceNumber: 'TXN-987654',
            notes: 'Visa •••• 4242',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const sale = res.body.data;
    expect(sale.paymentMethod).toBe('CARD');
    expect(sale.totalAmount).toBe(620);

    // Verify payment record
    const payment = await PaymentModel.findOne({ saleId: sale.id });
    expect(payment?.method).toBe('CARD');
    expect(payment?.referenceNumber).toBe('TXN-987654');
    expect(payment?.notes).toBe('Visa •••• 4242');
  });

  /* ---------------- SPLIT PAYMENT METHOD ---------------- */

  it('POST /api/v1/sales should accept SPLIT payment (Cash + UPI) and reconcile amounts', async () => {
    // 2kg Sugar @ 48 = 96
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId)
      .send({
        items: [{ productId: sugarProdId, quantity: 2 }],
        paymentMethod: 'SPLIT',
        payments: [
          { amount: 50, method: 'CASH' },
          { amount: 46, method: 'UPI', referenceNumber: 'UPI-778899' },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.paymentStatus).toBe('PAID');
    expect(res.body.data.payments.length).toBe(2);
  });

  /* ---------------- BILL DISCOUNT & GST TAX ---------------- */

  it('POST /api/v1/sales should calculate bill discount and GST tax correctly', async () => {
    // 1 Atta = 450
    // Flat discount = 50 -> taxable = 400
    // 5% tax = 20 -> grand total = 420
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId)
      .send({
        items: [{ productId: attaProdId, quantity: 1 }],
        discountType: 'FIXED',
        discountValue: 50,
        taxRate: 5,
        paymentMethod: 'CASH',
        payments: [{ amount: 420, method: 'CASH' }],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.subtotal).toBe(450);
    expect(res.body.data.discountAmount).toBe(50);
    expect(res.body.data.taxAmount).toBe(20);
    expect(res.body.data.totalAmount).toBe(420);
  });

  /* ---------------- CREDIT / UDHAAR SALES ---------------- */

  it('POST /api/v1/sales should link credit sale to customer and update balance in ledger', async () => {
    const custBefore = await CustomerModel.findById(customerId);
    const balBefore = Number(custBefore?.currentBalance);

    // Sale of 1 Ghee = 620, Customer pays 200 upfront, remaining 420 as Credit
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId)
      .send({
        items: [{ productId: gheeProdId, quantity: 1 }],
        customerId,
        paymentMethod: 'CREDIT',
        payments: [
          { amount: 200, method: 'CASH' },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.dueAmount).toBe(420);
    expect(res.body.data.paymentStatus).toBe('PARTIAL');

    // Customer balance increased by 420
    const custAfter = await CustomerModel.findById(customerId);
    expect(Number(custAfter?.currentBalance)).toBe(balBefore + 420);
  });

  /* ---------------- STOCK DEPLETION PROTECTION ---------------- */

  it('POST /api/v1/sales should reject sale when requested quantity exceeds available stock', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId)
      .send({
        items: [{ productId: gheeProdId, quantity: 999 }],
        paymentMethod: 'CASH',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Insufficient stock');
  });

  /* ---------------- POS PRODUCT IMAGES, MRP, CATEGORY SEARCH & ISOLATION ---------------- */

  it('GET /api/v1/pos/products should return imageUrl, images, mrp, and category across single, multiple, missing, and broken URLs', async () => {
    // Create a category for category-based POS search
    const catRes = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-shop-id', shopId)
      .send({ name: 'Apparel & Kurta' });
    expect(catRes.status).toBe(201);
    const catId = catRes.body.data.id;

    // 1. Single imageUrl + MRP + category
    const singleImgProd = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-shop-id', shopId)
      .send({
        name: 'Cotton Kurta Blue',
        sku: 'KURTA-BLU-M',
        barcode: '8901234567901',
        categoryId: catId,
        unit: 'PCS',
        purchaseCost: 400,
        sellingPrice: 699,
        mrp: 999,
        openingStock: 10,
        imageUrl: 'https://cdn.example.com/kurta-blue.webp',
        images: ['https://cdn.example.com/kurta-blue.webp'],
      });
    expect(singleImgProd.status).toBe(201);

    // 2. Multiple images with imageUrl omitted -> API resolves imageUrl to first image & deduplicates
    const multiImgProd = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-shop-id', shopId)
      .send({
        name: 'Silk Dupatta Gold',
        sku: 'DUP-GLD-1',
        barcode: '8901234567902',
        categoryId: catId,
        unit: 'PCS',
        purchaseCost: 250,
        sellingPrice: 499,
        openingStock: 8,
        images: [
          'https://cdn.example.com/dupatta-1.jpg',
          'https://cdn.example.com/dupatta-2.jpg',
          'https://cdn.example.com/dupatta-1.jpg',
        ],
      });
    expect(multiImgProd.status, JSON.stringify(multiImgProd.body)).toBe(201);

    // 3. Broken URL preserved as stored (client falls back to placeholder on load error)
    const brokenImgProd = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .set('x-shop-id', shopId)
      .send({
        name: 'Broken Img Test Item',
        sku: 'BRK-IMG-1',
        barcode: '8901234567903',
        unit: 'PCS',
        purchaseCost: 50,
        sellingPrice: 99,
        openingStock: 5,
        imageUrl: 'https://invalid.example.test/does-not-exist.png',
      });
    expect(brokenImgProd.status).toBe(201);

    // Verify category-name search returns both apparel items with images and category metadata
    const catSearchRes = await request(app)
      .get('/api/v1/pos/products?search=Kurta')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId);
    expect(catSearchRes.status).toBe(200);
    const items = catSearchRes.body.data as any[];
    expect(items.length).toBe(2);

    const kurta = items.find((i) => i.sku === 'KURTA-BLU-M');
    expect(kurta).toBeDefined();
    expect(kurta.imageUrl).toBe('https://cdn.example.com/kurta-blue.webp');
    expect(kurta.images).toEqual(['https://cdn.example.com/kurta-blue.webp']);
    expect(kurta.mrp).toBe(999);
    expect(kurta.category).toEqual({ id: catId, name: 'Apparel & Kurta' });

    const dupatta = items.find((i) => i.sku === 'DUP-GLD-1');
    expect(dupatta).toBeDefined();
    expect(dupatta.imageUrl).toBe('https://cdn.example.com/dupatta-1.jpg');
    expect(dupatta.images).toEqual([
      'https://cdn.example.com/dupatta-1.jpg',
      'https://cdn.example.com/dupatta-2.jpg',
    ]);

    // Verify product without image returns null imageUrl and empty images array (no dummy photo)
    const sugarSearch = await request(app)
      .get('/api/v1/pos/products?search=SUGAR-1KG')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId);
    expect(sugarSearch.status).toBe(200);
    expect(sugarSearch.body.data[0].imageUrl).toBeNull();
    expect(sugarSearch.body.data[0].images).toEqual([]);

    // Verify broken URL item is returned faithfully
    const brokenSearch = await request(app)
      .get('/api/v1/pos/products?search=BRK-IMG-1')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopId);
    expect(brokenSearch.status).toBe(200);
    expect(brokenSearch.body.data[0].imageUrl).toBe('https://invalid.example.test/does-not-exist.png');

    // Verify cross-tenant isolation: another shop cannot see this shop's POS products or images
    const otherShopRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Other Shop Owner',
        phone: '9988770011',
        email: 'other-pos@kirana.in',
        password: 'password123',
        shopName: 'Other Kirana Shop',
        language: 'en',
      });
    expect(otherShopRes.status).toBe(201);
    const otherSearch = await request(app)
      .get('/api/v1/pos/products?search=KURTA-BLU-M')
      .set('Authorization', `Bearer ${otherShopRes.body.data.token}`)
      .set('x-shop-id', otherShopRes.body.data.shop.id);
    expect(otherSearch.status).toBe(200);
    expect(otherSearch.body.data).toEqual([]);
  });
});
