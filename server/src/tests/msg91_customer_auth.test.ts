import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { MarketplaceOrderModel, UserModel } from '../models/index.js';
import { uuidv4 } from '../config/database.js';

describe('MSG91 OTP Customer Authentication, Security & Role Isolation', () => {
  const originalEnv = {
    MSG91_AUTH_KEY: process.env.MSG91_AUTH_KEY,
    MSG91_WIDGET_ID: process.env.MSG91_WIDGET_ID,
    MSG91_WIDGET_TOKEN: process.env.MSG91_WIDGET_TOKEN,
    NODE_ENV: process.env.NODE_ENV,
  };
  const originalFetch = global.fetch;

  let customerAToken = '';
  let customerAId = '';
  let customerBToken = '';
  let customerBId = '';
  let shopId = '';
  let shopOwnerPhone = '9555500090';
  let adminPhone = '9555500099';
  let orderAId = '';

  beforeAll(async () => {
    await setupTestDB();

    // Provision a Shopkeeper & Shop
    const shopReg = await request(app).post('/api/v1/auth/register').send({
      name: 'MSG91 Test Shopkeeper',
      phone: shopOwnerPhone,
      password: 'Password123!',
      shopName: 'MSG91 Kirana Mart',
      shopCategory: 'Kirana & Grocery',
    });
    shopId = shopReg.body.data.shop.id;

    // Provision a Super Admin
    const adminReg = await request(app).post('/api/v1/auth/register').send({
      name: 'MSG91 Test Admin',
      phone: adminPhone,
      password: 'AdminPassword123!',
      shopName: 'Admin HQ Store',
      shopCategory: 'General Store',
    });
    await UserModel.updateOne({ _id: adminReg.body.data.user.id }, { $set: { isSuperAdmin: true } });

    process.env.MSG91_AUTH_KEY = 'test_server_only_msg91_authkey_xyz';
    process.env.MSG91_WIDGET_ID = 'test_widget_id_123';
    process.env.MSG91_WIDGET_TOKEN = 'test_widget_token_456';
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    global.fetch = originalFetch;
    for (const [k, v] of Object.entries(originalEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await teardownTestDB();
  });

  it('1. GET /customer-auth/status reports MSG91_OTP and NEVER exposes MSG91_AUTH_KEY', async () => {
    const res = await request(app).get('/api/v1/customer-auth/status');
    expect(res.status).toBe(200);
    expect(res.body.data.mode).toBe('MSG91_OTP');
    expect(res.body.data.otpRequired).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('test_server_only_msg91_authkey_xyz');
  });

  it('2. blocks plain unverified /mobile-login once MSG91 is configured', async () => {
    const res = await request(app)
      .post('/api/v1/customer-auth/mobile-login')
      .send({ phone: '9555500011', name: 'Bypass Attempt' });
    expect(res.status).toBe(403);
  });

  it('3. returns 503 safely if MSG91_AUTH_KEY is missing', async () => {
    const saved = process.env.MSG91_AUTH_KEY;
    delete process.env.MSG91_AUTH_KEY;
    try {
      const res = await request(app)
        .post('/api/v1/customer-auth/msg91/verify')
        .send({ accessToken: 'valid_looking_mock_jwt_token_12345' });
      expect(res.status).toBe(503);
    } finally {
      process.env.MSG91_AUTH_KEY = saved;
    }
  });

  it('4. rejects invalid or expired MSG91 access token without creating a session', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ type: 'error', message: 'Invalid or expired access token' }),
    }) as any;


    const res = await request(app)
      .post('/api/v1/customer-auth/msg91/verify')
      .send({ accessToken: 'expired_token_1234567890' });

    expect(res.status).toBe(401);
    expect(res.headers['set-cookie']).toBeUndefined();
    const userCount = await UserModel.countDocuments({ phone: '9555500011' });
    expect(userCount).toBe(0);
  });

  it('5. verifies new customer via official MSG91 verifyAccessToken endpoint, creates account & sets HttpOnly cookie', async () => {
    let capturedUrl = '';
    let capturedHeaders: any = null;
    let capturedBody: any = null;

    global.fetch = vi.fn().mockImplementation(async (url: string, init: any) => {
      capturedUrl = String(url);
      capturedHeaders = init?.headers;
      capturedBody = JSON.parse(init?.body || '{}');
      return {
        ok: true,
        status: 200,
        json: async () => ({ type: 'success', message: '919555500011' }),
      };
    }) as any;

    const res = await request(app)
      .post('/api/v1/customer-auth/msg91/verify')
      .send({ accessToken: 'mock_valid_msg91_access_token_abc' });

    expect(res.status).toBe(201);
    expect(capturedUrl).toBe('https://api.msg91.com/api/v5/widget/verifyAccessToken');
    expect(capturedHeaders.authkey).toBe('test_server_only_msg91_authkey_xyz');
    expect(capturedBody).toEqual({ 'access-token': 'mock_valid_msg91_access_token_abc' });

    expect(res.body.data.authenticated).toBe(true);
    expect(res.body.data.isNewCustomer).toBe(true);
    expect(res.body.data.user.isPhoneVerified).toBe(true);
    expect(res.body.data.user.phone).toBe('9555500011');
    expect(res.body.data.user.accountType).toBe('CUSTOMER');
    expect(res.body.data.authScope).toBe('VERIFIED');
    const setCookie = res.headers['set-cookie']?.[0] || '';
    expect(setCookie).toContain('dukaanos_token=');
    expect(setCookie.toLowerCase()).toContain('httponly');

    customerAToken = res.body.data.token;
    customerAId = res.body.data.user.id;
  });

  it('6. logs into existing customer without creating duplicate accounts', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ type: 'success', message: '919555500011' }),
    }) as any;

    const res = await request(app)
      .post('/api/v1/customer-auth/msg91/verify')
      .send({ accessToken: 'mock_valid_msg91_access_token_repeat' });

    expect(res.status).toBe(200);
    expect(res.body.data.isNewCustomer).toBe(false);
    expect(res.body.data.user.id).toBe(customerAId);

    const count = await UserModel.countDocuments({ phone: '9555500011' });
    expect(count).toBe(1);
  });

  it('7. blocks Shopkeeper and Admin phones from authenticating via Customer OTP login', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ type: 'success', message: `91${shopOwnerPhone}` }),
    }) as any;
    const shopRes = await request(app)
      .post('/api/v1/customer-auth/msg91/verify')
      .send({ accessToken: 'mock_shop_phone_token_1234' });
    expect(shopRes.status).toBe(409);

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ type: 'success', message: `91${adminPhone}` }),
    }) as any;
    const adminRes = await request(app)
      .post('/api/v1/customer-auth/msg91/verify')
      .send({ accessToken: 'mock_admin_phone_token_1234' });
    expect(adminRes.status).toBe(409);
  });

  it('8. enforces strict Customer A vs Customer B, Shopkeeper, and Super Admin isolation', async () => {
    // Log in Customer B via verified token
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ type: 'success', message: '919555500022' }),
    }) as any;
    const bRes = await request(app)
      .post('/api/v1/customer-auth/msg91/verify')
      .send({ accessToken: 'mock_customer_b_token_12345' });
    expect(bRes.status).toBe(201);
    customerBToken = bRes.body.data.token;
    customerBId = bRes.body.data.user.id;

    // Seed an order owned by Customer A
    orderAId = uuidv4();
    await MarketplaceOrderModel.create({
      _id: orderAId,
      orderNumber: `ORD-ISO-${Date.now()}`,
      customerId: customerAId,
      shopId,
      items: [{ productId: uuidv4(), productName: 'Test Item', unit: 'PCS', quantity: 1, unitPrice: 100, totalPrice: 100 }],
      subtotal: 100,
      totalAmount: 100,
      fulfillmentType: 'PICKUP',
      status: 'PENDING',
      paymentMethod: 'COD',
      paymentStatus: 'PENDING',
    });

    // Customer B CANNOT read Customer A's order
    const crossOrder = await request(app)
      .get(`/api/v1/marketplace/orders/${orderAId}`)
      .set('Authorization', `Bearer ${customerBToken}`);
    expect([403, 404]).toContain(crossOrder.status);

    // Customer A CANNOT access Shopkeeper or Super Admin dashboards
    const shopAccess = await request(app)
      .get(`/api/v1/shops/${shopId}/orders`)
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(shopAccess.status).toBe(403);

    const adminAccess = await request(app)
      .get('/api/v1/founder/orders')
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(adminAccess.status).toBe(403);

    expect(customerBId).not.toBe(customerAId);
  });

  it('9. supports session refresh, CSRF origin block on cookie mutations, and logout cookie clearing', async () => {
    const refreshRes = await request(app)
      .post('/api/v1/customer-auth/refresh')
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.token).toBeTruthy();

    const csrfBlocked = await request(app)
      .post('/api/v1/customer-auth/logout')
      .set('Cookie', [`dukaanos_token=${customerAToken}`])
      .set('Origin', 'https://evil-attacker.example.com');
    expect(csrfBlocked.status).toBe(403);

    const logoutRes = await request(app)
      .post('/api/v1/customer-auth/logout')
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers['set-cookie']?.[0] || '').toContain('dukaanos_token=;');
  });
});
