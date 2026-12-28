import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { ProductModel, CustomerModel } from '../models/index.js';

describe('Phase 8: Production Hardening, Security, Idempotency & Financial Audits', () => {
  let ownerAToken = '';
  let ownerAId = '';
  let shopAId = '';

  let ownerBToken = '';
  let shopBId = '';

  let cashierToken = '';
  let cashierMemberId = '';

  let productAId = '';
  let customerAId = '';
  let supplierAId = '';

  beforeAll(async () => {
    await setupTestDB();

    // 1. Setup Shop A (Owner A)
    const resA = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Ramprasad Kirana',
        phone: '9870000001',
        email: 'ramprasad@kirana.in',
        password: 'password123',
        shopName: 'Ramprasad General Store',
        language: 'hi',
      });
    ownerAToken = resA.body.data.token;
    ownerAId = resA.body.data.user.id;
    shopAId = resA.body.data.shop.id;

    // 2. Setup Shop B (Owner B) for cross-tenant testing
    const resB = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Shyam Trader',
        phone: '9870000002',
        email: 'shyam@traders.in',
        password: 'password123',
        shopName: 'Shyam Provisions',
        language: 'en',
      });
    ownerBToken = resB.body.data.token;
    shopBId = resB.body.data.shop.id;

    // 3. Create Product in Shop A (10 units in stock)
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Fortune Sunlite Sunflower Oil 1L',
        sku: 'OIL-FORT-1L',
        barcode: '8901234567890',
        purchaseCost: 110,
        sellingPrice: 140,
        openingStock: 10,
        lowStockThreshold: 3,
        unit: 'PACK',
      });
    productAId = prodRes.body.data.id;

    // 4. Create Customer in Shop A
    const custRes = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Manoj Kumar',
        phone: '9870000010',
        openingBalance: 0,
      });
    customerAId = custRes.body.data.id;

    // 5. Create Supplier in Shop A with payable balance
    const suppRes = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Adani Wilmar Agency',
        phone: '9870000020',
        openingBalance: 1000,
      });
    supplierAId = suppRes.body.data.id;

    // 6. Create Cashier in Shop A
    const staffRes = await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Kishore Cashier',
        phone: '9870000030',
        role: 'CASHIER',
        password: 'cashierpass123',
      });
    cashierMemberId = staffRes.body.data.id;

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: '9870000030',
        password: 'cashierpass123',
      });
    cashierToken = loginRes.body.data.token;
  });

  describe('1. Authentication & Security Edge Cases', () => {
    it('should reject expired JWT token with 401', async () => {
      const jwtSecret = process.env.JWT_SECRET || 'fallback-secret-for-development';
      const expiredToken = jwt.sign(
        { userId: ownerAId },
        jwtSecret,
        { expiresIn: '-1s' }
      );

      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should reject tampered JWT signature with 401', async () => {
      const forgedToken = jwt.sign(
        { userId: ownerAId },
        'wrong-secret-key-12345678901234567890',
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${forgedToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should validate Indian mobile numbers and reject invalid formats (400)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Invalid Phone User',
          phone: '12345', // Invalid
          password: 'password123',
          shopName: 'Test Store',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. POS Checkout Idempotency & Concurrency', () => {
    it('should enforce idempotency: duplicate checkout with same key returns cached response without duplicate stock deduction', async () => {
      const testKey = 'idem-checkout-unique-99999';

      // 1st request with idempotency key
      const res1 = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          items: [{ productId: productAId, quantity: 2 }],
          paymentMethod: 'CASH',
          idempotencyKey: testKey,
        });

      expect(res1.status).toBe(201);
      const invoice1 = res1.body.data.invoiceNumber;
      expect(invoice1).toBeDefined();

      // Check stock after 1st request (10 - 2 = 8)
      const prodCheck1 = await ProductModel.findById(productAId);
      expect(Number(prodCheck1?.currentStock)).toBe(8);

      // 2nd request with EXACT same idempotency key (network retry simulation)
      const res2 = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          items: [{ productId: productAId, quantity: 2 }],
          paymentMethod: 'CASH',
          idempotencyKey: testKey,
        });

      // Must return same response
      expect([200, 201]).toContain(res2.status);
      expect(res2.body.data.invoiceNumber).toBe(invoice1);

      // Stock must NOT be deducted twice (stays at 8, not 6!)
      const prodCheck2 = await ProductModel.findById(productAId);
      expect(Number(prodCheck2?.currentStock)).toBe(8);
    });

    it('should abort checkout if requested quantity exceeds current stock (concurrency guard)', async () => {
      // Current stock is 8. Attempting to purchase 15.
      const res = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          items: [{ productId: productAId, quantity: 15 }],
          paymentMethod: 'CASH',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Insufficient stock');
    });
  });

  describe('3. Financial Accounting Correctness', () => {
    it('Customer Udhaar Collection: cash received is recorded but NOT counted as a new sale', async () => {
      // Step A: Record Udhaar sale of 1 bottle (₹140) to Manoj
      await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          customerId: customerAId,
          items: [{ productId: productAId, quantity: 1 }],
          paymentMethod: 'CREDIT',
        });

      // Initial reports check
      const rep1 = await request(app)
        .get('/api/v1/reports/dashboard?period=today')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      const salesBefore = rep1.body.data.summary.completedSales;
      const salesCountBefore = rep1.body.data.summary.completedSalesCount;

      // Step B: Manoj repays ₹100 of his Udhaar
      const payRes = await request(app)
        .post(`/api/v1/customers/${customerAId}/payments`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          amount: 100,
          method: 'CASH',
          notes: 'Partial Udhaar payment',
        });

      expect(payRes.status).toBe(201);

      // Step C: Verify reports
      const rep2 = await request(app)
        .get('/api/v1/reports/dashboard?period=today')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      const summary = rep2.body.data.summary;
      // CRITICAL ACCOUNTING CHECK: Sales must NOT increase from collection
      expect(summary.completedSales).toBe(salesBefore);
      expect(summary.completedSalesCount).toBe(salesCountBefore);
      // Customer balance must be reduced by 100
      const customer = await CustomerModel.findById(customerAId);
      expect(Number(customer?.currentBalance)).toBe(40); // 140 - 100 = 40
    });

    it('Supplier Payment: recorded in payable ledger but NOT counted as an operating expense', async () => {
      // Step A: Record initial operating expense of ₹200 (Shop Rent)
      await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          title: 'Shop Maintenance',
          category: 'Repairs',
          amount: 200,
          paymentMethod: 'CASH',
        });

      // Step B: Record Supplier Payment of ₹500
      const suppPayRes = await request(app)
        .post(`/api/v1/suppliers/${supplierAId}/payments`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          amount: 500,
          paymentMethod: 'BANK_TRANSFER',
          referenceNumber: 'NEFT-123456',
        });

      expect(suppPayRes.status).toBe(201);

      // Step C: Verify dashboard expenses
      const rep = await request(app)
        .get('/api/v1/reports/dashboard?period=today')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      // Expenses must remain ₹200, NOT ₹700!
      expect(rep.body.data.summary.totalExpenses).toBe(200);
    });
  });

  describe('4. Deactivated Staff Access Revocation', () => {
    it('Suspended staff member immediately loses access to API routes (403)', async () => {
      // Verify Cashier initially can access POS
      const activeRes = await request(app)
        .get('/api/v1/pos/products')
        .set('Authorization', `Bearer ${cashierToken}`)
        .set('x-shop-id', shopAId);

      expect(activeRes.status).toBe(200);

      // Owner suspends the cashier
      const suspendRes = await request(app)
        .patch(`/api/v1/staff/${cashierMemberId}/status`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({ status: 'SUSPENDED' });

      expect(suspendRes.status).toBe(200);

      // Cashier immediately attempts an operation with their existing valid JWT
      const blockedRes = await request(app)
        .get('/api/v1/pos/products')
        .set('Authorization', `Bearer ${cashierToken}`)
        .set('x-shop-id', shopAId);

      expect(blockedRes.status).toBe(403);
      expect(blockedRes.body.message).toContain('Access denied');
    });
  });

  describe('5. Multi-Tenant Cross-Shop Negative Tests', () => {
    it('Cross-tenant: User from Shop B cannot view or modify Shop A products', async () => {
      // Attempt to view Shop A product with Shop B token
      const viewRes = await request(app)
        .get(`/api/v1/products/${productAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect([403, 404]).toContain(viewRes.status);

      // Attempt to modify Shop A product
      const patchRes = await request(app)
        .patch(`/api/v1/products/${productAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId)
        .send({ sellingPrice: 999 });

      expect([403, 404]).toContain(patchRes.status);
    });

    it('Cross-tenant: User from Shop B cannot access Shop A customers or ledger', async () => {
      const res = await request(app)
        .get(`/api/v1/customers/${customerAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect([403, 404]).toContain(res.status);
    });

    it('Cross-tenant: User from Shop B cannot access Shop A suppliers', async () => {
      const res = await request(app)
        .get(`/api/v1/suppliers/${supplierAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect([403, 404]).toContain(res.status);
    });
  });

  describe('6. Production Observability & Health Probes', () => {
    it('should include x-request-id correlation header in every response', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.headers['x-request-id']).toBeDefined();
    });

    it('should return health status with database connectivity and latency probe', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('UP');
      expect(res.body.data.database).toBe('CONNECTED');
      expect(typeof res.body.data.databaseLatencyMs).toBe('number');
      expect(res.body.data.version).toBe('1.0.0');
    });
  });

  afterAll(async () => {
    await teardownTestDB();
  });
});
