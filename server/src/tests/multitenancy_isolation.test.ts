import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';

describe('DukaanOS — Multi-Shop Owner Accounts & Strict Data Isolation Test Suite', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  // Owner A (Sharma General Store)
  let ownerAToken: string;
  let ownerAId: string;
  let shopAId: string;

  // Owner B (Gupta Kirana Store)
  let ownerBToken: string;
  let ownerBId: string;
  let shopBId: string;

  // Owner C (Verma Fashion Store)
  let ownerCToken: string;
  let ownerCId: string;
  let shopCId: string;

  // Staff in Shop A (Cashier)
  let cashierAToken: string;
  let cashierAId: string;

  // Owner A's second shop (Sharma Electronics)
  let shopA2Id: string;

  // Test Entities
  let productAId: string;
  let productBId: string;
  let customerAId: string;
  let customerBId: string;
  let supplierAId: string;
  let supplierBId: string;
  let saleAId: string;
  let purchaseAId: string;
  let expenseAId: string;

  describe('1. Multiple Independent Shop Owners Registration & Onboarding', () => {
    it('should register Owner A with Sharma General Store', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Ramesh Sharma',
          phone: '9811111111',
          email: 'sharma@example.com',
          password: 'Password@123',
          shopName: 'Sharma General Store',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.shop).toBeDefined();
      expect(res.body.data.shop.name).toBe('Sharma General Store');

      ownerAToken = res.body.data.token;
      ownerAId = res.body.data.user.id;
      shopAId = res.body.data.shop.id;
    });

    it('should register Owner B with Gupta Kirana Store', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Suresh Gupta',
          phone: '9822222222',
          email: 'gupta@example.com',
          password: 'Password@123',
          shopName: 'Gupta Kirana Store',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.shop).toBeDefined();
      expect(res.body.data.shop.name).toBe('Gupta Kirana Store');

      ownerBToken = res.body.data.token;
      ownerBId = res.body.data.user.id;
      shopBId = res.body.data.shop.id;

      expect(shopBId).not.toBe(shopAId);
    });

    it('should register Owner C with Verma Fashion Store', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Vikram Verma',
          phone: '9833333333',
          email: 'verma@example.com',
          password: 'Password@123',
          shopName: 'Verma Fashion Store',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.shop.name).toBe('Verma Fashion Store');

      ownerCToken = res.body.data.token;
      ownerCId = res.body.data.user.id;
      shopCId = res.body.data.shop.id;

      expect(shopCId).not.toBe(shopAId);
      expect(shopCId).not.toBe(shopBId);
    });
  });

  describe('2. Shop Context Authentication & Membership Verification', () => {
    it('Owner A cannot query Shop B by supplying Shop B ID in x-shop-id header (403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/v1/shops/${shopBId}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopBId);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not an active member/i);
    });

    it('Owner B cannot query Shop A by supplying Shop A ID in x-shop-id header (403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/v1/shops/${shopAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not an active member/i);
    });

    it('Request with missing x-shop-id header fails securely (400 Bad Request)', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${ownerAToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Shop ID is required/i);
    });
  });

  describe('3. Products & Categories Multi-Tenant Isolation', () => {
    it('Owner A creates Product A in Shop A', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          name: 'Aashirvaad Atta 5kg',
          sku: 'ATTA-05',
          barcode: '890103000001',
          unit: 'PACK',
          purchaseCost: 210,
          sellingPrice: 250,
          openingStock: 20,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Aashirvaad Atta 5kg');
      productAId = res.body.data.id;
    });

    it('Owner B creates Product B in Shop B with identical SKU (tenant-scoped uniqueness)', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId)
        .send({
          name: 'Fortune Chakki Atta 5kg',
          sku: 'ATTA-05', // Same SKU as Shop A!
          barcode: '890103000002',
          unit: 'PACK',
          purchaseCost: 200,
          sellingPrice: 240,
          openingStock: 15,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Fortune Chakki Atta 5kg');
      expect(res.body.data.sku).toBe('ATTA-05');
      productBId = res.body.data.id;
    });

    it('Owner A cannot see Product B in their product catalog', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(200);
      const names = res.body.data.items.map((p: any) => p.name);
      expect(names).toContain('Aashirvaad Atta 5kg');
      expect(names).not.toContain('Fortune Chakki Atta 5kg');
    });

    it('Owner B cannot see Product A in their product catalog', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect(res.status).toBe(200);
      const names = res.body.data.items.map((p: any) => p.name);
      expect(names).toContain('Fortune Chakki Atta 5kg');
      expect(names).not.toContain('Aashirvaad Atta 5kg');
    });

    it('Owner A cannot fetch Product B directly by ID', async () => {
      const res = await request(app)
        .get(`/api/v1/products/${productBId}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(404);
    });

    it('Owner A cannot update Product B (cross-tenant update rejection)', async () => {
      const res = await request(app)
        .patch(`/api/v1/products/${productBId}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({ name: 'Hacked Atta' });

      expect(res.status).toBe(404);
    });

    it('Owner A cannot archive or delete Product B', async () => {
      const res = await request(app)
        .delete(`/api/v1/products/${productBId}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(404);
    });
  });

  describe('4. Customers & Khata Ledger Multi-Tenant Isolation', () => {
    const sharedPhone = '9876543210';

    it('Owner A creates Customer A in Shop A with phone 9876543210', async () => {
      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          name: 'Anil Kumar (Sharma Store Customer)',
          phone: sharedPhone,
          creditLimit: 5000,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Anil Kumar (Sharma Store Customer)');
      customerAId = res.body.data.id;
    });

    it('Owner B creates Customer B in Shop B with identical phone 9876543210 without colliding', async () => {
      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId)
        .send({
          name: 'Sunil Verma (Gupta Store Customer)',
          phone: sharedPhone,
          creditLimit: 3000,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Sunil Verma (Gupta Store Customer)');
      customerBId = res.body.data.id;
      expect(customerBId).not.toBe(customerAId);
    });

    it('Owner A sees only Customer A in customer directory', async () => {
      const res = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(200);
      const names = res.body.data.items.map((c: any) => c.name);
      expect(names).toContain('Anil Kumar (Sharma Store Customer)');
      expect(names).not.toContain('Sunil Verma (Gupta Store Customer)');
    });

    it('Owner A cannot view Customer B details or ledger', async () => {
      const res = await request(app)
        .get(`/api/v1/customers/${customerBId}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(404);
    });

    it('Owner A cannot update Customer B or mutate their credit balance', async () => {
      const res = await request(app)
        .patch(`/api/v1/customers/${customerBId}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({ name: 'Cross Tenant Tampered' });

      expect(res.status).toBe(404);
    });
  });

  describe('5. Sales, POS & Transaction Cross-Tenant Isolation', () => {
    it('Sale checkout in Shop A succeeds with Shop A product and customer', async () => {
      const res = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          items: [{ productId: productAId, quantity: 2 }],
          paymentMethod: 'CASH',
          customerId: customerAId,
        });

      if (res.status !== 201) {
        console.error('SALE A ERROR:', JSON.stringify(res.body));
      }
      expect(res.status).toBe(201);
      expect(Number(res.body.data.totalAmount)).toBe(500);
      saleAId = res.body.data.id;
    });

    it('CRITICAL: Sale in Shop A referencing Product B from Shop B is REJECTED', async () => {
      const res = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          items: [{ productId: productBId, quantity: 1 }],
          paymentMethod: 'CASH',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/not found or inactive in this shop/i);
    });

    it('CRITICAL: Sale in Shop A referencing Customer B from Shop B is REJECTED', async () => {
      const res = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          items: [{ productId: productAId, quantity: 1 }],
          paymentMethod: 'CREDIT',
          customerId: customerBId,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Customer not found in this shop/i);
    });

    it('Owner B cannot view Sale A history or invoice', async () => {
      const res = await request(app)
        .get(`/api/v1/sales/${saleAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect(res.status).toBe(404);
    });

    it('Owner B sales list contains 0 sales and does not leak Sale A', async () => {
      const res = await request(app)
        .get('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBe(0);
    });
  });

  describe('6. Suppliers, Purchases & Expenses Multi-Tenant Isolation', () => {
    it('Owner A creates Supplier A in Shop A', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          name: 'Delhi Wholesale Depot',
          phone: '9988776655',
          contactPerson: 'Harish Bhai',
        });

      expect(res.status).toBe(201);
      supplierAId = res.body.data.id;
    });

    it('Owner B creates Supplier B in Shop B', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId)
        .send({
          name: 'Jaipur Grain Mandi',
          phone: '9988776655', // Identical phone supported across shops
        });

      expect(res.status).toBe(201);
      supplierBId = res.body.data.id;
    });

    it('CRITICAL: Purchase bill in Shop A referencing Supplier B from Shop B is REJECTED', async () => {
      const res = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          supplierId: supplierBId,
          paymentMethod: 'CASH',
          items: [
            {
              productName: 'Mustard Oil 1L',
              quantity: 10,
              unitCost: 110,
            },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Supplier not found in this shop/i);
    });

    it('CRITICAL: Purchase bill in Shop A referencing Product B from Shop B is REJECTED', async () => {
      const res = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          supplierId: supplierAId,
          paymentMethod: 'CASH',
          items: [
            {
              productId: productBId,
              productName: 'Fortune Chakki Atta 5kg',
              quantity: 5,
              unitCost: 200,
            },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/does not belong to this shop/i);
    });

    it('Owner A records Purchase A and Expense A in Shop A', async () => {
      const purchaseRes = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          supplierId: supplierAId,
          paymentMethod: 'CASH',
          paidAmount: 1100,
          items: [
            {
              productName: 'Mustard Oil 1L',
              unit: 'LTR',
              sellingPrice: 130,
              quantity: 10,
              unitCost: 110,
            },
          ],
        });

      expect(purchaseRes.status).toBe(201);
      purchaseAId = purchaseRes.body.data.id;

      const expenseRes = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          title: 'Electricity Bill Oct',
          category: 'Electricity',
          amount: 1500,
          paymentMethod: 'UPI',
        });

      expect(expenseRes.status).toBe(201);
      expenseAId = expenseRes.body.data.id;
    });

    it('Owner B cannot view Purchase A or Expense A', async () => {
      const pRes = await request(app)
        .get(`/api/v1/purchases/${purchaseAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);
      expect(pRes.status).toBe(404);

      const eRes = await request(app)
        .get(`/api/v1/expenses/${expenseAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);
      expect(eRes.status).toBe(404);
    });

    it('CRITICAL: Expense in Shop A referencing Supplier B from Shop B is REJECTED', async () => {
      const res = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          title: 'Packaging material',
          category: 'Packaging',
          amount: 500,
          paymentMethod: 'CASH',
          supplierId: supplierBId,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Supplier not found in this shop/i);
    });
  });

  describe('7. Inventory Adjustments & Stock Movement Isolation', () => {
    it('CRITICAL: Stock adjustment in Shop A targeting Product B from Shop B is REJECTED', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/adjust')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          productId: productBId,
          action: 'ADD',
          quantity: 10,
          reason: 'Attempted illicit stock adjustment',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Product not found in this shop/i);
    });
  });

  describe('8. Staff Permissions, Role Separation & Tenant Confinement', () => {
    it('Owner A adds a Cashier staff member to Shop A', async () => {
      const res = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          name: 'Mohan Lal (Cashier)',
          phone: '9844444444',
          password: 'Password@123',
          role: 'CASHIER',
        });

      expect(res.status).toBe(201);
      cashierAId = res.body.data.id;

      // Login as Cashier
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          identifier: '9844444444',
          password: 'Password@123',
        });

      expect(loginRes.status).toBe(200);
      cashierAToken = loginRes.body.data.token;
    });

    it('Cashier of Shop A cannot access Shop B (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${cashierAToken}`)
        .set('x-shop-id', shopBId);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/not an active member of this shop/i);
    });

    it('Cashier of Shop A cannot access Owner-only features (settings:write) in Shop A', async () => {
      const res = await request(app)
        .patch(`/api/v1/shops/${shopAId}`)
        .set('Authorization', `Bearer ${cashierAToken}`)
        .set('x-shop-id', shopAId)
        .send({ name: 'Tampered Name' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Access denied.*permission|do not have the required permissions/i);
    });

    it('Cashier of Shop A cannot manage staff or promote themselves', async () => {
      const res = await request(app)
        .patch(`/api/v1/staff/${cashierAId}/role`)
        .set('Authorization', `Bearer ${cashierAToken}`)
        .set('x-shop-id', shopAId)
        .send({ role: 'OWNER' });

      expect(res.status).toBe(403);
    });
  });

  describe('9. Multi-Shop Ownership for a Single User', () => {
    it('Owner A creates a second shop "Sharma Electronics" under the same user account', async () => {
      const res = await request(app)
        .post('/api/v1/shops')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({
          name: 'Sharma Electronics',
          phone: '9811111111',
          address: 'Shop 42, Nehru Place',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Sharma Electronics');
      shopA2Id = res.body.data.id;
      expect(shopA2Id).not.toBe(shopAId);
    });

    it('Owner A can list both owned shops via GET /api/v1/auth/me', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${ownerAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.shops.length).toBe(2);
      const shopNames = res.body.data.shops.map((s: any) => s.shop.name);
      expect(shopNames).toContain('Sharma General Store');
      expect(shopNames).toContain('Sharma Electronics');
    });

    it('When switched to Shop A2, products of Shop A1 are not visible', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopA2Id);

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBe(0);
    });

    it('Owner B cannot access Owner A second shop Shop A2 (403 Forbidden)', async () => {
      const res = await request(app)
        .get(`/api/v1/shops/${shopA2Id}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopA2Id);

      expect(res.status).toBe(403);
    });
  });

  describe('10. Financial Reports & Aggregate Isolation', () => {
    it('Reports for Shop A reflect only Shop A transactions', async () => {
      const res = await request(app)
        .get('/api/v1/reports/dashboard')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(200);
      expect(res.body.data.summary.completedSales).toBe(500); // Only Sale A (500)
      expect(res.body.data.summary.completedSalesCount).toBe(1);
    });

    it('Reports for Shop B reflect 0 transactions', async () => {
      const res = await request(app)
        .get('/api/v1/reports/dashboard')
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect(res.status).toBe(200);
      expect(res.body.data.summary.completedSales).toBe(0);
      expect(res.body.data.summary.completedSalesCount).toBe(0);
    });
  });
});
