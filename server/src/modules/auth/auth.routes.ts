import { Router } from 'express';
import * as authController from './auth.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimiters.js';

export const authRouter = Router();

authRouter.get('/otp/status', authController.getOtpStatus);
authRouter.post('/otp/send', authLimiter, authController.sendRegistrationOtp);
authRouter.post('/otp/verify', authLimiter, authController.verifyRegistrationOtp);
authRouter.post('/register', authLimiter, authController.register);
authRouter.post('/login', authLimiter, authController.login);
authRouter.post('/forgot-password', authLimiter, authController.forgotPassword);
authRouter.post('/reset-password', authLimiter, authController.resetPassword);
authRouter.get('/me', requireAuth, authController.me);
authRouter.post('/change-password', requireAuth, authController.changePassword);
authRouter.post('/logout', requireAuth, authController.logout);
