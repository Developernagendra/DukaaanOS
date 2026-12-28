import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { UserModel, ShopModel, ShopMemberModel, OtpChallengeModel } from '../models/index.js';

describe('DukaanOS Single-Page Registration, Shop Category & Conditional OTP Verification', () => {
  const originalOtpEnabled = process.env.OTP_ENABLED;

  beforeAll(async () => {
    await setupTestDB();
    await UserModel.syncIndexes();
  });

  afterEach(() => {
    if (originalOtpEnabled === undefined) {
      delete process.env.OTP_ENABLED;
    } else {
      process.env.OTP_ENABLED = originalOtpEnabled;
    }
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  const uniqueSuffix = Date.now().toString().slice(-6);
  const phone1 = `98${uniqueSuffix.padStart(8, '1')}`.slice(0, 10);
  const phone2 = `97${uniqueSuffix.padStart(8, '2')}`.slice(0, 10);
  const email1 = `owner_${uniqueSuffix}@dukaantest.in`;

  it('GET /api/v1/auth/otp/status reports disabled when OTP is not configured', async () => {
    delete process.env.OTP_ENABLED;
    const res = await request(app).get('/api/v1/auth/otp/status');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.configured).toBe(false);
    expect(res.body.data.required).toBe(false);
  });

  it('POST /api/v1/auth/register creates user, shop with selected shopCategory, OWNER membership, and bcrypt hash', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Mahesh Verma',
        phone: `+91 ${phone1}`,
        email: '',
        shopName: 'Verma Electronics Hub',
        shopCategory: 'Mobile & Electronics',
        password: 'StrongPassword@1',
        language: 'en',
        accountType: 'MERCHANT',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.name).toBe('Mahesh Verma');
    expect(res.body.data.user.phone).toBe(phone1);
    expect(res.body.data.user.email).toBeNull();
    expect(res.body.data.user.passwordHash).toBeUndefined();

    expect(res.body.data.shop).toBeDefined();
    expect(res.body.data.shop.name).toBe('Verma Electronics Hub');
    expect(res.body.data.shop.category).toBe('Mobile & Electronics');

    const dbUser = await UserModel.findById(res.body.data.user.id);
    expect(dbUser).not.toBeNull();
    expect(dbUser?.passwordHash.startsWith('$2')).toBe(true);
    expect(dbUser?.passwordHash).not.toBe('StrongPassword@1');

    const dbShop = await ShopModel.findById(res.body.data.shop.id);
    expect(dbShop?.category).toBe('Mobile & Electronics');

    const dbMember = await ShopMemberModel.findOne({
      userId: res.body.data.user.id,
      shopId: res.body.data.shop.id,
    });
    expect(dbMember?.role).toBe('OWNER');
    expect(dbMember?.status).toBe('ACTIVE');
  });

  it('POST /api/v1/auth/login authenticates existing user even with +91 or 0 mobile prefix', async () => {
    const resPlus91 = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: `+91${phone1}`,
        password: 'StrongPassword@1',
      });

    expect(resPlus91.status).toBe(200);
    expect(resPlus91.body.success).toBe(true);
    expect(resPlus91.body.data.shops.length).toBe(1);
    expect(resPlus91.body.data.shops[0].shop.category).toBe('Mobile & Electronics');

    const resZero = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: `0${phone1}`,
        password: 'StrongPassword@1',
      });

    expect(resZero.status).toBe(200);
    expect(resZero.body.success).toBe(true);
  });

  it('rejects duplicate mobile number registration with 409', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Duplicate User',
        phone: phone1,
        email: email1,
        shopName: 'Duplicate Shop',
        shopCategory: 'Kirana & Grocery',
        password: 'StrongPassword@1',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message.toLowerCase()).toContain('mobile number');
  });

  it('enforces full OTP send, invalid-code rejection, verification, and single-use consumption when OTP_ENABLED=true', async () => {
    process.env.OTP_ENABLED = 'true';

    const statusRes = await request(app).get('/api/v1/auth/otp/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.configured).toBe(true);
    expect(statusRes.body.data.required).toBe(true);

    // Register without OTP token must be blocked
    const unverifiedRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'OTP Required Owner',
        phone: phone2,
        shopName: 'OTP Test Pharmacy',
        shopCategory: 'Pharmacy & Medical',
        password: 'Password@123',
      });
    expect(unverifiedRes.status).toBe(400);

    // Sending OTP for already registered phone returns 409
    const dupOtpRes = await request(app)
      .post('/api/v1/auth/otp/send')
      .send({ phone: phone1 });
    expect(dupOtpRes.status).toBe(409);

    // Send OTP for fresh phone
    const sendRes = await request(app)
      .post('/api/v1/auth/otp/send')
      .send({ phone: phone2 });
    expect(sendRes.status).toBe(200);
    expect(sendRes.body.data.sent).toBe(true);
    expect(sendRes.body.data.devOtp).toMatch(/^\d{6}$/);

    // Stored OTP in DB must be hashed, not plaintext
    const challenge = await OtpChallengeModel.findOne({ phone: phone2 });
    expect(challenge).not.toBeNull();
    expect(challenge?.codeHash).not.toBe(sendRes.body.data.devOtp);

    // Wrong OTP must fail
    const badVerify = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phone: phone2, otp: '000000' });
    expect(badVerify.status).toBe(400);

    // Correct OTP succeeds and returns verification token
    const goodVerify = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phone: phone2, otp: sendRes.body.data.devOtp });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.data.verified).toBe(true);
    const otpVerificationToken = goodVerify.body.data.otpVerificationToken;
    expect(otpVerificationToken).toBeDefined();

    // Complete registration with verified token
    const finalReg = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Verified Owner',
        phone: phone2,
        email: email1,
        shopName: 'OTP Test Pharmacy',
        shopCategory: 'Pharmacy & Medical',
        password: 'Password@123',
        otpVerificationToken,
      });

    expect(finalReg.status).toBe(201);
    expect(finalReg.body.data.shop.category).toBe('Pharmacy & Medical');

    // Token must be single-use (consumed on registration)
    const remainingChallenge = await OtpChallengeModel.findOne({ phone: phone2 });
    expect(remainingChallenge).toBeNull();
  });
});
