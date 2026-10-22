import { Request, Response } from 'express';
import { registerSchema, loginSchema } from './auth.validation.js';
import * as authService from './auth.service.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

export async function register(req: Request, res: Response) {
  try {
    const parseResult = registerSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await authService.registerUser(parseResult.data);

    // Set HTTP-only cookie for secure browser clients
    res.cookie('dukaanos_token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return sendSuccess(res, result, 'Registration successful', 201);
  } catch (error: any) {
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

    res.cookie('dukaanos_token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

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

    const result = await authService.getCurrentUserProfile(req.user.id);
    return sendSuccess(res, result, 'User profile fetched successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch user profile', 500);
  }
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie('dukaanos_token');
  return sendSuccess(res, null, 'Logged out successfully');
}
