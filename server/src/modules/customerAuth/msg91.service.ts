import { normalizePhone } from '../auth/auth.validation.js';

const MSG91_VERIFY_ACCESS_TOKEN_URL = 'https://api.msg91.com/api/v5/widget/verifyAccessToken';
const REQUEST_TIMEOUT_MS = 10_000;

export interface Msg91PublicStatus {
  configured: boolean;
  missingVariables: string[];
  widgetId: string | null;
  widgetToken: string | null;
}

export function getMsg91Status(): Msg91PublicStatus {
  const authKey = (process.env.MSG91_AUTH_KEY || '').trim();
  const widgetId = (process.env.MSG91_WIDGET_ID || '').trim();
  const widgetToken = (process.env.MSG91_WIDGET_TOKEN || '').trim();

  const missingVariables: string[] = [];
  if (!authKey) missingVariables.push('MSG91_AUTH_KEY');
  if (!widgetId) missingVariables.push('MSG91_WIDGET_ID');
  if (!widgetToken) missingVariables.push('MSG91_WIDGET_TOKEN');

  return {
    configured: missingVariables.length === 0,
    missingVariables,
    widgetId: widgetId || null,
    widgetToken: widgetToken || null,
  };
}

export function isMsg91Configured(): boolean {
  return Boolean((process.env.MSG91_AUTH_KEY || '').trim());
}

function extractVerifiedIdentifier(payload: any): string {
  if (!payload || typeof payload !== 'object') return '';
  if (typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message.trim();
  }
  if (payload.message && typeof payload.message === 'object') {
    const candidate =
      payload.message.mobile ||
      payload.message.phone ||
      payload.message.identifier ||
      payload.message.contact;
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  if (typeof payload.data?.mobile === 'string') return payload.data.mobile.trim();
  if (typeof payload.mobile === 'string') return payload.mobile.trim();
  return '';
}

/**
 * Verifies a short-lived MSG91 OTP Widget JWT access token server-side
 * using MSG91's official documented API:
 *   POST https://api.msg91.com/api/v5/widget/verifyAccessToken
 *   Headers: authkey, content-type: application/json
 *   Body: { "access-token": "<token>" }
 *
 * Security: Never logs Auth Keys, OTPs, access tokens, or raw provider payloads.
 */
export async function verifyMsg91AccessToken(accessToken: string): Promise<{ verifiedPhone: string }> {
  const authKey = (process.env.MSG91_AUTH_KEY || '').trim();
  if (!authKey) {
    const err: any = new Error(
      'MSG91 OTP verification is not configured on the server. Please configure MSG91_AUTH_KEY.'
    );
    err.statusCode = 503;
    throw err;
  }

  const trimmedToken = typeof accessToken === 'string' ? accessToken.trim() : '';
  if (!trimmedToken || trimmedToken.length > 4096) {
    const err: any = new Error('Invalid OTP verification token.');
    err.statusCode = 400;
    throw err;
  }

  let response: Response;
  try {
    response = await fetch(MSG91_VERIFY_ACCESS_TOKEN_URL, {
      method: 'POST',
      headers: {
        authkey: authKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({ 'access-token': trimmedToken }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (networkErr: any) {
    const err: any = new Error(
      networkErr?.name === 'TimeoutError'
        ? 'OTP verification service timed out. Please try again.'
        : 'Unable to reach OTP verification service. Please try again.'
    );
    err.statusCode = 502;
    throw err;
  }

  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    const err: any = new Error('Unexpected response from OTP verification service.');
    err.statusCode = 502;
    throw err;
  }

  if (!response.ok || String(payload?.type || '').toLowerCase() !== 'success') {
    const providerMsg = typeof payload?.message === 'string' ? payload.message.toLowerCase() : '';
    let safeMessage = 'OTP verification failed or expired. Please request a new OTP.';
    if (providerMsg.includes('already verified')) {
      safeMessage = 'This OTP verification token was already used. Please request a new OTP.';
    } else if (providerMsg.includes('expired')) {
      safeMessage = 'Your OTP session has expired. Please request a new OTP.';
    } else if (providerMsg.includes('unauthorized') || providerMsg.includes('authkey')) {
      safeMessage = 'OTP provider authentication failed. Please contact support.';
    }
    const err: any = new Error(safeMessage);
    err.statusCode = response.status === 401 || response.status === 403 || providerMsg.includes('invalid') || providerMsg.includes('expired') || providerMsg.includes('already verified')
      ? 401
      : 400;
    throw err;
  }

  const rawIdentifier = extractVerifiedIdentifier(payload);
  const normalized = normalizePhone(rawIdentifier);
  if (!/^[6-9]\d{9}$/.test(normalized)) {
    const err: any = new Error(
      'Verified identifier is not a valid 10-digit Indian mobile number.'
    );
    err.statusCode = 400;
    throw err;
  }

  return { verifiedPhone: normalized };
}
