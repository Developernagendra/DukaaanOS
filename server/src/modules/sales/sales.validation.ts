import { z } from 'zod';

export const PaymentMethodEnum = z.enum([
  'CASH',
  'UPI',
  'CARD',
  'CREDIT',
  'BANK_TRANSFER',
  'SPLIT',
]);

export const checkoutItemSchema = z.object({
  productId: z.string().trim().min(1, 'Valid Product ID is required'),
  quantity: z.coerce
    .number()
    .positive('Quantity must be greater than zero')
    .refine(Number.isFinite, 'Quantity must be a valid number'),
  discount: z.coerce
    .number()
    .min(0, 'Discount cannot be negative')
    .refine(Number.isFinite, 'Discount must be a valid number')
    .default(0),
  taxRate: z.coerce
    .number()
    .min(0)
    .max(100)
    .refine(Number.isFinite, 'Tax rate must be a valid number')
    .default(0),
});

export const paymentRecordSchema = z.object({
  method: PaymentMethodEnum,
  amount: z.coerce
    .number()
    .positive('Payment amount must be greater than zero')
    .refine(Number.isFinite, 'Payment amount must be a valid number'),
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(255).optional().nullable(),
});

export const checkoutSchema = z
  .object({
    items: z
      .array(checkoutItemSchema)
      .min(1, 'Cart cannot be empty. At least 1 item is required.')
      .max(100, 'Maximum 100 items per checkout transaction allowed'),
    discountType: z
      .enum(['PERCENT', 'FIXED', 'PERCENTAGE', 'FLAT'])
      .transform((val) => {
        if (val === 'PERCENTAGE') return 'PERCENT';
        if (val === 'FLAT') return 'FIXED';
        return val;
      })
      .optional()
      .nullable(),
    discountValue: z.coerce
      .number()
      .min(0, 'Discount cannot be negative')
      .refine(Number.isFinite, 'Discount value must be a valid number')
      .default(0),
    taxRate: z.coerce
      .number()
      .min(0)
      .max(100, 'Tax rate must be between 0% and 100%')
      .refine(Number.isFinite, 'Tax rate must be a valid number')
      .default(0),
    paymentMethod: PaymentMethodEnum.default('CASH'),
    payments: z.array(paymentRecordSchema).max(10, 'Maximum 10 payment splits allowed').optional(),
    customerId: z.string().trim().min(1).optional().nullable().or(z.literal('')).transform((v) => (v ? v : null)),
    notes: z.string().trim().max(500).optional().nullable(),
    idempotencyKey: z.string().trim().max(100).optional().nullable(),
  })
  .refine(
    (data) => data.discountType !== 'PERCENT' || data.discountValue <= 100,
    {
      message: 'Percentage discount cannot exceed 100%',
      path: ['discountValue'],
    }
  );

export const cancelSaleSchema = z.object({
  reason: z.string().trim().min(3, 'A cancellation reason of at least 3 characters is required').max(255),
});
