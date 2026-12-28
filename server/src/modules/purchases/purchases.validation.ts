import { z } from 'zod';

export const UnitEnum = z.enum([
  'PCS',
  'KG',
  'GM',
  'LTR',
  'ML',
  'PACK',
  'BOX',
  'DOZEN',
  'METER',
]);

export const PaymentMethodEnum = z.enum([
  'CASH',
  'UPI',
  'CARD',
  'CREDIT',
  'BANK_TRANSFER',
  'SPLIT',
]);

const optionalUuidSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .or(z.literal(''))
  .refine((val) => !val || z.string().uuid().safeParse(val).success, 'Invalid ID format')
  .transform((val) => (val ? val : null));

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .or(z.literal(''))
  .refine(
    (val) => !val || (/^\d{4}-\d{2}-\d{2}/.test(val) && !isNaN(new Date(val).getTime())),
    'Please provide a valid date (YYYY-MM-DD)'
  )
  .transform((val) => (val ? val : null));

export const purchaseItemSchema = z.object({
  productId: optionalUuidSchema,
  productName: z.string().trim().min(1, 'Product name is required').max(150),
  sku: z.string().trim().max(50).optional().nullable(),
  barcode: z.string().trim().max(50).optional().nullable(),
  unit: UnitEnum.default('PCS'),
  quantity: z.coerce
    .number()
    .positive('Quantity must be greater than zero')
    .refine(Number.isFinite, 'Quantity must be a valid number'),
  unitCost: z.coerce
    .number()
    .min(0, 'Purchase price per unit cannot be negative')
    .refine(Number.isFinite, 'Unit cost must be a valid number'),
  sellingPrice: z.coerce
    .number()
    .min(0, 'Selling price cannot be negative')
    .refine(Number.isFinite, 'Selling price must be a valid number')
    .optional()
    .nullable(),
  discount: z.coerce
    .number()
    .min(0, 'Item discount cannot be negative')
    .refine(Number.isFinite, 'Discount must be a valid number')
    .default(0),
  taxRate: z.coerce
    .number()
    .min(0)
    .max(100, 'Tax rate must be between 0% and 100%')
    .refine(Number.isFinite, 'Tax rate must be a valid number')
    .default(0),
});

export const createPurchaseSchema = z.object({
  supplierId: optionalUuidSchema,
  supplierInvoiceNumber: z.string().trim().max(100).optional().nullable(),
  purchaseDate: optionalDateSchema,
  items: z
    .array(purchaseItemSchema)
    .min(1, 'Purchase must have at least one product item')
    .max(100, 'Maximum 100 items per purchase bill allowed'),
  discountAmount: z.coerce
    .number()
    .min(0, 'Overall discount cannot be negative')
    .refine(Number.isFinite, 'Discount amount must be a valid number')
    .default(0),
  taxAmount: z.coerce
    .number()
    .min(0, 'Additional tax cannot be negative')
    .refine(Number.isFinite, 'Tax amount must be a valid number')
    .default(0),
  paymentMethod: PaymentMethodEnum.default('CASH'),
  paidAmount: z.coerce
    .number()
    .min(0, 'Paid amount cannot be negative')
    .refine(Number.isFinite, 'Paid amount must be a valid number')
    .default(0),
  status: z.enum(['DRAFT', 'ORDERED', 'COMPLETED']).default('COMPLETED'),
  notes: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().max(100).optional().nullable(),
});

export const receivePurchaseSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().uuid('Invalid product ID format'),
        quantityReceived: z.coerce
          .number()
          .positive('Received quantity must be positive')
          .refine(Number.isFinite, 'Received quantity must be a valid number'),
        quantityRejected: z.coerce
          .number()
          .min(0, 'Rejected quantity cannot be negative')
          .refine(Number.isFinite, 'Rejected quantity must be a valid number')
          .default(0),
      })
    )
    .min(1, 'At least one item must be received'),
  receiptNumber: z.string().trim().max(100).optional().nullable(),
  receiptDate: optionalDateSchema,
  notes: z.string().trim().max(500).optional().nullable(),
});

export const purchaseReturnSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().uuid('Invalid product ID format'),
        quantity: z.coerce
          .number()
          .positive('Return quantity must be positive')
          .refine(Number.isFinite, 'Return quantity must be a valid number'),
        reason: z.string().trim().max(255).optional().nullable(),
      })
    )
    .min(1, 'At least one item must be returned'),
  reason: z.string().trim().min(3, 'A clear return reason of at least 3 characters is required').max(255),
  returnNumber: z.string().trim().max(100).optional().nullable(),
  returnDate: optionalDateSchema,
});

export const cancelPurchaseSchema = z.object({
  reason: z.string().trim().min(3, 'A clear cancellation reason of at least 3 characters is required').max(255),
});
