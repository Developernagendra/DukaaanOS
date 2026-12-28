import { z } from 'zod';
import { normalizeEmail, normalizePhone } from '../auth/auth.validation.js';

export const mobileLoginSchema = z.object({
  phone: z
    .string()
    .transform((val) => normalizePhone(val))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number')),
  name: z
    .string()
    .trim()
    .min(2, 'Customer name must be at least 2 characters')
    .max(100)
    .optional()
    .or(z.literal('')),
  email: z
    .string()
    .optional()
    .or(z.literal(''))
    .transform((val) => normalizeEmail(val))
    .pipe(z.string().email('Please enter a valid email address').optional().or(z.literal(''))),
  securityPin: z
    .string()
    .trim()
    .regex(/^\d{4,6}$/, 'Security PIN must be 4 to 6 digits')
    .optional()
    .or(z.literal('')),
});

export const verifyCustomerPinSchema = z.object({
  pin: z.string().trim().regex(/^\d{4,6}$/, 'Please enter your 4 to 6 digit Security PIN'),
});

export const setCustomerPinSchema = z.object({
  pin: z.string().trim().regex(/^\d{4,6}$/, 'Security PIN must be 4 to 6 digits'),
});

export const msg91VerifySchema = z.object({
  accessToken: z
    .string()
    .trim()
    .min(10, 'Invalid OTP verification token')
    .max(4096, 'Invalid OTP verification token'),
  name: z
    .string()
    .trim()
    .min(2, 'Customer name must be at least 2 characters')
    .max(100)
    .optional()
    .or(z.literal('')),
});
