import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';

describe('Phase 3: DukaanOS POS Billing, Checkout & Sales Integration Tests', () => {
  let ownerAToken = '';
  let shopAId = '';

  let ownerBToken = '';
  let shopBId = '';

  let attaProductId = '';
  let saltProductId = '';
  let completedSaleId = '';
  let completedInvoiceNumber = '';

  beforeAll(async () => {
    // Clean test database tables
    await prisma.stockMovement.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.saleItem.deleteMany();
    await prisma.sale.deleteMany();
    await prisma.idempotencyKey.deleteMany();
    await prisma.product.deleteMany();
    await prisma.productCategory.deleteMany();
    await prisma.shopMember.deleteMany();
    await prisma.shop.deleteMany();
    await prisma.user.deleteMany();

    // 1. Register Owner A with Shop A
    const resA = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Ramesh Sharma',
        phone: '9876543210',
        email: 'ramesh@sharmakiranastore.in',
        password: 'password123',
        shopName: 'Sharma Kirana Store',
        language: 'hi',
      });
    ownerAToken = resA.body.data.token;
    shopAId = resA.body.data.shop.id;

    // 2. Register Owner B with Shop B
    const resB = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Suresh Patel',
        phone: '9876543211',
        email: 'suresh@patelgeneral.in',
        password: 'password123',
        shopName: 'Patel General Store',
        language: 'en',
      });
    ownerBToken = resB.body.data.token;
    shopBId = resB.body.data.shop.id;

    // 3. Create test products in Shop A with known stock & prices
    // Atta: Price 250, Purchase 200, Stock 50
    const prod1 = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Aashirvaad Atta 5kg',
        sku: 'ATTA-5KG',
        barcode: '8901030382910',
        unit: 'PACK',
        purchaseCost: 200.0,
        sellingPrice: 250.0,
        openingStock: 50,
      });
    attaProductId = prod1.body.data.id;

    // Tata Salt: Price 30, Purchase 20, Stock 100
    const prod2 = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Tata Salt 1kg',
        sku: 'SALT-1KG',
        barcode: '8901058852334',
        unit: 'PACK',
        purchaseCost: 20.0,
        sellingPrice: 30.0,
        openingStock: 100,
      });
    saltProductId = prod2.body.data.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  /* ---------------- POS PRODUCTS SEARCH ---------------- */

  it('GET /api/v1/pos/products should return available catalog for POS billing', async () => {
    const res = await request(app)
      .get('/api/v1/pos/products?search=Atta')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].id).toBe(attaProductId);
    expect(Number(res.body.data[0].sellingPrice)).toBe(250);
  });

  /* ---------------- SUCCESSFUL CASH CHECKOUT ---------------- */

  it('POST /api/v1/sales should complete cash checkout with atomic stock deduction', async () => {
    // Buy 2 bags of Atta (2 * 250 = 500) and 3 packets of Salt (3 * 30 = 90) = 590
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [
          { productId: attaProductId, quantity: 2 },
          { productId: saltProductId, quantity: 3 },
        ],
        paymentMethod: 'CASH',
        notes: 'Counter sale cash',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.totalAmount)).toBe(590);
    expect(res.body.data.paymentStatus).toBe('PAID');
    expect(res.body.data.invoiceNumber).toMatch(/^INV-\d+$/);

    completedSaleId = res.body.data.id;
    completedInvoiceNumber = res.body.data.invoiceNumber;

    // Verify inventory deduction in database:
    // Atta: was 50 -> now 48
    const atta = await prisma.product.findUnique({ where: { id: attaProductId } });
    expect(Number(atta?.currentStock)).toBe(48);

    // Salt: was 100 -> now 97
    const salt = await prisma.product.findUnique({ where: { id: saltProductId } });
    expect(Number(salt?.currentStock)).toBe(97);

    // Verify StockMovement SALE_OUT was recorded
    const movements = await prisma.stockMovement.findMany({
      where: { referenceId: completedSaleId, type: 'SALE_OUT' },
    });
    expect(movements.length).toBe(2);

    // Verify Payment table record exists
    const payment = await prisma.payment.findFirst({
      where: { saleId: completedSaleId },
    });
    expect(payment).toBeDefined();
    expect(Number(payment?.amount)).toBe(590);
    expect(payment?.method).toBe('CASH');
  });

  /* ---------------- UPI & SPLIT PAYMENTS ---------------- */

  it('POST /api/v1/sales should record UPI payment with reference number', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: attaProductId, quantity: 1 }],
        paymentMethod: 'UPI',
        payments: [
          {
            method: 'UPI',
            amount: 250,
            referenceNumber: 'UPI/20261023/12345678',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.totalAmount)).toBe(250);
    expect(res.body.data.payments[0].referenceNumber).toBe('UPI/20261023/12345678');
  });

  it('POST /api/v1/sales should complete split payment (CASH + UPI)', async () => {
    // 2 bags of Atta = 500. Split: 200 Cash + 300 UPI
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: attaProductId, quantity: 2 }],
        paymentMethod: 'SPLIT',
        payments: [
          { method: 'CASH', amount: 200 },
          { method: 'UPI', amount: 300, referenceNumber: 'UPI/SPLIT/999' },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.totalAmount)).toBe(500);
    expect(res.body.data.payments.length).toBe(2);
  });

  it('POST /api/v1/sales should REJECT checkout when split payments do not match grand total', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: attaProductId, quantity: 1 }], // Total 250
        paymentMethod: 'SPLIT',
        payments: [
          { method: 'CASH', amount: 100 },
          { method: 'UPI', amount: 100 }, // Total 200 != 250
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('mismatch');
  });

  /* ---------------- INSUFFICIENT STOCK & VALIDATION ---------------- */

  it('POST /api/v1/sales should REJECT checkout when requested quantity exceeds available stock', async () => {
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: attaProductId, quantity: 500 }], // Only ~45 available
        paymentMethod: 'CASH',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Insufficient stock');
  });

  /* ---------------- IDEMPOTENCY PROTECTION ---------------- */

  it('POST /api/v1/sales should return cached response for duplicate idempotencyKey without double deduction', async () => {
    const idempotencyKey = 'unique-cart-session-key-12345';

    // Current stock of salt
    const saltBefore = await prisma.product.findUnique({ where: { id: saltProductId } });
    const stockBefore = Number(saltBefore?.currentStock);

    // First request
    const res1 = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: saltProductId, quantity: 2 }],
        paymentMethod: 'CASH',
        idempotencyKey,
      });

    expect(res1.status).toBe(201);
    const invoiceNum1 = res1.body.data.invoiceNumber;

    // Second request with SAME idempotencyKey (network retry simulation)
    const res2 = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: saltProductId, quantity: 2 }],
        paymentMethod: 'CASH',
        idempotencyKey,
      });

    expect(res2.status).toBe(200);
    expect(res2.body.data.invoiceNumber).toBe(invoiceNum1);

    // Verify stock only deducted ONCE (2 units, not 4)
    const saltAfter = await prisma.product.findUnique({ where: { id: saltProductId } });
    expect(Number(saltAfter?.currentStock)).toBe(stockBefore - 2);
  });

  /* ---------------- RECEIPT & SALES HISTORY ---------------- */

  it('GET /api/v1/sales/:id/receipt should return receipt data with shop details', async () => {
    const res = await request(app)
      .get(`/api/v1/sales/${completedSaleId}/receipt`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.shop.name).toBe('Sharma Kirana Store');
    expect(res.body.data.sale.invoiceNumber).toBe(completedInvoiceNumber);
    expect(res.body.data.sale.items.length).toBe(2);
  });

  it('GET /api/v1/sales should list sales with search and date filter', async () => {
    const res = await request(app)
      .get(`/api/v1/sales?search=${completedInvoiceNumber}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.items.length).toBe(1);
    expect(res.body.data.items[0].id).toBe(completedSaleId);
  });

  /* ---------------- SAFE CANCELLATION & STOCK RESTORATION ---------------- */

  it('POST /api/v1/sales/:id/cancel should cancel sale and atomically restore product stock', async () => {
    const attaBefore = await prisma.product.findUnique({ where: { id: attaProductId } });
    const attaStockBefore = Number(attaBefore?.currentStock);

    const res = await request(app)
      .post(`/api/v1/sales/${completedSaleId}/cancel`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        reason: 'Customer returned items immediately due to wrong size',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('CANCELLED');

    // Verify stock restored (Atta had 2 bags in completedSaleId)
    const attaAfter = await prisma.product.findUnique({ where: { id: attaProductId } });
    expect(Number(attaAfter?.currentStock)).toBe(attaStockBefore + 2);

    // Verify RETURN_IN StockMovement created
    const returnMovement = await prisma.stockMovement.findFirst({
      where: { referenceId: completedSaleId, type: 'RETURN_IN' },
    });
    expect(returnMovement).toBeDefined();
    expect(returnMovement?.reason).toContain('Customer returned items');
  });

  it('POST /api/v1/sales/:id/cancel should REJECT duplicate cancellation', async () => {
    const res = await request(app)
      .post(`/api/v1/sales/${completedSaleId}/cancel`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        reason: 'Attempting second cancel',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('already been cancelled');
  });

  /* ---------------- CROSS-TENANT ISOLATION ---------------- */

  it('CRITICAL SECURITY: Owner B cannot read or cancel Shop A sales', async () => {
    // Owner B attempts to read Shop A receipt
    const res1 = await request(app)
      .get(`/api/v1/sales/${completedSaleId}/receipt`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopAId);

    expect(res1.status).toBe(403);

    // Owner B attempts to cancel Shop A sale
    const res2 = await request(app)
      .post(`/api/v1/sales/${completedSaleId}/cancel`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopAId)
      .send({ reason: 'Hacker cancel' });

    expect(res2.status).toBe(403);
  });
});
