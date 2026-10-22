import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number').optional().or(z.literal('')),
  email: z.string().email('Please provide a valid email address').optional().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  // Optional initial shop creation on registration
  shopName: z.string().min(2, 'Shop name must be at least 2 characters').optional(),
  language: z.enum(['en', 'hi']).optional(),
}).refine(data => !!data.phone || !!data.email, {
  message: 'Either a valid Indian mobile number or email address is required',
  path: ['phone'],
});

export const loginSchema = z.object({
  identifier: z.string().min(3, 'Phone number or email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().regex(/^[6-9]\d{9}$/).optional(),
});
