import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as controller from './customerAuth.controller.js';
import { normalizePhone } from '../auth/auth.validation.js';
import { requireAuth } from '../../middleware/auth.js';

export const customerAuthRouter = Router();

const customerIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many login requests from this device. Please wait 15 minutes and try again.',
  },
});

const customerPhoneLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const phone = normalizePhone(typeof req.body?.phone === 'string' ? req.body.phone : '');
    return phone || req.ip || 'unknown';
  },
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many attempts for this mobile number. Please wait 15 minutes.',
  },
});

const customerPinVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip || 'unknown',
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many PIN verification attempts. Please wait 15 minutes.',
  },
});

const msg91VerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many OTP verification attempts. Please wait 15 minutes and try again.',
  },
});

customerAuthRouter.get('/status', controller.status);
customerAuthRouter.post('/msg91/verify', customerIpLimiter, msg91VerifyLimiter, controller.msg91Verify);
customerAuthRouter.post('/refresh', requireAuth, customerIpLimiter, controller.refreshSession);
customerAuthRouter.post('/mobile-login', customerIpLimiter, customerPhoneLimiter, controller.mobileLogin);
customerAuthRouter.post('/verify-pin', requireAuth, customerPinVerifyLimiter, controller.verifyPin);
customerAuthRouter.post('/set-pin', requireAuth, customerPinVerifyLimiter, controller.setPin);
customerAuthRouter.post('/logout', controller.logout);
