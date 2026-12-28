import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { AuditLogModel } from '../models/index.js';
import { uuidv4 } from '../config/database.js';

describe('Founder Dashboard End-to-End Repair & Security Verification', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  let founderToken: string;
  let shopkeeperToken: string;
  let cashierToken: string;
  let shopId: string;

  // 1. Setup platform Founder SuperAdmin and Shopkeeper
  it('Setup initial Founder Super Admin and Shopkeeper', async () => {
    const founderRes = await request(app)
      .post('/api/v1/founder/auth/setup')
      .send({
        name: 'Chief Founder',
        phone: '9999900001',
        email: 'chief@dukaanos.in',
        password: 'FounderSecret@2026',
      });

    expect(founderRes.status).toBe(201);
    founderToken = founderRes.body.data.token;

    const shopRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Kirana Owner Ramesh',
        phone: '9999900002',
        email: 'ramesh@kirana.in',
        password: 'RameshPassword@123',
        shopName: 'Ramesh Super Store',
      });

    expect(shopRes.status).toBe(201);
    shopkeeperToken = shopRes.body.data.token;
    shopId = shopRes.body.data.shop.id;

    // Add cashier to shop
    const staffRes = await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${shopkeeperToken}`)
      .set('x-shop-id', shopId)
      .send({
        name: 'Cashier Suresh',
        phone: '9999900003',
        password: 'SureshPassword@123',
        role: 'CASHIER',
      });

    expect(staffRes.status).toBe(201);

    const cashierLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: '9999900003',
        password: 'SureshPassword@123',
      });

    expect(cashierLogin.status).toBe(200);
    cashierToken = cashierLogin.body.data.token;
  });

  // 2. GET /api/v1/founder/auth/me (Identity & Session Restoration)
  describe('2. GET /api/v1/founder/auth/me (Identity & Session Restoration)', () => {
    it('returns 200 with Founder identity and permitted role information', async () => {
      const res = await request(app)
        .get('/api/v1/founder/auth/me')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toBeDefined();
      expect(res.body.data.user.name).toBe('Chief Founder');
      expect(res.body.data.user.email).toBe('chief@dukaanos.in');
      expect(res.body.data.user.isSuperAdmin).toBe(true);

      // Verify Cache-Control headers prevent stale or public proxy caching
      expect(res.headers['cache-control']).toMatch(/no-cache|no-store/i);

      // Verify no sensitive fields leaked
      expect((res.body.data.user as any).passwordHash).toBeUndefined();
      expect((res.body.data.user as any).password).toBeUndefined();
    });

    it('supports /api/v1/founder/me alias transparently', async () => {
      const res = await request(app)
        .get('/api/v1/founder/me')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.user.isSuperAdmin).toBe(true);
    });

    it('returns 401 Unauthorized for missing or invalid credentials', async () => {
      const missingRes = await request(app).get('/api/v1/founder/auth/me');
      expect(missingRes.status).toBe(401);

      const invalidRes = await request(app)
        .get('/api/v1/founder/auth/me')
        .set('Authorization', 'Bearer invalid-garbage-token');
      expect(invalidRes.status).toBe(401);
    });

    it('returns 403 Forbidden for regular shopkeeper token', async () => {
      const res = await request(app)
        .get('/api/v1/founder/auth/me')
        .set('Authorization', `Bearer ${shopkeeperToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Founder Super Admin credentials/i);
    });

    it('returns 403 Forbidden for cashier staff token', async () => {
      const res = await request(app)
        .get('/api/v1/founder/auth/me')
        .set('Authorization', `Bearer ${cashierToken}`);

      expect(res.status).toBe(403);
    });

    it('POST /api/v1/founder/auth/logout clears cookie and returns 200', async () => {
      const res = await request(app)
        .post('/api/v1/founder/auth/logout')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // 3. GET /api/v1/founder/dashboard/overview
  describe('2. GET /api/v1/founder/dashboard/overview', () => {
    it('returns 200 with database-backed metrics and overview structures for authorized Founder', async () => {
      const res = await request(app)
        .get('/api/v1/founder/dashboard/overview')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const data = res.body.data;
      expect(data.metrics).toBeDefined();
      expect(typeof data.metrics.totalShops).toBe('number');
      expect(data.metrics.totalShops).toBeGreaterThanOrEqual(1);
      expect(typeof data.metrics.activeShops).toBe('number');
      expect(typeof data.metrics.suspendedShops).toBe('number');
      expect(typeof data.metrics.mrr).toBe('number');
      expect(typeof data.metrics.arrEstimate).toBe('number');
      expect(typeof data.metrics.grossCollections).toBe('number');
      expect(typeof data.metrics.failedPaymentsCount).toBe('number');
      expect(typeof data.metrics.openTicketsCount).toBe('number');
      expect(typeof data.metrics.recentAuditCount).toBe('number');

      expect(Array.isArray(data.recentShops)).toBe(true);
      expect(Array.isArray(data.recentTickets)).toBe(true);
      expect(Array.isArray(data.recentAuditLogs)).toBe(true);
      expect(Array.isArray(data.subscriptionDistribution)).toBe(true);

      // Verify backwards-compatibility for platformStats and financialMetrics
      expect(data.platformStats).toBeDefined();
      expect(data.financialMetrics).toBeDefined();
    });

    it('returns 401 for unauthenticated requests to /dashboard/overview', async () => {
      const res = await request(app).get('/api/v1/founder/dashboard/overview');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('returns 403 for regular shopkeeper requests to /dashboard/overview', async () => {
      const res = await request(app)
        .get('/api/v1/founder/dashboard/overview')
        .set('Authorization', `Bearer ${shopkeeperToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Founder Super Admin credentials/i);
    });

    it('returns 403 for cashier staff requests to /dashboard/overview', async () => {
      const res = await request(app)
        .get('/api/v1/founder/dashboard/overview')
        .set('Authorization', `Bearer ${cashierToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  // 3. GET /api/v1/founder/security/logs
  describe('3. GET /api/v1/founder/security/logs', () => {
    it('records real audit events and returns 200 with pagination metadata', async () => {
      // Create a test security event
      await AuditLogModel.create({
        _id: uuidv4(),
        shopId: shopId,
        action: 'SHOP_POLICY_REVIEWED',
        entity: 'SecurityPolicy',
        entityId: 'POL-01',
        details: { note: 'Routine automated inspection passed', sensitiveKey: 'should-be-preserved-if-not-secret' },
        ipAddress: '192.168.1.100',
        userAgent: 'DukaanOS-TestAgent/1.0',
      });

      const res = await request(app)
        .get('/api/v1/founder/security/logs?page=1&limit=20')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const { logs, items, pagination } = res.body.data;
      expect(Array.isArray(logs)).toBe(true);
      expect(Array.isArray(items)).toBe(true);
      expect(logs.length).toBeGreaterThanOrEqual(1);

      expect(pagination).toBeDefined();
      expect(pagination.page).toBe(1);
      expect(pagination.limit).toBe(20);
      expect(typeof pagination.total).toBe('number');
      expect(pagination.total).toBeGreaterThanOrEqual(1);
      expect(typeof pagination.totalPages).toBe('number');

      // Check log formatting
      const found = logs.find((l: any) => l.action === 'SHOP_POLICY_REVIEWED');
      expect(found).toBeDefined();
      expect(found.entity).toBe('SecurityPolicy');
      expect(found.ipAddress).toBe('192.168.1.100');
      expect(found.userAgent).toBe('DukaanOS-TestAgent/1.0');
    });

    it('filters security logs by action and entity', async () => {
      const res = await request(app)
        .get('/api/v1/founder/security/logs?action=SHOP_POLICY_REVIEWED&entity=SecurityPolicy')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.logs.length).toBeGreaterThanOrEqual(1);
      for (const log of res.body.data.logs) {
        expect(log.action).toBe('SHOP_POLICY_REVIEWED');
        expect(log.entity).toBe('SecurityPolicy');
      }
    });

    it('safely sanitizes details and NEVER exposes passwords or secrets', async () => {
      // Create an audit event with sensitive properties
      await AuditLogModel.create({
        _id: uuidv4(),
        shopId: shopId,
        action: 'PASSWORD_RESET_ATTEMPTED',
        entity: 'UserSecurity',
        details: {
          password: 'SecretClearTextPassword',
          passwordHash: '$2b$10$hashedsecretvalue',
          token: 'jwt-sensitive-bearer-token',
          secretKey: 'platform-master-key',
          safeNote: 'Password reset trigger recorded',
        },
      });

      const res = await request(app)
        .get('/api/v1/founder/security/logs?action=PASSWORD_RESET_ATTEMPTED')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      const log = res.body.data.logs.find((l: any) => l.action === 'PASSWORD_RESET_ATTEMPTED');
      expect(log).toBeDefined();
      expect(log.details.safeNote).toBe('Password reset trigger recorded');
      expect(log.details.password).toBeUndefined();
      expect(log.details.passwordHash).toBeUndefined();
      expect(log.details.token).toBeUndefined();
      expect(log.details.secretKey).toBeUndefined();
    });

    it('handles invalid pagination parameters safely and bounds limit to 100', async () => {
      const res = await request(app)
        .get('/api/v1/founder/security/logs?page=-5&limit=9999')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.pagination.page).toBe(1); // normalized
      expect(res.body.data.pagination.limit).toBe(100); // capped at 100
    });

    it('returns 401 for unauthenticated requests to /security/logs', async () => {
      const res = await request(app).get('/api/v1/founder/security/logs');
      expect(res.status).toBe(401);
    });

    it('returns 403 for shopkeeper requests to /security/logs', async () => {
      const res = await request(app)
        .get('/api/v1/founder/security/logs')
        .set('Authorization', `Bearer ${shopkeeperToken}`);

      expect(res.status).toBe(403);
    });
  });

  // 4. API Routing & Startup Audit
  describe('4. Routing & 404 Handling', () => {
    it('returns consistent JSON 404 for non-existent founder routes', async () => {
      const res = await request(app)
        .get('/api/v1/founder/non-existent-route')
        .set('Authorization', `Bearer ${founderToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Route not found: GET \/api\/v1\/founder\/non-existent-route/i);
    });

    it('supports alternative route aliases transparently', async () => {
      const [ov1, ov2, log1, log2, pay1, pay2] = await Promise.all([
        request(app).get('/api/v1/founder/dashboard').set('Authorization', `Bearer ${founderToken}`),
        request(app).get('/api/v1/founder/dashboard/overview').set('Authorization', `Bearer ${founderToken}`),
        request(app).get('/api/v1/founder/security/audit-logs').set('Authorization', `Bearer ${founderToken}`),
        request(app).get('/api/v1/founder/security/logs').set('Authorization', `Bearer ${founderToken}`),
        request(app).get('/api/v1/founder/revenue/payments').set('Authorization', `Bearer ${founderToken}`),
        request(app).get('/api/v1/founder/payments').set('Authorization', `Bearer ${founderToken}`),
      ]);

      expect(ov1.status).toBe(200);
      expect(ov2.status).toBe(200);
      expect(log1.status).toBe(200);
      expect(log2.status).toBe(200);
      expect(pay1.status).toBe(200);
      expect(pay2.status).toBe(200);
    });
  });
});
