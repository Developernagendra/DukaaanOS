import { z } from 'zod';
import { normalizePhone } from '../auth/auth.validation.js';

export const indianPhoneSchema = z
  .string()
  .optional()
  .nullable()
  .or(z.literal(''))
  .transform((val) => (val ? normalizePhone(val) : ''))
  .pipe(
    z
      .string()
      .regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian mobile number')
      .optional()
      .or(z.literal(''))
  )
  .transform((val) => (val ? val : null));

export const gstinSchema = z
  .string()
  .optional()
  .nullable()
  .or(z.literal(''))
  .transform((val) => (val ? val.trim().toUpperCase() : ''))
  .pipe(
    z
      .string()
      .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format (e.g. 27AAAAA0000A1Z5)')
      .optional()
      .or(z.literal(''))
  )
  .transform((val) => (val ? val : null));

const optionalEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Invalid email address')
  .optional()
  .nullable()
  .or(z.literal(''))
  .transform((val) => (val ? val : null));

const optionalUuidSchema = z
  .string()
  .trim()
  .uuid()
  .optional()
  .nullable()
  .or(z.literal(''))
  .transform((val) => (val ? val : null));

export const createSupplierSchema = z.object({
  name: z.string().trim().min(2, 'Supplier/Business name must be at least 2 characters').max(100),
  contactPerson: z.string().trim().max(100).optional().nullable(),
  phone: indianPhoneSchema,
  email: optionalEmailSchema,
  address: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  pincode: z.string().trim().max(20).optional().nullable(),
  category: z.string().trim().max(100).optional().nullable(),
  paymentTerms: z.string().trim().max(100).optional().nullable(),
  gstNumber: gstinSchema,
  notes: z.string().trim().max(500).optional().nullable(),
  openingBalance: z.coerce
    .number()
    .min(0, 'Opening balance cannot be negative')
    .refine(Number.isFinite, 'Opening balance must be a valid number')
    .optional()
    .nullable(),
});

export const updateSupplierSchema = z.object({
  name: z.string().trim().min(2, 'Supplier/Business name must be at least 2 characters').max(100).optional(),
  contactPerson: z.string().trim().max(100).optional().nullable(),
  phone: indianPhoneSchema,
  email: optionalEmailSchema,
  address: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  pincode: z.string().trim().max(20).optional().nullable(),
  category: z.string().trim().max(100).optional().nullable(),
  paymentTerms: z.string().trim().max(100).optional().nullable(),
  gstNumber: gstinSchema,
  notes: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const SupplierPaymentMethodEnum = z.enum([
  'CASH',
  'UPI',
  'CARD',
  'BANK_TRANSFER',
  'CHEQUE',
  'OTHER',
  'SPLIT',
]);

export const recordSupplierPaymentSchema = z
  .object({
    amount: z.coerce
      .number()
      .positive('Payment amount must be greater than zero')
      .refine(Number.isFinite, 'Payment amount must be a valid number'),
    method: SupplierPaymentMethodEnum.optional(),
    paymentMethod: SupplierPaymentMethodEnum.optional(),
    purchaseId: optionalUuidSchema,
    referenceNumber: z.string().trim().max(100).optional().nullable(),
    notes: z.string().trim().max(255).optional().nullable(),
    idempotencyKey: z.string().trim().max(100).optional().nullable(),
  })
  .transform((data) => ({
    ...data,
    method: data.method || data.paymentMethod || 'CASH',
  }));

export const supplierAdjustmentSchema = z.object({
  type: z.enum(['DEBIT_ADJUSTMENT', 'CREDIT_ADJUSTMENT', 'REVERSAL']),
  amount: z.coerce
    .number()
    .positive('Adjustment amount must be greater than zero')
    .refine(Number.isFinite, 'Adjustment amount must be a valid number'),
  reason: z.string().trim().min(3, 'A clear reason of at least 3 characters is required').max(255),
  reversalOfEntryId: optionalUuidSchema,
});
