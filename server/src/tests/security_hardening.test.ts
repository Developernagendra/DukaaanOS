import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { UserModel } from '../models/index.js';

describe('DukaanOS Production Security Hardening & Vulnerability Remediation Tests', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  let shopA: any;
  let ownerAToken: string;
  let ownerAId: string;

  let shopB: any;
  let ownerBToken: string;
  let ownerBId: string;

  let customerAId: string;
  let productBId: string;

  describe('1. Security Headers & Browser Hardening (Phase 5)', () => {
    it('should include Helmet production security headers on API responses', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('DENY');
      expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    });
  });

  describe('2. Authentication, Password Management & Session Revocation (Phase 1 / SEC-02)', () => {
    it('should register Owner A and hash password securely', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Security Test Owner A',
          phone: '9800000001',
          email: 'ownerA@securitytest.com',
          password: 'Password@123',
          shopName: 'Shop Alpha Security',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      ownerAToken = res.body.data.token;
      ownerAId = res.body.data.user.id;
      shopA = res.body.data.shop;

      // Verify in DB that plaintext password was never stored
      const userDoc = await UserModel.findById(ownerAId);
      expect(userDoc?.passwordHash).not.toBe('Password@123');
      expect(userDoc?.passwordHash.startsWith('$2')).toBe(true); // bcrypt hash signature
      expect(userDoc?.tokenVersion).toBe(0);
    });

    it('should allow Owner A to change password and invalidate previous session token', async () => {
      const changeRes = await request(app)
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .send({
          oldPassword: 'Password@123',
          newPassword: 'NewPassword@456',
        });

      expect(changeRes.status).toBe(200);
      expect(changeRes.body.success).toBe(true);
      const newOwnerAToken = changeRes.body.data.token;
      expect(newOwnerAToken).toBeDefined();

      // Attempting to access protected endpoint with old token must now be rejected (401)
      const oldTokenAccess = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${ownerAToken}`);

      expect(oldTokenAccess.status).toBe(401);
      expect(oldTokenAccess.body.message).toMatch(/Session has been revoked/i);

      // Access with new token must succeed
      const newTokenAccess = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${newOwnerAToken}`);

      expect(newTokenAccess.status).toBe(200);
      expect(newTokenAccess.body.data.user.id).toBe(ownerAId);

      // Update ownerAToken for remaining tests
      ownerAToken = newOwnerAToken;
    });

    it('should prevent user enumeration on forgot-password request by returning identical response', async () => {
      // Existing user
      const resExisting = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ identifier: '9800000001' });

      expect(resExisting.status).toBe(200);
      expect(resExisting.body.message).toContain('If an account matches this mobile number or email');

      // Non-existent user
      const resNonExistent = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ identifier: '9999999999' });

      expect(resNonExistent.status).toBe(200);
      expect(resNonExistent.body.message).toContain('If an account matches this mobile number or email');
    });

    it('should reset password with single-use reset token and invalidate previous tokens', async () => {
      // Request reset token
      const reqReset = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ identifier: 'ownerA@securitytest.com' });

      const rawToken = reqReset.body.data.devResetToken;
      expect(rawToken).toBeDefined();

      // Reset password with token
      const resetRes = await request(app)
        .post('/api/v1/auth/reset-password')
        .send({
          token: rawToken,
          newPassword: 'BrandNewPassword@789',
        });

      expect(resetRes.status).toBe(200);
      expect(resetRes.body.success).toBe(true);

      // Re-using the same token a second time must fail (single-use enforcement)
      const replayedRes = await request(app)
        .post('/api/v1/auth/reset-password')
        .send({
          token: rawToken,
          newPassword: 'AnotherPassword@111',
        });

      expect(replayedRes.status).toBe(400);
      expect(replayedRes.body.message).toMatch(/invalid or has expired/i);

      // Login with the new password
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          identifier: '9800000001',
          password: 'BrandNewPassword@789',
        });

      expect(loginRes.status).toBe(200);
      ownerAToken = loginRes.body.data.token;
    });
  });

  describe('3. Multi-Tenant Isolation & SEC-01 Cross-Tenant Customer Referencing', () => {
    it('should register Owner B with Shop Beta', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Security Test Owner B',
          phone: '9800000002',
          email: 'ownerB@securitytest.com',
          password: 'PasswordB@123',
          shopName: 'Shop Beta Security',
        });

      expect(res.status).toBe(201);
      ownerBToken = res.body.data.token;
      ownerBId = res.body.data.user.id;
      shopB = res.body.data.shop;
    });

    it('should create Customer in Shop Alpha', async () => {
      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopA.id)
        .send({
          name: 'Alpha Customer Ramesh',
          phone: '9811111111',
          openingBalance: 0,
        });

      expect(res.status).toBe(201);
      customerAId = res.body.data.id;
    });

    it('should create Product in Shop Beta', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopB.id)
        .send({
          name: 'Beta Parle-G 200g',
          sku: 'BETA-PARLE-200',
          sellingPrice: 20,
          purchaseCost: 16,
          openingStock: 50,
          lowStockThreshold: 5,
        });

      expect(res.status).toBe(201);
      productBId = res.body.data.id;
    });

    it('SEC-01 FIX VERIFICATION: Shop Beta must be blocked from attaching Shop Alpha customer even on fully paid sale', async () => {
      const checkoutAttempt = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopB.id)
        .send({
          items: [
            {
              productId: productBId,
              quantity: 2,
            },
          ],
          paymentMethod: 'CASH',
          customerId: customerAId, // Attempting to link Shop Alpha's customer into Shop Beta!
        });

      expect(checkoutAttempt.status).toBe(400);
      expect(checkoutAttempt.body.message).toMatch(/Customer not found in this shop/i);
    });

    it('should block Owner B from querying Shop A resources via IDOR', async () => {
      const idorAttempt = await request(app)
        .get(`/api/v1/customers/${customerAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopB.id);

      expect(idorAttempt.status).toBe(404);
      expect(idorAttempt.body.message).toMatch(/Customer not found/i);
    });

    it('should block Owner B from impersonating Shop A by forging x-shop-id header', async () => {
      const forgeShopAttempt = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopA.id); // Forging Shop A ID

      expect(forgeShopAttempt.status).toBe(403);
      expect(forgeShopAttempt.body.message).toMatch(/Access denied\. You are not an active member of this shop/i);
    });
  });

  describe('4. Input Validation & Injection Hardening (Phase 4 / SEC-07)', () => {
    it('SEC-07 FIX VERIFICATION: should reject javascript: and data: pseudo-protocols in receiptUrl', async () => {
      const xssAttempt = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopA.id)
        .send({
          title: 'Malicious Receipt Link',
          category: 'Tea/Snacks',
          amount: 50,
          paymentMethod: 'CASH',
          receiptUrl: 'javascript:alert(document.cookie)',
        });

      expect(xssAttempt.status).toBe(400);
      expect(xssAttempt.body.message).toMatch(/URL must use http or https protocol|Validation error/i);
    });

    it('should accept legitimate http and https URLs in receiptUrl', async () => {
      const legitExpense = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopA.id)
        .send({
          title: 'Store Paper Rolls',
          category: 'Packaging',
          amount: 250,
          paymentMethod: 'UPI',
          receiptUrl: 'https://cdn.example.com/receipts/bill123.jpg',
        });

      expect(legitExpense.status).toBe(201);
      expect(legitExpense.body.data.title).toBe('Store Paper Rolls');
    });

    it('SEC-06: should reject empty items in sale checkout', async () => {
      const emptyCheckout = await request(app)
        .post('/api/v1/sales')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopA.id)
        .send({
          items: [],
          paymentMethod: 'CASH',
        });

      expect(emptyCheckout.status).toBe(400);
      expect(emptyCheckout.body.message).toMatch(/Validation error/i);
    });
  });

  describe('5. RBAC & Privilege Escalation Prevention (Phase 2)', () => {
    let cashierToken: string;

    it('should add a Cashier to Shop Alpha', async () => {
      const res = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopA.id)
        .send({
          name: 'Cashier Sunil',
          phone: '9800000099',
          role: 'CASHIER',
          password: 'CashierPassword@123',
        });

      expect(res.status).toBe(201);

      // Login as Cashier
      const login = await request(app)
        .post('/api/v1/auth/login')
        .send({
          identifier: '9800000099',
          password: 'CashierPassword@123',
        });

      expect(login.status).toBe(200);
      cashierToken = login.body.data.token;
    });

    it('should block Cashier from accessing Owner/Admin reports', async () => {
      const reportAttempt = await request(app)
        .get('/api/v1/reports/sales')
        .set('Authorization', `Bearer ${cashierToken}`)
        .set('x-shop-id', shopA.id);

      expect(reportAttempt.status).toBe(403);
      expect(reportAttempt.body.message).toMatch(/Access denied/i);
    });

    it('should block Cashier from managing or escalating staff roles', async () => {
      const staffManageAttempt = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${cashierToken}`)
        .set('x-shop-id', shopA.id)
        .send({
          name: 'Rogue Owner',
          phone: '9800000088',
          role: 'MANAGER',
          password: 'Password@123',
        });

      expect(staffManageAttempt.status).toBe(403);
      expect(staffManageAttempt.body.message).toMatch(/Access denied/i);
    });
  });
});
