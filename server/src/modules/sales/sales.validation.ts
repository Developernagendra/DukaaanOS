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
  productId: z.string().uuid('Valid Product ID is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than zero'),
  discount: z.coerce.number().min(0, 'Discount cannot be negative').default(0),
  taxRate: z.coerce.number().min(0).max(100).default(0),
});

export const paymentRecordSchema = z.object({
  method: PaymentMethodEnum,
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  referenceNumber: z.string().max(100).optional().nullable(),
  notes: z.string().max(255).optional().nullable(),
});

export const checkoutSchema = z.object({
  items: z.array(checkoutItemSchema).min(1, 'Cart cannot be empty. At least 1 item is required.'),
  discountType: z
    .enum(['PERCENT', 'FIXED', 'PERCENTAGE', 'FLAT'])
    .transform((val) => {
      if (val === 'PERCENTAGE') return 'PERCENT';
      if (val === 'FLAT') return 'FIXED';
      return val;
    })
    .optional()
    .nullable(),
  discountValue: z.coerce.number().min(0).default(0),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  paymentMethod: PaymentMethodEnum.default('CASH'),
  payments: z.array(paymentRecordSchema).optional(),
  customerId: z.string().uuid().optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
  idempotencyKey: z.string().max(100).optional().nullable(),
});

export const cancelSaleSchema = z.object({
  reason: z.string().min(3, 'A cancellation reason of at least 3 characters is required').max(255).trim(),
});
