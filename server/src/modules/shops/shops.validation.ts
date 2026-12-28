import { z } from 'zod';
import { normalizePhone } from '../auth/auth.validation.js';

const indianMobileSchema = z
  .string()
  .transform((val) => normalizePhone(val))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number'));

const optionalEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address')
  .optional()
  .nullable()
  .or(z.literal(''))
  .transform((v) => (v === undefined ? undefined : v ? v : null));

const safeMediaUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (val) =>
      val === '' ||
      /^https?:\/\//i.test(val) ||
      val.startsWith('/api/v1/media/files/'),
    'Image URL must be an http/https URL or uploaded media path'
  )
  .optional()
  .nullable()
  .transform((v) => (v === undefined ? undefined : v ? v : null));

export const createShopSchema = z.object({
  name: z.string().trim().min(2, 'Shop name must be at least 2 characters').max(100),
  legalName: z.string().trim().max(150).optional().or(z.literal('')),
  phone: indianMobileSchema,
  email: optionalEmailSchema,
  address: z.string().trim().max(255).optional().or(z.literal('')),
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .max(20)
    .optional()
    .or(z.literal('')),
  language: z.enum(['en', 'hi']).default('hi'),
  invoicePrefix: z.string().trim().min(1).max(10).default('INV-'),
});

export const updateShopSchema = z.object({
  name: z.string().trim().min(2, 'Shop name must be at least 2 characters').max(100).optional(),
  legalName: z.string().trim().max(150).optional().nullable(),
  phone: indianMobileSchema.optional(),
  email: optionalEmailSchema,
  address: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  pincode: z.string().trim().max(12).optional().nullable(),
  category: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  bannerUrl: safeMediaUrlSchema,
  logoUrl: safeMediaUrlSchema,
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .max(20)
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === undefined ? undefined : v ? v : null)),
  language: z.enum(['en', 'hi']).optional(),
  invoicePrefix: z.string().trim().min(1).max(10).optional(),
  lowStockAlertDefault: z.coerce.number().min(0).refine(Number.isFinite, 'Must be a valid number').optional(),
  supportsDelivery: z.boolean().optional(),
  supportsPickup: z.boolean().optional(),
  deliveryFee: z.coerce.number().min(0).refine(Number.isFinite, 'Must be a valid number').optional(),
  minOrderAmount: z.coerce.number().min(0).refine(Number.isFinite, 'Must be a valid number').optional(),
  isOpen: z.boolean().optional(),
  requestVerification: z.boolean().optional(),
});

export const updateShopStatusSchema = z.object({
  isOpen: z.boolean({ required_error: 'isOpen boolean is required' }),
});

export const addStaffSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: indianMobileSchema,
  role: z.enum(['STAFF', 'CASHIER', 'MANAGER', 'INVENTORY_STAFF', 'REPORTS_VIEWER']).default('STAFF'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
