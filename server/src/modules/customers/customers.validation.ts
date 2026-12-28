import { z } from 'zod';
import { normalizePhone } from '../auth/auth.validation.js';

export const phoneSchema = z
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

export const createCustomerSchema = z.object({
  name: z.string().trim().min(2, 'Customer name must be at least 2 characters').max(100),
  phone: phoneSchema,
  email: optionalEmailSchema,
  address: z.string().trim().max(255).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  creditLimit: z.coerce
    .number()
    .min(0, 'Credit limit cannot be negative')
    .refine(Number.isFinite, 'Credit limit must be a valid number')
    .optional()
    .nullable(),
  openingBalance: z.coerce
    .number()
    .min(0, 'Opening balance cannot be negative')
    .refine(Number.isFinite, 'Opening balance must be a valid number')
    .optional()
    .nullable(),
});

export const updateCustomerSchema = z.object({
  name: z.string().trim().min(2, 'Customer name must be at least 2 characters').max(100).optional(),
  phone: phoneSchema,
  email: optionalEmailSchema,
  address: z.string().trim().max(255).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  creditLimit: z.coerce
    .number()
    .min(0, 'Credit limit cannot be negative')
    .refine(Number.isFinite, 'Credit limit must be a valid number')
    .optional()
    .nullable(),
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
  amount: z.coerce
    .number()
    .positive('Payment amount must be greater than zero')
    .refine(Number.isFinite, 'Payment amount must be a valid number'),
  method: PaymentMethodEnum.default('CASH'),
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(255).optional().nullable(),
  idempotencyKey: z.string().trim().max(100).optional().nullable(),
});

const optionalAdjustmentDateSchema = z
  .union([z.string(), z.date()])
  .optional()
  .nullable()
  .or(z.literal(''))
  .transform((val) => {
    if (!val) return null;
    if (val instanceof Date) return val;
    const trimmed = val.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split('-').map(Number);
      const parsed = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
      if (
        parsed.getUTCFullYear() !== y ||
        parsed.getUTCMonth() !== m - 1 ||
        parsed.getUTCDate() !== d
      ) {
        return new Date('invalid');
      }
      return parsed;
    }
    return new Date(trimmed);
  })
  .refine(
    (d) => d === null || (d instanceof Date && !isNaN(d.getTime())),
    'Please provide a valid adjustment date'
  )
  .refine(
    (d) => {
      if (d === null) return true;
      // Allow end of tomorrow UTC to accommodate IST (+05:30) and minor client clock skew
      return d.getTime() <= Date.now() + 24 * 60 * 60 * 1000;
    },
    'Adjustment date cannot be in the future'
  );

export const ledgerAdjustmentSchema = z
  .object({
    type: z.enum(['DEBIT_ADJUSTMENT', 'CREDIT_ADJUSTMENT', 'REVERSAL'], {
      message: 'Adjustment type must be DEBIT_ADJUSTMENT, CREDIT_ADJUSTMENT, or REVERSAL',
    }),
    amount: z.coerce
      .number({ message: 'Adjustment amount must be a valid number' })
      .positive('Adjustment amount must be greater than zero')
      .refine(Number.isFinite, 'Adjustment amount must be a valid number')
      .refine(
        (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
        'Adjustment amount can have at most 2 decimal places'
      ),
    reason: z
      .string({ message: 'A clear reason of at least 3 characters is required' })
      .trim()
      .min(3, 'A clear reason of at least 3 characters is required')
      .max(255, 'Reason must be 255 characters or less'),
    adjustmentDate: optionalAdjustmentDateSchema,
    referenceNumber: z
      .string()
      .trim()
      .max(100, 'Reference number must be 100 characters or less')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((v) => (v && v.trim() ? v.trim() : null)),
    notes: z
      .string()
      .trim()
      .max(500, 'Notes must be 500 characters or less')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((v) => (v && v.trim() ? v.trim() : null)),
    reversalOfEntryId: optionalUuidSchema,
    idempotencyKey: z
      .string()
      .trim()
      .max(120, 'Idempotency key must be 120 characters or less')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((v) => (v && v.trim() ? v.trim() : null)),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'REVERSAL' && !data.reversalOfEntryId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reversalOfEntryId'],
        message: 'Reversal requires referencing a valid ledger entry ID',
      });
    }
  });
