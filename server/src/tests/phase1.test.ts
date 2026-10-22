import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';

describe('Phase 1: DukaanOS Authentication & Tenant Isolation Integration Tests', () => {
  beforeAll(async () => {
    // Ensure database clean state for test fixtures
    await prisma.auditLog.deleteMany();
    await prisma.subscription.deleteMany();
    await prisma.productCategory.deleteMany();
    await prisma.shopMember.deleteMany();
    await prisma.shop.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('GET /api/v1/health should report server operational and database connected', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('UP');
    expect(res.body.data.database).toBe('CONNECTED');
  });

  let ownerAToken = '';
  let ownerAId = '';
  let shopAId = '';

  let ownerBToken = '';
  let ownerBId = '';
  let shopBId = '';

  it('POST /api/v1/auth/register should create Owner A and their shop atomically', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Ramesh Sharma',
        phone: '9876543210',
        email: 'ramesh@sharmakiranastore.in',
        password: 'password123',
        shopName: 'Sharma Kirana Store',
        language: 'hi',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.name).toBe('Ramesh Sharma');
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.shop).toBeDefined();
    expect(res.body.data.shop.name).toBe('Sharma Kirana Store');

    ownerAToken = res.body.data.token;
    ownerAId = res.body.data.user.id;
    shopAId = res.body.data.shop.id;
  });

  it('POST /api/v1/auth/login should authenticate Owner A with correct phone and password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: '9876543210',
        password: 'password123',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.id).toBe(ownerAId);
    expect(res.body.data.shops.length).toBe(1);
    expect(res.body.data.shops[0].role).toBe('OWNER');
    expect(res.body.data.shops[0].shop.id).toBe(shopAId);
  });

  it('POST /api/v1/auth/login should reject invalid password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: '9876543210',
        password: 'wrong_password',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/auth/me should return current user profile and memberships', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ownerAToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.id).toBe(ownerAId);
    expect(res.body.data.shops[0].shop.name).toBe('Sharma Kirana Store');
  });

  it('Register Owner B with their own independent shop', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Suresh Patel',
        phone: '9876543211',
        email: 'suresh@patelgeneral.in',
        password: 'password123',
        shopName: 'Patel General Store',
        language: 'en',
      });

    expect(res.status).toBe(201);
    ownerBToken = res.body.data.token;
    ownerBId = res.body.data.user.id;
    shopBId = res.body.data.shop.id;
  });

  it('CRITICAL SECURITY: Cross-tenant isolation should block Owner B from reading Shop A', async () => {
    const res = await request(app)
      .get(`/api/v1/shops/${shopAId}`)
      .set('Authorization', `Bearer ${ownerBToken}`);

    // Must return 403 Forbidden!
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Access denied');
  });

  it('CRITICAL SECURITY: Cross-tenant isolation should block Owner B from updating Shop A settings', async () => {
    const res = await request(app)
      .patch(`/api/v1/shops/${shopAId}`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({
        name: 'Hacked Shop Name',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('Owner A can successfully view and update their own shop settings', async () => {
    const res = await request(app)
      .patch(`/api/v1/shops/${shopAId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        legalName: 'Sharma Kirana & General Store Pvt Ltd',
        address: 'Shop No. 4, Main Market, Jaipur, Rajasthan',
        gstNumber: '08AAAAA0000A1Z5',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.legalName).toBe('Sharma Kirana & General Store Pvt Ltd');
  });

  it('Owner A can add a staff member with CASHIER role', async () => {
    const res = await request(app)
      .post(`/api/v1/shops/${shopAId}/members`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({
        name: 'Mohan Kumar',
        phone: '9876543212',
        role: 'CASHIER',
        password: 'cashierpassword',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('CASHIER');
    expect(res.body.data.user.name).toBe('Mohan Kumar');
  });
});
