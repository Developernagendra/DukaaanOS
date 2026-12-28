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

const optionalString = (max: number, label: string) =>
  z
    .string()
    .max(max, `${label} must be ${max} characters or less`)
    .trim()
    .nullish()
    .or(z.literal(''))
    .transform((v) => (v === undefined ? undefined : v ? v.trim() : null));

const safeImageUrl = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Image URL must be ${max} characters or less`)
    .refine(
      (val) => !val || /^https?:\/\//i.test(val) || val.startsWith('/api/v1/media/files/'),
      'Image URL must use http/https or an uploaded media path'
    );

const productVariantSchema = z.object({
  id: z.string().trim().min(1).max(80),
  size: z.string().trim().max(40).nullish(),
  colour: z.string().trim().max(40).nullish(),
  sku: z.string().trim().max(60).nullish(),
  priceOverride: z.coerce.number().min(0).refine(Number.isFinite, 'Invalid variant price').nullish(),
  stock: z.coerce.number().min(0).refine(Number.isFinite, 'Invalid variant stock').default(0),
  isAvailable: z.boolean().default(true),
});

const sizeChartSchema = z
  .object({
    unit: z.enum(['IN', 'CM']).default('IN'),
    rows: z
      .array(
        z.object({
          size: z.string().trim().min(1).max(30),
          chest: z.string().trim().max(20).optional(),
          length: z.string().trim().max(20).optional(),
          waist: z.string().trim().max(20).optional(),
          hip: z.string().trim().max(20).optional(),
          inseam: z.string().trim().max(20).optional(),
          shoulder: z.string().trim().max(20).optional(),
        })
      )
      .max(30),
  })
  .nullish();

export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(150, 'Product name cannot exceed 150 characters'),
  sku: optionalString(50, 'SKU'),
  barcode: optionalString(100, 'Barcode'),
  categoryId: z
    .string()
    .trim()
    .uuid('Invalid category ID format')
    .nullish()
    .or(z.literal(''))
    .transform((v) => (v ? v.trim() : null)),
  unit: UnitEnum.default('PCS'),
  purchaseCost: z.coerce.number().min(0, 'Purchase cost cannot be negative').refine(Number.isFinite, 'Invalid purchase cost').default(0),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative').refine(Number.isFinite, 'Invalid selling price'),
  mrp: z.coerce.number().min(0, 'MRP cannot be negative').refine(Number.isFinite, 'Invalid MRP').nullish(),
  openingStock: z.coerce.number().min(0, 'Opening stock cannot be negative').refine(Number.isFinite, 'Invalid opening stock').default(0),
  lowStockThreshold: z.coerce.number().min(0, 'Low-stock threshold cannot be negative').refine(Number.isFinite, 'Invalid threshold').default(5),
  expiryDate: z
    .union([z.string(), z.date()])
    .nullish()
    .or(z.literal(''))
    .transform((v) => {
      if (!v) return null;
      const d = new Date(v);
      return isNaN(d.getTime()) ? null : d;
    }),
  batchNumber: optionalString(50, 'Batch number'),
  productAttributes: z
    .record(
      z.string().max(50),
      z.union([z.string().max(250), z.number().finite(), z.boolean(), z.null()])
    )
    .optional(),
  variants: z.array(productVariantSchema).max(100).optional(),
  sizeChart: sizeChartSchema,
  description: optionalString(500, 'Description'),
  imageUrl: safeImageUrl(1000).nullish().or(z.literal('')).transform((v) => (v ? v : null)),
  images: z.array(safeImageUrl(1000)).max(10).optional(),
  tags: z.array(z.string().trim().max(50)).max(20).optional(),
  isMarketplaceListed: z.boolean().optional(),
});

export const updateProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name cannot be empty').max(150).optional(),
  sku: optionalString(50, 'SKU').optional(),
  barcode: optionalString(100, 'Barcode').optional(),
  categoryId: z
    .string()
    .trim()
    .uuid('Invalid category ID format')
    .nullish()
    .or(z.literal(''))
    .transform((v) => (v === undefined ? undefined : v ? v.trim() : null))
    .optional(),
  unit: UnitEnum.optional(),
  purchaseCost: z.coerce.number().min(0, 'Purchase cost cannot be negative').refine(Number.isFinite, 'Invalid purchase cost').optional(),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative').refine(Number.isFinite, 'Invalid selling price').optional(),
  mrp: z.coerce.number().min(0, 'MRP cannot be negative').refine(Number.isFinite, 'Invalid MRP').nullish(),
  lowStockThreshold: z.coerce.number().min(0, 'Low-stock threshold cannot be negative').refine(Number.isFinite, 'Invalid threshold').optional(),
  expiryDate: z
    .union([z.string(), z.date()])
    .nullish()
    .or(z.literal(''))
    .transform((v) => {
      if (!v) return null;
      const d = new Date(v);
      return isNaN(d.getTime()) ? null : d;
    })
    .optional(),
  batchNumber: optionalString(50, 'Batch number').optional(),
  productAttributes: z
    .record(
      z.string().max(50),
      z.union([z.string().max(250), z.number().finite(), z.boolean(), z.null()])
    )
    .optional(),
  variants: z.array(productVariantSchema).max(100).optional(),
  sizeChart: sizeChartSchema.optional(),
  description: optionalString(500, 'Description').optional(),
  imageUrl: safeImageUrl(1000).nullish().or(z.literal('')).transform((v) => (v === undefined ? undefined : v ? v : null)).optional(),
  images: z.array(safeImageUrl(1000)).max(10).optional(),
  tags: z.array(z.string().trim().max(50)).max(20).optional(),
  isMarketplaceListed: z.boolean().optional(),
  isActive: z.boolean().optional(),
});
