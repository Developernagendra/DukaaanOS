import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { verifyRazorpaySignatureHMAC } from '../modules/marketplace/marketplace.service.js';

describe('DukaanOS — Marketplace E2E, Multi-Tenancy, Payments & Admin Moderation Suite', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  let founderToken: string;
  let ownerAToken: string;
  let ownerBToken: string;
  let shopAId: string;
  let shopBId: string;
  let productAId: string;
  let customerAToken: string;
  let customerBToken: string;
  let orderId: string;
  let cancelOrderId: string;
  let refundId: string;

  it('1. Registers Founder, Shop A (Jaipur), Shop B, and two Marketplace Customers', async () => {
    const fRes = await request(app).post('/api/v1/founder/auth/setup').send({
      name: 'Marketplace Admin',
      phone: '9999000011',
      email: 'admin-mkt@dukaanos.in',
      password: 'SuperAdminSecret@2026',
    });
    expect(fRes.status).toBe(201);
    founderToken = fRes.body.data.token;

    const aRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Rajesh Kirana',
      phone: '9810000011',
      email: 'rajesh@kirana.in',
      password: 'Password@123',
      shopName: 'Rajesh Fresh Kirana',
    });
    expect(aRes.status).toBe(201);
    ownerAToken = aRes.body.data.token;
    shopAId = aRes.body.data.shop.id;

    const bRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Mohan Dairy',
      phone: '9810000012',
      email: 'mohan@dairy.in',
      password: 'Password@123',
      shopName: 'Mohan Milk & Dairy',
    });
    expect(bRes.status).toBe(201);
    ownerBToken = bRes.body.data.token;
    shopBId = bRes.body.data.shop.id;

    // Register Customer A without creating a shop
    const c1Res = await request(app).post('/api/v1/auth/register').send({
      name: 'Ananya Shopper',
      phone: '9810000021',
      email: 'ananya@shopper.in',
      password: 'Password@123',
      accountType: 'CUSTOMER',
    });
    expect(c1Res.status).toBe(201);
    expect(c1Res.body.data.user.accountType).toBe('CUSTOMER');
    expect(c1Res.body.data.shop).toBeNull();
    customerAToken = c1Res.body.data.token;

    // Register Customer B for IDOR checks
    const c2Res = await request(app).post('/api/v1/auth/register').send({
      name: 'Vikram Buyer',
      phone: '9810000022',
      email: 'vikram@shopper.in',
      password: 'Password@123',
      accountType: 'CUSTOMER',
    });
    expect(c2Res.status).toBe(201);
    customerBToken = c2Res.body.data.token;
  });

  it('2. Updates Shop A storefront metadata, requests verification, and Admin verifies Shop A & sets Commission', async () => {
    const patchRes = await request(app)
      .patch(`/api/v1/shops/${shopAId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
        category: 'Kirana & Grocery',
        description: 'Fresh staples and spices delivered daily',
        supportsDelivery: true,
        supportsPickup: true,
        deliveryFee: 20,
        minOrderAmount: 50,
        isOpen: true,
        requestVerification: true,
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.verificationStatus).toBe('PENDING');

    // Non-admin / shopkeeper cannot access founder moderation
    const unauthMod = await request(app)
      .patch(`/api/v1/founder/shops/${shopAId}/verification`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ verificationStatus: 'VERIFIED' });
    expect(unauthMod.status).toBe(403);

    // Founder sets 10% commission and verifies + features Shop A
    const settingsRes = await request(app)
      .patch('/api/v1/founder/settings')
      .set('Authorization', `Bearer ${founderToken}`)
      .send({ defaultCommissionRate: 10, platformFeeFixed: 5 });
    expect(settingsRes.status).toBe(200);

    const verifyRes = await request(app)
      .patch(`/api/v1/founder/shops/${shopAId}/verification`)
      .set('Authorization', `Bearer ${founderToken}`)
      .send({ verificationStatus: 'VERIFIED', isFeatured: true });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.isVerified).toBe(true);
    expect(verifyRes.body.data.isFeatured).toBe(true);
  });

  it('3. Creates listed product in Shop A & creates shop coupon; tests public marketplace discovery & filtering', async () => {
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Organic Basmati Rice 5kg',
        unit: 'PACK',
        purchaseCost: 350,
        sellingPrice: 500,
        mrp: 600,
        openingStock: 10,
        lowStockThreshold: 2,
        isMarketplaceListed: true,
      });
    expect(prodRes.status).toBe(201);
    productAId = prodRes.body.data.id;

    // Shop A creates coupon SAVE50
    const coupRes = await request(app)
      .post(`/api/v1/shops/${shopAId}/coupons`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        code: 'SAVE50',
        title: 'Flat ₹50 Off',
        discountType: 'FLAT',
        discountValue: 50,
        minOrderAmount: 200,
      });
    expect(coupRes.status).toBe(201);

    // Public discovery by city + verifiedOnly
    const shopsRes = await request(app).get('/api/v1/marketplace/shops?city=Jaipur&verifiedOnly=true');
    expect(shopsRes.status).toBe(200);
    expect(shopsRes.body.data.items.length).toBe(1);
    expect(shopsRes.body.data.items[0].id).toBe(shopAId);

    const homeRes = await request(app).get('/api/v1/marketplace/home');
    expect(homeRes.status).toBe(200);
    expect(homeRes.body.data.stats.totalShops).toBe(2);
    expect(homeRes.body.data.featuredProducts.some((p: any) => p.id === productAId)).toBe(true);
  });

  it('4. Customer Cart, Wishlist, Oversell Prevention, Idempotent Checkout & Commission Calculation', async () => {
    // Wishlist toggle
    const wishRes = await request(app)
      .post('/api/v1/marketplace/wishlist/toggle')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ productId: productAId });
    expect(wishRes.status).toBe(200);
    expect(wishRes.body.data.wishlisted).toBe(true);

    // Cart add
    const cartRes = await request(app)
      .put('/api/v1/marketplace/cart')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ productId: productAId, quantity: 2 });
    expect(cartRes.status).toBe(200);
    expect(cartRes.body.data.itemCount).toBe(2);
    expect(cartRes.body.data.grandSubtotal).toBe(1000);

    // Oversell prevention (stock is 10, asking 25 must fail cleanly)
    const oversellRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        shopId: shopAId,
        items: [{ productId: productAId, quantity: 25 }],
        fulfillmentType: 'PICKUP',
        paymentMethod: 'COD',
      });
    expect(oversellRes.status).toBe(400);

    // Real Idempotent Checkout with coupon SAVE50 (2 x 500 = 1000 subtotal, -50 coupon = 950, +20 delivery, +5 platformFee = 975 total; 10% commission on 950 = 95)
    const idempKey = 'order-key-12345';
    const ordRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .set('x-idempotency-key', idempKey)
      .send({
        shopId: shopAId,
        items: [{ productId: productAId, quantity: 2 }],
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'COD',
        couponCode: 'SAVE50',
        deliveryAddress: {
          name: 'Ananya',
          phone: '9810000021',
          line1: '42 MI Road',
          city: 'Jaipur',
          state: 'Rajasthan',
          pincode: '302001',
        },
      });
    expect(ordRes.status).toBe(201);
    orderId = ordRes.body.data.id;
    expect(ordRes.body.data.subtotal).toBe(1000);
    expect(ordRes.body.data.discountAmount).toBe(50);
    expect(ordRes.body.data.deliveryFee).toBe(20);
    expect(ordRes.body.data.platformFee).toBe(5);
    expect(ordRes.body.data.totalAmount).toBe(975);
    expect(ordRes.body.data.commissionAmount).toBe(95);

    // Replaying same idempotencyKey returns existing order without double stock deduction
    const replayRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .set('x-idempotency-key', idempKey)
      .send({
        shopId: shopAId,
        items: [{ productId: productAId, quantity: 2 }],
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'COD',
        deliveryAddress: {
          name: 'Ananya',
          phone: '9810000021',
          line1: '42 MI Road',
          city: 'Jaipur',
          pincode: '302001',
        },
      });
    expect(replayRes.status).toBe(201);
    expect(replayRes.body.data.id).toBe(orderId);

    // Verify stock deducted once (10 - 2 = 8)
    const prodCheck = await request(app).get(`/api/v1/marketplace/products/${productAId}`);
    expect(prodCheck.body.data.product.currentStock).toBe(8);
  });

  it('5. Enforces strict Customer IDOR & Cross-Shop Isolation on Orders', async () => {
    // Customer B cannot read Customer A's order
    const idorRead = await request(app)
      .get(`/api/v1/marketplace/orders/${orderId}`)
      .set('Authorization', `Bearer ${customerBToken}`);
    expect(idorRead.status).toBe(404);

    // Customer B cannot cancel Customer A's order
    const idorCancel = await request(app)
      .post(`/api/v1/marketplace/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .send({});
    expect(idorCancel.status).toBe(400);

    // Customer cannot access Shopkeeper POS console APIs
    const custShopAccess = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${customerAToken}`)
      .set('x-shop-id', shopAId);
    expect(custShopAccess.status).toBe(403);

    // Shop B owner cannot list or mutate Shop A's orders
    const crossShopList = await request(app)
      .get(`/api/v1/shops/${shopAId}/orders`)
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(crossShopList.status).toBe(403);

    const crossShopPatch = await request(app)
      .patch(`/api/v1/shops/${shopAId}/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ status: 'ACCEPTED' });
    expect(crossShopPatch.status).toBe(403);
  });

  it('6. Shop Owner fulfills Order to DELIVERED, Customer requests Refund, Admin resolves Refund, & Verified Review works', async () => {
    for (const nextStatus of ['ACCEPTED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
      const stepRes = await request(app)
        .patch(`/api/v1/shops/${shopAId}/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ status: nextStatus });
      expect(stepRes.status).toBe(200);
      expect(stepRes.body.data.order.status).toBe(nextStatus);
    }

    // Verified review on delivered order
    const revRes = await request(app)
      .post('/api/v1/marketplace/reviews')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        shopId: shopAId,
        productId: productAId,
        orderId,
        rating: 5,
        title: 'Super fresh rice!',
        comment: 'Fast delivery right on time.',
      });
    expect(revRes.status).toBe(201);
    expect(revRes.body.data.isVerifiedPurchase).toBe(true);

    // Customer submits refund request
    const refRes = await request(app)
      .post(`/api/v1/marketplace/orders/${orderId}/refund`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ reason: 'Outer bag torn slightly during transit', amount: 100 });
    expect(refRes.status).toBe(201);
    refundId = refRes.body.data.id;

    // Founder admin sees order GMV + resolves refund
    const founderOrders = await request(app)
      .get('/api/v1/founder/orders')
      .set('Authorization', `Bearer ${founderToken}`);
    expect(founderOrders.status).toBe(200);
    expect(founderOrders.body.data.summary.totalGmv).toBeGreaterThanOrEqual(975);

    const resolveRef = await request(app)
      .patch(`/api/v1/founder/refunds/${refundId}`)
      .set('Authorization', `Bearer ${founderToken}`)
      .send({ status: 'PROCESSED', resolutionNote: 'Partial goodwill refund issued' });
    expect(resolveRef.status).toBe(200);
    expect(resolveRef.body.data.status).toBe('PROCESSED');
  });

  it('7. Order Cancellation atomically restores stock', async () => {
    const ord2 = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        shopId: shopAId,
        items: [{ productId: productAId, quantity: 3 }],
        fulfillmentType: 'PICKUP',
        paymentMethod: 'COD',
      });
    expect(ord2.status).toBe(201);
    cancelOrderId = ord2.body.data.id;

    // Stock dropped from 8 to 5
    const afterPlace = await request(app).get(`/api/v1/marketplace/products/${productAId}`);
    expect(afterPlace.body.data.product.currentStock).toBe(5);

    // Cancel restores 3 back to 8
    const cancelRes = await request(app)
      .post(`/api/v1/marketplace/orders/${cancelOrderId}/cancel`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ reason: 'Changed my mind' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');

    const afterCancel = await request(app).get(`/api/v1/marketplace/products/${productAId}`);
    expect(afterCancel.body.data.product.currentStock).toBe(8);
  });

  it('8. Razorpay Payment Verification safely enforces HMAC-SHA256 & returns 503 when credentials are unset', async () => {
    // Without RAZORPAY_KEY_ID/SECRET configured, initiation fails cleanly with 503
    const origKeyId = process.env.RAZORPAY_KEY_ID;
    const origSecret = process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    const rzpUnconfigured = await request(app)
      .post('/api/v1/marketplace/payments/razorpay/order')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ orderId });
    expect(rzpUnconfigured.status).toBe(503);

    // HMAC-SHA256 verification utility validates genuine signatures and rejects tampered ones
    const testSecret = 'test_rzp_secret_123';
    const validSig = crypto
      .createHmac('sha256', testSecret)
      .update('order_ABC123|pay_XYZ789')
      .digest('hex');

    expect(verifyRazorpaySignatureHMAC('order_ABC123', 'pay_XYZ789', validSig, testSecret)).toBe(true);
    expect(
      verifyRazorpaySignatureHMAC('order_ABC123', 'pay_XYZ789', validSig.replace(/^./, validSig[0] === 'a' ? 'b' : 'a'), testSecret)
    ).toBe(false);

    // Public support submission works & creates real ticket
    const supRes = await request(app).post('/api/v1/marketplace/support').send({
      contactName: 'Ananya Shopper',
      contactEmail: 'ananya@shopper.in',
      subject: 'Question about pickup timing',
      category: 'ORDER',
      message: 'Can I pick up my Basmati rice order after 7 PM today?',
    });
    expect(supRes.status).toBe(201);
    expect(supRes.body.data.ticketNumber).toMatch(/^TKT-/);

    if (origKeyId) process.env.RAZORPAY_KEY_ID = origKeyId;
    if (origSecret) process.env.RAZORPAY_KEY_SECRET = origSecret;
  });

  it('9. Public Subscription Plans endpoint returns active MongoDB plans without secrets', async () => {
    const res = await request(app).get('/api/v1/plans');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    const first = res.body.data[0];
    expect(typeof first.name).toBe('string');
    expect(typeof first.monthlyPrice).toBe('number');
    expect(typeof first.annualPrice).toBe('number');
    expect(Array.isArray(first.features)).toBe(true);

    const aliasRes = await request(app).get('/api/v1/marketplace/plans');
    expect(aliasRes.status).toBe(200);
    expect(aliasRes.body.data.length).toBe(res.body.data.length);
  });
});
