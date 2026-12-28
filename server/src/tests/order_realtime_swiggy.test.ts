import http from 'http';
import { createRequire } from 'module';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { initRealtimeServer } from '../services/realtime.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { toNumber } from '../config/database.js';
import { MarketplaceOrderModel, ProductModel, UserModel } from '../models/index.js';

const require = createRequire(import.meta.url);
const { io: ioClient } = require('../../../Client/node_modules/socket.io-client/build/cjs/index.js');

function waitForEvent<T = any>(socket: any, eventName: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, onEvent);
      reject(new Error(`Timed out waiting for socket event "${eventName}" after ${timeoutMs}ms`));
    }, timeoutMs);
    const onEvent = (payload: T) => {
      clearTimeout(timer);
      socket.off(eventName, onEvent);
      resolve(payload);
    };
    socket.on(eventName, onEvent);
  });
}

function connectClient(baseUrl: string, token?: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      path: '/socket.io',
      auth: token ? { token } : undefined,
      transports: ['websocket'],
      reconnection: false,
      timeout: 4000,
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error('Socket connect timeout'));
    }, 4500);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once('connect_error', (err: any) => {
      clearTimeout(timer);
      socket.disconnect();
      reject(err);
    });
  });
}

describe('Swiggy-Style Real-Time Order Notifications, Isolation & Lifecycle E2E', () => {
  let httpServer: http.Server;
  let baseUrl = '';

  let adminToken = '';
  let ownerAToken = '';
  let shopAId = '';
  let ownerBToken = '';
  let shopBId = '';
  let customerToken = '';
  let variantProductId = '';
  const variantId = 'var-blue-m';

  let shopASocket: any;
  let shopBSocket: any;
  let customerSocket: any;
  let adminSocket: any;

  let order1Id = '';
  let order1Number = '';
  let order2Id = '';
  let order3Id = '';

  beforeAll(async () => {
    await setupTestDB();

    httpServer = http.createServer(app);
    initRealtimeServer(httpServer);
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const addr = httpServer.address() as any;
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Provision Admin
    const adminReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Swiggy Test Admin',
      phone: '9444400000',
      email: 'swiggy-admin@dukaanos.in',
      password: 'AdminPassword123!',
      shopName: 'Admin HQ Store',
      shopCategory: 'General Store',
    });
    await UserModel.updateOne({ _id: adminReg.body.data.user.id }, { $set: { isSuperAdmin: true } });
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: '9444400000',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.data.token;

    // Provision Shop A & Shop B
    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'Shopkeeper Alpha',
      phone: '9444400001',
      password: 'Password123!',
      shopName: 'Alpha Garments',
      shopCategory: 'Clothing & Apparel',
    });
    ownerAToken = regA.body.data.token;
    shopAId = regA.body.data.shop.id;

    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Shopkeeper Beta',
      phone: '9444400002',
      password: 'Password123!',
      shopName: 'Beta Kirana',
      shopCategory: 'Kirana & Grocery',
    });
    ownerBToken = regB.body.data.token;
    shopBId = regB.body.data.shop.id;

    // Customer mobile session
    const custLogin = await request(app).post('/api/v1/customer-auth/mobile-login').send({
      phone: '9444400099',
      name: 'Riya Sharma',
    });
    customerToken = custLogin.body.data.token;

    // Create clothing product with variant stock in Shop A
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Cotton Casual Shirt',
        unit: 'PCS',
        purchaseCost: 400,
        sellingPrice: 799,
        openingStock: 10,
      });
    expect(prodRes.status).toBe(201);
    variantProductId = prodRes.body.data.id;

    await ProductModel.updateOne(
      { _id: variantProductId },
      {
        $set: {
          imageUrl: 'https://example.com/shirt-blue.jpg',
          currentStock: 10,
          variants: [
            {
              id: variantId,
              size: 'M',
              colour: 'Blue',
              stock: 6,
              priceOverride: 799,
              isAvailable: true,
            },
            {
              id: 'var-black-l',
              size: 'L',
              colour: 'Black',
              stock: 4,
              priceOverride: 849,
              isAvailable: true,
            },
          ],
        },
      }
    );

    // Connect authenticated real Socket.IO clients
    [shopASocket, shopBSocket, customerSocket, adminSocket] = await Promise.all([
      connectClient(baseUrl, ownerAToken),
      connectClient(baseUrl, ownerBToken),
      connectClient(baseUrl, customerToken),
      connectClient(baseUrl, adminToken),
    ]);
  });

  afterAll(async () => {
    shopASocket?.disconnect();
    shopBSocket?.disconnect();
    customerSocket?.disconnect();
    adminSocket?.disconnect();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await teardownTestDB();
  });

  it('1. rejects unauthenticated Socket.IO connections', async () => {
    await expect(connectClient(baseUrl)).rejects.toThrow();
  });

  it('2. delivers order:created strictly to Shop A + sanitized summary to Admin, never Shop B', async () => {
    let shopBLeaked = false;
    const leakListener = () => {
      shopBLeaked = true;
    };
    shopBSocket.on('order:created', leakListener);

    const shopAPromise = waitForEvent(shopASocket, 'order:created');
    const adminPromise = waitForEvent(adminSocket, 'order:created');

    const res = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shopId: shopAId,
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'COD',
        idempotencyKey: 'idem-swiggy-order-1',
        customerNotes: 'Call before delivery',
        deliveryAddress: {
          name: 'Riya Sharma',
          phone: '9444400099',
          line1: '12 MG Road',
          locality: 'Station Chowk',
          city: 'Darbhanga',
          state: 'Bihar',
          pincode: '846004',
        },
        items: [{ productId: variantProductId, variantId, size: 'M', colour: 'Blue', quantity: 2 }],
      });

    expect(res.status).toBe(201);
    order1Id = res.body.data.id;
    order1Number = res.body.data.orderNumber;

    const [shopAEvent, adminEvent] = await Promise.all([shopAPromise, adminPromise]);
    await new Promise((r) => setTimeout(r, 250));
    shopBSocket.off('order:created', leakListener);

    // Shop A receives full authorized payload with photo, variant, phone, and address
    expect(shopAEvent.orderId).toBe(order1Id);
    expect(shopAEvent.orderNumber).toBe(order1Number);
    expect(shopAEvent.customerName).toBe('Riya Sharma');
    expect(shopAEvent.customerPhone).toBe('9444400099');
    expect(shopAEvent.items[0].imageUrl).toBe('https://example.com/shirt-blue.jpg');
    expect(shopAEvent.items[0].size).toBe('M');
    expect(shopAEvent.items[0].colour).toBe('Blue');
    expect(shopAEvent.items[0].quantity).toBe(2);
    expect(shopAEvent.deliveryAddress?.city).toBe('Darbhanga');

    // Admin receives sanitized payload (customerPhone stripped)
    expect(adminEvent.orderId).toBe(order1Id);
    expect(adminEvent.customerPhone).toBeUndefined();

    // Shop B MUST NEVER receive Shop A's order event
    expect(shopBLeaked).toBe(false);

    // Verify MongoDB persistence & stock decrement
    const dbOrder = await MarketplaceOrderModel.findById(order1Id).lean();
    expect(dbOrder?.status).toBe('PENDING');
    expect(dbOrder?.notificationStatus).toBe('SENT');

    const prodAfter = await ProductModel.findById(variantProductId).lean();
    expect(toNumber(prodAfter?.currentStock)).toBe(8);
    expect((prodAfter as any)?.variants.find((v: any) => v.id === variantId)?.stock).toBe(4);
  });

  it('3. prevents duplicate order creation & double stock deduction via idempotencyKey', async () => {
    let dupEventReceived = false;
    const dupListener = () => {
      dupEventReceived = true;
    };
    shopASocket.on('order:created', dupListener);

    const dupRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shopId: shopAId,
        fulfillmentType: 'DELIVERY',
        paymentMethod: 'COD',
        idempotencyKey: 'idem-swiggy-order-1',
        deliveryAddress: {
          name: 'Riya Sharma',
          phone: '9444400099',
          line1: '12 MG Road',
          city: 'Darbhanga',
          pincode: '846004',
        },
        items: [{ productId: variantProductId, variantId, quantity: 2 }],
      });

    await new Promise((r) => setTimeout(r, 200));
    shopASocket.off('order:created', dupListener);

    expect([200, 201]).toContain(dupRes.status);
    expect(dupRes.body.data.id).toBe(order1Id);
    expect(dupEventReceived).toBe(false);

    const prodAfter = await ProductModel.findById(variantProductId).lean();
    expect(toNumber(prodAfter?.currentStock)).toBe(8);
    expect((prodAfter as any)?.variants.find((v: any) => v.id === variantId)?.stock).toBe(4);
  });

  it('4. blocks Shop B from viewing, acknowledging, or updating Shop A orders', async () => {
    const getRes = await request(app)
      .get(`/api/v1/shops/${shopAId}/orders/${order1Id}`)
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect([403, 404]).toContain(getRes.status);

    const ackRes = await request(app)
      .post(`/api/v1/shops/${shopAId}/orders/${order1Id}/acknowledge`)
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect([403, 404]).toContain(ackRes.status);

    const updRes = await request(app)
      .patch(`/api/v1/shops/${shopAId}/orders/${order1Id}/status`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ status: 'ACCEPTED' });
    expect([403, 404]).toContain(updRes.status);
  });

  it('5. persists acknowledgedAt and runs full lifecycle with live customer:order-updated events', async () => {
    const ackRes = await request(app)
      .post(`/api/v1/shops/${shopAId}/orders/${order1Id}/acknowledge`)
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.data.acknowledgedAt).toBeTruthy();

    // Walk full valid lifecycle
    for (const nextStatus of ['ACCEPTED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
      const custPromise = waitForEvent(customerSocket, 'customer:order-updated');
      const shopPromise = waitForEvent(shopASocket, 'order:updated');

      const res = await request(app)
        .patch(`/api/v1/shops/${shopAId}/orders/${order1Id}/status`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({ status: nextStatus });
      expect(res.status).toBe(200);

      const [custEvent, shopEvent] = await Promise.all([custPromise, shopPromise]);
      expect(custEvent.orderId).toBe(order1Id);
      expect(custEvent.status).toBe(nextStatus);
      expect(shopEvent.orderId).toBe(order1Id);
      expect(shopEvent.status).toBe(nextStatus);
    }

    // Duplicate & invalid transitions must be rejected
    const dupDelivered = await request(app)
      .patch(`/api/v1/shops/${shopAId}/orders/${order1Id}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ status: 'DELIVERED' });
    expect(dupDelivered.status).toBe(409);

    const invalidRollback = await request(app)
      .patch(`/api/v1/shops/${shopAId}/orders/${order1Id}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ status: 'ACCEPTED' });
    expect(invalidRollback.status).toBe(400);

    const dbOrder = await MarketplaceOrderModel.findById(order1Id).lean();
    expect(dbOrder?.status).toBe('DELIVERED');
    expect(dbOrder?.paymentStatus).toBe('PAID'); // COD paid on delivery
    expect(dbOrder?.acceptedAt).toBeTruthy();
    expect(dbOrder?.preparingAt).toBeTruthy();
    expect(dbOrder?.readyAt).toBeTruthy();
    expect(dbOrder?.outForDeliveryAt).toBeTruthy();
    expect(dbOrder?.deliveredAt).toBeTruthy();
    expect(dbOrder?.acknowledgedAt).toBeTruthy();
  });

  it('6. restores both product and variant stock when shopkeeper rejects an order', async () => {
    const placeRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shopId: shopAId,
        fulfillmentType: 'PICKUP',
        paymentMethod: 'COD',
        idempotencyKey: 'idem-swiggy-order-2',
        items: [{ productId: variantProductId, variantId, quantity: 1 }],
      });
    expect(placeRes.status).toBe(201);
    order2Id = placeRes.body.data.id;

    // Duplicate ACCEPTED check + jump block before rejection
    const acceptRes = await request(app)
      .patch(`/api/v1/shops/${shopAId}/orders/${order2Id}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ status: 'ACCEPTED' });
    expect(acceptRes.status).toBe(200);

    const invalidJump = await request(app)
      .patch(`/api/v1/shops/${shopAId}/orders/${order2Id}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ status: 'DELIVERED' });
    expect(invalidJump.status).toBe(400);

    const rejectRes = await request(app)
      .patch(`/api/v1/shops/${shopAId}/orders/${order2Id}/status`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ status: 'REJECTED', note: 'Out of size M' });
    expect(rejectRes.status).toBe(200);

    const prodAfter = await ProductModel.findById(variantProductId).lean();
    expect(toNumber(prodAfter?.currentStock)).toBe(8);
    expect((prodAfter as any)?.variants.find((v: any) => v.id === variantId)?.stock).toBe(4);

    const rejectedOrder = await MarketplaceOrderModel.findById(order2Id).lean();
    expect(rejectedOrder?.rejectedAt).toBeTruthy();
    expect(rejectedOrder?.cancellationReason).toBe('Out of size M');
  });

  it('7. recovers missed orders from MongoDB after Shop A socket disconnects and reconnects', async () => {
    shopASocket.disconnect();
    await new Promise((r) => setTimeout(r, 150));

    const offlineOrderRes = await request(app)
      .post('/api/v1/marketplace/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shopId: shopAId,
        fulfillmentType: 'PICKUP',
        paymentMethod: 'COD',
        idempotencyKey: 'idem-swiggy-order-3',
        items: [{ productId: variantProductId, variantId, quantity: 1 }],
      });
    expect(offlineOrderRes.status).toBe(201);
    order3Id = offlineOrderRes.body.data.id;

    // Reconnect and recover from MongoDB
    shopASocket = await connectClient(baseUrl, ownerAToken);
    const recoverRes = await request(app)
      .get(`/api/v1/shops/${shopAId}/orders?status=NEW,PENDING`)
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(recoverRes.status).toBe(200);
    expect(recoverRes.body.data.items.some((o: any) => o.id === order3Id)).toBe(true);
    expect(recoverRes.body.data.countsByStatus.NEW_COMBINED).toBe(1);
  });

  it('8. exposes Super Admin monitoring KPIs, shopActivity, and working customer search', async () => {
    const adminRes = await request(app)
      .get('/api/v1/founder/orders?search=Riya')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.items.length).toBeGreaterThanOrEqual(3);
    expect(adminRes.body.data.summary.totalIncoming).toBe(3);
    expect(adminRes.body.data.summary.pendingCount).toBe(1);
    expect(adminRes.body.data.summary.acceptedCount).toBe(1);
    expect(adminRes.body.data.summary.cancelledCount).toBe(1);
    expect(adminRes.body.data.summary.notificationFailedCount).toBe(0);
    expect(adminRes.body.data.shopActivity[0].shopName).toBe('Alpha Garments');
  });
});
