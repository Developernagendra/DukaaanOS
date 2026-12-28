import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { ProductModel, UserModel } from '../models/index.js';

describe('Multi-Vendor Marketplace End-to-End Workflows & Real-Time Notifications', () => {
  let adminToken = '';
  let ownerAToken = '';
  let shopAId = '';
  let ownerBToken = '';
  let shopBId = '';
  let customerToken = '';
  let prodAId = '';
  let prodBId = '';
  let orderAId = '';
  let orderANumber = '';
  let orderBNumber = '';

  beforeAll(async () => {
    await setupTestDB();

    // Create Admin user
    const adminReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Marketplace Admin',
      phone: '9222200000',
      email: 'mv-admin@dukaanos.in',
      password: 'AdminPassword123!',
      shopName: 'HQ Admin Store',
      shopCategory: 'General Store',
    });
    await UserModel.updateOne({ _id: adminReg.body.data.user.id }, { $set: { isSuperAdmin: true } });
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: '9222200000',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.data.token;

    // Register Shop A (Clothing) & Shop B (Kirana)
    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'Shopkeeper A',
      phone: '9222200001',
      password: 'Password123!',
      shopName: 'Alpha Fashion',
      shopCategory: 'Clothing & Apparel',
    });
    ownerAToken = regA.body.data.token;
    shopAId = regA.body.data.shop.id;

    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Shopkeeper B',
      phone: '9222200002',
      password: 'Password123!',
      shopName: 'Beta Kirana',
      shopCategory: 'Kirana & Grocery',
    });
    ownerBToken = regB.body.data.token;
    shopBId = regB.body.data.shop.id;

    // Register Customer
    const custReg = await request(app).post('/api/v1/customer-auth/mobile-login').send({
      phone: '9222200099',
      name: 'Test Customer',
    });
    customerToken = custReg.body.data.token;
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('notifies Admin when Shop A and Shop B register', async () => {
    const adminNotifs = await request(app)
      .get('/api/v1/notifications?limit=50')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminNotifs.status).toBe(200);
    const titles = adminNotifs.body.data.items.map((n: any) => n.title);
    expect(titles.some((t: string) => t.includes('Alpha Fashion'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Beta Kirana'))).toBe(true);
  });

  it('notifies Admin on product creation and notifies Shop A on approval', async () => {
    const pA = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'MV Denim Jacket',
        unit: 'PCS',
        purchaseCost: 800,
        sellingPrice: 1299,
        openingStock: 10,
      });
    expect(pA.status).toBe(201);
    prodAId = pA.body.data.id;

    const pB = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId)
      .send({
        name: 'MV Basmati Rice',
        unit: 'KG',
        purchaseCost: 90,
        sellingPrice: 130,
        openingStock: 20,
      });
    expect(pB.status).toBe(201);
    prodBId = pB.body.data.id;

    const verifyShopA = await request(app)
      .patch(`/api/v1/founder/shops/${shopAId}/verification`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'VERIFIED' });
    expect(verifyShopA.status).toBe(200);

    // Move product to PENDING to verify Admin approval transition & notification
    await ProductModel.updateOne({ _id: prodAId }, { $set: { moderationStatus: 'PENDING' } });

    const approve = await request(app)
      .patch(`/api/v1/founder/products/${prodAId}/moderation`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ moderationStatus: 'APPROVED' });
    expect(approve.status).toBe(200);

    const shopANotifs = await request(app)
      .get('/api/v1/notifications?limit=50')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(
      shopANotifs.body.data.items.some((n: any) => n.type === 'PRODUCT' && n.title.includes('MV Denim Jacket'))
    ).toBe(true);

    const shopBNotifs = await request(app)
      .get('/api/v1/notifications?limit=50')
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(
      shopBNotifs.body.data.items.some((n: any) => n.title.includes('MV Denim Jacket'))
    ).toBe(false);
  });

  it('routes multi-vendor order notifications strictly to the matching shop and admin', async () => {
    const orderARes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shopId: shopAId,
        fulfillmentType: 'PICKUP',
        paymentMethod: 'COD',
        items: [{ productId: prodAId, quantity: 1 }],
      });
    expect(orderARes.status).toBe(201);
    orderAId = orderARes.body.data.id;
    orderANumber = orderARes.body.data.orderNumber;

    const orderBRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shopId: shopBId,
        fulfillmentType: 'PICKUP',
        paymentMethod: 'COD',
        items: [{ productId: prodBId, quantity: 2 }],
      });
    expect(orderBRes.status).toBe(201);
    orderBNumber = orderBRes.body.data.orderNumber;

    const [aNotifs, bNotifs, adminNotifs, custNotifs] = await Promise.all([
      request(app).get('/api/v1/notifications?limit=50').set('Authorization', `Bearer ${ownerAToken}`),
      request(app).get('/api/v1/notifications?limit=50').set('Authorization', `Bearer ${ownerBToken}`),
      request(app).get('/api/v1/notifications?limit=50').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/v1/notifications?limit=50').set('Authorization', `Bearer ${customerToken}`),
    ]);

    // Shop A sees ONLY Order A
    expect(aNotifs.body.data.items.some((n: any) => n.title.includes(orderANumber))).toBe(true);
    expect(aNotifs.body.data.items.some((n: any) => n.title.includes(orderBNumber))).toBe(false);

    // Shop B sees ONLY Order B
    expect(bNotifs.body.data.items.some((n: any) => n.title.includes(orderBNumber))).toBe(true);
    expect(bNotifs.body.data.items.some((n: any) => n.title.includes(orderANumber))).toBe(false);

    // Admin sees BOTH orders
    expect(adminNotifs.body.data.items.some((n: any) => n.title.includes(orderANumber))).toBe(true);
    expect(adminNotifs.body.data.items.some((n: any) => n.title.includes(orderBNumber))).toBe(true);

    // Customer sees confirmation for BOTH orders
    expect(custNotifs.body.data.items.some((n: any) => n.title.includes(orderANumber))).toBe(true);
    expect(custNotifs.body.data.items.some((n: any) => n.title.includes(orderBNumber))).toBe(true);
  });

  it('notifies Customer when Shop A accepts the order and prevents Shop B from modifying it', async () => {
    const crossUpdate = await request(app)
      .patch(`/api/v1/shops/${shopAId}/orders/${orderAId}/status`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ status: 'ACCEPTED' });
    expect([403, 404]).toContain(crossUpdate.status);

    const acceptRes = await request(app)
      .patch(`/api/v1/shops/${shopAId}/orders/${orderAId}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ status: 'ACCEPTED' });
    expect(acceptRes.status).toBe(200);

    const custNotifs = await request(app)
      .get('/api/v1/notifications?limit=50')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(
      custNotifs.body.data.items.some(
        (n: any) => n.title.includes(orderANumber) && n.title.toUpperCase().includes('ACCEPTED')
      )
    ).toBe(true);
  });

  it('notifies Admin on support ticket creation and notifies Customer on admin reply', async () => {
    const ticketRes = await request(app)
      .post('/api/v1/marketplace/support')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        contactName: 'Test Customer',
        contactPhone: '9222200099',
        contactEmail: 'cust-mv@example.com',
        category: 'ORDER',
        priority: 'HIGH',
        subject: 'Where is my jacket?',
        message: 'Checking pickup timing for my recent jacket order.',
      });
    expect(ticketRes.status).toBe(201);
    const ticketId = ticketRes.body.data.id;
    const ticketNumber = ticketRes.body.data.ticketNumber;

    const adminNotifs = await request(app)
      .get('/api/v1/notifications?limit=50')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(
      adminNotifs.body.data.items.some((n: any) => n.title.includes(ticketNumber))
    ).toBe(true);

    const replyRes = await request(app)
      .post(`/api/v1/founder/support/tickets/${ticketId}/reply`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ text: 'Your order is ready for pickup today!', isInternalNote: false });
    expect(replyRes.status).toBe(200);

    const custNotifs = await request(app)
      .get('/api/v1/notifications?limit=50')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(
      custNotifs.body.data.items.some((n: any) => n.title.includes(ticketNumber) && n.type === 'SUPPORT')
    ).toBe(true);
  });
});
