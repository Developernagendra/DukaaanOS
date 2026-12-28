import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { ProductModel, StockMovementModel } from '../models/index.js';

describe('POS Billing & Checkout Flow End-to-End Tests', () => {
  let shopAOwnerToken = '';
  let shopAId = '';
  let shopBCashierToken = '';
  let shopBId = '';

  let prodA1Id = '';
  let prodA2Id = '';
  let custAId = '';
  let completedSaleId = '';

  beforeAll(async () => {
    await setupTestDB();

    // 1. Create Shop A
    const resA = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Shop A Owner',
        phone: '9811111111',
        email: 'shopA@dukaan.in',
        password: 'password123',
        shopName: 'Shop A Kirana',
      });
    shopAOwnerToken = resA.body.data.token;
    shopAId = resA.body.data.shop.id;

    // 2. Create Shop B (for cross-tenant tests)
    const resB = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Shop B Owner',
        phone: '9822222222',
        email: 'shopB@dukaan.in',
        password: 'password123',
        shopName: 'Shop B Kirana',
      });
    shopBCashierToken = resB.body.data.token;
    shopBId = resB.body.data.shop.id;

    // 3. Create products in Shop A
    const p1 = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Basmati Rice 5kg',
        sku: 'RICE-5KG',
        barcode: '8901000000001',
        unit: 'PACK',
        purchaseCost: 350,
        sellingPrice: 450,
        openingStock: 20,
        lowStockThreshold: 5,
      });
    expect(p1.status).toBe(201);
    prodA1Id = p1.body.data.id;

    const p2 = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Sunflower Cooking Oil 1L',
        sku: 'OIL-1L',
        barcode: '8901000000002',
        unit: 'LTR',
        purchaseCost: 140,
        sellingPrice: 180,
        openingStock: 10,
        lowStockThreshold: 2,
      });
    expect(p2.status).toBe(201);
    prodA2Id = p2.body.data.id;

    // 4. Create customer in Shop A
    const c1 = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Aakash Verma',
        phone: '9833333333',
        creditLimit: 10000,
      });
    expect(c1.status).toBe(201);
    custAId = c1.body.data.id;
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('1. Rejects checkout with empty cart', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [],
        paymentMethod: 'CASH',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('2. Rejects checkout when requested quantity exceeds current stock', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: prodA1Id, quantity: 999 }],
        paymentMethod: 'CASH',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/insufficient stock/i);
  });

  it('3. Rejects checkout with invalid product ID', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: 'non-existent-product-id', quantity: 1 }],
        paymentMethod: 'CASH',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('4. Successfully checks out single product with CASH (walk-in customer)', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: prodA1Id, quantity: 2 }],
        paymentMethod: 'CASH',
        payments: [{ amount: 900, method: 'CASH' }],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalAmount).toBe(900);
    expect(res.body.data.invoiceNumber).toBeDefined();

    // Verify stock was reduced from 20 to 18
    const updatedProd = await ProductModel.findById(prodA1Id);
    expect(updatedProd?.currentStock).toBe(18);

    // Verify stock movement entry was recorded
    const movements = await StockMovementModel.find({ shopId: shopAId, referenceType: 'SALE' });
    expect(movements.length).toBeGreaterThanOrEqual(1);
  });

  it('5. Successfully checks out multiple products with UPI and customer linked', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .send({
        customerId: custAId,
        items: [
          { productId: prodA1Id, quantity: 1 }, // 450
          { productId: prodA2Id, quantity: 2 }, // 360
        ],
        discountType: 'FLAT',
        discountValue: 10, // subtotal 810 - 10 = 800
        taxRate: 5, // 800 * 5% = 40 => Total 840
        paymentMethod: 'UPI',
        payments: [{ amount: 840, method: 'UPI', referenceNumber: 'UPI987654321' }],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalAmount).toBe(840);
    expect(res.body.data.invoiceNumber).toBeDefined();

    completedSaleId = res.body.data.id;
  });

  it('6. Fetches complete printable receipt data via GET /api/v1/sales/:id/receipt without rendering null', async () => {
    const res = await request(app)
      .get(`/api/v1/sales/${completedSaleId}/receipt`)
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.shop).toBeDefined();
    expect(res.body.data.shop.name).toBe('Shop A Kirana');
    expect(res.body.data.sale).toBeDefined();
    expect(res.body.data.sale.invoiceNumber).toBeDefined();
    expect(res.body.data.sale.items.length).toBe(2);
    expect(res.body.data.sale.customer.name).toBe('Aakash Verma');
    expect(res.body.data.sale.payments.length).toBe(1);
    expect(res.body.data.sale.payments[0].method).toBe('UPI');
  });

  it('7. Enforces idempotency: repeated request with same x-idempotency-key does not duplicate sale or stock deduction', async () => {
    const key = `idempotent-test-${Date.now()}`;

    // Initial stock of prodA2 is 8 (10 - 2)
    const stockBefore = await ProductModel.findById(prodA2Id);
    const initialStock = stockBefore?.currentStock;

    // First request
    const res1 = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .set('x-idempotency-key', key)
      .send({
        items: [{ productId: prodA2Id, quantity: 1 }],
        paymentMethod: 'CASH',
        payments: [{ amount: 180, method: 'CASH' }],
      });

    expect(res1.status).toBe(201);
    const saleId1 = res1.body.data.id;

    // Second request with same key
    const res2 = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${shopAOwnerToken}`)
      .set('x-shop-id', shopAId)
      .set('x-idempotency-key', key)
      .send({
        items: [{ productId: prodA2Id, quantity: 1 }],
        paymentMethod: 'CASH',
        payments: [{ amount: 180, method: 'CASH' }],
      });

    expect(res2.status).toBe(200);
    expect(res2.body.data.id).toBe(saleId1);

    // Stock should have only been deducted once (by 1)
    const stockAfter = await ProductModel.findById(prodA2Id);
    expect(stockAfter?.currentStock).toBe(initialStock! - 1);
  });

  it('8. Enforces strict multi-tenant isolation: Shop B cannot access Shop A sale receipt', async () => {
    const res = await request(app)
      .get(`/api/v1/sales/${completedSaleId}/receipt`)
      .set('Authorization', `Bearer ${shopBCashierToken}`)
      .set('x-shop-id', shopBId);

    // Must be 404 Not Found (or 403) to prevent cross-tenant information leakage
    expect([404, 403]).toContain(res.status);
    expect(res.body.success).toBe(false);
  });
});
