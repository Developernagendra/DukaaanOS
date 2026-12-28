import { z } from 'zod';

export function normalizePhone(raw?: string | null): string {
  if (!raw) return '';
  let cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+91')) cleaned = cleaned.substring(3);
  else if (cleaned.startsWith('91') && cleaned.length === 12) cleaned = cleaned.substring(2);
  else if (cleaned.startsWith('0') && cleaned.length === 11) cleaned = cleaned.substring(1);
  return cleaned;
}

export function normalizeEmail(raw?: string | null): string {
  if (!raw) return '';
  return raw.trim().toLowerCase();
}

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: z
    .string()
    .optional()
    .or(z.literal(''))
    .transform((val) => normalizePhone(val))
    .pipe(
      z
        .string()
        .regex(/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number')
        .optional()
        .or(z.literal(''))
    ),
  email: z
    .string()
    .optional()
    .or(z.literal(''))
    .transform((val) => normalizeEmail(val))
    .pipe(
      z
        .string()
        .email('Please provide a valid email address')
        .optional()
        .or(z.literal(''))
    ),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  accountType: z.enum(['MERCHANT', 'CUSTOMER']).optional(),
  // Optional initial shop creation on registration
  shopName: z.string().trim().min(2, 'Shop name must be at least 2 characters').optional().or(z.literal('')),
  shopCategory: z.string().trim().min(2, 'Shop category must be at least 2 characters').max(80).optional().or(z.literal('')),
  shopAddress: z.string().trim().max(300).optional().or(z.literal('')),
  city: z.string().trim().max(100).optional().or(z.literal('')),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'PIN code must be 6 digits')
    .optional()
    .or(z.literal('')),
  shopDescription: z.string().trim().max(600).optional().or(z.literal('')),
  language: z.enum(['en', 'hi']).optional(),
  otpVerificationToken: z.string().trim().optional().or(z.literal('')),
}).refine(data => (data.phone && data.phone.length > 0) || (data.email && data.email.length > 0), {
  message: 'Either a valid Indian mobile number or email address is required',
  path: ['phone'],
});

export const sendOtpSchema = z.object({
  phone: z
    .string()
    .transform((val) => normalizePhone(val))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number')),
});

export const verifyOtpSchema = z.object({
  phone: z
    .string()
    .transform((val) => normalizePhone(val))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number')),
  otp: z.string().trim().regex(/^\d{6}$/, 'Please enter the 6-digit OTP code'),
});

export const loginSchema = z.object({
  identifier: z.string().min(3, 'Phone number or email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().min(3, 'Phone number or email is required').trim(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(32, 'Valid reset token is required').trim(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});
