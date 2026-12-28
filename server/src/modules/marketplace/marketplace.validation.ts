import { z } from 'zod';

export const upsertCartSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z.number().int().min(0).max(500),
  variantId: z.string().trim().max(80).optional().nullable(),
  size: z.string().trim().max(40).optional().nullable(),
  colour: z.string().trim().max(40).optional().nullable(),
});

export const toggleWishlistSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
});

export const savedAddressSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1).max(40),
  line1: z.string().trim().min(3).max(200),
  locality: z.string().trim().max(100).optional().nullable(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().max(80).optional().default(''),
  pincode: z.string().trim().min(4).max(12),
  phone: z.string().trim().min(8).max(20),
  isDefault: z.boolean().optional(),
});

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  savedAddresses: z.array(savedAddressSchema).max(10).optional(),
});

export const validateCouponSchema = z.object({
  code: z.string().trim().min(2).max(40),
  shopId: z.string().trim().optional().nullable(),
  subtotal: z.coerce.number().nonnegative().refine(Number.isFinite, 'Invalid subtotal'),
});

export const createMarketplaceOrderSchema = z.object({
  shopId: z.string().trim().min(1, 'Shop ID is required'),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(500),
        variantId: z.string().trim().max(80).optional().nullable(),
        size: z.string().trim().max(40).optional().nullable(),
        colour: z.string().trim().max(40).optional().nullable(),
      })
    )
    .min(1, 'At least one item is required'),
  fulfillmentType: z.enum(['DELIVERY', 'PICKUP']).default('DELIVERY'),
  paymentMethod: z.enum(['COD', 'RAZORPAY', 'UPI']).default('COD'),
  couponCode: z.string().trim().max(40).optional().nullable(),
  customerNotes: z.string().trim().max(500).optional().nullable(),
  deliveryAddress: z
    .object({
      name: z.string().trim().min(2).max(100),
      phone: z.string().trim().min(8).max(20),
      line1: z.string().trim().min(3).max(250),
      locality: z.string().trim().max(100).optional().nullable(),
      city: z.string().trim().min(2).max(80),
      state: z.string().trim().max(80).optional(),
      pincode: z.string().trim().min(4).max(12),
    })
    .optional()
    .nullable(),
  idempotencyKey: z.string().trim().max(120).optional().nullable(),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const refundRequestSchema = z.object({
  reason: z.string().trim().min(5, 'Please provide a brief reason for your refund request').max(600),
  amount: z.coerce.number().positive().refine(Number.isFinite, 'Invalid refund amount').optional(),
});

export const createReviewSchema = z.object({
  shopId: z.string().trim().min(1),
  productId: z.string().trim().optional().nullable(),
  orderId: z.string().trim().optional().nullable(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().nullable(),
  comment: z.string().trim().max(1000).optional().nullable(),
});

export const createRazorpayOrderSchema = z.object({
  orderId: z.string().trim().min(1),
});

export const verifyRazorpaySchema = z.object({
  orderId: z.string().trim().min(1),
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
});

export const createSupportInquirySchema = z.object({
  contactName: z.string().trim().min(2).max(100),
  contactPhone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .nullable()
    .transform((v) => (v ? v.replace(/[^0-9+]/g, '') : null)),
  contactEmail: z.string().trim().toLowerCase().email().max(150),
  subject: z.string().trim().min(3).max(200),
  category: z
    .enum([
      'BILLING',
      'TECHNICAL',
      'FEATURE_REQUEST',
      'HARDWARE',
      'ORDER',
      'MARKETPLACE',
      'ACCOUNT',
      'INVENTORY',
      'SUBSCRIPTION',
      'OTHER',
    ])
    .default('OTHER'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  message: z.string().trim().min(10).max(2000),
  shopId: z.string().optional().nullable(),
  attachmentUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .refine(
      (val) =>
        !val ||
        val.startsWith('https://') ||
        val.startsWith('http://') ||
        val.startsWith('/uploads/') ||
        val.startsWith('/api/v1/media/files/'),
      'Attachment URL must be a valid HTTP(S) or upload path'
    ),
  attachmentName: z.string().trim().max(150).optional().nullable(),
});

export const userTicketReplySchema = z.object({
  text: z.string().trim().min(2, 'Reply must be at least 2 characters').max(2000),
});
