import { z } from 'zod';

export const PaymentMethodEnum = z.enum([
  'CASH',
  'UPI',
  'CARD',
  'CREDIT',
  'BANK_TRANSFER',
  'SPLIT',
]);

const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .or(z.literal(''))
  .refine((url) => !url || /^https?:\/\//i.test(url), {
    message: 'URL must use http or https protocol',
  })
  .transform((url) => (url ? url : null));

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .or(z.literal(''))
  .refine(
    (val) => !val || /^\d{4}-\d{2}-\d{2}/.test(val) && !isNaN(new Date(val).getTime()),
    'Please provide a valid date (YYYY-MM-DD)'
  )
  .transform((val) => (val ? val : null));

const optionalUuidSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .or(z.literal(''))
  .refine((val) => !val || z.string().uuid().safeParse(val).success, 'Invalid supplier ID format')
  .transform((val) => (val ? val : null));

export const createExpenseSchema = z.object({
  title: z.string().trim().min(2, 'Expense title must be at least 2 characters').max(100),
  category: z.string().trim().min(2, 'Category is required').max(50),
  amount: z.coerce
    .number()
    .positive('Expense amount must be greater than zero')
    .refine(Number.isFinite, 'Expense amount must be a valid number'),
  paymentMethod: PaymentMethodEnum.default('CASH'),
  expenseDate: optionalDateSchema,
  supplierId: optionalUuidSchema,
  payeeName: z.string().trim().max(100).optional().nullable(),
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  receiptUrl: safeUrlSchema,
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateExpenseSchema = z.object({
  title: z.string().trim().min(2, 'Expense title must be at least 2 characters').max(100).optional(),
  category: z.string().trim().min(2, 'Category is required').max(50).optional(),
  amount: z.coerce
    .number()
    .positive('Expense amount must be greater than zero')
    .refine(Number.isFinite, 'Expense amount must be a valid number')
    .optional(),
  paymentMethod: PaymentMethodEnum.optional(),
  expenseDate: optionalDateSchema,
  supplierId: optionalUuidSchema,
  payeeName: z.string().trim().max(100).optional().nullable(),
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  receiptUrl: safeUrlSchema,
  notes: z.string().trim().max(500).optional().nullable(),
});
