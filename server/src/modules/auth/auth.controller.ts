import { Request, Response } from 'express';
import { registerSchema, loginSchema, sendOtpSchema, verifyOtpSchema } from './auth.validation.js';
import * as authService from './auth.service.js';
import * as otpService from './otp.service.js';
import { getAuthCookieOptions, getClearAuthCookieOptions } from '../../utils/cookies.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

export async function register(req: Request, res: Response) {
  try {
    const parseResult = registerSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await authService.registerUser(parseResult.data);

    // Set HTTP-only cookie for secure browser clients
    res.cookie('dukaanos_token', result.token, getAuthCookieOptions());

    return sendSuccess(res, result, 'Registration successful', 201);
  } catch (error: any) {
    if (error instanceof authService.DuplicateUserError) {
      return sendError(res, error.message, 409, { field: error.field });
    }
    if (error.code === 11000) {
      const isPhone =
        Boolean(error.keyPattern?.phone) ||
        (typeof error.message === 'string' && error.message.includes('phone'));
      const isEmail =
        Boolean(error.keyPattern?.email) ||
        (typeof error.message === 'string' && error.message.includes('email'));
      const msg = isPhone
        ? 'A user with this mobile number is already registered. Please login or use a different mobile number.'
        : isEmail
        ? 'A user with this email address is already registered. Please login or use a different email address.'
        : 'A user with this mobile number or email already exists.';
      return sendError(res, msg, 409, { field: isPhone ? 'phone' : isEmail ? 'email' : 'general' });
    }
    if (error.name === 'ValidationError') {
      return sendError(res, error.message || 'Validation error', 400, error.errors);
    }
    if (
      error.name === 'MongoServerSelectionError' ||
      error.name === 'MongoNetworkError' ||
      error.name === 'MongooseServerSelectionError' ||
      (typeof error.message === 'string' &&
        (error.message.includes('failed to connect') ||
          error.message.includes('topology was destroyed') ||
          error.message.includes('server closed') ||
          error.message.includes('ECONNREFUSED')))
    ) {
      return sendError(res, 'Database connection failure. Please try again shortly.', 503);
    }
    return sendError(res, error.message || 'Registration failed', 400);
  }
}

export async function login(req: Request, res: Response) {
  try {
    const parseResult = loginSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await authService.loginUser(parseResult.data);

    res.cookie('dukaanos_token', result.token, getAuthCookieOptions());

    return sendSuccess(res, result, 'Login successful', 200);
  } catch (error: any) {
    return sendError(res, error.message || 'Login failed', 401);
  }
}

export async function me(req: Request, res: Response) {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }

    const result = await authService.getCurrentUserProfile(req.user.id, req.authScope);
    return sendSuccess(res, result, 'User profile fetched successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch user profile', 500);
  }
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie('dukaanos_token', getClearAuthCookieOptions());
  return sendSuccess(res, null, 'Logged out successfully');
}

export async function changePassword(req: Request, res: Response) {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }

    const parseResult = (await import('./auth.validation.js')).changePasswordSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await authService.changePassword(req.user.id, parseResult.data);

    // Update session cookie with new token
    res.cookie('dukaanos_token', result.token, getAuthCookieOptions());

    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to change password', 400);
  }
}

export async function forgotPassword(req: Request, res: Response) {
  try {
    const parseResult = (await import('./auth.validation.js')).forgotPasswordSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await authService.requestPasswordReset(parseResult.data.identifier);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to process password reset request', 400);
  }
}

export async function resetPassword(req: Request, res: Response) {
  try {
    const parseResult = (await import('./auth.validation.js')).resetPasswordSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await authService.resetPassword(parseResult.data.token, parseResult.data.newPassword);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to reset password', 400);
  }
}

export async function getOtpStatus(_req: Request, res: Response) {
  const cfg = otpService.getOtpConfig();
  return sendSuccess(res, {
    configured: cfg.configured,
    required: cfg.required,
    cooldownSeconds: cfg.cooldownSeconds,
    expiresInSeconds: cfg.expiresInSeconds,
  });
}

export async function sendRegistrationOtp(req: Request, res: Response) {
  try {
    const parseResult = sendOtpSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await otpService.sendRegistrationOtp(parseResult.data.phone);
    return sendSuccess(res, result, 'OTP sent to your mobile number');
  } catch (error: any) {
    if (error instanceof authService.DuplicateUserError) {
      return sendError(res, error.message, 409, { field: error.field });
    }
    return sendError(res, error.message || 'Failed to send OTP', error.statusCode || 400);
  }
}

export async function verifyRegistrationOtp(req: Request, res: Response) {
  try {
    const parseResult = verifyOtpSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await otpService.verifyRegistrationOtp(parseResult.data.phone, parseResult.data.otp);
    return sendSuccess(res, result, 'Mobile number verified successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to verify OTP', error.statusCode || 400);
  }
}
