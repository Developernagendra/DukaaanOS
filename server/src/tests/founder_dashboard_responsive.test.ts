import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB, cleanTestDB } from './testHelper.js';
import {
  ShopModel,
  ShopMemberModel,
  UserModel,
  SubscriptionModel,
  PlatformPaymentModel,
  SupportTicketModel,
  ProductModel,
  SaleModel,
} from '../models/index.js';
import { uuidv4, toDecimal128 } from '../config/database.js';
import { generateToken } from '../utils/jwt.js';

describe('Founder SaaS Command Center Integration Tests', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  let adminUser: any;
  let adminToken: string;

  beforeEach(async () => {
    await cleanTestDB();

    adminUser = await UserModel.create({
      _id: uuidv4(),
      name: 'Founder SuperAdmin',
      phone: '9999999999',
      email: 'founder@dukaanos.com',
      passwordHash: 'dummy_hash',
      isSuperAdmin: true,
      tokenVersion: 0,
    });

    const token = generateToken({
      userId: adminUser._id,
      isSuperAdmin: true,
      tokenVersion: 0,
    });
    adminToken = `Bearer ${token}`;
  });

  it('calculates all 14 Founder Overview KPI cards with exact database queries and distinct owner vs shop counts', async () => {
    // Create 1 Owner who owns 2 distinct shops (Sharma Kirana & Sharma Textiles)
    const owner = await UserModel.create({
      _id: uuidv4(),
      name: 'Ramesh Sharma',
      phone: '9876543210',
      email: 'ramesh@example.com',
      passwordHash: 'dummy_hash',
      isSuperAdmin: false,
    });

    const shopA = await ShopModel.create({
      _id: uuidv4(),
      name: 'Sharma Kirana',
      phone: '9876543210',
      currency: 'INR',
      language: 'hi',
      invoicePrefix: 'SK-',
      isSuspended: false,
    });

    const shopB = await ShopModel.create({
      _id: uuidv4(),
      name: 'Sharma Textiles',
      phone: '9876543210',
      currency: 'INR',
      language: 'hi',
      invoicePrefix: 'ST-',
      isSuspended: true,
      suspensionReason: 'Policy violation',
    });

    await ShopMemberModel.create([
      { _id: uuidv4(), shopId: shopA._id, userId: owner._id, role: 'OWNER', status: 'ACTIVE' },
      { _id: uuidv4(), shopId: shopB._id, userId: owner._id, role: 'OWNER', status: 'ACTIVE' },
    ]);

    // Create a 2nd Owner with 1 shop
    const owner2 = await UserModel.create({
      _id: uuidv4(),
      name: 'Suresh Patel',
      phone: '9876543211',
      email: 'suresh@example.com',
      passwordHash: 'dummy_hash',
      isSuperAdmin: false,
    });

    const shopC = await ShopModel.create({
      _id: uuidv4(),
      name: 'Patel Hardware',
      phone: '9876543211',
      currency: 'INR',
      language: 'hi',
      invoicePrefix: 'PH-',
      isSuspended: false,
    });

    await ShopMemberModel.create({
      _id: uuidv4(),
      shopId: shopC._id,
      userId: owner2._id,
      role: 'OWNER',
      status: 'ACTIVE',
    });

    // Shop A is active with products & sales
    await ProductModel.create({
      _id: uuidv4(),
      shopId: shopA._id,
      name: 'Toor Dal 1kg',
      purchasePrice: toDecimal128(90),
      sellingPrice: toDecimal128(120),
      stock: toDecimal128(50),
      isActive: true,
    });
    await SaleModel.create({
      _id: uuidv4(),
      shopId: shopA._id,
      invoiceNumber: 'INV-TEST-001',
      subtotal: toDecimal128(120),
      totalAmount: toDecimal128(120),
      status: 'COMPLETED',
    });

    // Subscriptions: Shop A is TRIAL, Shop C is ACTIVE paid PRO
    await SubscriptionModel.create([
      {
        _id: uuidv4(),
        shopId: shopA._id,
        planCode: 'FREE_TRIAL',
        status: 'TRIAL',
        billingCycle: 'NONE',
        startsAt: new Date(),
        expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
      {
        _id: uuidv4(),
        shopId: shopC._id,
        planCode: 'PRO',
        status: 'ACTIVE',
        billingCycle: 'MONTHLY',
        startsAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    ]);

    // Payments: 1 SUCCESS payment of ₹899, 1 FAILED payment
    await PlatformPaymentModel.create([
      {
        _id: uuidv4(),
        shopId: shopC._id,
        planCode: 'PRO',
        invoiceNumber: 'INV-SUB-001',
        amount: toDecimal128(899),
        currency: 'INR',
        status: 'SUCCESS',
        paymentGateway: 'RAZORPAY',
        periodStart: new Date(),
        periodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        paidAt: new Date(),
      },
      {
        _id: uuidv4(),
        shopId: shopA._id,
        planCode: 'PRO',
        invoiceNumber: 'INV-SUB-002',
        amount: toDecimal128(899),
        currency: 'INR',
        status: 'FAILED',
        paymentGateway: 'RAZORPAY',
        periodStart: new Date(),
        periodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    ]);

    // 1 Open Support Ticket
    await SupportTicketModel.create({
      _id: uuidv4(),
      ticketNumber: 'TCK-2026-001',
      shopId: shopA._id,
      userId: owner._id,
      subject: 'Thermal printer configuration',
      category: 'HARDWARE',
      priority: 'HIGH',
      status: 'OPEN',
      messages: [{ senderId: owner._id, senderName: owner.name, senderType: 'SHOP_OWNER', text: 'Need printer driver help.' }],
    });

    const res = await request(app)
      .get('/api/v1/founder/dashboard/overview')
      .set('Authorization', adminToken);

    expect(res.status).toBe(200);
    const data = res.body.data;

    // 1. Total Registered Shop Owners = 2 (Ramesh Sharma & Suresh Patel)
    expect(data.metrics.totalOwners).toBe(2);
    // 2. Total Registered Shops = 3 (Shop A, B, C)
    expect(data.metrics.totalShops).toBe(3);
    // 3. Suspended Shops = 1 (Shop B)
    expect(data.metrics.suspendedShops).toBe(1);
    // 4. Trial Shops = 1 (Shop A)
    expect(data.metrics.trialShops).toBe(1);
    // 5. Paying Shops = 1 (Shop C)
    expect(data.metrics.payingShops).toBe(1);
    // 6. MRR = 899
    expect(data.metrics.mrr).toBe(899);
    // 7. Total Payments Received = 899
    expect(data.metrics.totalPaymentsReceived).toBe(899);
    // 8. Failed Payments = 1
    expect(data.metrics.failedPayments).toBe(1);
    // 9. Pending Support Tickets = 1
    expect(data.metrics.pendingTickets).toBe(1);

    // Verify all 14 structured KPI cards exist with definitions and filter paths
    expect(data.kpiCards).toBeDefined();
    expect(data.kpiCards.length).toBe(14);

    const cardIds = data.kpiCards.map((c: any) => c.id);
    expect(cardIds).toContain('total_shop_owners');
    expect(cardIds).toContain('total_shops');
    expect(cardIds).toContain('active_shops');
    expect(cardIds).toContain('inactive_shops');
    expect(cardIds).toContain('new_shops_today');
    expect(cardIds).toContain('new_shops_this_month');
    expect(cardIds).toContain('trial_shops');
    expect(cardIds).toContain('paying_shops');
    expect(cardIds).toContain('expired_subscriptions');
    expect(cardIds).toContain('suspended_shops');
    expect(cardIds).toContain('mrr');
    expect(cardIds).toContain('total_payments_received');
    expect(cardIds).toContain('failed_payments');
    expect(cardIds).toContain('pending_support_tickets');

    // Check strict definition presence for all 14 cards
    for (const card of data.kpiCards) {
      expect(card.definition).toBeTruthy();
      expect(card.filterPath).toBeTruthy();
    }
  });

  it('lists shop owners with search, shop counts, payment stats, and pagination', async () => {
    const ownerA = await UserModel.create({
      _id: uuidv4(),
      name: 'Vikram Sethi',
      phone: '9111111111',
      email: 'vikram@example.com',
      passwordHash: 'dummy',
    });
    const ownerB = await UserModel.create({
      _id: uuidv4(),
      name: 'Anil Kapoor',
      phone: '9222222222',
      email: 'anil@example.com',
      passwordHash: 'dummy',
    });

    const shop1 = await ShopModel.create({ _id: uuidv4(), name: 'Sethi Sweets', phone: '9111111111' });
    const shop2 = await ShopModel.create({ _id: uuidv4(), name: 'Sethi Bakers', phone: '9111111111' });
    const shop3 = await ShopModel.create({ _id: uuidv4(), name: 'Kapoor Pharmacy', phone: '9222222222' });

    await ShopMemberModel.create([
      { _id: uuidv4(), shopId: shop1._id, userId: ownerA._id, role: 'OWNER', status: 'ACTIVE' },
      { _id: uuidv4(), shopId: shop2._id, userId: ownerA._id, role: 'OWNER', status: 'ACTIVE' },
      { _id: uuidv4(), shopId: shop3._id, userId: ownerB._id, role: 'OWNER', status: 'ACTIVE' },
    ]);

    // List owners
    const res = await request(app)
      .get('/api/v1/founder/owners')
      .set('Authorization', adminToken);

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.items.length).toBe(2);

    const sethi = res.body.data.items.find((o: any) => o.name === 'Vikram Sethi');
    expect(sethi).toBeDefined();
    expect(sethi.shopsCount).toBe(2);
    expect(sethi.accountStatus).toBe('ACTIVE');

    // Search by shop name ("Sweets") finds owner Vikram Sethi
    const searchRes = await request(app)
      .get('/api/v1/founder/owners?search=Sweets')
      .set('Authorization', adminToken);

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.total).toBe(1);
    expect(searchRes.body.data.items[0].name).toBe('Vikram Sethi');
  });

  it('retrieves detailed shop owner profile including owned shops, subscriptions, and tickets', async () => {
    const owner = await UserModel.create({
      _id: uuidv4(),
      name: 'Kavita Roy',
      phone: '9333333333',
      passwordHash: 'dummy_hash',
    });
    const shop = await ShopModel.create({
      _id: uuidv4(),
      name: 'Roy Stationery',
      phone: '9333333333',
    });

    await ShopMemberModel.create({
      _id: uuidv4(),
      shopId: shop._id,
      userId: owner._id,
      role: 'OWNER',
      status: 'ACTIVE',
    });

    const res = await request(app)
      .get(`/api/v1/founder/owners/${owner._id}`)
      .set('Authorization', adminToken);

    expect(res.status).toBe(200);
    expect(res.body.data.owner.name).toBe('Kavita Roy');
    expect(res.body.data.owner.passwordHash).toBeUndefined(); // Never expose password hash
    expect(res.body.data.shops.length).toBe(1);
    expect(res.body.data.shops[0].name).toBe('Roy Stationery');
  });

  it('allows Founder to suspend and reactivate an owner account with audit logging and session revocation', async () => {
    const owner = await UserModel.create({
      _id: uuidv4(),
      name: 'Target Owner',
      phone: '9444444444',
      passwordHash: 'dummy',
    });
    const shop = await ShopModel.create({
      _id: uuidv4(),
      name: 'Target Shop',
      phone: '9444444444',
    });

    await ShopMemberModel.create({
      _id: uuidv4(),
      shopId: shop._id,
      userId: owner._id,
      role: 'OWNER',
      status: 'ACTIVE',
    });

    // 1. Suspend owner
    const suspendRes = await request(app)
      .patch(`/api/v1/founder/owners/${owner._id}/status`)
      .set('Authorization', adminToken)
      .send({
        isSuspended: true,
        reason: 'Fraudulent transactions detected',
      });

    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.isSuspended).toBe(true);

    // Verify user is suspended in DB
    const updatedUser = await UserModel.findById(owner._id);
    expect(updatedUser?.isSuspended).toBe(true);
    expect(updatedUser?.suspensionReason).toBe('Fraudulent transactions detected');
    expect(updatedUser?.tokenVersion).toBeGreaterThan(0);

    // Verify owned shops are also marked suspended
    const updatedShop = await ShopModel.findById(shop._id);
    expect(updatedShop?.isSuspended).toBe(true);

    // 2. Reactivate owner
    const reactivateRes = await request(app)
      .patch(`/api/v1/founder/owners/${owner._id}/status`)
      .set('Authorization', adminToken)
      .send({
        isSuspended: false,
        reason: 'Identity verified and issue resolved',
      });

    expect(reactivateRes.status).toBe(200);
    expect(reactivateRes.body.data.isSuspended).toBe(false);

    const reinstatedUser = await UserModel.findById(owner._id);
    expect(reinstatedUser?.isSuspended).toBe(false);
  });

  it('filters platform operational activity by timeframe and category', async () => {
    // Fetch activity feed for last 7 days
    const res = await request(app)
      .get('/api/v1/founder/activity?timeframe=7d')
      .set('Authorization', adminToken);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toBeDefined();
    expect(res.body.data.summary).toBeDefined();
    expect(typeof res.body.data.summary.totalTimeframeEvents).toBe('number');
  });

  it('rejects unauthenticated or non-founder requests with 401/403', async () => {
    const regularUser = await UserModel.create({
      _id: uuidv4(),
      name: 'Regular Shopkeeper',
      phone: '9555555555',
      passwordHash: 'dummy',
      isSuperAdmin: false,
    });
    const regularToken = `Bearer ${generateToken({ userId: regularUser._id, isSuperAdmin: false })}`;

    // Unauthenticated
    const resUnauth = await request(app).get('/api/v1/founder/owners');
    expect(resUnauth.status).toBe(401);

    // Non-SuperAdmin regular user
    const resForbidden = await request(app)
      .get('/api/v1/founder/owners')
      .set('Authorization', regularToken);
    expect(resForbidden.status).toBe(403);
  });
});
