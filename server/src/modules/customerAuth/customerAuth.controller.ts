import { Request, Response } from 'express';
import { sendError, sendSuccess } from '../../utils/apiResponse.js';
import { getAuthCookieOptions, getClearAuthCookieOptions } from '../../utils/cookies.js';
import * as customerAuthService from './customerAuth.service.js';
import {
  mobileLoginSchema,
  msg91VerifySchema,
  setCustomerPinSchema,
  verifyCustomerPinSchema,
} from './customerAuth.validation.js';

export async function status(_req: Request, res: Response) {
  return sendSuccess(res, customerAuthService.getCustomerAuthStatus());
}

export async function msg91Verify(req: Request, res: Response) {
  try {
    const parsed = msg91VerifySchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }

    const result = await customerAuthService.verifyMsg91AndAuthenticate(parsed.data);

    if (result.token) {
      res.cookie('dukaanos_token', result.token, getAuthCookieOptions());
    }

    return sendSuccess(
      res,
      result,
      result.isNewCustomer
        ? 'Mobile verified! Your DukaanOS customer account is ready.'
        : 'Mobile verified! Welcome back.',
      result.isNewCustomer ? 201 : 200
    );
  } catch (error: any) {
    return sendError(res, error.message || 'OTP verification failed.', error.statusCode || 400);
  }
}

export async function refreshSession(req: Request, res: Response) {
  try {
    const result = await customerAuthService.refreshCustomerSession(req.user!.id);
    res.cookie('dukaanos_token', result.token, getAuthCookieOptions());
    return sendSuccess(res, result, 'Session refreshed.');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to refresh session.', error.statusCode || 401);
  }
}

export async function mobileLogin(req: Request, res: Response) {
  try {
    const parsed = mobileLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }

    const result = await customerAuthService.loginOrRegisterWithMobile(parsed.data);

    if ('token' in result && result.token) {
      res.cookie('dukaanos_token', result.token, getAuthCookieOptions());
    }

    return sendSuccess(
      res,
      result,
      result.needsName
        ? 'Enter your name to create your customer profile and continue shopping.'
        : 'Ready to shop!',
      result.isNewCustomer && result.authenticated ? 201 : 200
    );
  } catch (error: any) {
    return sendError(res, error.message || 'Customer login failed', error.statusCode || 400);
  }
}

export async function verifyPin(req: Request, res: Response) {
  try {
    const parsed = verifyCustomerPinSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }

    const result = await customerAuthService.verifyCustomerSecurityPin(req.user!.id, parsed.data.pin);
    res.cookie('dukaanos_token', result.token, getAuthCookieOptions());

    return sendSuccess(res, result, 'Identity verified. Full customer account unlocked.');
  } catch (error: any) {
    return sendError(res, error.message || 'Verification failed', error.statusCode || 400);
  }
}

export async function setPin(req: Request, res: Response) {
  try {
    const parsed = setCustomerPinSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }

    const result = await customerAuthService.setCustomerSecurityPin(
      req.user!.id,
      parsed.data.pin,
      req.authScope || 'VERIFIED',
      req.guestSessionId
    );
    res.cookie('dukaanos_token', result.token, getAuthCookieOptions());

    return sendSuccess(res, result, 'Security PIN saved.');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to save Security PIN', error.statusCode || 400);
  }
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie('dukaanos_token', getClearAuthCookieOptions());
  return sendSuccess(res, null, 'Customer logged out successfully');
}
