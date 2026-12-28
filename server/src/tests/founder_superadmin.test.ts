import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { UserModel, ShopModel, SupportTicketModel } from '../models/index.js';

describe('Founder Super Admin Dashboard — End-to-End Platform Architecture Tests', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  let founderToken: string;
  let founderUserId: string;

  let regularShopkeeperToken: string;
  let regularShopId: string;

  let createdPlanId: string;
  let testTicketId: string;

  describe('1. Founder Account Provisioning & Authentication Security', () => {
    it('should provision initial Founder Super Admin when zero superadmins exist', async () => {
      const res = await request(app)
        .post('/api/v1/founder/auth/setup')
        .send({
          name: 'Platform Founder Executive',
          phone: '9888888888',
          email: 'founder@dukaanos-platform.in',
          password: 'SuperAdminSecret@2026',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.isSuperAdmin).toBe(true);
      founderToken = res.body.data.token;
      founderUserId = res.body.data.user.id;
    });

    it('should reject second attempt to run setup once a SuperAdmin exists', async () => {
      const res = await request(app)
        .post('/api/v1/founder/auth/setup')
        .send({
          name: 'Rogue Impersonator',
          phone: '9777777777',
          email: 'rogue@fake.com',
          password: 'Password@123',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Founder Super Admin already exists/i);
    });

    it('should authenticate Founder via Founder Login portal', async () => {
      const res = await request(app)
        .post('/api/v1/founder/auth/login')
        .send({
          identifier: '9888888888',
          password: 'SuperAdminSecret@2026',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.isSuperAdmin).toBe(true);
      expect(res.body.data.token).toBeDefined();
      founderToken = res.body.data.token;
    });

    it('should register a regular shopkeeper account for authorization boundary testing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Kirana Owner Manoj',
          phone: '9711111111',
          email: 'manoj@kiranastore.in',
          password: 'ShopkeeperPassword@123',
          shopName: 'Manoj Kirana Store',
        });

      expect(res.status).toBe(201);
      regularShopkeeperToken = res.body.data.token;
      regularShopId = res.body.data.shop.id;
    });

    it('should strictly reject regular shopkeeper attempting to login through Founder portal', async () => {
      const res = await request(app)
        .post('/api/v1/founder/auth/login')
        .send({
          identifier: '9711111111',
          password: 'ShopkeeperPassword@123',
        });

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/Access denied: You do not have Founder Super Admin credentials/i);
    });

    it('should block regular shopkeeper from accessing Founder API endpoints', async () => {
      const endpoints = [
        '/api/v1/founder/dashboard',
        '/api/v1/founder/shops',
        '/api/v1/founder/plans',
        '/api/v1/founder/subscriptions',
        '/api/v1/founder/revenue/payments',
        '/api/v1/founder/analytics',
        '/api/v1/founder/security/audit-logs',
        '/api/v1/founder/settings',
      ];

      for (const ep of endpoints) {
        const res = await request(app)
          .get(ep)
          .set('Authorization', `Bearer ${regularShopkeeperToken}`);

        expect(res.status).toBe(403);
        expect(res.body.message).toMatch(/Access denied: You do not have Founder Super Admin credentials/i);
      }
    });
  });

  describe('2. Founder Dashboard Overview & Real Metrics Aggregation', () => {
    it('should fetch real database-backed platform metrics', async () => {
      const res = await request(app)
        .get('/api/v1/founder/dashboard')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const data = res.body.data;
      expect(data.platformStats).toBeDefined();
      expect(data.platformStats.totalRegisteredShops).toBeGreaterThanOrEqual(1);
      expect(data.platformStats.activeShops).toBeGreaterThanOrEqual(1);
      expect(data.financialMetrics).toBeDefined();
      expect(data.financialMetrics.monthlyRecurringRevenue).toBeDefined();
      expect(data.financialMetrics.annualRecurringRevenue).toBeDefined();
      expect(data.planDistribution).toBeInstanceOf(Array);
      expect(data.supportAndSecurity).toBeDefined();
    });
  });

  describe('3. Shop & Tenant Management (List, Detail, Suspend & Reinstate)', () => {
    it('should list all registered shops with owner and member count', async () => {
      const res = await request(app)
        .get('/api/v1/founder/shops')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toBeInstanceOf(Array);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);

      const target = res.body.data.items.find((s: any) => s.id === regularShopId);
      expect(target).toBeDefined();
      expect(target.name).toBe('Manoj Kirana Store');
      expect(target.owner).toBeDefined();
      expect(target.owner.name).toBe('Kirana Owner Manoj');
      expect(target.isSuspended).toBe(false);
    });

    it('should view comprehensive shop detail', async () => {
      const res = await request(app)
        .get(`/api/v1/founder/shops/${regularShopId}`)
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Manoj Kirana Store');
      expect(res.body.data.members).toBeInstanceOf(Array);
      expect(res.body.data.stats).toBeDefined();
    });

    it('should suspend shop with mandatory reason and create audit record', async () => {
      const res = await request(app)
        .patch(`/api/v1/founder/shops/${regularShopId}/status`)
        .set('Authorization', `Bearer ${founderToken}`)
        .send({
          isSuspended: true,
          reason: 'Terms of service compliance review required.',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.isSuspended).toBe(true);
      expect(res.body.data.suspensionReason).toBe('Terms of service compliance review required.');

      // Verify that the shopkeeper cannot perform business operations while shop is suspended
      const blockedOp = await request(app)
        .get(`/api/v1/products`)
        .set('Authorization', `Bearer ${regularShopkeeperToken}`)
        .set('x-shop-id', regularShopId);

      expect(blockedOp.status).toBe(403);
      expect(blockedOp.body.message).toMatch(/account has been suspended/i);
    });

    it('should reinstate and activate the shop', async () => {
      const res = await request(app)
        .patch(`/api/v1/founder/shops/${regularShopId}/status`)
        .set('Authorization', `Bearer ${founderToken}`)
        .send({
          isSuspended: false,
          reason: 'Compliance review completed. Account reinstated.',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.isSuspended).toBe(false);
      expect(res.body.data.suspensionReason).toBeNull();
    });
  });

  describe('4. Subscription Plans & Plan Lifecycle Management', () => {
    it('should list all available platform plans including seeded defaults', async () => {
      const res = await request(app)
        .get('/api/v1/founder/plans')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(4);
      const codes = res.body.data.map((p: any) => p.code);
      expect(codes).toContain('FREE_TRIAL');
      expect(codes).toContain('STARTER');
      expect(codes).toContain('PRO');
      expect(codes).toContain('ENTERPRISE');
    });

    it('should create a custom subscription plan', async () => {
      const res = await request(app)
        .post('/api/v1/founder/plans')
        .set('Authorization', `Bearer ${founderToken}`)
        .send({
          code: 'SUPERMARKET_PLUS',
          name: 'Supermarket Plus 2026',
          description: 'Special customized plan for regional grocery chains.',
          monthlyPrice: 1499,
          annualPrice: 14999,
          currency: 'INR',
          trialDays: 30,
          maxStaff: 25,
          maxProducts: 25000,
          features: ['All Pro Features', 'Dedicated Support Hotline'],
          isActive: true,
          displayOrder: 5,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.code).toBe('SUPERMARKET_PLUS');
      expect(res.body.data.monthlyPrice).toBe(1499);
      createdPlanId = res.body.data.id;
    });

    it('should update an existing subscription plan', async () => {
      const res = await request(app)
        .patch(`/api/v1/founder/plans/${createdPlanId}`)
        .set('Authorization', `Bearer ${founderToken}`)
        .send({
          monthlyPrice: 1299,
          description: 'Discounted promotional rate.',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.monthlyPrice).toBe(1299);
      expect(res.body.data.description).toBe('Discounted promotional rate.');
    });
  });

  describe('5. Platform Revenue, Invoices & Subscriptions', () => {
    it('should record a verified subscription payment and activate shop subscription', async () => {
      const res = await request(app)
        .post('/api/v1/founder/revenue/payments')
        .set('Authorization', `Bearer ${founderToken}`)
        .send({
          shopId: regularShopId,
          planCode: 'PRO',
          amount: 899,
          paymentGateway: 'MANUAL_BANK',
          gatewayPaymentId: 'NEFT-AXIS-20261027-01',
          periodStart: '2026-10-01',
          periodEnd: '2026-11-01',
          notes: 'Annual upfront payment received via NEFT.',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.invoiceNumber).toMatch(/^SUB-/);
      expect(res.body.data.amount).toBe(899);
      expect(res.body.data.status).toBe('SUCCESS');
    });

    it('should list platform subscription payments with invoice numbers', async () => {
      const res = await request(app)
        .get('/api/v1/founder/revenue/payments')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toBeInstanceOf(Array);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
    });

    it('should list all shop subscriptions and show updated PRO status', async () => {
      const res = await request(app)
        .get('/api/v1/founder/subscriptions')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      const target = res.body.data.items.find((s: any) => s.shopId === regularShopId);
      expect(target).toBeDefined();
      expect(target.planCode).toBe('PRO');
      expect(target.status).toBe('ACTIVE');
    });
  });

  describe('6. Platform Analytics & Growth Metrics', () => {
    it('should fetch registration trends and cohort metrics with timeframe and UI shape', async () => {
      const res = await request(app)
        .get('/api/v1/founder/analytics?timeframe=90d')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.timeframe).toBe('90d');
      expect(typeof res.body.data.activeShopsCount).toBe('number');
      expect(typeof res.body.data.payingShopsCount).toBe('number');
      expect(typeof res.body.data.conversionRatePercent).toBe('number');
      expect(typeof res.body.data.churnRatePercent).toBe('number');
      expect(res.body.data.monthlyRegistrations).toBeInstanceOf(Array);
      expect(res.body.data.growthSummary).toBeDefined();
      expect(res.body.data.registrationTrends).toBeInstanceOf(Array);
      expect(res.body.data.revenueTrends).toBeInstanceOf(Array);
      if (res.body.data.revenueTrends.length > 0) {
        expect(res.body.data.revenueTrends[0]._id).toBeDefined();
        expect(typeof res.body.data.revenueTrends[0].gross).toBe('number');
      }
    });
  });

  describe('7. Security Center & Audit Trail', () => {
    it('should query security audit logs stream', async () => {
      const res = await request(app)
        .get('/api/v1/founder/security/audit-logs')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toBeInstanceOf(Array);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);

      // Verify shop suspension and payment actions were captured in audit log
      const actions = res.body.data.items.map((i: any) => i.action);
      expect(actions).toContain('SHOP_SUSPENDED_BY_FOUNDER');
      expect(actions).toContain('PLATFORM_PAYMENT_RECORDED_BY_FOUNDER');
    });
  });

  describe('8. Customer Support & Ticket Lifecycle', () => {
    it('should create a support ticket directly for testing', async () => {
      const ticket = await SupportTicketModel.create({
        ticketNumber: 'TCK-2026-0001',
        shopId: regularShopId,
        userId: founderUserId,
        subject: 'Printer configuration assistance required',
        category: 'HARDWARE',
        priority: 'HIGH',
        status: 'OPEN',
        messages: [
          {
            senderId: founderUserId,
            senderName: 'Kirana Owner Manoj',
            senderRole: 'USER',
            text: 'Need help installing the TVS RP-3200 thermal printer driver.',
            isInternalNote: false,
            createdAt: new Date(),
          },
        ],
      });

      testTicketId = ticket.id;
      expect(testTicketId).toBeDefined();
    });

    it('should list support tickets', async () => {
      const res = await request(app)
        .get('/api/v1/founder/support/tickets')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
    });

    it('should get ticket detail with message history', async () => {
      const res = await request(app)
        .get(`/api/v1/founder/support/tickets/${testTicketId}`)
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.subject).toBe('Printer configuration assistance required');
      expect(res.body.data.messages.length).toBe(1);
    });

    it('should add confidential internal note to ticket and return updated ticket', async () => {
      const res = await request(app)
        .post(`/api/v1/founder/support/tickets/${testTicketId}/reply`)
        .set('Authorization', `Bearer ${founderToken}`)
        .send({
          text: 'Internal note: checked merchant logs; USB driver missing on their Windows machine.',
          isInternalNote: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.message).toMatch(/Internal note added/i);
      expect(res.body.data.ticket).toBeDefined();
      expect(res.body.data.ticket.messages.length).toBe(2);
    });

    it('should update ticket status to RESOLVED and return updated ticket', async () => {
      const res = await request(app)
        .patch(`/api/v1/founder/support/tickets/${testTicketId}/status`)
        .set('Authorization', `Bearer ${founderToken}`)
        .send({
          status: 'RESOLVED',
          priority: 'MEDIUM',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('RESOLVED');
      expect(res.body.data.ticket).toBeDefined();
      expect(res.body.data.ticket.status).toBe('RESOLVED');
    });
  });

  describe('9. Global Platform Settings', () => {
    it('should get and update global platform settings', async () => {
      const getRes = await request(app)
        .get('/api/v1/founder/settings')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.platformName).toBe('DukaanOS');

      const updateRes = await request(app)
        .patch('/api/v1/founder/settings')
        .set('Authorization', `Bearer ${founderToken}`)
        .send({
          supportEmail: 'ops@dukaanos.in',
          supportPhone: '+91 80000 12345',
          defaultTrialDays: 21,
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.supportEmail).toBe('ops@dukaanos.in');
      expect(updateRes.body.data.defaultTrialDays).toBe(21);
    });
  });
});
