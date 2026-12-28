import { uuidv4 } from '../../config/database.js';
import {
  PlatformSettingsModel,
  SmsDeliveryLogModel,
  SmsProviderType,
  SmsPurpose,
} from '../../models/index.js';

export function maskSecret(value?: string | null): string | null {
  const v = (value || '').trim();
  if (!v) return null;
  if (v.length <= 4) return '****';
  return `${'*'.repeat(Math.min(12, v.length - 4))}${v.slice(-4)}`;
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `+91 ${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

function getMsg91Env() {
  const authKey = (process.env.MSG91_AUTH_KEY || '').trim();
  const templateId = (process.env.MSG91_TEMPLATE_ID || '').trim();
  const senderId = (process.env.MSG91_SENDER_ID || '').trim();
  const flowId = (process.env.MSG91_FLOW_ID || '').trim();

  const missing: string[] = [];
  if (!authKey) missing.push('MSG91_AUTH_KEY');
  if (!templateId && !flowId) missing.push('MSG91_TEMPLATE_ID (or MSG91_FLOW_ID)');

  return {
    configured: Boolean(authKey && (templateId || flowId)),
    authKey,
    templateId,
    senderId,
    flowId,
    missing,
  };
}

function getTwilioEnv() {
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const phoneNumber = (
    process.env.TWILIO_PHONE_NUMBER ||
    process.env.TWILIO_FROM_NUMBER ||
    ''
  ).trim();

  const missing: string[] = [];
  if (!accountSid) missing.push('TWILIO_ACCOUNT_SID');
  if (!authToken) missing.push('TWILIO_AUTH_TOKEN');
  if (!phoneNumber) missing.push('TWILIO_PHONE_NUMBER');

  return {
    configured: Boolean(accountSid && authToken && phoneNumber),
    accountSid,
    authToken,
    phoneNumber,
    missing,
  };
}

export async function resolveActiveSmsProvider(): Promise<SmsProviderType> {
  const envProvider = (process.env.SMS_PROVIDER || '').trim().toLowerCase();
  const settings = await PlatformSettingsModel.findById('PLATFORM_SETTINGS_GLOBAL')
    .select('smsProvider')
    .lean()
    .catch(() => null);

  if (settings?.smsProvider === 'twilio' || settings?.smsProvider === 'msg91') {
    // Allow explicit env override if platform settings hasn't changed from default or always honor settings when DB is set
    return envProvider === 'twilio' && settings.smsProvider === 'msg91'
      ? 'twilio'
      : settings.smsProvider;
  }

  return envProvider === 'twilio' ? 'twilio' : 'msg91';
}

export async function getSmsGatewayDiagnostics() {
  const activeProvider = await resolveActiveSmsProvider();
  const msg91 = getMsg91Env();
  const twilio = getTwilioEnv();

  const activeDetails = activeProvider === 'msg91' ? msg91 : twilio;

  return {
    activeProvider,
    configured: activeDetails.configured,
    missingVariables: activeDetails.missing,
    setupInstructions:
      activeProvider === 'msg91'
        ? 'Set SMS_PROVIDER=msg91, MSG91_AUTH_KEY, MSG91_TEMPLATE_ID (or MSG91_FLOW_ID), and optional MSG91_SENDER_ID in server/.env, then restart the backend server.'
        : 'Set SMS_PROVIDER=twilio, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER in server/.env, then restart the backend server.',
    providers: {
      msg91: {
        configured: msg91.configured,
        authKeyMasked: maskSecret(msg91.authKey),
        templateIdMasked: maskSecret(msg91.templateId),
        flowIdMasked: maskSecret(msg91.flowId),
        senderId: msg91.senderId || null,
        missingVariables: msg91.missing,
      },
      twilio: {
        configured: twilio.configured,
        accountSidMasked: maskSecret(twilio.accountSid),
        authTokenConfigured: Boolean(twilio.authToken),
        phoneNumber: twilio.phoneNumber ? maskSecret(twilio.phoneNumber) : null,
        missingVariables: twilio.missing,
      },
    },
  };
}

async function logSmsAttempt(entry: {
  provider: SmsProviderType;
  purpose: SmsPurpose;
  phone: string;
  status: 'SENT' | 'FAILED';
  providerMessageId?: string | null;
  httpStatus?: number | null;
  errorMessage?: string | null;
  requestedByIp?: string | null;
}) {
  try {
    await SmsDeliveryLogModel.create({
      _id: uuidv4(),
      provider: entry.provider,
      purpose: entry.purpose,
      maskedPhone: maskPhoneNumber(entry.phone),
      status: entry.status,
      providerMessageId: entry.providerMessageId || null,
      httpStatus: entry.httpStatus ?? null,
      errorMessage: entry.errorMessage || null,
      requestedByIp: entry.requestedByIp || null,
    });
  } catch (err: any) {
    console.error('[SMS_LOG_ERROR] Failed to persist SMS delivery log:', err?.message || err);
  }
}

async function dispatchViaMsg91(phone: string, otpCode: string | null, customMessage?: string) {
  const cfg = getMsg91Env();
  if (!cfg.configured) {
    const errMsg = `MSG91 SMS provider is not configured. Missing server env variables: ${cfg.missing.join(', ')}.`;
    console.error(`[SMS_CONFIG_ERROR] ${errMsg}`);
    const err: any = new Error(errMsg);
    err.statusCode = 503;
    throw err;
  }

  let endpoint = 'https://control.msg91.com/api/v5/otp';
  let payload: Record<string, any> = {};

  if (cfg.flowId && otpCode) {
    endpoint = 'https://control.msg91.com/api/v5/flow';
    payload = {
      template_id: cfg.flowId,
      ...(cfg.senderId ? { sender: cfg.senderId } : {}),
      short_url: '0',
      recipients: [
        {
          mobiles: `91${phone}`,
          otp: otpCode,
          OTP: otpCode,
          var1: otpCode,
        },
      ],
    };
  } else if (cfg.flowId && customMessage) {
    endpoint = 'https://control.msg91.com/api/v5/flow';
    payload = {
      template_id: cfg.flowId,
      ...(cfg.senderId ? { sender: cfg.senderId } : {}),
      recipients: [
        {
          mobiles: `91${phone}`,
          var1: customMessage,
          message: customMessage,
        },
      ],
    };
  } else {
    endpoint = 'https://control.msg91.com/api/v5/otp';
    payload = {
      template_id: cfg.templateId,
      mobile: `91${phone}`,
      otp: otpCode || '000000',
      otp_expiry: 5,
      ...(cfg.senderId ? { sender: cfg.senderId } : {}),
    };
  }

  let response: Response;
  let body: any = {};
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        accept: 'application/json',
        authkey: cfg.authKey,
      },
      body: JSON.stringify(payload),
    });
    body = await response.json().catch(() => ({}));
  } catch (networkErr: any) {
    const msg = `MSG91 gateway unreachable: ${networkErr?.message || 'Network failure'}`;
    console.error(`[SMS_DELIVERY_ERROR] ${msg}`);
    const err: any = new Error('Unable to reach SMS provider (MSG91). Please try again shortly.');
    err.statusCode = 502;
    err.httpStatus = 0;
    err.rawError = msg;
    throw err;
  }

  const isAccepted =
    response.ok && body?.type !== 'error' && body?.status !== 'error';

  if (!isAccepted) {
    const providerMsg = body?.message || `MSG91 rejected request (HTTP ${response.status})`;
    console.error(`[SMS_DELIVERY_ERROR] MSG91 failure for ${maskPhoneNumber(phone)}:`, providerMsg);
    const err: any = new Error(`SMS delivery failed via MSG91: ${providerMsg}`);
    err.statusCode = 502;
    err.httpStatus = response.status;
    err.rawError = providerMsg;
    throw err;
  }

  return {
    provider: 'msg91' as const,
    httpStatus: response.status,
    providerMessageId: body?.request_id || body?.message || `msg91_${Date.now()}`,
  };
}

async function dispatchViaTwilio(phone: string, messageBody: string) {
  const cfg = getTwilioEnv();
  if (!cfg.configured) {
    const errMsg = `Twilio SMS provider is not configured. Missing server env variables: ${cfg.missing.join(', ')}.`;
    console.error(`[SMS_CONFIG_ERROR] ${errMsg}`);
    const err: any = new Error(errMsg);
    err.statusCode = 503;
    throw err;
  }

  const params = new URLSearchParams({
    To: `+91${phone}`,
    From: cfg.phoneNumber,
    Body: messageBody,
  });

  let response: Response;
  let body: any = {};
  try {
    response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${cfg.accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64')}`,
        },
        body: params.toString(),
      }
    );
    body = await response.json().catch(() => ({}));
  } catch (networkErr: any) {
    const msg = `Twilio gateway unreachable: ${networkErr?.message || 'Network failure'}`;
    console.error(`[SMS_DELIVERY_ERROR] ${msg}`);
    const err: any = new Error('Unable to reach SMS provider (Twilio). Please try again shortly.');
    err.statusCode = 502;
    err.httpStatus = 0;
    err.rawError = msg;
    throw err;
  }

  const isAccepted = response.ok && Boolean(body?.sid) && !body?.error_code;
  if (!isAccepted) {
    const providerMsg = body?.message || `Twilio rejected request (HTTP ${response.status})`;
    console.error(`[SMS_DELIVERY_ERROR] Twilio failure for ${maskPhoneNumber(phone)}:`, providerMsg);
    const err: any = new Error(`SMS delivery failed via Twilio: ${providerMsg}`);
    err.statusCode = 502;
    err.httpStatus = response.status;
    err.rawError = providerMsg;
    throw err;
  }

  return {
    provider: 'twilio' as const,
    httpStatus: response.status,
    providerMessageId: body.sid,
  };
}

export async function sendSmsViaConfiguredProvider(input: {
  phone: string;
  otpCode?: string;
  message?: string;
  purpose: SmsPurpose;
  requestedByIp?: string | null;
}) {
  const provider = await resolveActiveSmsProvider();
  const messageBody =
    input.message ||
    `Your DukaanOS verification OTP is ${input.otpCode}. Valid for 5 minutes. Do not share it with anyone.`;

  try {
    const delivery =
      provider === 'twilio'
        ? await dispatchViaTwilio(input.phone, messageBody)
        : await dispatchViaMsg91(input.phone, input.otpCode || null, messageBody);

    await logSmsAttempt({
      provider: delivery.provider,
      purpose: input.purpose,
      phone: input.phone,
      status: 'SENT',
      providerMessageId: delivery.providerMessageId,
      httpStatus: delivery.httpStatus,
      requestedByIp: input.requestedByIp,
    });

    return delivery;
  } catch (err: any) {
    await logSmsAttempt({
      provider,
      purpose: input.purpose,
      phone: input.phone,
      status: 'FAILED',
      httpStatus: err?.httpStatus ?? err?.statusCode ?? 503,
      errorMessage: err?.rawError || err?.message || 'SMS delivery failed',
      requestedByIp: input.requestedByIp,
    });
    throw err;
  }
}
