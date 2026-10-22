import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';

describe('Phase 2: DukaanOS Products & Inventory Management Integration Tests', () => {
  let ownerAToken = '';
  let shopAId = '';

  let ownerBToken = '';
  let shopBId = '';

  let createdCategoryId = '';
  let createdProductId = '';

  beforeAll(async () => {
    // Clean test database tables
    await prisma.stockMovement.deleteMany();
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
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  /* ---------------- CATEGORIES TESTS ---------------- */

  it('GET /api/v1/categories should list default Kirana categories for Shop A', async () => {
    const res = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('POST /api/v1/categories should create a new category', async () => {
    const res = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Organic Pulses & Grains',
        description: 'Farm-fresh organic pulses',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Organic Pulses & Grains');
    createdCategoryId = res.body.data.id;
  });

  it('POST /api/v1/categories should reject duplicate category names (case-insensitive)', async () => {
    const res = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'organic pulses & grains',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('already exists');
  });

  /* ---------------- PRODUCTS CREATION & VALIDATION ---------------- */

  it('POST /api/v1/products should create product and record OPENING_STOCK movement', async () => {
    const res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Aashirvaad Shudh Chakki Atta 5kg',
        sku: 'ATT-5KG-001',
        barcode: '8901030382910',
        categoryId: createdCategoryId,
        unit: 'PACK',
        purchaseCost: 220.0,
        sellingPrice: 260.0,
        openingStock: 25,
        lowStockThreshold: 5,
        description: 'Whole wheat flour 5kg bag',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Aashirvaad Shudh Chakki Atta 5kg');
    expect(Number(res.body.data.currentStock)).toBe(25);
    createdProductId = res.body.data.id;

    // Verify StockMovement entry in database
    const movement = await prisma.stockMovement.findFirst({
      where: {
        shopId: shopAId,
        productId: createdProductId,
        type: 'OPENING_STOCK',
      },
    });

    expect(movement).toBeDefined();
    expect(Number(movement?.quantity)).toBe(25);
    expect(Number(movement?.previousStock)).toBe(0);
    expect(Number(movement?.newStock)).toBe(25);
  });

  it('POST /api/v1/products should reject duplicate SKU in same shop', async () => {
    const res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Fortune Chakki Atta 5kg',
        sku: 'ATT-5KG-001', // duplicate
        sellingPrice: 250.0,
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('SKU');
  });

  it('POST /api/v1/products should reject duplicate Barcode in same shop', async () => {
    const res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Fortune Chakki Atta 5kg',
        sku: 'ATT-5KG-002',
        barcode: '8901030382910', // duplicate barcode
        sellingPrice: 250.0,
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Barcode');
  });

  it('POST /api/v1/products should reject negative selling price', async () => {
    const res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Tata Salt 1kg',
        sellingPrice: -10.0,
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  /* ---------------- PRODUCTS LIST & FILTERS ---------------- */

  it('GET /api/v1/products should list and search products with pagination', async () => {
    const res = await request(app)
      .get('/api/v1/products?search=Aashirvaad&page=1&limit=10')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.items.length).toBe(1);
    expect(res.body.data.items[0].id).toBe(createdProductId);
    expect(res.body.data.pagination.total).toBe(1);
  });

  it('GET /api/v1/products/:id should return product details and stock movement history', async () => {
    const res = await request(app)
      .get(`/api/v1/products/${createdProductId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(createdProductId);
    expect(res.body.data.stockMovements.length).toBeGreaterThan(0);
    expect(res.body.data.stockValuation).toBe(25 * 220); // 5500
  });

  /* ---------------- INVENTORY ADJUSTMENTS TESTS ---------------- */

  it('POST /api/v1/inventory/adjustments should increase stock with reason', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: createdProductId,
        action: 'ADD',
        quantity: 15,
        reason: 'Received shipment from supplier Sharma Traders',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.product.currentStock)).toBe(40); // 25 + 15
    expect(res.body.data.movement.type).toBe('ADJUSTMENT_UP');
  });

  it('POST /api/v1/inventory/adjustments should record DAMAGED_EXPIRED goods', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: createdProductId,
        action: 'DAMAGED_EXPIRED',
        quantity: 2,
        reason: 'Rats damaged 2 packets in storage area',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.product.currentStock)).toBe(38); // 40 - 2
    expect(res.body.data.movement.type).toBe('DAMAGED_EXPIRED');
  });

  it('POST /api/v1/inventory/adjustments should REJECT negative stock adjustment', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: createdProductId,
        action: 'REDUCE',
        quantity: 100, // Current stock is 38, deducting 100 would result in -62
        reason: 'Manual deduction mistake',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Negative stock rejected');

    // Confirm product stock was not changed
    const product = await prisma.product.findUnique({
      where: { id: createdProductId },
    });
    expect(Number(product?.currentStock)).toBe(38);
  });

  it('POST /api/v1/inventory/adjustments should REJECT adjustment without reason', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: createdProductId,
        action: 'REDUCE',
        quantity: 1,
        reason: '',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/inventory should report accurate inventory summary & valuation', async () => {
    const res = await request(app)
      .get('/api/v1/inventory')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.summary.totalProducts).toBe(1);
    expect(res.body.data.summary.totalValuation).toBe(38 * 220); // 8360
    expect(res.body.data.items[0].currentStock).toBe(38);
  });

  it('GET /api/v1/inventory/movements should list all recorded stock movements', async () => {
    const res = await request(app)
      .get(`/api/v1/inventory/movements?productId=${createdProductId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    // Should have: OPENING_STOCK, ADJUSTMENT_UP, DAMAGED_EXPIRED
    expect(res.body.data.items.length).toBe(3);
  });

  /* ---------------- CATEGORY SAFE DELETION ---------------- */

  it('DELETE /api/v1/categories/:id should REJECT deletion when in use by active products', async () => {
    const res = await request(app)
      .delete(`/api/v1/categories/${createdCategoryId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('in use');
  });

  /* ---------------- PRODUCT ARCHIVAL ---------------- */

  it('DELETE /api/v1/products/:id should safely archive product (soft delete)', async () => {
    const res = await request(app)
      .delete(`/api/v1/products/${createdProductId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const product = await prisma.product.findUnique({
      where: { id: createdProductId },
    });
    expect(product?.isActive).toBe(false);

    // Now category can be deleted safely since active product count is 0
    const catDelRes = await request(app)
      .delete(`/api/v1/categories/${createdCategoryId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(catDelRes.status).toBe(200);
  });

  /* ---------------- CROSS-TENANT ISOLATION ---------------- */

  it('CRITICAL SECURITY: Owner B cannot read or modify Shop A products', async () => {
    // Owner B attempts to view Shop A product
    const getRes = await request(app)
      .get(`/api/v1/products/${createdProductId}`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopAId); // Owner B attempting to impersonate Shop A

    expect(getRes.status).toBe(403);
    expect(getRes.body.success).toBe(false);

    // Owner B attempts to adjust Shop A product stock
    const adjustRes = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: createdProductId,
        action: 'ADD',
        quantity: 10,
        reason: 'Hacked stock increment',
      });

    expect(adjustRes.status).toBe(403);
    expect(adjustRes.body.success).toBe(false);
  });
});
