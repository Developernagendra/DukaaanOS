import { z } from 'zod';

const optionalExpirySchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .or(z.literal(''))
  .refine(
    (val) => !val || !isNaN(new Date(val).getTime()),
    'Please provide a valid expiry date'
  )
  .transform((val) => (val ? new Date(val).toISOString() : null));

export const updateShopOrderStatusSchema = z.object({
  status: z.enum([
    'ACCEPTED',
    'PREPARING',
    'READY',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'REJECTED',
    'CANCELLED',
    'PAYMENT_FAILED',
  ]),
  note: z.string().trim().max(400).optional(),
  markPaid: z.boolean().optional(),
});

export const createShopCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, 'Coupon code must be at least 2 characters')
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/, 'Only letters, numbers, - and _ allowed')
      .transform((v) => v.toUpperCase()),
    title: z.string().trim().min(2, 'Coupon title must be at least 2 characters').max(120),
    description: z.string().trim().max(400).optional().nullable(),
    discountType: z.enum(['PERCENT', 'FLAT']),
    discountValue: z.coerce
      .number()
      .positive('Discount value must be greater than zero')
      .refine(Number.isFinite, 'Discount value must be a valid number'),
    minOrderAmount: z.coerce
      .number()
      .nonnegative('Minimum order amount cannot be negative')
      .refine(Number.isFinite, 'Minimum order amount must be a valid number')
      .default(0),
    maxDiscountAmount: z.coerce
      .number()
      .positive('Maximum discount must be greater than zero')
      .refine(Number.isFinite, 'Maximum discount must be a valid number')
      .optional()
      .nullable(),
    usageLimit: z.coerce
      .number()
      .int('Usage limit must be a whole number')
      .positive('Usage limit must be greater than zero')
      .optional()
      .nullable(),
    expiresAt: optionalExpirySchema,
  })
  .refine((d) => d.discountType !== 'PERCENT' || d.discountValue <= 100, {
    message: 'Percentage discount cannot exceed 100%',
    path: ['discountValue'],
  });

export const handleShopRefundSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'PROCESSED']),
  resolutionNote: z.string().trim().max(400).optional(),
});
