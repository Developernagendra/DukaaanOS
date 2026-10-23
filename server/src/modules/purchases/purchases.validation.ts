import { z } from 'zod';
import { Unit, PaymentMethod } from '@prisma/client';

export const UnitEnum = z.nativeEnum(Unit);

export const PaymentMethodEnum = z.nativeEnum(PaymentMethod);

export const purchaseItemSchema = z.object({
  productId: z.string().uuid().optional().nullable(),
  productName: z.string().min(1, 'Product name is required').max(150).trim(),
  sku: z.string().max(50).optional().nullable(),
  barcode: z.string().max(50).optional().nullable(),
  unit: UnitEnum.default(Unit.PCS),
  quantity: z.coerce.number().positive('Quantity must be greater than zero'),
  unitCost: z.coerce.number().min(0, 'Purchase price per unit cannot be negative'),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative').optional().nullable(),
  discount: z.coerce.number().min(0, 'Item discount cannot be negative').default(0),
  taxRate: z.coerce.number().min(0).max(100, 'Tax rate must be between 0% and 100%').default(0),
});

export const createPurchaseSchema = z.object({
  supplierId: z.string().uuid().optional().nullable(),
  supplierInvoiceNumber: z.string().max(100).trim().optional().nullable(),
  purchaseDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional().nullable(),
  items: z.array(purchaseItemSchema).min(1, 'Purchase must have at least one product item'),
  discountAmount: z.coerce.number().min(0, 'Overall discount cannot be negative').default(0),
  taxAmount: z.coerce.number().min(0, 'Additional tax cannot be negative').default(0),
  paymentMethod: PaymentMethodEnum.default(PaymentMethod.CASH),
  paidAmount: z.coerce.number().min(0, 'Paid amount cannot be negative').default(0),
  notes: z.string().max(500).optional().nullable(),
  idempotencyKey: z.string().max(100).optional().nullable(),
});

export const cancelPurchaseSchema = z.object({
  reason: z.string().min(3, 'A clear cancellation reason of at least 3 characters is required').max(255).trim(),
});
