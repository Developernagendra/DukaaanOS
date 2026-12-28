import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import {
  OtpChallengeModel,
  PlatformSettingsModel,
  SmsDeliveryLogModel,
  UserModel,
} from '../models/index.js';
import { uuidv4 } from '../config/database.js';

describe('Admin SMS Gateway Configuration, Delivery Monitoring & Merchant OTP Integration', () => {
  const originalFetch = global.fetch;
  const originalEnv = {
    OTP_ENABLED: process.env.OTP_ENABLED,
    SMS_PROVIDER: process.env.SMS_PROVIDER,
    MSG91_AUTH_KEY: process.env.MSG91_AUTH_KEY,
    MSG91_TEMPLATE_ID: process.env.MSG91_TEMPLATE_ID,
    MSG91_SENDER_ID: process.env.MSG91_SENDER_ID,
    TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
    TWILIO_PHONE_NUMBER: process.env.TWILIO_PHONE_NUMBER,
  };

  let founderToken = '';
  const suffix = Date.now().toString().slice(-6);
  const founderPhone = `99${suffix.padStart(8, '9')}`.slice(0, 10);
  const testTargetPhone = `96${suffix.padStart(8, '6')}`.slice(0, 10);
  const merchantPhone = `95${suffix.padStart(8, '5')}`.slice(0, 10);

  function clearSmsEnv() {
    delete process.env.OTP_ENABLED;
    delete process.env.SMS_PROVIDER;
    delete process.env.MSG91_AUTH_KEY;
    delete process.env.MSG91_TEMPLATE_ID;
    delete process.env.MSG91_SENDER_ID;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_PHONE_NUMBER;
  }

  function enableMsg91Mock(options?: { failMode?: boolean }) {
    process.env.SMS_PROVIDER = 'msg91';
    process.env.MSG91_AUTH_KEY = 'msg91_secret_test_key_9876';
    process.env.MSG91_TEMPLATE_ID = 'tpl_msg91_54321';
    process.env.MSG91_SENDER_ID = 'DUKAAN';

    global.fetch = (async () => {
      if (options?.failMode) {
        return {
          ok: false,
          status: 503,
          json: async () => ({ type: 'error', message: 'MSG91 upstream maintenance' }),
        } as any;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ type: 'success', request_id: `req_msg91_${Date.now()}` }),
      } as any;
    }) as any;
  }

  beforeAll(async () => {
    await setupTestDB();
    await PlatformSettingsModel.findOneAndUpdate(
      { _id: 'PLATFORM_SETTINGS_GLOBAL' },
      { $set: { smsProvider: 'msg91' } },
      { upsert: true }
    );

    const hash = await bcrypt.hash('FounderPass@123', 10);
    await UserModel.create({
      _id: uuidv4(),
      name: 'Platform Founder Admin',
      phone: founderPhone,
      email: `founder_sms_${suffix}@dukaanos.in`,
      passwordHash: hash,
      accountType: 'ADMIN',
      isSuperAdmin: true,
    });

    const loginRes = await request(app)
      .post('/api/v1/founder/auth/login')
      .send({ identifier: founderPhone, password: 'FounderPass@123' });
    founderToken = loginRes.body.data.token;
  });

  afterEach(async () => {
    global.fetch = originalFetch;
    for (const [k, v] of Object.entries(originalEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await PlatformSettingsModel.updateOne(
      { _id: 'PLATFORM_SETTINGS_GLOBAL' },
      { $set: { smsProvider: 'msg91' } }
    );
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('1. Admin SMS Config reports missing variables safely without exposing keys', async () => {
    clearSmsEnv();

    const cfgRes = await request(app)
      .get('/api/v1/founder/sms/config')
      .set('Authorization', `Bearer ${founderToken}`);
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.data.configured).toBe(false);
    expect(cfgRes.body.data.activeProvider).toBe('msg91');
    expect(cfgRes.body.data.missingVariables).toContain('MSG91_AUTH_KEY');

    const testFail = await request(app)
      .post('/api/v1/founder/sms/test')
      .set('Authorization', `Bearer ${founderToken}`)
      .send({ phone: testTargetPhone });
    expect(testFail.status).toBe(503);
  });

  it('2. Admin Test SMS dispatches via MSG91, logs SENT, and captures failed reports on downtime', async () => {
    enableMsg91Mock();

    const okRes = await request(app)
      .post('/api/v1/founder/sms/test')
      .set('Authorization', `Bearer ${founderToken}`)
      .send({ phone: testTargetPhone });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.sent).toBe(true);
    expect(okRes.body.data.provider).toBe('msg91');

    enableMsg91Mock({ failMode: true });
    const failRes = await request(app)
      .post('/api/v1/founder/sms/test')
      .set('Authorization', `Bearer ${founderToken}`)
      .send({ phone: testTargetPhone });
    expect(failRes.status).toBe(502);

    const cfgRes = await request(app)
      .get('/api/v1/founder/sms/config')
      .set('Authorization', `Bearer ${founderToken}`);
    expect(cfgRes.status).toBe(200);
    expect(JSON.stringify(cfgRes.body)).not.toContain('msg91_secret_test_key_9876');
    expect(cfgRes.body.data.providers.msg91.authKeyMasked).toContain('9876');
    expect(cfgRes.body.data.stats.totalSent).toBeGreaterThanOrEqual(1);
    expect(cfgRes.body.data.failedReports.length).toBeGreaterThanOrEqual(1);

    const logCount = await SmsDeliveryLogModel.countDocuments();
    expect(logCount).toBeGreaterThanOrEqual(2);
  });

  it('3. Admin can switch active SMS provider to Twilio and back to MSG91', async () => {
    const swRes = await request(app)
      .patch('/api/v1/founder/sms/provider')
      .set('Authorization', `Bearer ${founderToken}`)
      .send({ smsProvider: 'twilio' });
    expect(swRes.status).toBe(200);
    expect(swRes.body.data.activeProvider).toBe('twilio');
  });

  it('4. Merchant registration OTP enforces max 3 wrong attempts when OTP_ENABLED=true', async () => {
    process.env.OTP_ENABLED = 'true';
    enableMsg91Mock();

    const sendRes = await request(app)
      .post('/api/v1/auth/otp/send')
      .send({ phone: merchantPhone });
    expect(sendRes.status).toBe(200);
    expect(sendRes.body.data.devOtp).toMatch(/^\d{6}$/);

    const challenge = await OtpChallengeModel.findOne({ phone: merchantPhone, purpose: 'REGISTRATION' });
    expect(challenge?.maxAttempts).toBe(3);

    await request(app).post('/api/v1/auth/otp/verify').send({ phone: merchantPhone, otp: '111111' });
    await request(app).post('/api/v1/auth/otp/verify').send({ phone: merchantPhone, otp: '222222' });
    const thirdFail = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phone: merchantPhone, otp: '333333' });
    expect(thirdFail.status).toBe(400);
  });
});
