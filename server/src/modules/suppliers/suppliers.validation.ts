import { z } from 'zod';

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian mobile number')
  .optional()
  .nullable()
  .or(z.literal(''));

export const gstinSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format (e.g. 27AAAAA0000A1Z5)')
  .optional()
  .nullable()
  .or(z.literal(''));

export const createSupplierSchema = z.object({
  name: z.string().min(2, 'Supplier/Business name must be at least 2 characters').max(100).trim(),
  contactPerson: z.string().max(100).trim().optional().nullable(),
  phone: indianPhoneSchema,
  email: z.string().email('Invalid email address').optional().nullable().or(z.literal('')),
  address: z.string().max(255).optional().nullable(),
  gstNumber: gstinSchema,
  notes: z.string().max(500).optional().nullable(),
  openingBalance: z.coerce.number().min(0, 'Opening balance cannot be negative').optional().nullable(),
});

export const updateSupplierSchema = z.object({
  name: z.string().min(2, 'Supplier/Business name must be at least 2 characters').max(100).trim().optional(),
  contactPerson: z.string().max(100).trim().optional().nullable(),
  phone: indianPhoneSchema,
  email: z.string().email('Invalid email address').optional().nullable().or(z.literal('')),
  address: z.string().max(255).optional().nullable(),
  gstNumber: gstinSchema,
  notes: z.string().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const SupplierPaymentMethodEnum = z.enum([
  'CASH',
  'UPI',
  'CARD',
  'BANK_TRANSFER',
  'SPLIT',
]);

export const recordSupplierPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  method: SupplierPaymentMethodEnum.default('CASH'),
  purchaseId: z.string().uuid().optional().nullable(),
  referenceNumber: z.string().max(100).optional().nullable(),
  notes: z.string().max(255).optional().nullable(),
  idempotencyKey: z.string().max(100).optional().nullable(),
});

export const supplierAdjustmentSchema = z.object({
  type: z.enum(['DEBIT_ADJUSTMENT', 'CREDIT_ADJUSTMENT', 'REVERSAL']),
  amount: z.coerce.number().positive('Adjustment amount must be greater than zero'),
  reason: z.string().min(3, 'A clear reason of at least 3 characters is required').max(255).trim(),
  reversalOfEntryId: z.string().uuid().optional().nullable(),
});
