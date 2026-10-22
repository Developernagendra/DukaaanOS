import { z } from 'zod';

export const UnitEnum = z.enum([
  'PCS',
  'PACK',
  'BOX',
  'GM',
  'KG',
  'ML',
  'LTR',
  'DOZEN',
  'METER',
]);

export const createProductSchema = z.object({
  name: z.string().min(1, 'Product name is required').max(150).trim(),
  sku: z.string().max(50).trim().optional().or(z.literal('')).transform(v => v || null),
  barcode: z.string().max(100).trim().optional().or(z.literal('')).transform(v => v || null),
  categoryId: z.string().uuid().optional().or(z.literal('')).transform(v => v || null),
  unit: UnitEnum.default('PCS'),
  purchaseCost: z.number().min(0, 'Purchase cost cannot be negative').default(0),
  sellingPrice: z.number().min(0, 'Selling price cannot be negative'),
  openingStock: z.number().min(0, 'Opening stock cannot be negative').default(0),
  lowStockThreshold: z.number().min(0, 'Low-stock threshold cannot be negative').default(5),
  expiryDate: z.string().optional().or(z.literal('')).transform(v => (v ? new Date(v) : null)),
  batchNumber: z.string().max(50).trim().optional().or(z.literal('')).transform(v => v || null),
  description: z.string().max(500).trim().optional().or(z.literal('')).transform(v => v || null),
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(150).trim().optional(),
  sku: z.string().max(50).trim().optional().nullable().transform(v => v || null),
  barcode: z.string().max(100).trim().optional().nullable().transform(v => v || null),
  categoryId: z.string().uuid().optional().nullable().transform(v => v || null),
  unit: UnitEnum.optional(),
  purchaseCost: z.number().min(0).optional(),
  sellingPrice: z.number().min(0).optional(),
  lowStockThreshold: z.number().min(0).optional(),
  expiryDate: z.string().optional().nullable().transform(v => (v ? new Date(v) : null)),
  batchNumber: z.string().max(50).trim().optional().nullable().transform(v => v || null),
  description: z.string().max(500).trim().optional().nullable().transform(v => v || null),
  isActive: z.boolean().optional(),
});
