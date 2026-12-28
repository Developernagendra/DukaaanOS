import bcrypt from 'bcryptjs';
import { uuidv4, toNumber, toDecimal128 } from '../../config/database.js';
import { OFFICIAL_SUPPORT_CONFIG } from '../../config/support.js';
import { dispatchNotification } from '../notifications/notifications.service.js';
import { emitFeaturedShopsUpdated, emitOrderUpdated, emitShopVerificationUpdated } from '../../services/realtime.js';
import { invalidateMarketplaceCache } from '../marketplace/marketplace.service.js';
import { normalizePhone } from '../auth/auth.validation.js';
import {
  UserModel,
  ShopModel,
  ShopMemberModel,
  ProductModel,
  CustomerModel,
  SaleModel,
  AuditLogModel,
  SubscriptionPlanModel,
  SubscriptionModel,
  PlatformPaymentModel,
  SupportTicketModel,
  PlatformSettingsModel,
  CouponModel,
  MarketplaceOrderModel,
  RefundRequestModel,
  SmsDeliveryLogModel,
  OtpChallengeModel,
  ISubscriptionPlan,
  TicketPriority,
  TicketStatus,
  PlatformGateway,
  BillingCycle,
  SubscriptionStatus,
} from '../../models/index.js';
import { generateToken } from '../../utils/jwt.js';
import {
  getSmsGatewayDiagnostics,
  maskPhoneNumber,
  sendSmsViaConfiguredProvider,
} from '../sms/sms.service.js';

export const DEFAULT_PLANS: Array<Partial<ISubscriptionPlan>> = [
  {
    code: 'FREE_TRIAL',
    name: '14-Day Free Trial',
    description: 'Full feature trial for new retail shops and Kirana stores.',
    monthlyPrice: 0,
    annualPrice: 0,
    currency: 'INR',
    trialDays: 14,
    maxStaff: 2,
    maxProducts: 100,
    features: ['Fast POS Billing', 'Product & Inventory Management', 'Basic Udhaar Khata', 'Standard Receipts'],
    isActive: true,
    displayOrder: 1,
  },
  {
    code: 'STARTER',
    name: 'Kirana Starter',
    description: 'Perfect for small single-counter neighborhood shops.',
    monthlyPrice: 399,
    annualPrice: 3999,
    currency: 'INR',
    trialDays: 0,
    maxStaff: 3,
    maxProducts: 1000,
    features: ['Unlimited POS Billing', 'Full Inventory Management', 'Udhaar Ledger & Reminders', 'Daily Sales Reports', 'Standard Support'],
    isActive: true,
    displayOrder: 2,
  },
  {
    code: 'PRO',
    name: 'Vyapaar Pro',
    description: 'For growing retail stores with multiple staff and extensive inventory.',
    monthlyPrice: 899,
    annualPrice: 8999,
    currency: 'INR',
    trialDays: 0,
    maxStaff: 10,
    maxProducts: 10000,
    features: ['Multi-staff RBAC Permissions', 'Thermal Barcode Printing', 'Supplier Purchases & Payables', 'Expense Categorization', 'CSV Exports & Analytics', 'Priority Support'],
    isActive: true,
    displayOrder: 3,
  },
  {
    code: 'ENTERPRISE',
    name: 'Supermarket Enterprise',
    description: 'For departmental stores, chains, and wholesale supermarkets.',
    monthlyPrice: 1999,
    annualPrice: 19999,
    currency: 'INR',
    trialDays: 0,
    maxStaff: 50,
    maxProducts: 50000,
    features: ['Unlimited Staff Accounts', 'High-volume Checkout Queue', 'Automated Daily Data Backups', 'Multi-terminal Barcode Sync', 'Dedicated Account Manager', '24/7 Phone Support'],
    isActive: true,
    displayOrder: 4,
  },
];

/**
 * Seed default plans and platform settings if not present
 */
export async function ensureDefaultPlansAndSettings() {
  const planCount = await SubscriptionPlanModel.countDocuments();
  if (planCount === 0) {
    for (const plan of DEFAULT_PLANS) {
      await SubscriptionPlanModel.create({
        _id: uuidv4(),
        ...plan,
        monthlyPrice: toDecimal128(plan.monthlyPrice || 0),
        annualPrice: toDecimal128(plan.annualPrice || 0),
      });
    }
  }

  const settings = await PlatformSettingsModel.findById('PLATFORM_SETTINGS_GLOBAL');
  if (!settings) {
    await PlatformSettingsModel.create({
      _id: 'PLATFORM_SETTINGS_GLOBAL',
      platformName: 'DukaanOS',
      supportEmail: OFFICIAL_SUPPORT_CONFIG.email,
      supportPhone: OFFICIAL_SUPPORT_CONFIG.phoneDisplay,
      paymentGatewayEnabled: false,
      defaultTrialDays: 14,
      maintenanceMode: false,
    });
  }
}

/**
 * Ensures a SuperAdmin founder exists from environment variables if missing.
 * Never overwrites an existing admin account's password.
 */
export async function ensureFounderFromEnv() {
  const phone = normalizePhone(process.env.FOUNDER_PHONE || '');
  const email = (process.env.FOUNDER_EMAIL || '').trim().toLowerCase();
  const name = (process.env.FOUNDER_NAME || 'Platform Founder').trim();
  const password = process.env.FOUNDER_PASSWORD || '';

  if (!phone || !email || !password) return;

  const existing = await UserModel.findOne({
    $or: [{ phone }, { email }],
  });

  if (existing) {
    if (!existing.isSuperAdmin) {
      existing.isSuperAdmin = true;
      await existing.save();
    }
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await UserModel.create({
    _id: uuidv4(),
    name,
    phone,
    email,
    passwordHash,
    accountType: 'MERCHANT',
    isSuperAdmin: true,
    tokenVersion: 0,
  });
  await ensureDefaultPlansAndSettings();
  console.log(`🛡️  Bootstrap SuperAdmin ensured for ${email}`);
}

/**
 * 1. FOUNDER AUTHENTICATION
 */
export async function loginFounder(input: { identifier: string; password: string }) {
  const idRaw = input.identifier.trim();
  const idLower = idRaw.toLowerCase();
  const idPhone = normalizePhone(idRaw);

  const orClauses: Array<Record<string, string>> = [{ phone: idRaw }, { email: idLower }];
  if (idPhone && idPhone !== idRaw) {
    orClauses.push({ phone: idPhone });
  }

  const user = await UserModel.findOne({ $or: orClauses });

  if (!user || !user.passwordHash) {
    throw new Error('Invalid administrator credentials.');
  }

  const isValidPassword = await bcrypt.compare(input.password, user.passwordHash);
  if (!isValidPassword) {
    throw new Error('Invalid administrator credentials.');
  }

  if (!user.isSuperAdmin) {
    throw new Error('Access denied: You do not have Founder Super Admin credentials for this platform.');
  }

  const token = generateToken({
    userId: user.id,
    isSuperAdmin: true,
    tokenVersion: user.tokenVersion || 0,
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      isSuperAdmin: true,
      createdAt: user.createdAt,
    },
    token,
  };
}

/**
 * 2. INITIAL FOUNDER ACCOUNT SETUP (Zero-Trust Provisioning)
 */
export async function setupInitialFounder(input: {
  name: string;
  phone: string;
  email: string;
  password: string;
  secretKey?: string;
}) {
  const existingSuperAdminCount = await UserModel.countDocuments({ isSuperAdmin: true });
  if (existingSuperAdminCount > 0) {
    throw new Error(
      'An active Founder Super Admin already exists. For security, additional administrators must be created from inside the Founder Portal.'
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const userId = uuidv4();

  const user = await UserModel.create({
    _id: userId,
    name: input.name.trim(),
    phone: input.phone.trim(),
    email: input.email.trim().toLowerCase(),
    passwordHash,
    isSuperAdmin: true,
    tokenVersion: 0,
  });

  await ensureDefaultPlansAndSettings();

  const token = generateToken({
    userId: user.id,
    isSuperAdmin: true,
    tokenVersion: 0,
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: 'PLATFORM_SYSTEM',
    userId: user.id,
    action: 'INITIAL_FOUNDER_PROVISIONED',
    entity: 'User',
    entityId: user.id,
    details: { name: user.name, email: user.email },
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      isSuperAdmin: true,
      createdAt: user.createdAt,
    },
    token,
    message: 'Founder Super Admin account provisioned successfully.',
  };
}

/**
 * 2b. CURRENT FOUNDER IDENTITY & SESSION RESTORATION
 */
export async function getCurrentFounder(userId: string) {
  const user = await UserModel.findById(userId).lean();
  if (!user) {
    throw new Error('Founder user account not found.');
  }

  if (!user.isSuperAdmin) {
    throw new Error('Access denied: You do not have Founder Super Admin credentials for this platform.');
  }

  return {
    id: user._id,
    name: user.name,
    email: user.email || null,
    phone: user.phone || null,
    isSuperAdmin: true,
    createdAt: user.createdAt,
  };
}

/**
 * 3. DASHBOARD METRICS & OVERVIEW (14 Verified Platform KPIs)
 */
export async function getDashboardOverview() {
  await ensureDefaultPlansAndSettings();

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [
    totalShops,
    suspendedShops,
    ownerUserIds,
    newShopsToday,
    newShopsYesterday,
    newShopsThisMonth,
    newShopsLastMonth,
    totalUsers,
    totalProducts,
    totalSalesCount,
    allSubscriptions,
    allPlans,
    paymentsAgg,
    previousMonthPaymentsAgg,
    openTicketsCount,
    recentAuditCount,
    recentShops,
    recentAuditLogs,
    recentTicketsRaw,
    shopsWithSales,
    shopsWithProducts,
    nonSuspendedShops,
  ] = await Promise.all([
    ShopModel.countDocuments(),
    ShopModel.countDocuments({ isSuspended: true }),
    ShopMemberModel.distinct('userId', { role: 'OWNER' }),
    ShopModel.countDocuments({ createdAt: { $gte: startOfToday } }),
    ShopModel.countDocuments({ createdAt: { $gte: startOfYesterday, $lt: startOfToday } }),
    ShopModel.countDocuments({ createdAt: { $gte: startOfMonth } }),
    ShopModel.countDocuments({ createdAt: { $gte: startOfLastMonth, $lt: startOfMonth } }),
    UserModel.countDocuments(),
    ProductModel.countDocuments({ isActive: true }),
    SaleModel.countDocuments({ status: 'COMPLETED' }),
    SubscriptionModel.find().lean(),
    SubscriptionPlanModel.find().lean(),
    PlatformPaymentModel.aggregate([
      {
        $group: {
          _id: '$status',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    PlatformPaymentModel.aggregate([
      {
        $match: {
          status: 'SUCCESS',
          createdAt: { $gte: startOfLastMonth, $lt: startOfMonth },
        },
      },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
        },
      },
    ]),
    SupportTicketModel.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER'] } }),
    AuditLogModel.countDocuments(),
    ShopModel.find().sort({ createdAt: -1 }).limit(10).lean(),
    AuditLogModel.find().sort({ createdAt: -1 }).limit(10).lean(),
    SupportTicketModel.find().sort({ createdAt: -1 }).limit(10).lean(),
    SaleModel.distinct('shopId'),
    ProductModel.distinct('shopId'),
    ShopModel.find({ isSuspended: false }).select('_id createdAt').lean(),
  ]);

  const totalOwners = ownerUserIds.length;

  // Active vs Inactive shops calculation:
  // Active shops: Non-suspended shops that have recorded transactions, products, or are freshly onboarded (last 14 days)
  const activeShopIdSet = new Set([...shopsWithSales, ...shopsWithProducts]);
  const sevenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  let activeShops = 0;
  let inactiveShops = 0;

  for (const s of nonSuspendedShops) {
    if (activeShopIdSet.has(s._id) || (s.createdAt && new Date(s.createdAt) >= sevenDaysAgo)) {
      activeShops += 1;
    } else {
      inactiveShops += 1;
    }
  }

  // Plan pricing lookup
  const planMap = new Map(allPlans.map((p) => [p.code, p]));

  // Calculate Subscriptions metrics
  let trialShops = 0;
  let payingShops = 0;
  let expiredSubscriptions = 0;
  let monthlyRecurringRevenue = 0;

  for (const sub of allSubscriptions) {
    if (sub.status === 'TRIAL') {
      trialShops += 1;
    } else if (sub.status === 'ACTIVE' && sub.planCode !== 'FREE_TRIAL') {
      payingShops += 1;
      const plan = planMap.get(sub.planCode);
      if (plan) {
        if (sub.billingCycle === 'ANNUAL') {
          monthlyRecurringRevenue += toNumber(plan.annualPrice) / 12;
        } else {
          monthlyRecurringRevenue += toNumber(plan.monthlyPrice);
        }
      }
    } else if (sub.status === 'EXPIRED' || sub.status === 'CANCELLED' || sub.status === 'PAST_DUE') {
      expiredSubscriptions += 1;
    }
  }

  monthlyRecurringRevenue = Math.round(monthlyRecurringRevenue * 100) / 100;
  const annualRecurringRevenue = Math.round(monthlyRecurringRevenue * 12 * 100) / 100;

  // Payments breakdown
  const paymentStats = {
    grossCollected: 0,
    failedAmount: 0,
    refundedAmount: 0,
    successCount: 0,
    failedCount: 0,
  };

  for (const p of paymentsAgg) {
    const amt = toNumber(p.totalAmount);
    if (p._id === 'SUCCESS') {
      paymentStats.grossCollected += amt;
      paymentStats.successCount += p.count;
    } else if (p._id === 'FAILED') {
      paymentStats.failedAmount += amt;
      paymentStats.failedCount += p.count;
    } else if (p._id === 'REFUNDED') {
      paymentStats.refundedAmount += amt;
    }
  }

  paymentStats.grossCollected = Math.round(paymentStats.grossCollected * 100) / 100;
  const netRevenue = Math.round((paymentStats.grossCollected - paymentStats.refundedAmount) * 100) / 100;

  // Plan distribution
  const planDistMap = new Map<string, number>();
  for (const sub of allSubscriptions) {
    planDistMap.set(sub.planCode, (planDistMap.get(sub.planCode) || 0) + 1);
  }

  const planDistribution = Array.from(planDistMap.entries()).map(([code, count]) => {
    const plan = planMap.get(code);
    return {
      code,
      name: plan?.name || code,
      count,
      percentage: totalShops > 0 ? Math.round((count / totalShops) * 100) : 0,
    };
  });

  const subscriptionDistribution = Array.from(planDistMap.entries()).map(([code, count]) => {
    const plan = planMap.get(code);
    return {
      _id: plan?.name || code,
      count,
    };
  });

  const subMap = new Map((allSubscriptions as any[]).map((s) => [s.shopId, s]));

  const recentShopsFormatted = recentShops.map((s) => {
    const sub = subMap.get(s._id);
    const plan = sub ? planMap.get(sub.planCode) : null;
    return {
      id: s._id,
      name: s.name,
      phone: s.phone,
      email: s.email,
      isSuspended: s.isSuspended,
      createdAt: s.createdAt,
      subscription: sub
        ? {
          status: sub.status,
          planId: { name: plan?.name || sub.planCode },
          expiresAt: sub.expiresAt,
        }
        : {
          status: 'TRIAL',
          planId: { name: 'Free Trial' },
        },
    };
  });

  // Recent Tickets Formatting
  const recentTicketShopIds = recentTicketsRaw.map((t) => t.shopId).filter((id): id is string => Boolean(id));
  const ticketShops = await ShopModel.find({ _id: { $in: recentTicketShopIds } }).select('_id name').lean();
  const ticketShopMap = new Map((ticketShops as any[]).map((s) => [s._id, s]));

  const recentTickets = recentTicketsRaw.map((t) => ({
    id: t._id,
    ticketNumber: t.ticketNumber,
    subject: t.subject,
    priority: t.priority,
    status: t.status,
    createdAt: t.createdAt,
    shopId: t.shopId ? ticketShopMap.get(t.shopId) : undefined,
  }));

  // Recent Audit Logs Formatting
  const recentUserIds = recentAuditLogs.map((l) => l.userId).filter((id): id is string => Boolean(id));
  const recentUsers = await UserModel.find({ _id: { $in: recentUserIds } }).select('_id name phone').lean();
  const recentUserMap = new Map((recentUsers as any[]).map((u) => [u._id, u]));

  const recentAuditLogsFormatted = recentAuditLogs.map((l) => ({
    id: l._id,
    action: l.action,
    entity: l.entity,
    shopId: l.shopId,
    createdAt: l.createdAt,
    details: l.details,
    userId: l.userId ? recentUserMap.get(l.userId) : undefined,
  }));

  // Historical Comparisons (Only when valid historical records exist)
  const prevMonthRevenue = previousMonthPaymentsAgg[0]?.totalAmount ? toNumber(previousMonthPaymentsAgg[0].totalAmount) : null;

  // The 14 Required SaaS KPI Cards with Exact Database Figures and Strict Definitions
  const kpiCards = [
    {
      id: 'total_shop_owners',
      title: 'Total Registered Shop Owners',
      value: totalOwners,
      formattedValue: String(totalOwners),
      definition: 'Unique human user accounts registered with the owner role across all shops.',
      filterPath: '/founder/owners',
      category: 'tenancy',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'total_shops',
      title: 'Total Registered Shops',
      value: totalShops,
      formattedValue: String(totalShops),
      definition: 'All retail shop tenants provisioned across the platform database.',
      filterPath: '/founder/shops',
      category: 'tenancy',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'active_shops',
      title: 'Active Shops',
      value: activeShops,
      formattedValue: String(activeShops),
      definition: 'Non-suspended shops with verified business activity (products, sales, or active subscription).',
      filterPath: '/founder/shops?status=active',
      category: 'tenancy',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'inactive_shops',
      title: 'Inactive Shops',
      value: inactiveShops,
      formattedValue: String(inactiveShops),
      definition: 'Registered non-suspended shops with no active products, transactions, or subscriptions.',
      filterPath: '/founder/shops?status=inactive',
      category: 'tenancy',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'new_shops_today',
      title: 'New Shops Today',
      value: newShopsToday,
      formattedValue: String(newShopsToday),
      definition: 'Shops registered since 00:00:00 local server time today.',
      filterPath: '/founder/shops?filter=today',
      category: 'growth',
      previousPeriodValue: newShopsYesterday > 0 ? newShopsYesterday : null,
      change: newShopsYesterday > 0 ? newShopsToday - newShopsYesterday : null,
    },
    {
      id: 'new_shops_this_month',
      title: 'New Shops This Month',
      value: newShopsThisMonth,
      formattedValue: String(newShopsThisMonth),
      definition: 'Shops registered since the first day of the current calendar month.',
      filterPath: '/founder/shops?filter=this_month',
      category: 'growth',
      previousPeriodValue: newShopsLastMonth > 0 ? newShopsLastMonth : null,
      change: newShopsLastMonth > 0 ? newShopsThisMonth - newShopsLastMonth : null,
    },
    {
      id: 'trial_shops',
      title: 'Trial Shops',
      value: trialShops,
      formattedValue: String(trialShops),
      definition: 'Shops currently evaluating DukaanOS on an active free trial subscription.',
      filterPath: '/founder/subscriptions?status=TRIAL',
      category: 'subscriptions',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'paying_shops',
      title: 'Paying Shops',
      value: payingShops,
      formattedValue: String(payingShops),
      definition: 'Shops actively subscribed to a paid commercial subscription tier.',
      filterPath: '/founder/subscriptions?status=ACTIVE',
      category: 'subscriptions',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'expired_subscriptions',
      title: 'Expired Subscriptions',
      value: expiredSubscriptions,
      formattedValue: String(expiredSubscriptions),
      definition: 'Subscriptions that have lapsed past due, expired, or been cancelled.',
      filterPath: '/founder/subscriptions?status=EXPIRED',
      category: 'subscriptions',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'suspended_shops',
      title: 'Suspended Shops',
      value: suspendedShops,
      formattedValue: String(suspendedShops),
      definition: 'Tenant shops whose access has been locked or suspended by platform administration.',
      filterPath: '/founder/shops?status=suspended',
      category: 'tenancy',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'mrr',
      title: 'Monthly Recurring Revenue (MRR)',
      value: monthlyRecurringRevenue,
      formattedValue: `₹${monthlyRecurringRevenue.toLocaleString('en-IN')}`,
      definition: 'Normalized monthly subscription run-rate from active paid plans (annual plans divided by 12).',
      filterPath: '/founder/revenue',
      category: 'revenue',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'total_payments_received',
      title: 'Total Payments Received',
      value: paymentStats.grossCollected,
      formattedValue: `₹${paymentStats.grossCollected.toLocaleString('en-IN')}`,
      definition: 'Cumulative gross cash collected from successful platform subscription invoices.',
      filterPath: '/founder/revenue?tab=payments&status=SUCCESS',
      category: 'revenue',
      previousPeriodValue: prevMonthRevenue,
      change: prevMonthRevenue !== null ? paymentStats.grossCollected - prevMonthRevenue : null,
    },
    {
      id: 'failed_payments',
      title: 'Failed Payments',
      value: paymentStats.failedCount,
      formattedValue: String(paymentStats.failedCount),
      definition: 'Subscription payment attempts that failed, declined, or timed out.',
      filterPath: '/founder/revenue?tab=payments&status=FAILED',
      category: 'revenue',
      previousPeriodValue: null,
      change: null,
    },
    {
      id: 'pending_support_tickets',
      title: 'Pending Support Tickets',
      value: openTicketsCount,
      formattedValue: String(openTicketsCount),
      definition: 'Customer support tickets currently Open, In Progress, or Waiting on Customer response.',
      filterPath: '/founder/support?status=pending',
      category: 'support',
      previousPeriodValue: null,
      change: null,
    },
  ];

  const metrics = {
    totalOwners,
    totalShops,
    activeShops,
    inactiveShops,
    newShopsToday,
    newShopsThisMonth,
    trialShops,
    payingShops,
    activePayingShops: payingShops,
    expiredSubscriptions,
    suspendedShops,
    mrr: monthlyRecurringRevenue,
    arrEstimate: annualRecurringRevenue,
    grossCollections: paymentStats.grossCollected,
    totalPaymentsReceived: paymentStats.grossCollected,
    netCollections: netRevenue,
    failedPaymentsCount: paymentStats.failedCount,
    failedPayments: paymentStats.failedCount,
    openTicketsCount,
    pendingTickets: openTicketsCount,
    recentAuditCount,
  };

  return {
    metrics,
    kpiCards,
    platformStats: {
      totalRegisteredShopOwners: totalOwners,
      totalRegisteredShops: totalShops,
      activeShops,
      inactiveShops,
      suspendedShops,
      newShopsToday,
      newShopsThisMonth,
      trialShops,
      activePayingShops: payingShops,
      expiredOrCancelled: expiredSubscriptions,
      totalUsers,
      totalActiveProducts: totalProducts,
      totalCompletedSales: totalSalesCount,
    },
    financialMetrics: {
      monthlyRecurringRevenue,
      annualRecurringRevenue,
      grossCollected: paymentStats.grossCollected,
      refundedAmount: paymentStats.refundedAmount,
      netRevenue,
      failedPaymentAttempts: paymentStats.failedCount,
      failedPaymentAmount: paymentStats.failedAmount,
      paymentSuccessRate:
        paymentStats.successCount + paymentStats.failedCount > 0
          ? Math.round(
            (paymentStats.successCount / (paymentStats.successCount + paymentStats.failedCount)) * 100
          )
          : 100,
    },
    supportAndSecurity: {
      openSupportTickets: openTicketsCount,
      totalAuditEvents: recentAuditCount,
    },
    planDistribution,
    subscriptionDistribution,
    recentShops: recentShopsFormatted,
    recentTickets,
    recentAuditLogs: recentAuditLogsFormatted,
  };
}

/**
 * 4. SHOPS MANAGEMENT (List, Search, Detail, Suspend/Reactivate)
 */
export async function listShops(query: {
  page?: number;
  limit?: number;
  search?: string;
  id?: string;
  filter?: 'today' | 'this_month';
  status?: 'all' | 'active' | 'inactive' | 'suspended' | 'trial' | 'paying';
}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter: any = {};

  if (query.id && query.id.trim()) {
    filter._id = query.id.trim();
  }

  if (query.filter === 'today') {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    filter.createdAt = { $gte: startOfToday };
  } else if (query.filter === 'this_month') {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    filter.createdAt = { $gte: startOfMonth };
  }

  if (query.status === 'active') {
    filter.isSuspended = false;
  } else if (query.status === 'suspended') {
    filter.isSuspended = true;
  } else if (query.status === 'inactive') {
    const [shopsWithSales, shopsWithProducts] = await Promise.all([
      SaleModel.distinct('shopId'),
      ProductModel.distinct('shopId'),
    ]);
    const activeIds = Array.from(new Set([...shopsWithSales, ...shopsWithProducts]));
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    filter.isSuspended = false;
    filter._id = { $nin: activeIds };
    filter.createdAt = { $lt: fourteenDaysAgo };
  } else if (query.status === 'trial') {
    const trialShopIds = await SubscriptionModel.distinct('shopId', { status: 'TRIAL' });
    filter._id = { $in: trialShopIds };
  } else if (query.status === 'paying') {
    const payingShopIds = await SubscriptionModel.distinct('shopId', {
      status: 'ACTIVE',
      planCode: { $ne: 'FREE_TRIAL' },
    });
    filter._id = { $in: payingShopIds };
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(s, 'i');
    filter.$or = [
      { name: { $regex: regex } },
      { phone: { $regex: regex } },
      { email: { $regex: regex } },
      { gstNumber: { $regex: regex } },
      { _id: s },
    ];
  }

  const [shops, total] = await Promise.all([
    ShopModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ShopModel.countDocuments(filter),
  ]);

  const shopIds = shops.map((s) => s._id);

  // Fetch owners, member counts, product counts, sales metrics, plans, and active subscriptions
  const [owners, memberCounts, productCounts, salesStats, subscriptions, plans] = await Promise.all([
    ShopMemberModel.find({ shopId: { $in: shopIds }, role: 'OWNER' }).lean(),
    ShopMemberModel.aggregate([
      { $match: { shopId: { $in: shopIds } } },
      { $group: { _id: '$shopId', count: { $sum: 1 } } },
    ]),
    ProductModel.aggregate([
      { $match: { shopId: { $in: shopIds }, isActive: true } },
      { $group: { _id: '$shopId', count: { $sum: 1 } } },
    ]),
    SaleModel.aggregate([
      { $match: { shopId: { $in: shopIds }, status: 'COMPLETED' } },
      { $group: { _id: '$shopId', count: { $sum: 1 }, grossRevenue: { $sum: '$totalAmount' } } },
    ]),
    SubscriptionModel.find({ shopId: { $in: shopIds } }).lean(),
    SubscriptionPlanModel.find().lean(),
  ]);

  const userIds = owners.map((o) => o.userId);
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('_id name phone email')
    .lean();
  const userMap = new Map((users as any[]).map((u) => [u._id, u]));
  const ownerMap = new Map(owners.map((o) => [o.shopId, userMap.get(o.userId) || null]));

  const memberCountMap = new Map(memberCounts.map((m) => [m._id, m.count]));
  const productCountMap = new Map(productCounts.map((p) => [p._id, p.count]));
  const salesStatsMap = new Map(
    salesStats.map((s) => [s._id, { count: s.count, grossRevenue: toNumber(s.grossRevenue) }])
  );
  const subMap = new Map(subscriptions.map((s) => [s.shopId, s]));
  const planMap = new Map(plans.map((p) => [p.code, p]));

  const items = shops.map((s) => {
    const sub = subMap.get(s._id);
    const plan = sub ? planMap.get(sub.planCode) : null;
    const shopSales = salesStatsMap.get(s._id) || { count: 0, grossRevenue: 0 };

    return {
      id: s._id,
      slug: s.slug || s._id,
      name: s.name,
      legalName: s.legalName,
      category: s.category || 'General Store',
      phone: s.phone,
      email: s.email,
      address: s.address,
      city: s.city || null,
      state: s.state || null,
      pincode: s.pincode || null,
      logoUrl: s.logoUrl || null,
      bannerUrl: s.bannerUrl || null,
      gstNumber: s.gstNumber,
      isVerified: Boolean(s.isVerified),
      verificationStatus: s.verificationStatus || 'UNVERIFIED',
      verifiedAt: s.verifiedAt || null,
      verifiedBy: s.verifiedBy || null,
      verificationNotes: s.verificationNotes || null,
      isFeatured: Boolean(s.isFeatured),
      featuredAt: s.featuredAt || null,
      featuredOrder: Number(s.featuredOrder || 0),
      isOpen: s.isOpen !== false,
      isSuspended: Boolean(s.isSuspended),
      suspensionReason: s.suspensionReason,
      suspendedAt: s.suspendedAt,
      createdAt: s.createdAt,
      owner: ownerMap.get(s._id) || null,
      totalMembers: memberCountMap.get(s._id) || 1,
      totalProducts: productCountMap.get(s._id) || 0,
      stats: {
        totalProducts: productCountMap.get(s._id) || 0,
        totalSales: shopSales.count,
        grossSalesRevenue: Math.round(shopSales.grossRevenue * 100) / 100,
        totalStaff: memberCountMap.get(s._id) || 1,
      },
      subscription: sub
        ? {
            ...sub,
            planName: plan?.name || sub.planCode,
          }
        : {
            planCode: 'FREE_TRIAL',
            planName: '14-Day Free Trial',
            status: 'TRIAL',
            billingCycle: 'NONE',
            startsAt: s.createdAt,
            expiresAt: null,
          },
    };
  });

  return {
    items,
    shops: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getShopDetail(shopId: string) {
  const shop = await ShopModel.findById(shopId).lean();
  if (!shop) {
    throw new Error('Shop not found.');
  }

  const [members, subscription, productCount, salesCount, salesRevenue, customerCount, payments, auditLogs, tickets] = await Promise.all([
    ShopMemberModel.find({ shopId }).lean(),
    SubscriptionModel.findOne({ shopId }).lean(),
    ProductModel.countDocuments({ shopId, isActive: true }),
    SaleModel.countDocuments({ shopId, status: 'COMPLETED' }),
    SaleModel.aggregate([
      { $match: { shopId, status: 'COMPLETED' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]),
    CustomerModel.countDocuments({ shopId }),
    PlatformPaymentModel.find({ shopId }).sort({ createdAt: -1 }).lean(),
    AuditLogModel.find({ shopId }).sort({ createdAt: -1 }).limit(20).lean(),
    SupportTicketModel.find({ shopId }).sort({ createdAt: -1 }).limit(10).lean(),
  ]);

  const userIds = members.map((m) => m.userId);
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('_id name phone email createdAt')
    .lean();
  const userMap = new Map((users as any[]).map((u) => [u._id, u]));

  return {
    ...shop,
    id: shop._id,
    members: members.map((m) => ({
      id: m._id,
      role: m.role,
      status: m.status,
      user: userMap.get(m.userId) || null,
      joinedAt: m.joinedAt,
    })),
    subscription: subscription || {
      planCode: 'FREE_TRIAL',
      status: 'TRIAL',
      startsAt: shop.createdAt,
    },
    stats: {
      totalProducts: productCount,
      completedSales: salesCount,
      lifetimeGrossSales: salesRevenue[0] ? toNumber(salesRevenue[0].total) : 0,
      totalCustomers: customerCount,
    },
    payments: payments.map((p) => ({
      id: p._id,
      invoiceNumber: p.invoiceNumber,
      planCode: p.planCode,
      amount: toNumber(p.amount),
      status: p.status,
      paymentGateway: p.paymentGateway,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
    tickets: tickets.map((t) => ({
      id: t._id,
      ticketNumber: t.ticketNumber,
      subject: t.subject,
      priority: t.priority,
      status: t.status,
      createdAt: t.createdAt,
    })),
    auditLogs: auditLogs.map((a) => ({
      id: a._id,
      action: a.action,
      entity: a.entity,
      userId: a.userId,
      createdAt: a.createdAt,
      details: a.details,
    })),
  };
}

export async function updateShopStatus(
  shopId: string,
  founderUserId: string,
  input: { isSuspended: boolean; reason: string }
) {
  const shop = await ShopModel.findById(shopId);
  if (!shop) {
    throw new Error('Shop not found.');
  }

  const previousStatus = shop.isSuspended;
  shop.isSuspended = input.isSuspended;
  shop.suspensionReason = input.isSuspended ? input.reason : null;
  shop.suspendedAt = input.isSuspended ? new Date() : null;
  shop.suspendedByUserId = input.isSuspended ? founderUserId : null;
  await shop.save();

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: shop.id,
    userId: founderUserId,
    action: input.isSuspended ? 'SHOP_SUSPENDED_BY_FOUNDER' : 'SHOP_REINSTATED_BY_FOUNDER',
    entity: 'Shop',
    entityId: shop.id,
    details: {
      previousStatus,
      newStatus: input.isSuspended ? 'SUSPENDED' : 'ACTIVE',
      reason: input.reason,
    },
  });

  return {
    id: shop.id,
    name: shop.name,
    isSuspended: shop.isSuspended,
    suspensionReason: shop.suspensionReason,
    suspendedAt: shop.suspendedAt,
    message: input.isSuspended
      ? `Shop "${shop.name}" has been suspended successfully.`
      : `Shop "${shop.name}" has been reinstated and activated.`,
  };
}

/**
 * 5. SUBSCRIPTION PLANS CRUD
 */
export async function listPlans() {
  await ensureDefaultPlansAndSettings();
  const plans = await SubscriptionPlanModel.find().sort({ displayOrder: 1 }).lean();
  return plans.map((p) => ({
    ...p,
    id: p._id,
    monthlyPrice: toNumber(p.monthlyPrice),
    annualPrice: toNumber(p.annualPrice),
  }));
}

export async function createPlan(founderUserId: string, input: any) {
  const existing = await SubscriptionPlanModel.findOne({ code: input.code.toUpperCase() });
  if (existing) {
    throw new Error(`A subscription plan with code "${input.code}" already exists.`);
  }

  const planId = uuidv4();
  const [newPlan] = await SubscriptionPlanModel.create([
    {
      _id: planId,
      code: input.code.toUpperCase(),
      name: input.name,
      description: input.description || '',
      monthlyPrice: toDecimal128(input.monthlyPrice),
      annualPrice: toDecimal128(input.annualPrice),
      currency: input.currency || 'INR',
      trialDays: input.trialDays ?? 14,
      maxStaff: input.maxStaff ?? 3,
      maxProducts: input.maxProducts ?? 500,
      features: input.features || [],
      isActive: input.isActive ?? true,
      displayOrder: input.displayOrder ?? 0,
    },
  ]);

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: 'PLATFORM_SYSTEM',
    userId: founderUserId,
    action: 'SUBSCRIPTION_PLAN_CREATED',
    entity: 'SubscriptionPlan',
    entityId: newPlan.id,
    details: { code: newPlan.code, name: newPlan.name, monthlyPrice: input.monthlyPrice },
  });

  return {
    ...newPlan.toJSON(),
    id: newPlan.id,
    monthlyPrice: toNumber(newPlan.monthlyPrice),
    annualPrice: toNumber(newPlan.annualPrice),
  };
}

export async function updatePlan(planId: string, founderUserId: string, input: any) {
  const plan = await SubscriptionPlanModel.findById(planId);
  if (!plan) {
    throw new Error('Subscription plan not found.');
  }

  if (input.name !== undefined) plan.name = input.name;
  if (input.description !== undefined) plan.description = input.description;
  if (input.monthlyPrice !== undefined) plan.monthlyPrice = toDecimal128(input.monthlyPrice);
  if (input.annualPrice !== undefined) plan.annualPrice = toDecimal128(input.annualPrice);
  if (input.trialDays !== undefined) plan.trialDays = input.trialDays;
  if (input.maxStaff !== undefined) plan.maxStaff = input.maxStaff;
  if (input.maxProducts !== undefined) plan.maxProducts = input.maxProducts;
  if (input.features !== undefined) plan.features = input.features;
  if (input.isActive !== undefined) plan.isActive = input.isActive;
  if (input.displayOrder !== undefined) plan.displayOrder = input.displayOrder;

  await plan.save();

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: 'PLATFORM_SYSTEM',
    userId: founderUserId,
    action: 'SUBSCRIPTION_PLAN_UPDATED',
    entity: 'SubscriptionPlan',
    entityId: plan.id,
    details: { code: plan.code, updates: input },
  });

  return {
    ...plan.toJSON(),
    id: plan.id,
    monthlyPrice: toNumber(plan.monthlyPrice),
    annualPrice: toNumber(plan.annualPrice),
  };
}

/**
 * 6. SUBSCRIPTION MANAGEMENT & STATUS UPDATE
 */
export async function listSubscriptions(query: { page?: number; limit?: number; status?: string }) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter: any = {};
  if (query.status && query.status !== 'all') {
    filter.status = query.status.toUpperCase();
  }

  const [subs, total] = await Promise.all([
    SubscriptionModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    SubscriptionModel.countDocuments(filter),
  ]);

  const shopIds = subs.map((s) => s.shopId);
  const shops = await ShopModel.find({ _id: { $in: shopIds } })
    .select('_id name phone email isSuspended')
    .lean();
  const shopMap = new Map((shops as any[]).map((s) => [s._id, s]));

  const plans = await SubscriptionPlanModel.find().lean();
  const planMap = new Map(plans.map((p) => [p.code, p]));

  const formattedSubs = subs.map((s) => ({
    ...s,
    id: s._id,
    shopId: s.shopId,
    amount: toNumber(s.amount),
    shop: shopMap.get(s.shopId) || null,
    plan: planMap.get(s.planCode) || null,
  }));

  return {
    items: formattedSubs,
    subscriptions: formattedSubs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function updateShopSubscription(
  subscriptionId: string,
  founderUserId: string,
  input: {
    status: SubscriptionStatus;
    planCode?: string;
    billingCycle?: BillingCycle;
    expiresAt?: string | null;
    notes?: string | null;
  }
) {
  const sub = await SubscriptionModel.findById(subscriptionId);
  if (!sub) {
    throw new Error('Subscription record not found.');
  }

  sub.status = input.status;
  if (input.planCode) sub.planCode = input.planCode.toUpperCase();
  if (input.billingCycle) sub.billingCycle = input.billingCycle;
  if (input.expiresAt !== undefined) {
    sub.expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  }
  if (input.notes !== undefined) sub.notes = input.notes;

  await sub.save();

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: sub.shopId,
    userId: founderUserId,
    action: 'SHOP_SUBSCRIPTION_MODIFIED_BY_FOUNDER',
    entity: 'Subscription',
    entityId: sub.id,
    details: { newStatus: sub.status, planCode: sub.planCode },
  });

  return {
    ...sub.toJSON(),
    id: sub.id,
    amount: toNumber(sub.amount),
    message: 'Shop subscription updated successfully.',
  };
}

/**
 * 7. PLATFORM REVENUE & PAYMENTS
 */
export async function listPlatformPayments(query: {
  page?: number;
  limit?: number;
  status?: string;
  shopId?: string;
}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter: any = {};
  if (query.status && query.status !== 'all') {
    filter.status = query.status.toUpperCase();
  }
  if (query.shopId) {
    filter.shopId = query.shopId;
  }

  const [payments, total, plans] = await Promise.all([
    PlatformPaymentModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    PlatformPaymentModel.countDocuments(filter),
    SubscriptionPlanModel.find().lean(),
  ]);

  const shopIds = payments.map((p) => p.shopId);
  const shops = await ShopModel.find({ _id: { $in: shopIds } })
    .select('_id name phone')
    .lean();
  const shopMap = new Map((shops as any[]).map((s) => [s._id, s]));
  const planMap = new Map(plans.map((pl) => [pl.code, pl]));

  const formattedPayments = payments.map((p) => {
    const shop = shopMap.get(p.shopId) || { _id: p.shopId, name: 'Unknown Shop', phone: '' };
    const plan = planMap.get(p.planCode);
    return {
      ...p,
      id: p._id,
      shopId: p.shopId,
      amount: toNumber(p.amount),
      paymentMethod: p.paymentGateway,
      gatewayTransactionId: p.gatewayPaymentId,
      shop,
      plan: { _id: plan?._id || p.planCode, name: plan?.name || p.planCode, code: p.planCode },
    };
  });

  return {
    items: formattedPayments,
    payments: formattedPayments,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function recordPlatformPayment(
  founderUserId: string,
  input: {
    shopId: string;
    planCode: string;
    amount: number;
    billingCycle?: BillingCycle;
    paymentGateway: PlatformGateway;
    gatewayPaymentId?: string | null;
    gatewayOrderId?: string | null;
    periodStart: string;
    periodEnd: string;
    notes?: string | null;
  }
) {
  const shop = await ShopModel.findById(input.shopId);
  if (!shop) {
    throw new Error('Shop not found.');
  }

  const invoiceCount = await PlatformPaymentModel.countDocuments();
  const invoiceNumber = `SUB-${new Date().getFullYear()}-${String(invoiceCount + 1).padStart(5, '0')}`;

  const paymentId = uuidv4();
  const [payment] = await PlatformPaymentModel.create([
    {
      _id: paymentId,
      invoiceNumber,
      shopId: input.shopId,
      planCode: input.planCode.toUpperCase(),
      amount: toDecimal128(input.amount),
      currency: 'INR',
      status: 'SUCCESS',
      paymentGateway: input.paymentGateway,
      gatewayPaymentId: input.gatewayPaymentId || `MANUAL-${Date.now()}`,
      gatewayOrderId: input.gatewayOrderId || null,
      paidAt: new Date(),
      periodStart: new Date(input.periodStart),
      periodEnd: new Date(input.periodEnd),
      notes: input.notes || null,
    },
  ]);

  // Activate or update shop subscription automatically
  const billingCycle: BillingCycle = input.billingCycle || 'MONTHLY';
  let sub = await SubscriptionModel.findOne({ shopId: input.shopId });
  if (!sub) {
    sub = await SubscriptionModel.create({
      _id: uuidv4(),
      shopId: input.shopId,
      planCode: input.planCode.toUpperCase(),
      status: 'ACTIVE',
      billingCycle,
      startsAt: new Date(input.periodStart),
      expiresAt: new Date(input.periodEnd),
      amount: toDecimal128(input.amount),
    });
  } else {
    sub.planCode = input.planCode.toUpperCase();
    sub.status = 'ACTIVE';
    if (input.billingCycle) sub.billingCycle = input.billingCycle;
    sub.expiresAt = new Date(input.periodEnd);
    sub.amount = toDecimal128(input.amount);
    await sub.save();
  }

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: input.shopId,
    userId: founderUserId,
    action: 'PLATFORM_PAYMENT_RECORDED_BY_FOUNDER',
    entity: 'PlatformPayment',
    entityId: payment.id,
    details: { invoiceNumber, amount: input.amount, planCode: input.planCode },
  });

  return {
    ...payment.toJSON(),
    id: payment.id,
    amount: toNumber(payment.amount),
    message: `Payment invoice ${invoiceNumber} recorded and subscription activated for ${shop.name}.`,
  };
}

/**
 * 8. CUSTOMER GROWTH & BUSINESS ANALYTICS
 */
export async function getAnalytics(timeframe = '30d') {
  const days = timeframe === '1y' ? 365 : timeframe === '90d' ? 90 : 30;
  const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [allShops, allSubscriptions, allPayments] = await Promise.all([
    ShopModel.find().select('createdAt isSuspended').lean(),
    SubscriptionModel.find().lean(),
    PlatformPaymentModel.find({ status: 'SUCCESS' }).select('amount paidAt createdAt planCode').lean(),
  ]);

  // Registrations grouped by period within timeframe (daily for 30d, monthly for 90d/1y)
  const useDaily = timeframe === '30d';
  const registrationsMap = new Map<string, number>();
  for (const s of allShops) {
    const d = new Date(s.createdAt);
    if (d < sinceDate) continue;
    const key = useDaily
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    registrationsMap.set(key, (registrationsMap.get(key) || 0) + 1);
  }

  const registrationTrends = Array.from(registrationsMap.entries())
    .map(([period, count]) => ({ _id: period, month: period, count }))
    .sort((a, b) => a.month.localeCompare(b.month));

  // Revenue grouped by period within timeframe
  const revenueMap = new Map<string, { gross: number; count: number }>();
  for (const p of allPayments) {
    const dt = p.paidAt || p.createdAt;
    if (!dt) continue;
    const d = new Date(dt);
    if (d < sinceDate) continue;
    const key = useDaily
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const prev = revenueMap.get(key) || { gross: 0, count: 0 };
    revenueMap.set(key, {
      gross: prev.gross + toNumber(p.amount),
      count: prev.count + 1,
    });
  }

  const revenueTrends = Array.from(revenueMap.entries())
    .map(([period, val]) => {
      const rounded = Math.round(val.gross * 100) / 100;
      return {
        _id: period,
        month: period,
        gross: rounded,
        revenue: rounded,
        count: val.count,
      };
    })
    .sort((a, b) => a.month.localeCompare(b.month));

  const totalShops = allShops.length;
  const activeShopsCount = allShops.filter((s) => !s.isSuspended).length;
  const activePaying = allSubscriptions.filter((s) => s.status === 'ACTIVE' && s.planCode !== 'FREE_TRIAL').length;
  const trialShops = allSubscriptions.filter((s) => s.status === 'TRIAL').length;
  const churned = allSubscriptions.filter((s) => s.status === 'CANCELLED' || s.status === 'EXPIRED').length;
  const conversionRate = totalShops > 0 ? Math.round((activePaying / totalShops) * 100) : 0;
  const churnRate = activePaying + churned > 0 ? Math.round((churned / (activePaying + churned)) * 100) : 0;

  return {
    timeframe,
    activeShopsCount,
    payingShopsCount: activePaying,
    cancelledShopsCount: churned,
    conversionRatePercent: conversionRate,
    churnRatePercent: churnRate,
    monthlyRegistrations: registrationTrends,
    growthSummary: {
      totalRegistered: totalShops,
      activePaying,
      trialShops,
      churnedShops: churned,
      conversionRate,
      churnRate,
    },
    registrationTrends,
    revenueTrends,
  };
}

/**
 * 9. SECURITY CENTER & PLATFORM AUDIT LOGS
 */
export async function getSecurityAuditLogs(query: {
  page?: number;
  limit?: number;
  action?: string;
  entity?: string;
  search?: string;
}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter: any = {};
  if (query.action && query.action !== 'all') {
    filter.action = query.action;
  }
  if (query.entity && query.entity !== 'all') {
    filter.entity = query.entity;
  }
  if (query.search && query.search.trim()) {
    const s = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(s, 'i');
    filter.$or = [
      { action: { $regex: regex } },
      { entity: { $regex: regex } },
      { shopId: { $regex: regex } },
      { userId: { $regex: regex } },
    ];
  }

  const [logs, total] = await Promise.all([
    AuditLogModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLogModel.countDocuments(filter),
  ]);

  const userIds = logs.map((l) => l.userId).filter((id): id is string => Boolean(id));
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('_id name phone email')
    .lean();
  const userMap = new Map((users as any[]).map((u) => [u._id, u]));

  const shopIds = logs.map((l) => l.shopId).filter((id): id is string => Boolean(id) && id !== 'PLATFORM_SYSTEM');
  const shops = await ShopModel.find({ _id: { $in: shopIds } })
    .select('_id name')
    .lean();
  const shopMap = new Map((shops as any[]).map((s) => [s._id, s]));

  const formattedLogs = logs.map((l) => {
    const user = l.userId ? userMap.get(l.userId) : null;
    const shop = l.shopId ? shopMap.get(l.shopId) : null;

    // Strict sanitization: Never expose secrets, passwords, or tokens in security audit logs
    let sanitizedDetails = l.details;
    if (sanitizedDetails && typeof sanitizedDetails === 'object') {
      const copy = { ...sanitizedDetails };
      delete copy.password;
      delete copy.passwordHash;
      delete copy.token;
      delete copy.secretKey;
      delete copy.authorization;
      delete copy.cookie;
      sanitizedDetails = copy;
    }

    return {
      ...l,
      id: l._id,
      shopId: shop ? { _id: shop._id, name: shop.name } : l.shopId === 'PLATFORM_SYSTEM' ? { _id: 'PLATFORM_SYSTEM', name: 'Platform System' } : null,
      userId: user ? { _id: user._id, name: user.name, phone: user.phone, email: user.email } : null,
      user: user || null,
      ipAddress: l.ipAddress || null,
      userAgent: l.userAgent || null,
      details: sanitizedDetails,
      createdAt: l.createdAt,
    };
  });

  return {
    items: formattedLogs,
    logs: formattedLogs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * 10. SUPPORT & CUSTOMER SUCCESS
 */
export async function listSupportTickets(query: {
  page?: number;
  limit?: number;
  status?: string;
  priority?: string;
  category?: string;
  search?: string;
}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter: any = {};
  if (query.status && query.status !== 'all') {
    const normStatus = query.status.toUpperCase();
    if (normStatus === 'PENDING') {
      filter.status = { $in: ['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER'] };
    } else if (normStatus === 'WAITING_ON_SHOP') {
      filter.status = 'WAITING_ON_CUSTOMER';
    } else {
      filter.status = normStatus;
    }
  }
  if (query.priority && query.priority !== 'all') {
    const normPriority = query.priority.toUpperCase();
    filter.priority = normPriority === 'CRITICAL' ? 'URGENT' : normPriority;
  }
  if (query.category && query.category !== 'all') {
    filter.category = query.category.toUpperCase();
  }
  if (query.search && query.search.trim()) {
    const safe = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(safe, 'i');
    filter.$or = [
      { ticketNumber: regex },
      { subject: regex },
      { contactName: regex },
      { contactEmail: regex },
      { contactPhone: regex },
    ];
  }

  const [tickets, total, allCountsRaw] = await Promise.all([
    SupportTicketModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    SupportTicketModel.countDocuments(filter),
    SupportTicketModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const counts = {
    total: 0,
    open: 0,
    inProgress: 0,
    waiting: 0,
    resolved: 0,
    closed: 0,
  };
  for (const row of allCountsRaw as Array<{ _id: string; count: number }>) {
    counts.total += row.count;
    if (row._id === 'OPEN') counts.open = row.count;
    else if (row._id === 'IN_PROGRESS') counts.inProgress = row.count;
    else if (row._id === 'WAITING_ON_CUSTOMER') counts.waiting = row.count;
    else if (row._id === 'RESOLVED') counts.resolved = row.count;
    else if (row._id === 'CLOSED') counts.closed = row.count;
  }

  const shopIds = tickets.map((t) => t.shopId).filter((id): id is string => Boolean(id));
  const userIds = tickets.map((t) => t.userId).filter((id): id is string => Boolean(id));

  const [shops, users] = await Promise.all([
    ShopModel.find({ _id: { $in: shopIds } })
      .select('_id name phone')
      .lean(),
    UserModel.find({ _id: { $in: userIds } })
      .select('_id name phone email')
      .lean(),
  ]);

  const shopMap = new Map((shops as any[]).map((s) => [s._id, s]));
  const userMap = new Map((users as any[]).map((u) => [u._id, u]));

  const formattedTickets = tickets.map((t) => ({
    ...t,
    id: t._id,
    shop: shopMap.get(t.shopId) || null,
    shopId: shopMap.get(t.shopId) || null,
    user: userMap.get(t.userId) || null,
    createdByUserId: userMap.get(t.userId) || null,
    messageCount: (t.messages || []).length,
  }));

  return {
    items: formattedTickets,
    tickets: formattedTickets,
    counts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getTicketDetail(ticketId: string) {
  const ticket = await SupportTicketModel.findById(ticketId).lean();
  if (!ticket) {
    throw new Error('Support ticket not found.');
  }

  const [shop, user] = await Promise.all([
    ShopModel.findById(ticket.shopId).select('_id name phone email').lean(),
    UserModel.findById(ticket.userId).select('_id name phone email').lean(),
  ]);

  const ticketDetail = {
    ...ticket,
    id: ticket._id,
    shop: shop ? { id: shop._id, name: shop.name, phone: shop.phone, email: shop.email } : null,
    shopId: shop ? { _id: shop._id, name: shop.name, phone: shop.phone } : null,
    user: user ? { id: user._id, name: user.name, phone: user.phone, email: user.email } : null,
    createdByUserId: user ? { _id: user._id, name: user.name, phone: user.phone, email: user.email } : null,
    messages: (ticket.messages || []).map((m: any) => ({
      ...m,
      id: m._id || m.id,
      message: m.text || m.message,
      senderType: m.senderRole === 'FOUNDER_SUPPORT' ? 'FOUNDER' : 'USER',
    })),
  };

  return {
    ...ticketDetail,
    ticket: ticketDetail,
  };
}

export async function addTicketReply(
  ticketId: string,
  founderUser: any,
  input: { text: string; isInternalNote: boolean }
) {
  const ticket = await SupportTicketModel.findById(ticketId);
  if (!ticket) {
    throw new Error('Support ticket not found.');
  }

  const messageId = uuidv4();
  ticket.messages.push({
    _id: messageId,
    id: messageId,
    senderId: founderUser.id,
    senderName: founderUser.name || 'Platform Founder',
    senderRole: 'FOUNDER_SUPPORT',
    text: input.text.trim(),
    isInternalNote: Boolean(input.isInternalNote),
    createdAt: new Date(),
  });

  if (!input.isInternalNote) {
    ticket.status = 'WAITING_ON_CUSTOMER';
  }

  ticket.activityLog = ticket.activityLog || [];
  ticket.activityLog.push({
    _id: uuidv4(),
    action: input.isInternalNote ? 'INTERNAL_NOTE_ADDED' : 'ADMIN_REPLIED',
    actorName: founderUser.name || 'Platform Admin',
    actorRole: 'FOUNDER_SUPPORT',
    note: input.isInternalNote ? 'Added internal note' : 'Sent reply to user',
    createdAt: new Date(),
  });

  await ticket.save();

  if (!input.isInternalNote && ticket.userId) {
    await dispatchNotification({
      userId: ticket.userId,
      shopId: ticket.shopId || null,
      recipientRole: 'CUSTOMER',
      title: `Support Reply: ${ticket.ticketNumber}`,
      message: `DukaanOS Support replied to "${ticket.subject}".`,
      type: 'SUPPORT',
      soundCategory: 'SUPPORT',
      eventKey: `support:reply:admin:${messageId}`,
      link: '/marketplace/support',
    }).catch(() => {});
  }

  const updatedDetail = await getTicketDetail(ticketId);

  return {
    id: ticket.id,
    status: ticket.status,
    message: input.isInternalNote ? 'Internal note added.' : 'Reply sent to customer successfully.',
    ticket: updatedDetail.ticket,
  };
}

export async function updateTicketStatus(
  ticketId: string,
  input: { status?: TicketStatus; priority?: TicketPriority; assignedToUserId?: string | null }
) {
  const ticket = await SupportTicketModel.findById(ticketId);
  if (!ticket) {
    throw new Error('Support ticket not found.');
  }

  const changes: string[] = [];
  if (input.status && input.status !== ticket.status) {
    changes.push(`Status: ${ticket.status} → ${input.status}`);
    ticket.status = input.status;
  }
  if (input.priority && input.priority !== ticket.priority) {
    changes.push(`Priority: ${ticket.priority} → ${input.priority}`);
    ticket.priority = input.priority;
  }
  if (input.assignedToUserId !== undefined && input.assignedToUserId !== ticket.assignedToUserId) {
    changes.push(input.assignedToUserId ? 'Ticket assigned' : 'Ticket unassigned');
    ticket.assignedToUserId = input.assignedToUserId;
  }
  if (input.status === 'RESOLVED' || input.status === 'CLOSED') {
    ticket.resolvedAt = new Date();
  } else if (input.status === 'OPEN' || input.status === 'IN_PROGRESS') {
    ticket.resolvedAt = null;
  }

  if (changes.length > 0) {
    ticket.activityLog = ticket.activityLog || [];
    ticket.activityLog.push({
      _id: uuidv4(),
      action: 'TICKET_UPDATED',
      actorName: 'Platform Admin',
      actorRole: 'FOUNDER_SUPPORT',
      note: changes.join(' • '),
      createdAt: new Date(),
    });
  }

  await ticket.save();

  if (input.status && ticket.userId) {
    await dispatchNotification({
      userId: ticket.userId,
      shopId: ticket.shopId || null,
      recipientRole: 'CUSTOMER',
      title: `Ticket ${ticket.ticketNumber}: ${input.status.replace(/_/g, ' ')}`,
      message: `Your support ticket "${ticket.subject}" status is now ${input.status.replace(/_/g, ' ')}.`,
      type: 'SUPPORT',
      soundCategory: 'SUPPORT',
      eventKey: `support:status:${ticket._id}:${input.status}:${Date.now()}`,
      link: '/marketplace/support',
    }).catch(() => {});
  }

  const updatedDetail = await getTicketDetail(ticketId);

  return {
    id: ticket.id,
    status: ticket.status,
    priority: ticket.priority,
    message: 'Ticket updated successfully.',
    ticket: updatedDetail.ticket,
  };
}

/**
 * 11. PLATFORM SETTINGS
 */
export async function getPlatformSettings() {
  await ensureDefaultPlansAndSettings();
  const settings = await PlatformSettingsModel.findById('PLATFORM_SETTINGS_GLOBAL').lean();
  const gatewayConfigured = Boolean(
    process.env.RAZORPAY_KEY_SECRET || process.env.STRIPE_SECRET_KEY || settings?.paymentGatewayEnabled
  );
  const formatted = {
    ...settings,
    id: settings?._id || 'PLATFORM_SETTINGS_GLOBAL',
    paymentGatewayConfigured: gatewayConfigured,
    paymentGatewayMode: gatewayConfigured ? 'GATEWAY_ACTIVE' : 'MANUAL_VERIFIED',
    supportedCurrencies: ['INR'],
  };
  return {
    ...formatted,
    settings: formatted,
  };
}

export async function updatePlatformSettings(founderUserId: string, input: any) {
  let settings = await PlatformSettingsModel.findById('PLATFORM_SETTINGS_GLOBAL');
  if (!settings) {
    settings = new PlatformSettingsModel({ _id: 'PLATFORM_SETTINGS_GLOBAL' });
  }

  if (input.platformName !== undefined) settings.platformName = input.platformName;
  if (input.supportEmail !== undefined) settings.supportEmail = input.supportEmail;
  if (input.supportPhone !== undefined) settings.supportPhone = input.supportPhone;
  if (input.paymentGatewayEnabled !== undefined) settings.paymentGatewayEnabled = input.paymentGatewayEnabled;
  if (input.smsProvider !== undefined) settings.smsProvider = input.smsProvider;
  if (input.defaultTrialDays !== undefined) settings.defaultTrialDays = input.defaultTrialDays;
  if (input.defaultCommissionRate !== undefined) settings.defaultCommissionRate = input.defaultCommissionRate;
  if (input.platformFeeFixed !== undefined) settings.platformFeeFixed = input.platformFeeFixed;
  if (input.featuredShopFee !== undefined) settings.featuredShopFee = input.featuredShopFee;
  if (input.featuredProductFee !== undefined) settings.featuredProductFee = input.featuredProductFee;
  if (input.customerMembershipFee !== undefined) settings.customerMembershipFee = input.customerMembershipFee;
  if (input.maintenanceMode !== undefined) settings.maintenanceMode = input.maintenanceMode;
  settings.updatedByUserId = founderUserId;

  await settings.save();

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: 'PLATFORM_SYSTEM',
    userId: founderUserId,
    action: 'PLATFORM_SETTINGS_UPDATED',
    entity: 'PlatformSettings',
    entityId: settings.id,
    details: input,
  });

  const formatted = {
    ...settings.toJSON(),
    id: settings.id,
  };

  return {
    ...formatted,
    settings: formatted,
    message: 'Platform settings updated successfully.',
  };
}

/**
 * 12. SHOP OWNERS MANAGEMENT
 */
export async function listOwners(query: {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'all' | 'active' | 'suspended';
  plan?: string;
  startDate?: string;
  endDate?: string;
}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  // 1. Fetch all memberships with role OWNER
  const ownerMemberships = await ShopMemberModel.find({ role: 'OWNER' }).lean();
  const ownerToShopIds = new Map<string, string[]>();
  for (const m of ownerMemberships) {
    const list = ownerToShopIds.get(m.userId) || [];
    list.push(m.shopId);
    ownerToShopIds.set(m.userId, list);
  }

  const allOwnerUserIds = Array.from(ownerToShopIds.keys());

  // Build filter for UserModel
  const filter: any = { _id: { $in: allOwnerUserIds } };

  if (query.status === 'active') {
    filter.isSuspended = false;
  } else if (query.status === 'suspended') {
    filter.isSuspended = true;
  }

  if (query.startDate || query.endDate) {
    filter.createdAt = {};
    if (query.startDate) filter.createdAt.$gte = new Date(query.startDate);
    if (query.endDate) filter.createdAt.$lte = new Date(query.endDate);
  }

  // If search query is provided, search by owner name, phone, email, or shop name
  if (query.search && query.search.trim()) {
    const s = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(s, 'i');

    const matchingShops = await ShopModel.find({ name: { $regex: regex } }).select('_id').lean();
    const matchingShopIds = matchingShops.map((shop) => shop._id);
    const matchingOwnerIdsFromShops = ownerMemberships
      .filter((m) => matchingShopIds.includes(m.shopId))
      .map((m) => m.userId);

    filter.$or = [
      { name: { $regex: regex } },
      { phone: { $regex: regex } },
      { email: { $regex: regex } },
      { _id: { $in: matchingOwnerIdsFromShops } },
    ];
  }

  const [users, total] = await Promise.all([
    UserModel.find(filter)
      .select('_id name phone email isSuspended suspensionReason suspendedAt createdAt updatedAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  const pagedUserIds = users.map((u) => u._id);
  const relevantShopIds: string[] = [];
  for (const uid of pagedUserIds) {
    const shops = ownerToShopIds.get(uid) || [];
    relevantShopIds.push(...shops);
  }

  // Fetch shop details, subscriptions, platform payments, and latest audit logs for paged users
  const [shops, subscriptions, payments, auditLogs] = await Promise.all([
    ShopModel.find({ _id: { $in: relevantShopIds } }).select('_id name phone isSuspended createdAt').lean(),
    SubscriptionModel.find({ shopId: { $in: relevantShopIds } }).lean(),
    PlatformPaymentModel.find({ shopId: { $in: relevantShopIds }, status: 'SUCCESS' }).lean(),
    AuditLogModel.aggregate([
      { $match: { userId: { $in: pagedUserIds } } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$userId', lastActivity: { $first: '$createdAt' } } },
    ]),
  ]);

  const shopMap = new Map((shops as any[]).map((s) => [s._id, s]));
  const subMap = new Map((subscriptions as any[]).map((sub) => [sub.shopId, sub]));
  const auditMap = new Map(auditLogs.map((a) => [a._id, a.lastActivity]));

  const shopPaymentsMap = new Map<string, number>();
  for (const p of payments) {
    const amt = toNumber(p.amount);
    shopPaymentsMap.set(p.shopId, (shopPaymentsMap.get(p.shopId) || 0) + amt);
  }

  const items = users.map((user) => {
    const ownedShopIds = ownerToShopIds.get(user._id) || [];
    const ownedShops = ownedShopIds.map((id) => shopMap.get(id)).filter(Boolean);

    const plans = ownedShopIds.map((id) => subMap.get(id)).filter(Boolean);
    const activeSub = plans.find((p) => p.status === 'ACTIVE' || p.status === 'TRIAL') || plans[0] || null;

    const totalPayments = ownedShopIds.reduce((sum, id) => sum + (shopPaymentsMap.get(id) || 0), 0);
    const lastActivity = auditMap.get(user._id) || user.updatedAt || user.createdAt;

    return {
      id: user._id,
      name: user.name,
      phone: user.phone || '—',
      email: user.email || '—',
      accountStatus: user.isSuspended ? 'SUSPENDED' : 'ACTIVE',
      isSuspended: Boolean(user.isSuspended),
      suspensionReason: user.suspensionReason || null,
      suspendedAt: user.suspendedAt || null,
      createdAt: user.createdAt,
      lastActivity,
      shopsCount: ownedShopIds.length,
      shops: ownedShops.map((s: any) => ({
        id: s._id,
        name: s.name,
        isSuspended: s.isSuspended,
      })),
      subscription: activeSub
        ? {
          planCode: activeSub.planCode,
          status: activeSub.status,
          expiresAt: activeSub.expiresAt,
        }
        : {
          planCode: 'FREE_TRIAL',
          status: 'TRIAL',
          expiresAt: null,
        },
      totalPayments: Math.round(totalPayments * 100) / 100,
    };
  });

  return {
    items,
    owners: items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

export async function getOwnerDetail(ownerId: string) {
  const user = await UserModel.findById(ownerId)
    .select('-passwordHash -resetPasswordToken -resetPasswordExpires')
    .lean();

  if (!user) {
    throw new Error('Shop owner account not found.');
  }

  // Find all shops owned by this user
  const memberships = await ShopMemberModel.find({ userId: ownerId, role: 'OWNER' }).lean();
  const shopIds = memberships.map((m) => m.shopId);

  const [shops, subscriptions, payments, tickets, auditLogs, productCounts, salesCounts, customerCounts] = await Promise.all([
    ShopModel.find({ _id: { $in: shopIds } }).lean(),
    SubscriptionModel.find({ shopId: { $in: shopIds } }).lean(),
    PlatformPaymentModel.find({ shopId: { $in: shopIds } }).sort({ createdAt: -1 }).lean(),
    SupportTicketModel.find({ shopId: { $in: shopIds } }).sort({ createdAt: -1 }).lean(),
    AuditLogModel.find({ $or: [{ userId: ownerId }, { shopId: { $in: shopIds } }] })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
    ProductModel.aggregate([
      { $match: { shopId: { $in: shopIds } } },
      { $group: { _id: '$shopId', count: { $sum: 1 } } },
    ]),
    SaleModel.aggregate([
      { $match: { shopId: { $in: shopIds }, status: 'COMPLETED' } },
      { $group: { _id: '$shopId', count: { $sum: 1 }, revenue: { $sum: '$totalAmount' } } },
    ]),
    CustomerModel.aggregate([
      { $match: { shopId: { $in: shopIds } } },
      { $group: { _id: '$shopId', count: { $sum: 1 } } },
    ]),
  ]);

  const subMap = new Map((subscriptions as any[]).map((s) => [s.shopId, s]));
  const productCountMap = new Map(productCounts.map((p) => [p._id, p.count]));
  const saleCountMap = new Map(salesCounts.map((s) => [s._id, { count: s.count, revenue: toNumber(s.revenue) }]));
  const customerCountMap = new Map(customerCounts.map((c) => [c._id, c.count]));

  const detailedShops = shops.map((s) => {
    const sub = subMap.get(s._id);
    const saleInfo = saleCountMap.get(s._id) || { count: 0, revenue: 0 };
    return {
      ...s,
      id: s._id,
      subscription: sub || null,
      stats: {
        totalProducts: productCountMap.get(s._id) || 0,
        totalSales: saleInfo.count,
        totalSalesRevenue: saleInfo.revenue,
        totalCustomers: customerCountMap.get(s._id) || 0,
      },
    };
  });

  return {
    owner: {
      ...user,
      id: user._id,
      accountStatus: user.isSuspended ? 'SUSPENDED' : 'ACTIVE',
    },
    shops: detailedShops,
    subscriptions: subscriptions.map((sub) => ({
      ...sub,
      id: sub._id,
    })),
    payments: payments.map((p) => ({
      id: p._id,
      invoiceNumber: p.invoiceNumber,
      shopId: p.shopId,
      amount: toNumber(p.amount),
      status: p.status,
      paymentGateway: p.paymentGateway,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
    tickets: tickets.map((t) => ({
      id: t._id,
      ticketNumber: t.ticketNumber,
      subject: t.subject,
      priority: t.priority,
      status: t.status,
      createdAt: t.createdAt,
    })),
    auditLogs: auditLogs.map((a) => {
      let sanitizedDetails = a.details;
      if (sanitizedDetails && typeof sanitizedDetails === 'object') {
        const copy = { ...sanitizedDetails };
        delete copy.password;
        delete copy.passwordHash;
        delete copy.token;
        delete copy.secretKey;
        sanitizedDetails = copy;
      }
      return {
        id: a._id,
        action: a.action,
        entity: a.entity,
        shopId: a.shopId,
        createdAt: a.createdAt,
        details: sanitizedDetails,
      };
    }),
  };
}

export async function updateOwnerStatus(
  founderUserId: string,
  ownerId: string,
  input: { isSuspended: boolean; reason: string }
) {
  const user = await UserModel.findById(ownerId);
  if (!user) {
    throw new Error('Owner account not found.');
  }

  if (user.isSuperAdmin) {
    throw new Error('Access denied: Founder Super Admin accounts cannot be suspended.');
  }

  const previousStatus = user.isSuspended;
  user.isSuspended = input.isSuspended;
  user.suspensionReason = input.isSuspended ? input.reason : null;
  user.suspendedAt = input.isSuspended ? new Date() : null;
  user.suspendedByUserId = input.isSuspended ? founderUserId : null;
  if (input.isSuspended) {
    user.tokenVersion = (user.tokenVersion || 0) + 1; // Invalidate all active sessions
  }

  await user.save();

  // Find owned shops
  const memberships = await ShopMemberModel.find({ userId: ownerId, role: 'OWNER' }).lean();
  const shopIds = memberships.map((m) => m.shopId);

  // If suspending owner, also suspend all shops owned by this user
  if (input.isSuspended && shopIds.length > 0) {
    await ShopModel.updateMany(
      { _id: { $in: shopIds } },
      {
        isSuspended: true,
        suspensionReason: `Owner suspended: ${input.reason}`,
        suspendedAt: new Date(),
        suspendedByUserId: founderUserId,
      }
    );
  }

  // Audit log
  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: shopIds[0] || 'PLATFORM_SYSTEM',
    userId: founderUserId,
    action: input.isSuspended ? 'OWNER_SUSPENDED_BY_FOUNDER' : 'OWNER_REINSTATED_BY_FOUNDER',
    entity: 'User',
    entityId: user.id,
    details: {
      ownerName: user.name,
      ownerPhone: user.phone,
      ownerEmail: user.email,
      reason: input.reason,
      previousStatus: previousStatus ? 'SUSPENDED' : 'ACTIVE',
      newStatus: input.isSuspended ? 'SUSPENDED' : 'ACTIVE',
      affectedShopIds: shopIds,
    },
  });

  return {
    id: user.id,
    name: user.name,
    isSuspended: user.isSuspended,
    suspensionReason: user.suspensionReason,
    message: input.isSuspended
      ? `Owner ${user.name} and ${shopIds.length} shop(s) suspended successfully.`
      : `Owner ${user.name} reactivated successfully.`,
  };
}

/**
 * 13. PLATFORM OPERATIONS & ACTIVITY FEED
 */
export async function getPlatformActivity(query: {
  timeframe?: 'today' | '7d' | '30d' | '90d' | 'custom';
  startDate?: string;
  endDate?: string;
  category?: 'all' | 'registrations' | 'commerce' | 'subscriptions' | 'payments' | 'security' | 'support';
  search?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 25, 1), 100);
  const skip = (page - 1) * limit;

  const now = new Date();
  let start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  let end = now;

  if (query.timeframe === 'today') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (query.timeframe === '7d') {
    start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (query.timeframe === '30d') {
    start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  } else if (query.timeframe === '90d') {
    start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
  } else if (query.timeframe === 'custom') {
    if (query.startDate) start = new Date(query.startDate);
    if (query.endDate) end = new Date(query.endDate);
  }

  const baseDateFilter = {
    createdAt: { $gte: start, $lte: end },
  };

  const categoryActions: Record<string, string[]> = {
    registrations: ['USER_REGISTERED', 'SHOP_CREATED', 'SHOP_CREATED_ONBOARDING', 'MEMBER_INVITED', 'STAFF_MEMBER_CREATED'],
    commerce: ['SALE_COMPLETED', 'PRODUCT_CREATED', 'PRODUCT_UPDATED', 'STOCK_ADJUSTED', 'EXPENSE_RECORDED', 'SUPPLIER_CREATED'],
    subscriptions: ['PLAN_CREATED', 'PLAN_UPDATED', 'SUBSCRIPTION_UPDATED', 'SUBSCRIPTION_RENEWED'],
    payments: ['PAYMENT_RECORDED', 'PAYMENT_RECEIVED', 'PLATFORM_PAYMENT_SUCCESS', 'PLATFORM_PAYMENT_FAILED'],
    security: [
      'USER_LOGIN_SUCCESS',
      'USER_LOGIN_FAILED',
      'SHOP_SUSPENDED_BY_FOUNDER',
      'SHOP_REINSTATED_BY_FOUNDER',
      'OWNER_SUSPENDED_BY_FOUNDER',
      'OWNER_REINSTATED_BY_FOUNDER',
      'FOUNDER_LOGIN_SUCCESS',
      'PASSWORD_RESET_COMPLETED',
    ],
    support: ['TICKET_CREATED', 'TICKET_REPLIED', 'TICKET_STATUS_UPDATED', 'TICKET_CLOSED'],
  };

  const filter: any = { ...baseDateFilter };

  if (query.category && query.category !== 'all' && categoryActions[query.category]) {
    filter.action = { $in: categoryActions[query.category] };
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(s, 'i');
    filter.$or = [
      { action: { $regex: regex } },
      { entity: { $regex: regex } },
      { shopId: { $regex: regex } },
      { userId: { $regex: regex } },
    ];
  }

  const [logs, total, catSummary] = await Promise.all([
    AuditLogModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLogModel.countDocuments(filter),
    AuditLogModel.aggregate([
      { $match: baseDateFilter },
      { $group: { _id: '$action', count: { $sum: 1 } } },
    ]),
  ]);

  const summaryCounts = {
    registrations: 0,
    commerce: 0,
    subscriptions: 0,
    payments: 0,
    security: 0,
    support: 0,
    totalTimeframeEvents: 0,
  };

  for (const item of catSummary) {
    summaryCounts.totalTimeframeEvents += item.count;
    for (const [cat, actions] of Object.entries(categoryActions)) {
      if (actions.includes(item._id)) {
        (summaryCounts as any)[cat] = ((summaryCounts as any)[cat] || 0) + item.count;
      }
    }
  }

  const userIds = logs.map((l) => l.userId).filter((id): id is string => Boolean(id));
  const users = await UserModel.find({ _id: { $in: userIds } }).select('_id name phone email').lean();
  const userMap = new Map((users as any[]).map((u) => [u._id, u]));

  const shopIds = logs.map((l) => l.shopId).filter((id): id is string => Boolean(id) && id !== 'PLATFORM_SYSTEM');
  const shops = await ShopModel.find({ _id: { $in: shopIds } }).select('_id name').lean();
  const shopMap = new Map((shops as any[]).map((s) => [s._id, s]));

  const items = logs.map((l) => {
    const user = l.userId ? userMap.get(l.userId) : null;
    const shop = l.shopId ? shopMap.get(l.shopId) : null;

    let sanitizedDetails = l.details;
    if (sanitizedDetails && typeof sanitizedDetails === 'object') {
      const copy = { ...sanitizedDetails };
      delete copy.password;
      delete copy.passwordHash;
      delete copy.token;
      delete copy.secretKey;
      delete copy.authorization;
      delete copy.cookie;
      sanitizedDetails = copy;
    }

    let eventCategory = 'general';
    for (const [cat, actions] of Object.entries(categoryActions)) {
      if (actions.includes(l.action)) {
        eventCategory = cat;
        break;
      }
    }

    return {
      id: l._id,
      action: l.action,
      category: eventCategory,
      entity: l.entity,
      entityId: l.entityId || null,
      shop: shop ? { id: shop._id, name: shop.name } : l.shopId === 'PLATFORM_SYSTEM' ? { id: 'PLATFORM_SYSTEM', name: 'Platform HQ' } : null,
      user: user ? { id: user._id, name: user.name, phone: user.phone, email: user.email } : null,
      details: sanitizedDetails,
      ipAddress: l.ipAddress || null,
      userAgent: l.userAgent || null,
      createdAt: l.createdAt,
    };
  });

  return {
    items,
    summary: summaryCounts,
    timeframe: query.timeframe || '7d',
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * 14. MARKETPLACE ADMINISTRATION (VERIFICATION, MODERATION, ORDERS, REFUNDS, COUPONS)
 */
export async function verifyAndFeatureShop(
  founderUserId: string,
  shopId: string,
  input: {
    verificationStatus?: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
    isFeatured?: boolean;
    commissionRateOverride?: number | null;
    verificationNotes?: string | null;
  }
) {
  let shop: any = null;
  let verificationTransitioned = false;

  if (input.verificationStatus === 'VERIFIED') {
    const updateFields: Record<string, any> = {
      verificationStatus: 'VERIFIED',
      isVerified: true,
      verifiedAt: new Date(),
      verifiedBy: founderUserId,
    };
    if (input.verificationNotes !== undefined) updateFields.verificationNotes = input.verificationNotes;
    if (input.commissionRateOverride !== undefined) updateFields.commissionRateOverride = input.commissionRateOverride;
    if (input.isFeatured !== undefined) updateFields.isFeatured = input.isFeatured;

    // Atomic conditional update: only PENDING, non-verified, active shops can transition to VERIFIED
    shop = await ShopModel.findOneAndUpdate(
      {
        _id: shopId,
        verificationStatus: 'PENDING',
        isVerified: { $ne: true },
        isSuspended: { $ne: true },
        isDeleted: { $ne: true },
      },
      { $set: updateFields },
      { returnDocument: 'after' }
    );

    if (!shop) {
      const existing = await ShopModel.findById(shopId).lean();
      if (!existing) {
        throw Object.assign(new Error('Shop not found.'), { statusCode: 404 });
      }
      if (existing.isVerified || existing.verificationStatus === 'VERIFIED') {
        throw Object.assign(new Error('This shop is already verified.'), { statusCode: 409 });
      }
      if (existing.isSuspended) {
        throw Object.assign(new Error('Suspended shops cannot be verified.'), { statusCode: 400 });
      }
      if (existing.verificationStatus === 'REJECTED') {
        throw Object.assign(
          new Error('Rejected shops cannot be approved through normal verification. The shop must reapply first.'),
          { statusCode: 400 }
        );
      }
      throw Object.assign(new Error('Only pending shops can be approved through verification.'), {
        statusCode: 400,
      });
    }
    verificationTransitioned = true;
  } else if (input.verificationStatus === 'REJECTED') {
    const updateFields: Record<string, any> = {
      verificationStatus: 'REJECTED',
      isVerified: false,
      verifiedAt: null,
      verifiedBy: null,
    };
    if (input.verificationNotes !== undefined) updateFields.verificationNotes = input.verificationNotes;
    if (input.commissionRateOverride !== undefined) updateFields.commissionRateOverride = input.commissionRateOverride;

    shop = await ShopModel.findOneAndUpdate(
      {
        _id: shopId,
        verificationStatus: 'PENDING',
        isVerified: { $ne: true },
        isSuspended: { $ne: true },
        isDeleted: { $ne: true },
      },
      { $set: updateFields },
      { returnDocument: 'after' }
    );

    if (!shop) {
      const existing = await ShopModel.findById(shopId).lean();
      if (!existing) throw Object.assign(new Error('Shop not found.'), { statusCode: 404 });
      if (existing.isVerified || existing.verificationStatus === 'VERIFIED') {
        throw Object.assign(new Error('This shop is already verified and cannot be rejected.'), {
          statusCode: 409,
        });
      }
      if (existing.isSuspended) {
        throw Object.assign(new Error('Suspended shops cannot be rejected via verification.'), {
          statusCode: 400,
        });
      }
      throw Object.assign(new Error('Only pending shops can be rejected through verification.'), {
        statusCode: 400,
      });
    }
    verificationTransitioned = true;
  } else {
    shop = await ShopModel.findById(shopId);
    if (!shop) throw Object.assign(new Error('Shop not found.'), { statusCode: 404 });

    if (input.verificationStatus !== undefined) {
      if (shop.isVerified || shop.verificationStatus === 'VERIFIED') {
        throw Object.assign(new Error('This shop is already verified.'), { statusCode: 409 });
      }
      shop.verificationStatus = input.verificationStatus;
    }
    if (input.isFeatured !== undefined) {
      shop.isFeatured = input.isFeatured;
    }
    if (input.commissionRateOverride !== undefined) {
      shop.commissionRateOverride = input.commissionRateOverride;
    }
    if (input.verificationNotes !== undefined) {
      shop.verificationNotes = input.verificationNotes;
    }
    await shop.save();
  }

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId: founderUserId,
    action:
      verificationTransitioned && input.verificationStatus === 'VERIFIED'
        ? 'SHOP_VERIFIED_APPROVED'
        : verificationTransitioned && input.verificationStatus === 'REJECTED'
        ? 'SHOP_VERIFICATION_REJECTED'
        : 'FOUNDER_SHOP_MODERATION_UPDATED',
    entity: 'Shop',
    entityId: shopId,
    details: { ...input, verifiedBy: founderUserId },
  });

  // Only emit notification & real-time event on genuine atomic state transition (deterministic eventKey prevents duplicates)
  if (verificationTransitioned && input.verificationStatus) {
    invalidateMarketplaceCache();
    emitShopVerificationUpdated({
      shopId,
      verificationStatus: shop.verificationStatus,
      isVerified: Boolean(shop.isVerified),
      verifiedAt: shop.verifiedAt ? new Date(shop.verifiedAt).toISOString() : null,
    });
    await dispatchNotification({
      shopId,
      recipientRole: 'SHOPKEEPER',
      title: `Shop Verification: ${input.verificationStatus}`,
      message:
        input.verificationNotes ||
        `Your shop "${shop.name}" verification status is now ${input.verificationStatus}.`,
      type: 'VERIFICATION',
      soundCategory: 'GENERAL',
      eventKey: `shop:verify:${shopId}:${input.verificationStatus}`,
      link: '/settings',
    }).catch((err) => {
      console.error('[Notifications] Failed to dispatch shop verification alert:', err);
    });
  }

  return {
    id: shop._id,
    name: shop.name,
    isVerified: shop.isVerified,
    verificationStatus: shop.verificationStatus,
    verifiedAt: shop.verifiedAt || null,
    verifiedBy: shop.verifiedBy || null,
    isFeatured: shop.isFeatured,
    commissionRateOverride: shop.commissionRateOverride ?? null,
    message: 'Shop marketplace settings updated.',
  };
}

export async function listMarketplaceProductsAdmin(query: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const filter: any = {};
  if (query.status && query.status !== 'ALL') {
    filter.moderationStatus = query.status;
  }
  if (query.search?.trim()) {
    const rx = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { sku: rx }];
  }

  const [products, total] = await Promise.all([
    ProductModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ProductModel.countDocuments(filter),
  ]);

  const shopIds = Array.from(new Set(products.map((p: any) => p.shopId)));
  const shops = shopIds.length ? await ShopModel.find({ _id: { $in: shopIds } }).select('_id name city').lean() : [];
  const shopMap = new Map(shops.map((s: any) => [s._id, s]));

  return {
    items: products.map((p: any) => {
      const s = shopMap.get(p.shopId);
      return {
        id: p._id,
        name: p.name,
        shopId: p.shopId,
        shopName: s?.name || 'Unknown Shop',
        sellingPrice: toNumber(p.sellingPrice),
        currentStock: toNumber(p.currentStock),
        unit: p.unit,
        imageUrl: p.imageUrl || null,
        isActive: p.isActive,
        isMarketplaceListed: p.isMarketplaceListed !== false,
        isFeatured: Boolean(p.isFeatured),
        moderationStatus: p.moderationStatus || 'APPROVED',
        createdAt: p.createdAt,
      };
    }),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getModerationOverview() {
  const [
    totalShops,
    pendingShops,
    approvedShops,
    rejectedShops,
    suspendedShops,
    totalProducts,
    pendingProducts,
    approvedProducts,
    rejectedProducts,
    inactiveProducts,
    outOfStockProducts,
    missingImageProducts,
    recentLogs,
  ] = await Promise.all([
    ShopModel.countDocuments({ isDeleted: { $ne: true } }),
    ShopModel.countDocuments({ verificationStatus: 'PENDING', isSuspended: { $ne: true }, isDeleted: { $ne: true } }),
    ShopModel.countDocuments({ verificationStatus: 'VERIFIED', isVerified: true, isSuspended: { $ne: true }, isDeleted: { $ne: true } }),
    ShopModel.countDocuments({ verificationStatus: 'REJECTED', isDeleted: { $ne: true } }),
    ShopModel.countDocuments({ isSuspended: true, isDeleted: { $ne: true } }),
    ProductModel.countDocuments({}),
    ProductModel.countDocuments({ moderationStatus: 'PENDING' }),
    ProductModel.countDocuments({ moderationStatus: 'APPROVED', isActive: true }),
    ProductModel.countDocuments({ moderationStatus: 'REJECTED' }),
    ProductModel.countDocuments({ isActive: false }),
    ProductModel.countDocuments({ isActive: true, currentStock: { $lte: 0 } }),
    ProductModel.countDocuments({ isActive: true, $or: [{ imageUrl: null }, { imageUrl: '' }] }),
    AuditLogModel.find({
      action: {
        $in: [
          'SHOP_VERIFIED_APPROVED',
          'SHOP_VERIFICATION_REJECTED',
          'FOUNDER_SHOP_MODERATION_UPDATED',
          'FOUNDER_PRODUCT_MODERATED',
          'SHOP_FEATURED',
          'SHOP_UNFEATURED',
          'SHOP_OPENED',
          'SHOP_CLOSED',
        ],
      },
    })
      .sort({ createdAt: -1 })
      .limit(15)
      .lean(),
  ]);

  const actorIds = Array.from(new Set(recentLogs.map((l: any) => l.userId).filter(Boolean)));
  const actors = actorIds.length
    ? await UserModel.find({ _id: { $in: actorIds } }).select('_id name email').lean()
    : [];
  const actorMap = new Map(actors.map((a: any) => [String(a._id), a.name || a.email || 'Admin']));

  return {
    shops: {
      total: totalShops,
      pending: pendingShops,
      approved: approvedShops,
      rejected: rejectedShops,
      suspended: suspendedShops,
    },
    products: {
      total: totalProducts,
      pending: pendingProducts,
      approved: approvedProducts,
      rejected: rejectedProducts,
      inactive: inactiveProducts,
      outOfStock: outOfStockProducts,
      missingImages: missingImageProducts,
    },
    recentActivity: recentLogs.map((l: any) => ({
      id: String(l._id),
      action: l.action,
      entity: l.entity,
      entityId: l.entityId,
      shopId: l.shopId,
      actorName: l.userId ? actorMap.get(String(l.userId)) || 'Admin' : 'System',
      details: l.details || {},
      createdAt: l.createdAt,
    })),
  };
}

export async function moderateMarketplaceProduct(
  founderUserId: string,
  productId: string,
  input: {
    moderationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
    isFeatured?: boolean;
    reason?: string;
  }
) {
  const existing = await ProductModel.findById(productId).lean();
  if (!existing) {
    throw Object.assign(new Error('Product not found.'), { statusCode: 404 });
  }

  // Only allow approving products that belong to an approved and active shop
  if (input.moderationStatus === 'APPROVED') {
    const shop = await ShopModel.findById(existing.shopId)
      .select('_id name isSuspended isVerified verificationStatus')
      .lean();
    if (!shop) {
      throw Object.assign(new Error('Associated shop not found.'), { statusCode: 404 });
    }
    if (shop.isSuspended) {
      throw Object.assign(
        new Error('Cannot approve product: its shop is currently suspended.'),
        { statusCode: 400 }
      );
    }
    if (!shop.isVerified || shop.verificationStatus !== 'VERIFIED') {
      throw Object.assign(
        new Error('Cannot approve product: its shop must be verified/approved first.'),
        { statusCode: 400 }
      );
    }
  }

  if (input.moderationStatus === 'REJECTED' && input.reason !== undefined && !input.reason.trim()) {
    throw Object.assign(new Error('Rejection reason cannot be blank.'), { statusCode: 400 });
  }

  const updateData: any = {};
  if (input.moderationStatus !== undefined) updateData.moderationStatus = input.moderationStatus;
  if (input.isFeatured !== undefined) updateData.isFeatured = input.isFeatured;

  const updated = await ProductModel.findByIdAndUpdate(
    productId,
    { $set: updateData },
    { returnDocument: 'after' }
  ).lean();
  if (!updated) throw Object.assign(new Error('Product not found.'), { statusCode: 404 });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: updated.shopId,
    userId: founderUserId,
    action: 'FOUNDER_PRODUCT_MODERATED',
    entity: 'Product',
    entityId: productId,
    details: {
      previousStatus: existing.moderationStatus,
      newStatus: updated.moderationStatus,
      isFeatured: updated.isFeatured,
      ...(input.reason ? { reason: input.reason.trim() } : {}),
    },
  });

  if (input.moderationStatus !== undefined && input.moderationStatus !== existing.moderationStatus) {
    await dispatchNotification({
      shopId: updated.shopId,
      recipientRole: 'SHOPKEEPER',
      title: `Product ${input.moderationStatus}: ${updated.name}`,
      message: input.reason
        ? `Your product "${updated.name}" was ${input.moderationStatus.toLowerCase()}. Reason: ${input.reason.trim()}`
        : `Your product "${updated.name}" has been marked ${input.moderationStatus} by Admin.`,
      type: 'PRODUCT',
      soundCategory: 'GENERAL',
      eventKey: `product:moderated:${productId}:${input.moderationStatus}:${existing.moderationStatus}`,
      link: `/products/${productId}`,
    }).catch((err) => {
      console.error('[Notifications] Failed to dispatch product moderation alert:', err);
    });
  }

  return {
    id: updated._id,
    moderationStatus: updated.moderationStatus,
    isFeatured: updated.isFeatured,
    message: 'Product moderation status updated.',
  };
}

export async function listMarketplaceOrdersAdmin(query: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const filter: any = {};
  if (query.status && query.status !== 'ALL') filter.status = query.status;
  if (query.search?.trim()) {
    const rx = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const [matchedShops, matchedUsers] = await Promise.all([
      ShopModel.find({ name: rx }).select('_id').limit(50).lean(),
      UserModel.find({ $or: [{ name: rx }, { phone: rx }] }).select('_id').limit(50).lean(),
    ]);
    const shopIds = matchedShops.map((s: any) => String(s._id));
    const userIds = matchedUsers.map((u: any) => String(u._id));
    filter.$or = [
      { orderNumber: rx },
      { 'deliveryAddress.recipientName': rx },
      { 'deliveryAddress.phone': rx },
      ...(shopIds.length > 0 ? [{ shopId: { $in: shopIds } }] : []),
      ...(userIds.length > 0 ? [{ customerId: { $in: userIds } }] : []),
    ];
  }

  const [orders, total, totalsAgg, statusAgg, notifFailCount, shopActivityAgg] = await Promise.all([
    MarketplaceOrderModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    MarketplaceOrderModel.countDocuments(filter),
    MarketplaceOrderModel.aggregate([
      { $match: { status: { $nin: ['CANCELLED', 'REJECTED'] } } },
      {
        $group: {
          _id: null,
          gmv: { $sum: '$totalAmount' },
          commission: { $sum: '$commissionAmount' },
        },
      },
    ]),
    MarketplaceOrderModel.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    MarketplaceOrderModel.countDocuments({ notificationStatus: 'FAILED' }),
    MarketplaceOrderModel.aggregate([
      {
        $group: {
          _id: '$shopId',
          totalOrders: { $sum: 1 },
          pendingOrders: {
            $sum: { $cond: [{ $in: ['$status', ['PENDING', 'NEW', 'PAYMENT_PENDING']] }, 1, 0] },
          },
          acceptedOrders: {
            $sum: { $cond: [{ $in: ['$status', ['ACCEPTED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED']] }, 1, 0] },
          },
          cancelledOrders: {
            $sum: { $cond: [{ $in: ['$status', ['CANCELLED', 'REJECTED']] }, 1, 0] },
          },
          gmv: {
            $sum: { $cond: [{ $in: ['$status', ['CANCELLED', 'REJECTED']] }, 0, '$totalAmount'] },
          },
        },
      },
      { $sort: { totalOrders: -1 } },
      { $limit: 12 },
    ]),
  ]);

  const statusCounts: Record<string, number> = {};
  let totalIncoming = 0;
  for (const row of statusAgg as any[]) {
    statusCounts[row._id] = row.count;
    totalIncoming += row.count;
  }

  const orderShopIds = Array.from(
    new Set([
      ...orders.map((o: any) => o.shopId),
      ...(shopActivityAgg as any[]).map((r) => r._id),
    ])
  );
  const orderCustomerIds = Array.from(new Set(orders.map((o: any) => o.customerId)));
  const [orderShops, orderUsers] = await Promise.all([
    orderShopIds.length ? ShopModel.find({ _id: { $in: orderShopIds } }).select('_id name').lean() : [],
    orderCustomerIds.length ? UserModel.find({ _id: { $in: orderCustomerIds } }).select('_id name phone').lean() : [],
  ]);
  const orderShopMap = new Map((orderShops as any[]).map((s) => [s._id, s]));
  const orderUserMap = new Map((orderUsers as any[]).map((u) => [u._id, u]));

  return {
    items: orders.map((o: any) => {
      const shop = orderShopMap.get(o.shopId);
      const customer = orderUserMap.get(o.customerId);
      return {
        id: o._id,
        orderNumber: o.orderNumber,
        shopId: o.shopId,
        shopName: shop?.name || 'Shop',
        customerName: o.deliveryAddress?.recipientName || customer?.name || 'Customer',
        customerPhone: o.deliveryAddress?.phone || customer?.phone || '',
        totalAmount: toNumber(o.totalAmount),
        commissionAmount: toNumber(o.commissionAmount),
        netShopPayout: toNumber(o.netShopPayout),
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        status: o.status,
        fulfillmentType: o.fulfillmentType,
        notificationStatus: o.notificationStatus || 'PENDING',
        notificationFailureReason: o.notificationFailureReason || null,
        createdAt: o.createdAt,
      };
    }),
    summary: {
      totalGmv: Number((totalsAgg[0]?.gmv || 0).toFixed(2)),
      totalCommission: Number((totalsAgg[0]?.commission || 0).toFixed(2)),
      totalIncoming,
      pendingCount: (statusCounts.PENDING || 0) + (statusCounts.NEW || 0) + (statusCounts.PAYMENT_PENDING || 0),
      acceptedCount:
        (statusCounts.ACCEPTED || 0) +
        (statusCounts.PREPARING || 0) +
        (statusCounts.READY || 0) +
        (statusCounts.OUT_FOR_DELIVERY || 0) +
        (statusCounts.DELIVERED || 0),
      deliveredCount: statusCounts.DELIVERED || 0,
      cancelledCount: (statusCounts.CANCELLED || 0) + (statusCounts.REJECTED || 0),
      notificationFailedCount: notifFailCount,
    },
    shopActivity: (shopActivityAgg as any[]).map((row) => ({
      shopId: String(row._id),
      shopName: orderShopMap.get(row._id)?.name || 'Shop',
      totalOrders: row.totalOrders,
      pendingOrders: row.pendingOrders,
      acceptedOrders: row.acceptedOrders,
      cancelledOrders: row.cancelledOrders,
      gmv: Number((row.gmv || 0).toFixed(2)),
    })),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function updateMarketplaceOrderAdmin(
  founderUserId: string,
  orderId: string,
  input: { status?: any; paymentStatus?: any; note?: string }
) {
  const order = await MarketplaceOrderModel.findById(orderId);
  if (!order) throw new Error('Order not found.');

  if (input.status) order.status = input.status;
  if (input.paymentStatus) order.paymentStatus = input.paymentStatus;
  order.statusHistory.push({
    status: order.status,
    note: input.note || 'Updated by Platform Admin',
    timestamp: new Date(),
    updatedByUserId: founderUserId,
  });
  await order.save();

  const shop = await ShopModel.findById(order.shopId).select('_id name').lean();
  emitOrderUpdated({
    eventId: `order:updated:${order._id}:ADMIN:${Date.now()}`,
    orderId: String(order._id),
    orderNumber: order.orderNumber,
    shopId: order.shopId,
    shopName: shop?.name || 'Shop',
    customerId: order.customerId,
    customerName: order.deliveryAddress?.recipientName || 'Customer',
    fulfillmentType: order.fulfillmentType,
    items: (order.items || []).map((it: any) => ({
      productId: it.productId,
      productName: it.productName,
      unit: it.unit,
      imageUrl: it.imageUrl || null,
      quantity: toNumber(it.quantity),
      unitPrice: toNumber(it.unitPrice),
      lineTotal: toNumber(it.totalPrice),
      variantId: it.variantId || null,
      size: it.size || null,
      colour: it.colour || null,
    })),
    subtotal: toNumber(order.subtotal),
    discountAmount: toNumber(order.discountAmount),
    couponCode: order.couponCode || null,
    deliveryFee: toNumber(order.deliveryFee),
    platformFee: toNumber(order.platformFee),
    totalAmount: toNumber(order.totalAmount),
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    status: order.status,
    customerNotes: order.customerNotes || null,
    cancellationReason: order.cancellationReason || null,
    statusHistory: order.statusHistory || [],
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: order.shopId,
    userId: founderUserId,
    action: 'FOUNDER_ORDER_UPDATED',
    entity: 'MarketplaceOrder',
    entityId: orderId,
    details: input,
  });

  return { id: order._id, status: order.status, paymentStatus: order.paymentStatus, message: 'Order updated.' };
}

export async function listRefundsAdmin(query: { status?: string }) {
  const filter: any = {};
  if (query.status && query.status !== 'ALL') filter.status = query.status;

  const refunds = await RefundRequestModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  const orderIds = refunds.map((r: any) => r.orderId);
  const shopIds = refunds.map((r: any) => r.shopId);
  const customerIds = refunds.map((r: any) => r.customerId);

  const [orders, shops, users] = await Promise.all([
    orderIds.length ? MarketplaceOrderModel.find({ _id: { $in: orderIds } }).select('_id orderNumber deliveryAddress totalAmount').lean() : [],
    shopIds.length ? ShopModel.find({ _id: { $in: shopIds } }).select('_id name').lean() : [],
    customerIds.length ? UserModel.find({ _id: { $in: customerIds } }).select('_id name').lean() : [],
  ]);

  const orderMap = new Map((orders as any[]).map((o) => [o._id, o]));
  const shopMap = new Map((shops as any[]).map((s) => [s._id, s]));
  const userMap = new Map((users as any[]).map((u) => [u._id, u]));

  return {
    items: refunds.map((r: any) => {
      const o = orderMap.get(r.orderId);
      const s = shopMap.get(r.shopId);
      const u = userMap.get(r.customerId);
      return {
        id: r._id,
        orderId: r.orderId,
        orderNumber: o?.orderNumber || r.orderId,
        shopName: s?.name || 'Shop',
        customerName: o?.deliveryAddress?.recipientName || u?.name || 'Customer',
        amount: toNumber(r.amount),
        reason: r.reason,
        status: r.status,
        resolutionNote: r.adminNotes || null,
        createdAt: r.createdAt,
      };
    }),
  };
}

export async function resolveRefundAdmin(
  founderUserId: string,
  refundId: string,
  input: { status: 'APPROVED' | 'REJECTED' | 'PROCESSED'; resolutionNote?: string }
) {
  const refund = await RefundRequestModel.findById(refundId);
  if (!refund) throw new Error('Refund request not found.');

  refund.status = input.status;
  refund.adminNotes = input.resolutionNote || null;
  refund.processedByUserId = founderUserId;
  refund.processedAt = new Date();
  await refund.save();

  if (input.status === 'PROCESSED' || input.status === 'APPROVED') {
    await MarketplaceOrderModel.updateOne(
      { _id: refund.orderId, paymentStatus: 'PAID' },
      { $set: { paymentStatus: 'REFUNDED' } }
    );
  }

  await dispatchNotification({
    userId: refund.customerId,
    shopId: refund.shopId,
    recipientRole: 'CUSTOMER',
    title: `Platform Refund ${input.status.toLowerCase()}`,
    message:
      input.resolutionNote ||
      `Your refund request of ₹${toNumber(refund.amount).toFixed(2)} has been ${input.status.toLowerCase()}.`,
    type: 'REFUND',
    soundCategory: 'ORDER',
    eventKey: `refund:admin:${refund._id}:${input.status}`,
    link: `/marketplace/orders/${refund.orderId}`,
  }).catch(() => {});

  return { id: refund._id, status: refund.status, message: 'Refund updated successfully.' };
}

export async function listCouponsAdmin() {
  const coupons = await CouponModel.find().sort({ createdAt: -1 }).lean();
  return {
    items: coupons.map((c: any) => ({
      id: c._id,
      code: c.code,
      title: c.description || c.code,
      description: c.description || null,
      discountType: c.discountType,
      discountValue: toNumber(c.discountValue),
      minOrderAmount: toNumber(c.minOrderAmount),
      maxDiscountAmount: c.maxDiscount != null ? toNumber(c.maxDiscount) : null,
      shopId: c.shopId || null,
      usageLimit: c.usageLimit ?? null,
      usedCount: c.usedCount || 0,
      isActive: Boolean(c.isActive),
      expiresAt: c.expiresAt || null,
      createdAt: c.createdAt,
    })),
  };
}

export async function createCouponAdmin(founderUserId: string, input: any) {
  const code = input.code.trim().toUpperCase();
  const exists = await CouponModel.findOne({ code }).lean();
  if (exists) throw new Error(`Coupon "${code}" already exists.`);

  const desc = input.description?.trim()
    ? `${input.title.trim()} — ${input.description.trim()}`
    : input.title.trim();

  const created = await CouponModel.create({
    _id: uuidv4(),
    code,
    description: desc,
    discountType: input.discountType,
    discountValue: Number(input.discountValue),
    minOrderAmount: Number(input.minOrderAmount ?? 0),
    maxDiscount: input.maxDiscountAmount != null ? Number(input.maxDiscountAmount) : null,
    shopId: input.shopId || null,
    usageLimit: input.usageLimit ?? null,
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    isActive: input.isActive !== false,
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: input.shopId || 'PLATFORM_SYSTEM',
    userId: founderUserId,
    action: 'FOUNDER_COUPON_CREATED',
    entity: 'Coupon',
    entityId: created._id,
    details: { code: created.code },
  });

  return { id: created._id, code: created.code, message: 'Coupon created successfully.' };
}

export async function updateCouponAdmin(founderUserId: string, couponId: string, input: any) {
  const updateData: any = {};
  if (input.title !== undefined || input.description !== undefined) {
    updateData.description = input.description || input.title;
  }
  if (input.discountType !== undefined) updateData.discountType = input.discountType;
  if (input.discountValue !== undefined) updateData.discountValue = Number(input.discountValue);
  if (input.minOrderAmount !== undefined) updateData.minOrderAmount = Number(input.minOrderAmount);
  if (input.maxDiscountAmount !== undefined) {
    updateData.maxDiscount = input.maxDiscountAmount != null ? Number(input.maxDiscountAmount) : null;
  }
  if (input.usageLimit !== undefined) updateData.usageLimit = input.usageLimit;
  if (input.expiresAt !== undefined) updateData.expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  if (input.isActive !== undefined) updateData.isActive = input.isActive;

  const updated = await CouponModel.findByIdAndUpdate(couponId, { $set: updateData }, { returnDocument: 'after' }).lean();
  if (!updated) throw new Error('Coupon not found.');

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: updated.shopId || 'PLATFORM_SYSTEM',
    userId: founderUserId,
    action: 'FOUNDER_COUPON_UPDATED',
    entity: 'Coupon',
    entityId: couponId,
    details: input,
  });

  return { id: updated._id, isActive: updated.isActive, message: 'Coupon updated.' };
}

export async function deleteCouponAdmin(founderUserId: string, couponId: string) {
  const deleted = await CouponModel.findByIdAndDelete(couponId);
  if (!deleted) throw new Error('Coupon not found.');
  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: 'PLATFORM_SYSTEM',
    userId: founderUserId,
    action: 'FOUNDER_COUPON_DELETED',
    entity: 'Coupon',
    entityId: couponId,
    details: { code: deleted.code },
  });
  return { deleted: true, message: 'Coupon deleted.' };
}

/**
 * 16. SMS OTP GATEWAY CONFIGURATION, TEST SMS & DELIVERY REPORTS
 */
export async function getSmsDashboardData() {
  await ensureDefaultPlansAndSettings();
  const now = new Date();
  const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    diagnostics,
    totalSent,
    totalFailed,
    otpSent24h,
    otpFailed24h,
    activeOtpChallenges,
    recentLogs,
    failedReports,
  ] = await Promise.all([
    getSmsGatewayDiagnostics(),
    SmsDeliveryLogModel.countDocuments({ status: 'SENT' }),
    SmsDeliveryLogModel.countDocuments({ status: 'FAILED' }),
    SmsDeliveryLogModel.countDocuments({ status: 'SENT', createdAt: { $gte: last24h } }),
    SmsDeliveryLogModel.countDocuments({ status: 'FAILED', createdAt: { $gte: last24h } }),
    OtpChallengeModel.countDocuments({ expiresAt: { $gt: now } }),
    SmsDeliveryLogModel.find().sort({ createdAt: -1 }).limit(25).lean(),
    SmsDeliveryLogModel.find({ status: 'FAILED' }).sort({ createdAt: -1 }).limit(25).lean(),
  ]);

  const serializeLog = (l: any) => ({
    id: l._id,
    provider: l.provider,
    purpose: l.purpose,
    maskedPhone: l.maskedPhone,
    status: l.status,
    providerMessageId: l.providerMessageId || null,
    httpStatus: l.httpStatus ?? null,
    errorMessage: l.errorMessage || null,
    createdAt: l.createdAt,
  });

  return {
    ...diagnostics,
    stats: {
      totalSent,
      totalFailed,
      otpSent24h,
      otpFailed24h,
      activeOtpChallenges,
    },
    logs: recentLogs.map(serializeLog),
    failedReports: failedReports.map(serializeLog),
  };
}

export async function updateSmsProviderAdmin(founderUserId: string, smsProvider: 'msg91' | 'twilio') {
  let settings = await PlatformSettingsModel.findById('PLATFORM_SETTINGS_GLOBAL');
  if (!settings) {
    settings = new PlatformSettingsModel({ _id: 'PLATFORM_SETTINGS_GLOBAL' });
  }
  settings.smsProvider = smsProvider;
  settings.updatedByUserId = founderUserId;
  await settings.save();

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: 'PLATFORM_SYSTEM',
    userId: founderUserId,
    action: 'SMS_PROVIDER_UPDATED',
    entity: 'PlatformSettings',
    entityId: settings.id,
    details: { smsProvider },
  });

  const dashboard = await getSmsDashboardData();
  return {
    ...dashboard,
    message: `Primary SMS provider switched to ${smsProvider.toUpperCase()}.`,
  };
}

export async function sendAdminTestSms(
  founderUserId: string,
  phone: string,
  requestedByIp?: string | null
) {
  const delivery = await sendSmsViaConfiguredProvider({
    phone,
    otpCode: '123456',
    message: 'DukaanOS Admin Test SMS: Your SMS OTP gateway is configured and delivering messages.',
    purpose: 'ADMIN_TEST',
    requestedByIp,
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: 'PLATFORM_SYSTEM',
    userId: founderUserId,
    action: 'ADMIN_SMS_TEST_SENT',
    entity: 'SmsDeliveryLog',
    entityId: delivery.providerMessageId,
    details: {
      provider: delivery.provider,
      maskedPhone: maskPhoneNumber(phone),
    },
  });

  return {
    sent: true,
    provider: delivery.provider,
    providerMessageId: delivery.providerMessageId,
    maskedPhone: maskPhoneNumber(phone),
    message: `Test SMS accepted by ${delivery.provider.toUpperCase()} for ${maskPhoneNumber(phone)}.`,
  };
}

// ---------------------------------------------------------------------------
// FEATURED SHOPS MANAGEMENT (Super Admin Only — Max 10 Shops)
// ---------------------------------------------------------------------------

const MAX_FEATURED_SHOPS = 10;

export async function listFeaturedShopsAdmin(query: {
  q?: string;
  category?: string;
  city?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));

  const activeFeaturedFilter: any = {
    isFeatured: true,
    isSuspended: { $ne: true },
    isDeleted: { $ne: true },
  };

  const featuredDocs = await ShopModel.find(activeFeaturedFilter)
    .sort({ featuredOrder: 1, featuredAt: -1, createdAt: -1 })
    .lean();

  const adminIds = Array.from(
    new Set(
      featuredDocs
        .map((s: any) => s.featuredBy)
        .filter((id: any): id is string => typeof id === 'string' && Boolean(id))
    )
  );
  const admins = adminIds.length
    ? await UserModel.find({ _id: { $in: adminIds } }).select('_id name email').lean()
    : [];
  const adminMap = new Map(admins.map((a: any) => [String(a._id), a.name || a.email || 'Admin']));

  const featuredShops = featuredDocs.map((s: any, idx: number) => ({
    id: String(s._id),
    slug: s.slug || String(s._id),
    name: s.name,
    category: s.category || 'General Store',
    city: s.city || null,
    state: s.state || null,
    pincode: s.pincode || null,
    logoUrl: s.logoUrl || null,
    bannerUrl: s.bannerUrl || null,
    isVerified: Boolean(s.isVerified),
    verificationStatus: s.verificationStatus || 'UNVERIFIED',
    isSuspended: Boolean(s.isSuspended),
    isOpen: s.isOpen !== false,
    isFeatured: Boolean(s.isFeatured),
    featuredOrder: Number(s.featuredOrder || idx + 1),
    featuredAt: s.featuredAt || null,
    featuredBy: s.featuredBy || null,
    featuredByName: s.featuredBy ? adminMap.get(String(s.featuredBy)) || 'Super Admin' : null,
    ratingAvg: Number(s.ratingAvg || 0),
    ratingCount: Number(s.ratingCount || 0),
    createdAt: s.createdAt,
  }));

  // All shops listing with search/filters/pagination
  const filter: any = { isDeleted: { $ne: true } };
  if (query.q?.trim()) {
    const rx = new RegExp(query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { city: rx }, { category: rx }];
  }
  if (query.category?.trim() && query.category !== 'ALL') {
    filter.category = query.category.trim();
  }
  if (query.city?.trim()) {
    filter.city = new RegExp(query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  if (query.status && query.status !== 'ALL') {
    if (query.status === 'SUSPENDED') filter.isSuspended = true;
    else if (query.status === 'FEATURED') filter.isFeatured = true;
    else {
      filter.verificationStatus = query.status;
      filter.isSuspended = { $ne: true };
    }
  }

  const [allDocs, total, categoriesAgg] = await Promise.all([
    ShopModel.find(filter)
      .sort({ isFeatured: -1, featuredOrder: 1, verifiedAt: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ShopModel.countDocuments(filter),
    ShopModel.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      { $group: { _id: { $ifNull: ['$category', 'General Store'] }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  const shops = allDocs.map((s: any) => ({
    id: String(s._id),
    slug: s.slug || String(s._id),
    name: s.name,
    category: s.category || 'General Store',
    city: s.city || null,
    state: s.state || null,
    pincode: s.pincode || null,
    logoUrl: s.logoUrl || null,
    isVerified: Boolean(s.isVerified),
    verificationStatus: s.verificationStatus || 'UNVERIFIED',
    isSuspended: Boolean(s.isSuspended),
    isOpen: s.isOpen !== false,
    isFeatured: Boolean(s.isFeatured),
    featuredOrder: Number(s.featuredOrder || 0),
    featuredAt: s.featuredAt || null,
    featuredByName: s.featuredBy ? adminMap.get(String(s.featuredBy)) || null : null,
    canFeature:
      !s.isSuspended && s.verificationStatus === 'VERIFIED' && Boolean(s.isVerified),
    createdAt: s.createdAt,
  }));

  return {
    featuredShops,
    featuredCount: featuredShops.length,
    maxLimit: MAX_FEATURED_SHOPS,
    categories: categoriesAgg.map((c: any) => c._id),
    shops,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function featureShopAdmin(
  adminUserId: string,
  shopId: string,
  order?: number
) {
  const shop = await ShopModel.findById(shopId);
  if (!shop) {
    throw Object.assign(new Error('Shop not found.'), { statusCode: 404 });
  }
  if ((shop as any).isDeleted) {
    throw Object.assign(new Error('Deleted shops cannot be featured.'), { statusCode: 400 });
  }
  if (shop.isSuspended) {
    throw Object.assign(new Error('Suspended shops cannot be featured.'), { statusCode: 400 });
  }
  if (shop.verificationStatus !== 'VERIFIED' || !shop.isVerified) {
    throw Object.assign(
      new Error('Only approved (VERIFIED) shops can be featured.'),
      { statusCode: 400 }
    );
  }

  if (!shop.isFeatured) {
    const currentCount = await ShopModel.countDocuments({
      isFeatured: true,
      isSuspended: { $ne: true },
      isDeleted: { $ne: true },
    });
    if (currentCount >= MAX_FEATURED_SHOPS) {
      throw Object.assign(
        new Error(
          `Maximum of ${MAX_FEATURED_SHOPS} featured shops reached. Remove one before adding another.`
        ),
        { statusCode: 409 }
      );
    }
    shop.isFeatured = true;
    shop.featuredAt = new Date();
    shop.featuredBy = adminUserId;
    shop.featuredOrder =
      typeof order === 'number' && Number.isFinite(order) && order > 0
        ? Math.floor(order)
        : currentCount + 1;
  } else if (typeof order === 'number' && Number.isFinite(order) && order > 0) {
    shop.featuredOrder = Math.floor(order);
  }

  await shop.save();

  const featuredCount = await ShopModel.countDocuments({
    isFeatured: true,
    isSuspended: { $ne: true },
    isDeleted: { $ne: true },
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId: adminUserId,
    action: 'SHOP_FEATURED',
    entity: 'Shop',
    entityId: shopId,
    details: { name: shop.name, featuredOrder: shop.featuredOrder },
  });

  invalidateMarketplaceCache();
  emitFeaturedShopsUpdated({
    shopId,
    featuredCount,
    updatedAt: new Date().toISOString(),
  });

  return {
    id: String(shop._id),
    name: shop.name,
    isFeatured: shop.isFeatured,
    featuredOrder: shop.featuredOrder,
    featuredAt: shop.featuredAt,
    featuredBy: shop.featuredBy,
    featuredCount,
  };
}

export async function unfeatureShopAdmin(adminUserId: string, shopId: string) {
  const shop = await ShopModel.findById(shopId);
  if (!shop) {
    throw Object.assign(new Error('Shop not found.'), { statusCode: 404 });
  }

  shop.isFeatured = false;
  shop.featuredAt = null;
  shop.featuredOrder = 0;
  shop.featuredBy = null;
  await shop.save();

  const featuredCount = await ShopModel.countDocuments({
    isFeatured: true,
    isSuspended: { $ne: true },
    isDeleted: { $ne: true },
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId: adminUserId,
    action: 'SHOP_UNFEATURED',
    entity: 'Shop',
    entityId: shopId,
    details: { name: shop.name },
  });

  invalidateMarketplaceCache();
  emitFeaturedShopsUpdated({
    shopId,
    featuredCount,
    updatedAt: new Date().toISOString(),
  });

  return {
    id: String(shop._id),
    name: shop.name,
    isFeatured: false,
    featuredCount,
  };
}

export async function reorderFeaturedShopsAdmin(
  adminUserId: string,
  orderedShopIds: string[]
) {
  if (!Array.isArray(orderedShopIds) || orderedShopIds.length === 0) {
    throw Object.assign(new Error('orderedShopIds array is required.'), { statusCode: 400 });
  }

  const uniqueIds = Array.from(new Set(orderedShopIds.map(String))).slice(0, MAX_FEATURED_SHOPS);

  const ops = uniqueIds.map((shopId, index) => ({
    updateOne: {
      filter: { _id: shopId, isFeatured: true },
      update: { $set: { featuredOrder: index + 1 } },
    },
  }));

  if (ops.length > 0) {
    await ShopModel.bulkWrite(ops);
  }

  const featuredCount = await ShopModel.countDocuments({
    isFeatured: true,
    isSuspended: { $ne: true },
    isDeleted: { $ne: true },
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: 'PLATFORM_SYSTEM',
    userId: adminUserId,
    action: 'FEATURED_SHOPS_REORDERED',
    entity: 'Shop',
    entityId: 'FEATURED_LIST',
    details: { orderedShopIds: uniqueIds },
  });

  invalidateMarketplaceCache();
  emitFeaturedShopsUpdated({
    featuredCount,
    updatedAt: new Date().toISOString(),
  });

  return {
    reordered: uniqueIds.length,
    featuredCount,
  };
}
