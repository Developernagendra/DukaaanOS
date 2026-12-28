import { z } from 'zod';

export const founderLoginSchema = z.object({
  identifier: z.string().min(3, 'Email or mobile number is required').trim(),
  password: z.string().min(1, 'Password is required'),
});

export const setupFounderSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100).trim(),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number is required').trim(),
  email: z.string().email('Valid email address is required').trim().toLowerCase(),
  password: z.string().min(8, 'Founder password must be at least 8 characters'),
  secretKey: z.string().min(8, 'Platform setup secret key is required').optional(),
});

export const updateShopStatusSchema = z.object({
  isSuspended: z.boolean(),
  reason: z.string().min(3, 'A clear reason of at least 3 characters is mandatory').max(500).trim(),
});

export const updateOwnerStatusSchema = z.object({
  isSuspended: z.boolean(),
  reason: z.string().min(3, 'A clear reason of at least 3 characters is mandatory').max(500).trim(),
});

export const createPlanSchema = z.object({
  code: z.string().min(2).max(30).trim().toUpperCase(),
  name: z.string().min(2).max(100).trim(),
  description: z.string().max(500).default(''),
  monthlyPrice: z.coerce.number().min(0, 'Monthly price cannot be negative'),
  annualPrice: z.coerce.number().min(0, 'Annual price cannot be negative'),
  currency: z.string().default('INR'),
  trialDays: z.coerce.number().min(0).max(365).default(14),
  maxStaff: z.coerce.number().min(1).max(500).default(3),
  maxProducts: z.coerce.number().min(1).max(1000000).default(500),
  features: z.array(z.string().trim()).max(50).default([]),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().default(0),
});

export const updatePlanSchema = createPlanSchema.partial();

export const updateSubscriptionSchema = z.object({
  status: z.enum(['TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED']),
  planCode: z.string().toUpperCase().optional(),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL', 'NONE']).optional(),
  expiresAt: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export const recordPlatformPaymentSchema = z.object({
  shopId: z.string().uuid('Valid shop ID is required'),
  planCode: z.string().min(2).trim().toUpperCase(),
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL', 'NONE']).optional(),
  paymentGateway: z.enum(['RAZORPAY', 'STRIPE', 'MANUAL_BANK', 'CASH']).default('MANUAL_BANK'),
  gatewayPaymentId: z.string().max(100).optional().nullable(),
  gatewayOrderId: z.string().max(100).optional().nullable(),
  periodStart: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  periodEnd: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  notes: z.string().max(500).optional().nullable(),
});

export const ticketReplySchema = z.object({
  text: z.string().min(1, 'Message text is required').max(3000).trim(),
  isInternalNote: z.boolean().default(false),
});

export const ticketStatusUpdateSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  assignedToUserId: z.string().uuid().optional().nullable(),
});

export const updatePlatformSettingsSchema = z.object({
  platformName: z.string().min(2).max(100).trim().optional(),
  supportEmail: z.string().email().optional(),
  supportPhone: z.string().min(5).max(30).optional(),
  paymentGatewayEnabled: z.boolean().optional(),
  smsProvider: z.enum(['msg91', 'twilio']).optional(),
  defaultTrialDays: z.coerce.number().min(0).max(365).optional(),
  defaultCommissionRate: z.coerce.number().min(0).max(50).optional(),
  platformFeeFixed: z.coerce.number().min(0).max(500).optional(),
  featuredShopFee: z.coerce.number().min(0).max(50000).optional(),
  featuredProductFee: z.coerce.number().min(0).max(50000).optional(),
  customerMembershipFee: z.coerce.number().min(0).max(50000).optional(),
  maintenanceMode: z.boolean().optional(),
});

export const verifyShopSchema = z.object({
  verificationStatus: z.enum(['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED']).optional(),
  isFeatured: z.boolean().optional(),
  commissionRateOverride: z.coerce.number().min(0).max(50).optional().nullable(),
  verificationNotes: z.string().max(500).optional().nullable(),
});

export const moderateProductSchema = z.object({
  moderationStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
  isFeatured: z.boolean().optional(),
});

export const adminUpdateOrderStatusSchema = z.object({
  status: z.enum([
    'NEW',
    'PENDING',
    'PAYMENT_PENDING',
    'PAYMENT_FAILED',
    'ACCEPTED',
    'PREPARING',
    'READY',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'CANCELLED',
    'REJECTED',
  ]).optional(),
  paymentStatus: z.enum(['PENDING', 'PAID', 'FAILED', 'REFUNDED']).optional(),
  note: z.string().max(400).optional(),
});

export const adminResolveRefundSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'PROCESSED']),
  resolutionNote: z.string().max(500).optional(),
});

export const adminCreateCouponSchema = z.object({
  code: z.string().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/),
  title: z.string().min(2).max(120),
  description: z.string().max(400).optional().nullable(),
  discountType: z.enum(['PERCENT', 'FLAT']),
  discountValue: z.coerce.number().positive(),
  minOrderAmount: z.coerce.number().min(0).default(0),
  maxDiscountAmount: z.coerce.number().positive().optional().nullable(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  shopId: z.string().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const adminUpdateCouponSchema = adminCreateCouponSchema.partial();

export const updateSmsProviderSchema = z.object({
  smsProvider: z.enum(['msg91', 'twilio']),
});

export const sendTestSmsSchema = z.object({
  phone: z
    .string()
    .trim()
    .transform((v) => {
      let cleaned = v.replace(/[\s\-()]/g, '');
      if (cleaned.startsWith('+91')) cleaned = cleaned.slice(3);
      else if (cleaned.startsWith('91') && cleaned.length === 12) cleaned = cleaned.slice(2);
      else if (cleaned.startsWith('0') && cleaned.length === 11) cleaned = cleaned.slice(1);
      return cleaned;
    })
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number')),
});
