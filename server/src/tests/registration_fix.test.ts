import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { UserModel } from '../models/index.js';

describe('DukaanOS Registration Bug Fix Verification', () => {
  beforeAll(async () => {
    await setupTestDB();
    await UserModel.syncIndexes();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  const uniqueId = Date.now().toString().slice(-6);
  const emailA = `shopkeeper_${uniqueId}_a@testdukaan.in`;
  const phoneA = `98${uniqueId.padStart(8, '1')}`.slice(0, 10);

  const emailB = `shopkeeper_${uniqueId}_b@testdukaan.in`;
  const phoneB = `97${uniqueId.padStart(8, '2')}`.slice(0, 10);

  // Scenario 1: Register with a genuinely new email and mobile number -> succeeds
  it('Scenario 1: Register with a genuinely new email and mobile number: succeeds', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Gupta Kirana Owner',
        phone: phoneA,
        email: emailA,
        password: 'password123',
        shopName: 'Gupta Kirana Store',
        language: 'hi',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(emailA);
    expect(res.body.data.user.phone).toBe(phoneA);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.shop.name).toBe('Gupta Kirana Store');
  });

  // Scenario 2: Register again with the same email -> correctly rejected
  it('Scenario 2: Register again with the same email: correctly rejected with specific message', async () => {
    const freshPhone = `96${uniqueId.padStart(8, '3')}`.slice(0, 10);

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Another Owner',
        phone: freshPhone,
        email: emailA, // Duplicate email!
        password: 'password123',
        shopName: 'Duplicate Email Shop',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('email address is already registered');
    expect(res.body.message).not.toContain('mobile number is already registered');
  });

  // Scenario 3: Register again with the same mobile number -> correctly rejected
  it('Scenario 3: Register again with the same mobile number: correctly rejected with specific message', async () => {
    const freshEmail = `different_${uniqueId}@testdukaan.in`;

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Third Owner',
        phone: phoneA, // Duplicate phone!
        email: freshEmail,
        password: 'password123',
        shopName: 'Duplicate Phone Shop',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('mobile number is already registered');
    expect(res.body.message).not.toContain('email address is already registered');
  });

  // Scenario 4: Register with a new email and new mobile number -> succeeds
  it('Scenario 4: Register with a new email and new mobile number: succeeds', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'New Independent Owner',
        phone: phoneB,
        email: emailB,
        password: 'password123',
        shopName: 'Fresh Retail Mart',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(emailB);
    expect(res.body.data.user.phone).toBe(phoneB);
  });

  // Scenario 5: Submit an empty optional field: it does not falsely match another user's empty field
  it('Scenario 5: Submit an empty optional field: multiple users without email do not falsely match', async () => {
    const phoneC = `95${uniqueId.padStart(8, '4')}`.slice(0, 10);
    const phoneD = `94${uniqueId.padStart(8, '5')}`.slice(0, 10);

    // Register first user with empty email
    const res1 = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Phone Only User 1',
        phone: phoneC,
        email: '', // Empty optional email
        password: 'password123',
        shopName: 'Phone Only Shop 1',
      });

    expect(res1.status).toBe(201);
    expect(res1.body.data.user.email).toBeNull();
    expect(res1.body.data.user.phone).toBe(phoneC);

    // Register second user with empty email - MUST NOT falsely match user 1!
    const res2 = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Phone Only User 2',
        phone: phoneD,
        email: '', // Empty optional email
        password: 'password123',
        shopName: 'Phone Only Shop 2',
      });

    expect(res2.status).toBe(201);
    expect(res2.body.data.user.email).toBeNull();
    expect(res2.body.data.user.phone).toBe(phoneD);
  });

  // Scenario 6: Submit malformed input: validation error, not a false duplicate error
  it('Scenario 6: Submit malformed input: validation error (400), not a duplicate error', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'X', // Too short (min 2)
        phone: '12345', // Malformed Indian phone
        email: 'invalid-email-format', // Malformed email
        password: '123', // Too short (min 6)
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Validation error');
    expect(res.body.errors).toBeDefined();
    expect(res.body.message).not.toContain('already registered');
  });

  // Scenario 7: Simulate a database failure: report a server/database error, not "user already exists"
  it('Scenario 7: Simulate a database failure: reports database error, not "user already exists"', async () => {
    // Temporarily spy on UserModel.findOne to simulate a MongoNetworkError / connection failure
    const originalFindOne = UserModel.findOne;
    UserModel.findOne = (() => {
      const err: any = new Error('getaddrinfo ENOTFOUND mongodb.internal');
      err.name = 'MongoNetworkError';
      throw err;
    }) as any;

    try {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Network Test User',
          phone: `93${uniqueId.padStart(8, '6')}`.slice(0, 10),
          email: `networktest_${uniqueId}@example.com`,
          password: 'password123',
        });

      // Must be 503 Service Unavailable, NOT 409 duplicate or "user already exists"
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Database connection');
      expect(res.body.message).not.toContain('already exists');
      expect(res.body.message).not.toContain('already registered');
    } finally {
      // Restore original findOne
      UserModel.findOne = originalFindOne;
    }
  });
});
