import crypto from 'crypto';
import { uuidv4 } from '../../config/database.js';
import { OtpChallengeModel, UserModel } from '../../models/index.js';
import { DuplicateUserError } from './auth.service.js';
import { normalizePhone } from './auth.validation.js';

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_SECONDS = 30;
const OTP_MAX_ATTEMPTS = 3;

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function getConfiguredSmsProvider(): 'twilio' | 'msg91' | 'none' {
  const hasTwilio = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      (process.env.TWILIO_PHONE_NUMBER || process.env.TWILIO_FROM_NUMBER)
  );
  const hasMsg91 = Boolean(
    process.env.MSG91_AUTH_KEY && (process.env.MSG91_TEMPLATE_ID || process.env.MSG91_FLOW_ID)
  );
  const preferred = (process.env.SMS_PROVIDER || '').trim().toLowerCase();
  if (preferred === 'twilio' && hasTwilio) return 'twilio';
  if (preferred === 'msg91' && hasMsg91) return 'msg91';
  return hasMsg91 ? 'msg91' : hasTwilio ? 'twilio' : 'none';
}

export function getOtpConfig() {
  const explicitlyEnabled = process.env.OTP_ENABLED === 'true';
  const smsProvider = getConfiguredSmsProvider();
  const provider: 'twilio' | 'msg91' | 'dev' | 'none' =
    smsProvider !== 'none'
      ? smsProvider
      : explicitlyEnabled && process.env.NODE_ENV !== 'production'
      ? 'dev'
      : 'none';

  const configured = explicitlyEnabled && (smsProvider !== 'none' || process.env.NODE_ENV !== 'production');

  return {
    configured,
    required: configured,
    provider,
    cooldownSeconds: OTP_COOLDOWN_SECONDS,
    expiresInSeconds: OTP_EXPIRY_MS / 1000,
  };
}

export function isOtpConfigured(): boolean {
  return getOtpConfig().configured;
}

function maskPhone(phone: string): string {
  if (phone.length < 4) return phone;
  return `${'*'.repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
}

export async function deliverOtpSms(
  phone: string,
  otpCode: string,
  provider: 'twilio' | 'msg91' | 'dev' | 'none'
) {
  if (provider === 'msg91') {
    const res = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authkey: process.env.MSG91_AUTH_KEY || '',
      },
      body: JSON.stringify({
        template_id: process.env.MSG91_TEMPLATE_ID,
        mobile: `91${phone}`,
        otp: otpCode,
      }),
    });
    if (!res.ok) {
      throw new Error('Failed to deliver OTP SMS via MSG91');
    }
    return;
  }

  if (provider === 'twilio') {
    const sid = process.env.TWILIO_ACCOUNT_SID || '';
    const token = process.env.TWILIO_AUTH_TOKEN || '';
    const from = process.env.TWILIO_PHONE_NUMBER || process.env.TWILIO_FROM_NUMBER || '';
    const params = new URLSearchParams({
      To: `+91${phone}`,
      From: from,
      Body: `Your DukaanOS verification OTP is ${otpCode}. Valid for 10 minutes.`,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      },
      body: params.toString(),
    });
    if (!res.ok) {
      throw new Error('Failed to deliver OTP SMS via Twilio');
    }
    return;
  }

  if (provider === 'dev') {
    return;
  }

  const err: any = new Error('OTP SMS gateway is not configured on the server.');
  err.statusCode = 503;
  throw err;
}

export async function sendRegistrationOtp(rawPhone: string) {
  const cfg = getOtpConfig();
  if (!cfg.configured) {
    const err: any = new Error('OTP verification is not enabled on this server.');
    err.statusCode = 400;
    throw err;
  }

  const phone = normalizePhone(rawPhone);
  if (!/^[6-9]\d{9}$/.test(phone)) {
    throw new Error('Please provide a valid 10-digit Indian mobile number.');
  }

  const existing = await UserModel.findOne({ phone }).lean();
  if (existing) {
    throw new DuplicateUserError(
      'phone',
      'A user with this mobile number is already registered. Please login or use a different mobile number.'
    );
  }

  const now = new Date();
  const currentChallenge = await OtpChallengeModel.findOne({ phone, purpose: 'REGISTRATION' }).lean();
  if (currentChallenge && currentChallenge.expiresAt > now) {
    const elapsedSeconds = Math.floor((now.getTime() - new Date(currentChallenge.lastSentAt).getTime()) / 1000);
    if (elapsedSeconds < OTP_COOLDOWN_SECONDS) {
      const waitSeconds = OTP_COOLDOWN_SECONDS - elapsedSeconds;
      const err: any = new Error(`Please wait ${waitSeconds} seconds before requesting another OTP.`);
      err.statusCode = 429;
      throw err;
    }
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const codeHash = sha256(`${phone}:${otpCode}`);
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

  await deliverOtpSms(phone, otpCode, cfg.provider);

  await OtpChallengeModel.findOneAndUpdate(
    { phone, purpose: 'REGISTRATION' },
    {
      $set: {
        phone,
        purpose: 'REGISTRATION',
        codeHash,
        attempts: 0,
        maxAttempts: OTP_MAX_ATTEMPTS,
        verifiedTokenHash: null,
        verifiedAt: null,
        lastSentAt: now,
        expiresAt,
      },
      $setOnInsert: {
        _id: uuidv4(),
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  return {
    sent: true,
    maskedPhone: maskPhone(phone),
    expiresInSeconds: cfg.expiresInSeconds,
    cooldownSeconds: cfg.cooldownSeconds,
    ...(process.env.NODE_ENV === 'test' ? { devOtp: otpCode } : {}),
  };
}

export async function verifyRegistrationOtp(rawPhone: string, otpCode: string) {
  const cfg = getOtpConfig();
  if (!cfg.configured) {
    const err: any = new Error('OTP verification is not enabled on this server.');
    err.statusCode = 400;
    throw err;
  }

  const phone = normalizePhone(rawPhone);
  const challenge = await OtpChallengeModel.findOne({ phone, purpose: 'REGISTRATION' });
  if (!challenge || challenge.expiresAt <= new Date()) {
    throw new Error('OTP has expired or was not requested. Please request a new OTP.');
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    throw new Error('Too many incorrect OTP attempts. Please request a new OTP.');
  }

  const expectedBuf = Buffer.from(challenge.codeHash, 'hex');
  const providedBuf = Buffer.from(sha256(`${phone}:${otpCode.trim()}`), 'hex');
  const isMatch =
    expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!isMatch) {
    challenge.attempts += 1;
    await challenge.save();
    throw new Error('Invalid OTP code. Please check and try again.');
  }

  const verificationToken = crypto.randomBytes(24).toString('hex');
  challenge.verifiedTokenHash = sha256(`${phone}:${verificationToken}`);
  challenge.verifiedAt = new Date();
  await challenge.save();

  return {
    verified: true,
    otpVerificationToken: verificationToken,
  };
}

export async function consumeVerifiedOtpToken(phone: string, otpVerificationToken?: string | null) {
  if (!isOtpConfigured()) return;

  if (!phone) {
    throw new Error('A valid mobile number is required for OTP verification.');
  }

  const token = (otpVerificationToken || '').trim();
  if (!token) {
    throw new Error('Please verify your mobile number with OTP before creating your account.');
  }

  const tokenHash = sha256(`${phone}:${token}`);
  const consumed = await OtpChallengeModel.findOneAndDelete({
    phone,
    purpose: 'REGISTRATION',
    verifiedTokenHash: tokenHash,
    expiresAt: { $gt: new Date() },
  }).lean();

  if (!consumed) {
    throw new Error('Mobile OTP verification has expired or is invalid. Please verify your mobile number again.');
  }
}
