import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { ShopMemberModel, AuditLogModel, ShopModel } from '../models/index.js';

describe('Phase 7: Staff Management, RBAC, Localization & Shop Settings Integration Tests', () => {
  let ownerAToken = '';
  let ownerAId = '';
  let shopAId = '';

  let ownerBToken = '';
  let shopBId = '';

  let cashierToken = '';
  let cashierMemberId = '';
  let cashierUserId = '';

  let managerToken = '';
  let managerMemberId = '';
  let managerUserId = '';

  let testProductId = '';

  beforeAll(async () => {
    await setupTestDB();

    // 1. Register Owner A with Shop A
    const resA = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Gopal Kirana Owner',
        phone: '9811111111',
        email: 'gopal@kirana.in',
        password: 'password123',
        shopName: 'Gopal Super Mart',
        language: 'hi',
      });
    ownerAToken = resA.body.data.token;
    ownerAId = resA.body.data.user.id;
    shopAId = resA.body.data.shop.id;

    // 2. Register Owner B with Shop B
    const resB = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Vikram Shopkeeper',
        phone: '9822222222',
        email: 'vikram@general.in',
        password: 'password123',
        shopName: 'Vikram General Store',
        language: 'en',
      });
    ownerBToken = resB.body.data.token;
    shopBId = resB.body.data.shop.id;

    // 3. Create a product in Shop A for testing
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Maggi 2-Minute Noodles 70g',
        sku: 'MAGGI-70G',
        barcode: '8901058852231',
        purchaseCost: 11,
        sellingPrice: 14,
        openingStock: 50,
        unit: 'PACK',
      });
    testProductId = prodRes.body.data.id;
  });

  it('1. GET /api/v1/staff/roles should return available role definitions and permissions', async () => {
    const res = await request(app)
      .get('/api/v1/staff/roles')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeInstanceOf(Array);
    const roles = res.body.data.map((r: any) => r.role);
    expect(roles).toContain('OWNER');
    expect(roles).toContain('MANAGER');
    expect(roles).toContain('CASHIER');
    expect(roles).toContain('STAFF');
  });

  it('2. Owner adds Cashier staff member to Shop A', async () => {
    const res = await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Ravi Cashier',
        phone: '9833333333',
        role: 'CASHIER',
        password: 'cashierpass123',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('CASHIER');
    expect(res.body.data.status).toBe('ACTIVE');
    cashierMemberId = res.body.data.id;
    cashierUserId = res.body.data.userId;

    // Cashier logs in
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: '9833333333',
        password: 'cashierpass123',
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeDefined();
    cashierToken = loginRes.body.data.token;
  });

  it('3. Owner adds Manager staff member to Shop A', async () => {
    const res = await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Anita Manager',
        phone: '9844444444',
        role: 'MANAGER',
        password: 'managerpass123',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('MANAGER');
    managerMemberId = res.body.data.id;
    managerUserId = res.body.data.userId;

    // Manager logs in
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: '9844444444',
        password: 'managerpass123',
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeDefined();
    managerToken = loginRes.body.data.token;
  });

  it('4. RBAC: Cashier CAN access POS and sales listing, but CANNOT access reports (403)', async () => {
    // Cashier accesses POS product catalog -> 200
    const posRes = await request(app)
      .get('/api/v1/pos/products?q=Maggi')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopAId);

    expect(posRes.status).toBe(200);
    expect(posRes.body.success).toBe(true);

    // Cashier checks out a sale -> 201
    const saleRes = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: testProductId, quantity: 2 }],
        paymentMethod: 'CASH',
      });

    expect(saleRes.status).toBe(201);

    // Cashier views sales history -> 200
    const salesListRes = await request(app)
      .get('/api/v1/sales')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopAId);

    expect(salesListRes.status).toBe(200);

    // Cashier attempts to access Reports / Financial Dashboard -> 403 Forbidden!
    const reportRes = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopAId);

    expect(reportRes.status).toBe(403);
    expect(reportRes.body.success).toBe(false);
  });

  it('5. RBAC: Cashier CANNOT create products or adjust inventory (403)', async () => {
    // Attempt to create a product
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Unauthorized Product',
        purchaseCost: 10,
        sellingPrice: 15,
        unit: 'PCS',
      });

    expect(prodRes.status).toBe(403);
    expect(prodRes.body.success).toBe(false);

    // Attempt to adjust stock
    const adjustRes = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopAId)
      .send({
        productId: testProductId,
        type: 'DAMAGED',
        quantity: 1,
        reason: 'Breakage',
      });

    expect(adjustRes.status).toBe(403);
    expect(adjustRes.body.success).toBe(false);
  });

  it('6. RBAC: Manager CAN view reports and add products, but CANNOT manage staff (403)', async () => {
    // Manager views dashboard reports -> 200
    const reportRes = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${managerToken}`)
      .set('x-shop-id', shopAId);

    expect(reportRes.status).toBe(200);
    expect(reportRes.body.success).toBe(true);

    // Manager can view staff list -> 200 (staff:view)
    const staffListRes = await request(app)
      .get('/api/v1/staff')
      .set('Authorization', `Bearer ${managerToken}`)
      .set('x-shop-id', shopAId);

    expect(staffListRes.status).toBe(200);

    // Manager attempts to add a new staff member -> 403 Forbidden! (Only OWNER can staff:manage)
    const addStaffRes = await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${managerToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Unauthorized Staff',
        phone: '9855555555',
        role: 'STAFF',
        password: 'temppassword123',
      });

    expect(addStaffRes.status).toBe(403);
    expect(addStaffRes.body.success).toBe(false);
  });

  it('7. Owner updates staff role from CASHIER to STAFF', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/${cashierMemberId}/role`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        role: 'STAFF',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('STAFF');
  });

  it('8. Owner suspends staff member; suspended member is blocked from operations (403)', async () => {
    // Suspend Cashier
    const suspendRes = await request(app)
      .patch(`/api/v1/staff/${cashierMemberId}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        status: 'SUSPENDED',
      });

    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.status).toBe('SUSPENDED');

    // Attempt operation by suspended cashier -> 403 Forbidden
    const posRes = await request(app)
      .get('/api/v1/pos/products?q=Maggi')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopAId);

    expect(posRes.status).toBe(403);
    expect(posRes.body.message).toContain('Access denied');

    // Reactivate Cashier
    const reactivateRes = await request(app)
      .patch(`/api/v1/staff/${cashierMemberId}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        status: 'ACTIVE',
      });

    expect(reactivateRes.status).toBe(200);
    expect(reactivateRes.body.data.status).toBe('ACTIVE');

    // Verify operations resume
    const resumedPosRes = await request(app)
      .get('/api/v1/pos/products?q=Maggi')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopAId);

    expect(resumedPosRes.status).toBe(200);
  });

  it('9. Last-Owner Protection: Owner cannot suspend or remove themselves', async () => {
    // Find Owner's membership record in Shop A
    const ownerMember = await ShopMemberModel.findOne({
      shopId: shopAId,
      userId: ownerAId,
    });

    expect(ownerMember).toBeDefined();

    // Attempt self-suspension
    const suspendRes = await request(app)
      .patch(`/api/v1/staff/${ownerMember!._id}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        status: 'SUSPENDED',
      });

    expect(suspendRes.status).toBe(400);
    expect(suspendRes.body.message).toContain('cannot suspend yourself');

    // Attempt self-removal
    const removeRes = await request(app)
      .delete(`/api/v1/staff/${ownerMember!._id}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(removeRes.status).toBe(400);
    expect(removeRes.body.message).toContain('cannot remove yourself');
  });

  it('10. Audit Logging: Actions generate persistent audit logs', async () => {
    const auditLogs = await AuditLogModel.find({
      shopId: shopAId,
    }).sort({ createdAt: -1 });

    expect(auditLogs.length).toBeGreaterThan(0);
    const actions = auditLogs.map((log) => log.action);
    expect(actions).toContain('STAFF_ADDED');
    expect(actions).toContain('STAFF_ROLE_UPDATED');
    expect(actions).toContain('STAFF_SUSPENDED');
    expect(actions).toContain('STAFF_ACTIVATED');
  });

  it('11. Shop Settings: Update shop configuration, language, and invoice settings', async () => {
    const updateRes = await request(app)
      .patch(`/api/v1/shops/${shopAId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        legalName: 'Gopal Kirana Private Limited',
        address: 'Shop No 12, Main Market, Sadar Bazaar, Delhi 110006',
        gstNumber: '07AAAAA0000A1Z5',
        invoicePrefix: 'GOPAL-',
        language: 'hi',
        lowStockAlertDefault: 10,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.success).toBe(true);
    expect(updateRes.body.data.legalName).toBe('Gopal Kirana Private Limited');
    expect(updateRes.body.data.gstNumber).toBe('07AAAAA0000A1Z5');
    expect(updateRes.body.data.invoicePrefix).toBe('GOPAL-');
    expect(updateRes.body.data.language).toBe('hi');

    // Verify persisted in MongoDB
    const savedShop = await ShopModel.findById(shopAId);
    expect(savedShop?.invoicePrefix).toBe('GOPAL-');
    expect(savedShop?.gstNumber).toBe('07AAAAA0000A1Z5');
    expect(savedShop?.language).toBe('hi');
  });

  it('12. Cross-Tenant Security: Staff from Shop A cannot manage or access Shop B', async () => {
    // Cashier of Shop A attempts to view Shop B staff
    const res = await request(app)
      .get('/api/v1/staff')
      .set('Authorization', `Bearer ${cashierToken}`)
      .set('x-shop-id', shopBId);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);

    // Owner B cannot manage Shop A staff
    const crossStaffRes = await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Infiltrator',
        phone: '9866666666',
        role: 'STAFF',
        password: 'password123',
      });

    expect(crossStaffRes.status).toBe(403);
    expect(crossStaffRes.body.success).toBe(false);
  });

  afterAll(async () => {
    await teardownTestDB();
  });
});
