import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import {
  CustomerModel,
  ProductModel,
  UserModel,
} from '../models/index.js';

describe('DukaanOS Mobile-Only Customer Auth, Privacy Boundaries, Ordering & Shopkeeper Integration', () => {
  beforeAll(async () => {
    await setupTestDB();
    await UserModel.syncIndexes();
    await CustomerModel.syncIndexes();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  const suffix = Date.now().toString().slice(-6);
  const merchantPhoneA = `98${suffix.padStart(8, '1')}`.slice(0, 10);
  const merchantPhoneB = `97${suffix.padStart(8, '2')}`.slice(0, 10);
  const customerPhone = `96${suffix.padStart(8, '3')}`.slice(0, 10);

  let shopAId = '';
  let ownerAToken = '';
  let shopBId = '';
  let ownerBToken = '';
  let productAId = '';

  let verifiedCustomerToken = '';
  let mobileOnlyToken = '';
  let historicalOrderId = '';
  let sessionOrderId = '';
  let shopACustomerId = '';

  it('1. Setup Shop A and Shop B with active marketplace products', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'Ramesh Kirana Owner',
      phone: merchantPhoneA,
      password: 'Password@123',
      shopName: 'Ramesh Fresh Kirana',
      shopCategory: 'Kirana & Grocery',
      language: 'hi',
    });
    expect(regA.status).toBe(201);
    ownerAToken = regA.body.data.token;
    shopAId = regA.body.data.shop.id;

    await request(app)
      .patch(`/api/v1/shops/${shopAId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({ isOpen: true, supportsDelivery: true, supportsPickup: true, deliveryFee: 20 });

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Tata Sampann Toor Dal 1kg',
        unit: 'PACK',
        purchaseCost: 140,
        sellingPrice: 165,
        openingStock: 50,
        lowStockThreshold: 5,
      });
    expect(prodRes.status).toBe(201);
    productAId = prodRes.body.data.id;
    await ProductModel.updateOne({ _id: productAId }, { $set: { isMarketplaceListed: true } });

    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Other Shop Owner',
      phone: merchantPhoneB,
      password: 'Password@123',
      shopName: 'Other Supermart',
      shopCategory: 'General Store',
    });
    expect(regB.status).toBe(201);
    ownerBToken = regB.body.data.token;
    shopBId = regB.body.data.shop.id;
  });

  it('2. Customer auth works with ZERO OTP / SMS provider configuration', async () => {
    delete process.env.MSG91_AUTH_KEY;
    delete process.env.MSG91_TEMPLATE_ID;
    delete process.env.TWILIO_ACCOUNT_SID;

    const statusRes = await request(app).get('/api/v1/customer-auth/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.mode).toBe('MOBILE_ONLY');
    expect(statusRes.body.data.otpRequired).toBe(false);
  });

  it('3. Keeps Shopkeeper auth separate and blocks merchant numbers from Customer mobile login', async () => {
    const res = await request(app)
      .post('/api/v1/customer-auth/mobile-login')
      .send({ phone: merchantPhoneA });

    expect(res.status).toBe(409);
    expect(res.body.message.toLowerCase()).toContain('shopkeeper');
  });

  it('4. Rejects invalid mobile numbers with 400', async () => {
    const res = await request(app)
      .post('/api/v1/customer-auth/mobile-login')
      .send({ phone: '12345' });
    expect(res.status).toBe(400);
  });

  it('5. New customer registration works using mobile number & name (no OTP, no Gmail, no password)', async () => {
    // First submission with only new mobile prompts cleanly for name
    const step1 = await request(app)
      .post('/api/v1/customer-auth/mobile-login')
      .send({ phone: `+91 ${customerPhone}` });
    expect(step1.status).toBe(200);
    expect(step1.body.data.needsName).toBe(true);
    expect(step1.body.data.isNewCustomer).toBe(true);

    // Second submission with name + optional Security PIN (no email, no password) creates customer profile
    const step2 = await request(app)
      .post('/api/v1/customer-auth/mobile-login')
      .send({
        phone: customerPhone,
        name: 'Ananya Sharma',
        email: '',
        securityPin: '4321',
      });

    expect(step2.status).toBe(201);
    expect(step2.body.data.authenticated).toBe(true);
    expect(step2.body.data.token).toBeDefined();
    expect(step2.body.data.user.email).toBeNull();
    expect(step2.body.data.user.accountType).toBe('CUSTOMER');
    verifiedCustomerToken = step2.body.data.token;

    // Customer saves private address & places first historical COD order
    await request(app)
      .patch('/api/v1/marketplace/account')
      .set('Authorization', `Bearer ${verifiedCustomerToken}`)
      .send({
        savedAddresses: [
          {
            label: 'Home',
            line1: 'Flat 302, Green Park Residency',
            locality: 'Malviya Nagar',
            city: 'Jaipur',
            pincode: '302017',
            phone: customerPhone,
            isDefault: true,
          },
        ],
      });

    const ordRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${verifiedCustomerToken}`)
      .send({
        shopId: shopAId,
        items: [{ productId: productAId, quantity: 2 }],
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'COD',
        deliveryAddress: {
          name: 'Ananya Sharma',
          phone: customerPhone,
          line1: 'Flat 302, Green Park Residency',
          locality: 'Malviya Nagar',
          city: 'Jaipur',
          pincode: '302017',
        },
      });
    expect(ordRes.status).toBe(201);
    historicalOrderId = ordRes.body.data.id;
  });

  it('6. Existing customer mobile-only login restricts session to guest shopping & blocks private history/addresses', async () => {
    const loginRes = await request(app)
      .post('/api/v1/customer-auth/mobile-login')
      .send({ phone: customerPhone });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.authenticated).toBe(true);
    expect(loginRes.body.data.isNewCustomer).toBe(false);
    expect(loginRes.body.data.authScope).toBe('MOBILE_GUEST');
    expect(loginRes.body.data.user.savedAddresses).toEqual([]);
    expect(loginRes.body.data.user.email).toBeNull();
    mobileOnlyToken = loginRes.body.data.token;

    // Privacy boundary: existing historical orders must NOT be visible in MOBILE_GUEST session
    const ordersRes = await request(app)
      .get('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${mobileOnlyToken}`);
    expect(ordersRes.status).toBe(200);
    expect(ordersRes.body.data.orders.length).toBe(0);
    expect(ordersRes.body.data.sessionRestricted).toBe(true);

    // Direct ID access to historical order must return 403
    const oldOrderDetail = await request(app)
      .get(`/api/v1/marketplace/orders/${historicalOrderId}`)
      .set('Authorization', `Bearer ${mobileOnlyToken}`);
    expect(oldOrderDetail.status).toBe(403);

    // Saved addresses & account modification must return sanitized / 403
    const accGet = await request(app)
      .get('/api/v1/marketplace/account')
      .set('Authorization', `Bearer ${mobileOnlyToken}`);
    expect(accGet.status).toBe(200);
    expect(accGet.body.data.user.savedAddresses).toEqual([]);
    expect(accGet.body.data.user.requiresVerification).toBe(true);

    const accPatch = await request(app)
      .patch('/api/v1/marketplace/account')
      .set('Authorization', `Bearer ${mobileOnlyToken}`)
      .send({ name: 'Hijacker' });
    expect(accPatch.status).toBe(403);

    const wishRes = await request(app)
      .get('/api/v1/marketplace/wishlist')
      .set('Authorization', `Bearer ${mobileOnlyToken}`);
    expect(wishRes.status).toBe(403);

    // Cannot overwrite PIN from unverified MOBILE_GUEST session
    const overwritePin = await request(app)
      .post('/api/v1/customer-auth/set-pin')
      .set('Authorization', `Bearer ${mobileOnlyToken}`)
      .send({ pin: '9999' });
    expect(overwritePin.status).toBe(403);
  });

  it('7. Mobile-only session can shop, place new COD order, track session order, and blocks automated order spam', async () => {
    const cartAdd = await request(app)
      .put('/api/v1/marketplace/cart')
      .set('Authorization', `Bearer ${mobileOnlyToken}`)
      .send({ productId: productAId, quantity: 1 });
    expect(cartAdd.status).toBe(200);
    expect(cartAdd.body.data.itemCount).toBe(1);

    const ordRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${mobileOnlyToken}`)
      .send({
        shopId: shopAId,
        items: [{ productId: productAId, quantity: 1 }],
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'COD',
        deliveryAddress: {
          name: 'Ananya Sharma',
          phone: customerPhone,
          line1: 'Flat 302, Green Park Residency',
          locality: 'Malviya Nagar',
          city: 'Jaipur',
          pincode: '302017',
        },
      });
    expect(ordRes.status).toBe(201);
    sessionOrderId = ordRes.body.data.id;

    // Customer CAN view and track the order placed inside THIS active session
    const sessionOrders = await request(app)
      .get('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${mobileOnlyToken}`);
    expect(sessionOrders.status).toBe(200);
    expect(sessionOrders.body.data.orders.length).toBe(1);
    expect(sessionOrders.body.data.orders[0].id).toBe(sessionOrderId);

    const detailRes = await request(app)
      .get(`/api/v1/marketplace/orders/${sessionOrderId}`)
      .set('Authorization', `Bearer ${mobileOnlyToken}`);
    expect(detailRes.status).toBe(200);

    // Anti-spam check: rapid unverified burst orders (already 2 pending in 10m; 3rd allowed, 4th blocked with 429)
    const ord3 = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${mobileOnlyToken}`)
      .send({
        shopId: shopAId,
        items: [{ productId: productAId, quantity: 1 }],
        fulfillmentType: 'PICKUP',
        paymentMethod: 'COD',
      });
    expect(ord3.status).toBe(201);

    const ord4Spam = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${mobileOnlyToken}`)
      .send({
        shopId: shopAId,
        items: [{ productId: productAId, quantity: 1 }],
        fulfillmentType: 'PICKUP',
        paymentMethod: 'COD',
      });
    expect(ord4Spam.status).toBe(429);
  });

  it('8. Verifying Security PIN upgrades MOBILE_GUEST session to full access; Shopkeeper Customers & Khata stay isolated per shop', async () => {
    const badPin = await request(app)
      .post('/api/v1/customer-auth/verify-pin')
      .set('Authorization', `Bearer ${mobileOnlyToken}`)
      .send({ pin: '0000' });
    expect(badPin.status).toBe(401);

    const goodPin = await request(app)
      .post('/api/v1/customer-auth/verify-pin')
      .set('Authorization', `Bearer ${mobileOnlyToken}`)
      .send({ pin: '4321' });
    expect(goodPin.status).toBe(200);
    expect(goodPin.body.data.authScope).toBe('VERIFIED');
    const upgradedToken = goodPin.body.data.token;

    // Now full historical order list & saved addresses are accessible
    const allOrders = await request(app)
      .get('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${upgradedToken}`);
    expect(allOrders.status).toBe(200);
    expect(allOrders.body.data.orders.length).toBe(3);

    // Shopkeeper A sees single deduplicated customer in Customers & Khata with mobile, purchases & balance
    const custListA = await request(app)
      .get('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);
    expect(custListA.status).toBe(200);
    expect(custListA.body.data.items.length).toBe(1);
    const custA = custListA.body.data.items[0];
    shopACustomerId = custA.id;
    expect(custA.phone).toBe(customerPhone);
    expect(custA.onlineOrdersCount).toBe(3);

    const khataResA = await request(app)
      .get('/api/v1/khata')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);
    expect(khataResA.status).toBe(200);
    expect(khataResA.body.data.onlineOrderDebtors.length).toBe(1);
    expect(khataResA.body.data.onlineOrderDebtors[0].phone).toBe(customerPhone);

    // Cross-tenant isolation: Shop B must NOT see Shop A's customer in Customers or Khata
    const custListB = await request(app)
      .get('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId);
    expect(custListB.status).toBe(200);
    expect(custListB.body.data.items.length).toBe(0);

    const crossDetail = await request(app)
      .get(`/api/v1/customers/${shopACustomerId}`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId);
    expect(crossDetail.status).toBe(404);
  });
});
