import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian mobile number')
  .optional()
  .nullable()
  .or(z.literal(''));

export const createCustomerSchema = z.object({
  name: z.string().min(2, 'Customer name must be at least 2 characters').max(100).trim(),
  phone: phoneSchema,
  email: z.string().email('Invalid email address').optional().nullable().or(z.literal('')),
  address: z.string().max(255).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
  creditLimit: z.coerce.number().min(0, 'Credit limit cannot be negative').optional().nullable(),
  openingBalance: z.coerce.number().min(0, 'Opening balance cannot be negative').optional().nullable(),
});

export const updateCustomerSchema = z.object({
  name: z.string().min(2, 'Customer name must be at least 2 characters').max(100).trim().optional(),
  phone: phoneSchema,
  email: z.string().email('Invalid email address').optional().nullable().or(z.literal('')),
  address: z.string().max(255).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
  creditLimit: z.coerce.number().min(0, 'Credit limit cannot be negative').optional().nullable(),
  isActive: z.boolean().optional(),
});

export const PaymentMethodEnum = z.enum([
  'CASH',
  'UPI',
  'CARD',
  'BANK_TRANSFER',
  'SPLIT',
]);

export const recordCustomerPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  method: PaymentMethodEnum.default('CASH'),
  referenceNumber: z.string().max(100).optional().nullable(),
  notes: z.string().max(255).optional().nullable(),
  idempotencyKey: z.string().max(100).optional().nullable(),
});

export const ledgerAdjustmentSchema = z.object({
  type: z.enum(['DEBIT_ADJUSTMENT', 'CREDIT_ADJUSTMENT', 'REVERSAL']),
  amount: z.coerce.number().positive('Adjustment amount must be greater than zero'),
  reason: z.string().min(3, 'A clear reason of at least 3 characters is required').max(255).trim(),
  reversalOfEntryId: z.string().uuid().optional().nullable(),
});
