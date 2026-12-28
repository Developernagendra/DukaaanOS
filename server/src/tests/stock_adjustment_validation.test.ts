import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, cleanTestDB, teardownTestDB } from './testHelper.js';
import { UserModel, ShopModel, ShopMemberModel, ProductModel, StockMovementModel } from '../models/index.js';
import { generateToken } from '../utils/jwt.js';

describe('Stock Adjustment Validation & Execution End-to-End Tests', () => {
  let shopAId: string;
  let shopBId: string;
  let ownerAToken: string;
  let ownerBToken: string;
  let productAId: string;
  let productBId: string;

  beforeAll(async () => {
    await setupTestDB();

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

    // Create a product in Shop A with initial stock 50
    const prodA = await ProductModel.create({
      shopId: shopAId,
      name: 'Basmati Rice 1kg',
      unit: 'KG',
      purchaseCost: 80,
      sellingPrice: 110,
      currentStock: 50,
      lowStockThreshold: 10,
      isActive: true,
    });
    productAId = prodA._id;

    // Create a product in Shop B
    const prodB = await ProductModel.create({
      shopId: shopBId,
      name: 'Wheat Flour 5kg',
      unit: 'PACK',
      purchaseCost: 150,
      sellingPrice: 200,
      currentStock: 20,
      lowStockThreshold: 5,
      isActive: true,
    });
    productBId = prodB._id;
  });

  afterAll(async () => {
    await cleanTestDB();
    await teardownTestDB();
  });

  /* ---------------- TEST 1: Increase stock with valid quantity (ADD) ---------------- */
  it('1. should successfully increase stock with valid quantity (ADD)', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'ADD',
        quantity: 25,
        reason: 'Received fresh stock delivery from grain distributor',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.product.currentStock)).toBe(75); // 50 + 25
    expect(res.body.data.movement.type).toBe('ADJUSTMENT_UP');
    expect(Number(res.body.data.movement.quantity)).toBe(25);
  });

  /* ---------------- TEST 2: Decrease stock with valid quantity (REDUCE) ---------------- */
  it('2. should successfully decrease stock with valid quantity (REDUCE)', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'REDUCE',
        quantity: 10,
        reason: 'Internal store sample display usage',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.product.currentStock)).toBe(65); // 75 - 10
    expect(res.body.data.movement.type).toBe('ADJUSTMENT_DOWN');
    expect(Number(res.body.data.movement.quantity)).toBe(-10);
  });

  /* ---------------- TEST 3: Record DAMAGED_EXPIRED goods ---------------- */
  it('3. should successfully deduct DAMAGED_EXPIRED goods', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'DAMAGED_EXPIRED',
        quantity: 5,
        reason: 'Rainwater leakage damaged 5 packets in storage area',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.product.currentStock)).toBe(60); // 65 - 5
    expect(res.body.data.movement.type).toBe('DAMAGED_EXPIRED');
    expect(Number(res.body.data.movement.quantity)).toBe(-5);
  });

  /* ---------------- TEST 4: Physical Recount with SET_COUNT ---------------- */
  it('4. should successfully set exact physical stock count with SET_COUNT', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'SET_COUNT',
        quantity: 45,
        reason: 'Monthly physical store inventory audit count',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.product.currentStock)).toBe(45);
    expect(Number(res.body.data.movement.previousStock)).toBe(60);
    expect(Number(res.body.data.movement.newStock)).toBe(45);
  });

  /* ---------------- TEST 5: SET_COUNT to 0 (Zero quantity permitted for SET_COUNT) ---------------- */
  it('5. should allow SET_COUNT to 0 when store has zero remaining stock', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'SET_COUNT',
        quantity: 0,
        reason: 'Physical recount found shelves completely empty',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.product.currentStock)).toBe(0);
    expect(Number(res.body.data.movement.newStock)).toBe(0);
  });

  /* ---------------- TEST 6: Reject 0 quantity for ADD/REDUCE/DAMAGED_EXPIRED ---------------- */
  it('6. should reject quantity of 0 for ADD action with friendly validation message', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'ADD',
        quantity: 0,
        reason: 'Accidental zero addition click',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Quantity must be greater than zero');
  });

  /* ---------------- TEST 7: Support decimal quantity (e.g. 2.5 KG) ---------------- */
  it('7. should accurately adjust fractional/decimal quantities without precision loss', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'ADD',
        quantity: 12.75,
        reason: 'Received open sack with 12.75 kg remaining',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Number(res.body.data.product.currentStock)).toBe(12.75); // 0 + 12.75
  });

  /* ---------------- TEST 8: Reject negative quantity in payload ---------------- */
  it('8. should reject negative input quantity', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'ADD',
        quantity: -10,
        reason: 'Negative quantity test',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Quantity cannot be negative');
  });

  /* ---------------- TEST 9: Reject deduction beyond available stock ---------------- */
  it('9. should reject deduction beyond available stock (prevent negative stock)', async () => {
    // Current stock is 12.75, trying to deduct 50
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'REDUCE',
        quantity: 50,
        reason: 'Attempting excessive deduction',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Negative stock rejected');

    // Verify stock in database remains unchanged
    const prod = await ProductModel.findById(productAId);
    expect(Number(prod?.currentStock)).toBe(12.75);
  });

  /* ---------------- TEST 10: Reject missing product ID or nonexistent product ---------------- */
  it('10. should reject missing product ID with 400', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: '',
        action: 'ADD',
        quantity: 5,
        reason: 'Missing product test',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Product ID is required');
  });

  it('10b. should return 400 for nonexistent product ID', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: 'nonexistent-prod-id',
        action: 'ADD',
        quantity: 5,
        reason: 'Valid reason for nonexistent product',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Product not found in this shop');
  });

  /* ---------------- TEST 11: Reject missing/short reason ---------------- */
  it('11. should reject reason shorter than 3 characters', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'ADD',
        quantity: 5,
        reason: 'ok', // only 2 chars
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('A reason of at least 3 characters is required');
  });

  /* ---------------- TEST 12: Reject invalid action type ---------------- */
  it('12. should reject invalid action type', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productAId,
        action: 'INVALID_TYPE',
        quantity: 5,
        reason: 'Invalid action type test',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Invalid adjustment type');
  });

  /* ---------------- TEST 13: Multi-tenant protection (cross-shop access) ---------------- */
  it('13. should prevent Owner A from adjusting Shop B product', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/adjust')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: productBId, // Product belongs to Shop B
        action: 'ADD',
        quantity: 10,
        reason: 'Malicious cross-shop stock tamper attempt',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Product not found in this shop');

    // Confirm Shop B product stock untouched
    const prodB = await ProductModel.findById(productBId);
    expect(Number(prodB?.currentStock)).toBe(20);
  });

  /* ---------------- TEST 14: Audit log and movement history persistence ---------------- */
  it('14. should accurately persist StockMovement records in database', async () => {
    const movements = await StockMovementModel.find({
      shopId: shopAId,
      productId: productAId,
    }).sort({ createdAt: -1 });

    expect(movements.length).toBeGreaterThanOrEqual(4);
    const latest = movements[0];
    expect(latest.reason).toBe('Received open sack with 12.75 kg remaining');
    expect(Number(latest.quantity)).toBe(12.75);
    expect(Number(latest.newStock)).toBe(12.75);
  });
});
