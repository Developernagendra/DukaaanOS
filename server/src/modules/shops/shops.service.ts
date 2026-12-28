import bcrypt from 'bcryptjs';
import { withTransaction, uuidv4, toNumber } from '../../config/database.js';
import {
  ShopModel,
  ShopMemberModel,
  UserModel,
  CategoryModel,
  AuditLogModel,
  SaleModel,
  ProductModel,
  CustomerModel,
  SubscriptionModel,
  SubscriptionPlanModel,
  PlatformPaymentModel,
} from '../../models/index.js';
import { getDefaultCategoriesForShop } from '../auth/auth.service.js';
import { dispatchNotification } from '../notifications/notifications.service.js';
import { emitShopStatusChanged } from '../../services/realtime.js';
import { invalidateMarketplaceCache } from '../marketplace/marketplace.service.js';

export async function createShop(
  userId: string,
  input: {
    name: string;
    legalName?: string;
    phone: string;
    email?: string | null;
    address?: string;
    gstNumber?: string;
    language?: 'en' | 'hi';
    invoicePrefix?: string;
  }
) {
  return await withTransaction(async (session) => {
    const shopId = uuidv4();
    const [shop] = await ShopModel.create(
      [
        {
          _id: shopId,
          name: input.name.trim(),
          legalName: input.legalName?.trim() || null,
          phone: input.phone.trim(),
          email: input.email ? input.email.toLowerCase().trim() : null,
          address: input.address?.trim() || null,
          gstNumber: input.gstNumber?.trim() || null,
          language: input.language || 'hi',
          invoicePrefix: input.invoicePrefix?.trim() || 'INV-',
          currency: 'INR',
          nextInvoiceNumber: 1,
          lowStockAlertDefault: '5',
        },
      ],
      session ? { session } : {}
    );

    await ShopMemberModel.create(
      [
        {
          _id: uuidv4(),
          shopId: shop.id,
          userId,
          role: 'OWNER',
          status: 'ACTIVE',
        },
      ],
      session ? { session } : {}
    );

    const shopCats = getDefaultCategoriesForShop(shop.category);
    const categoryDocs = shopCats.map((name) => ({
      _id: uuidv4(),
      shopId: shop.id,
      name,
    }));
    await CategoryModel.insertMany(categoryDocs, session ? { session } : {});

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId: shop.id,
          userId,
          action: 'SHOP_CREATED',
          entity: 'Shop',
          entityId: shop.id,
          details: { shopName: input.name },
        },
      ],
      session ? { session } : {}
    );

    return shop.toJSON();
  });
}

export async function getUserShops(userId: string) {
  const memberships = await ShopMemberModel.find({
    userId,
    status: 'ACTIVE',
  })
    .sort({ joinedAt: 1 })
    .lean();

  const shopIds = memberships.map((m) => m.shopId);
  const shops = await ShopModel.find({ _id: { $in: shopIds } }).lean();
  const shopMap = new Map(shops.map((s) => [s._id, { ...s, id: s._id }]));

  return memberships
    .map((m) => ({
      membershipId: m._id,
      role: m.role,
      shop: shopMap.get(m.shopId),
    }))
    .filter((m) => m.shop != null);
}

export async function getShopDetails(shopId: string) {
  const shop = await ShopModel.findById(shopId).lean();

  if (!shop) {
    throw new Error('Shop not found.');
  }

  const [productCount, customerCount, memberCount, saleCount] = await Promise.all([
    ProductModel.countDocuments({ shopId, isActive: true }),
    CustomerModel.countDocuments({ shopId }),
    ShopMemberModel.countDocuments({ shopId, status: 'ACTIVE' }),
    SaleModel.countDocuments({ shopId }),
  ]);

  return {
    ...shop,
    id: shop._id,
    _count: {
      products: productCount,
      customers: customerCount,
      members: memberCount,
      sales: saleCount,
    },
  };
}

export async function updateShopProfile(
  shopId: string,
  userId: string,
  data: {
    name?: string;
    legalName?: string | null;
    phone?: string;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    category?: string | null;
    description?: string | null;
    bannerUrl?: string | null;
    logoUrl?: string | null;
    gstNumber?: string | null;
    language?: 'en' | 'hi';
    invoicePrefix?: string;
    lowStockAlertDefault?: number;
    supportsDelivery?: boolean;
    supportsPickup?: boolean;
    deliveryFee?: number;
    minOrderAmount?: number;
    isOpen?: boolean;
    requestVerification?: boolean;
  }
) {
  const updateData: any = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.legalName !== undefined) updateData.legalName = data.legalName;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.email !== undefined) updateData.email = data.email;
  if (data.address !== undefined) updateData.address = data.address;
  if (data.city !== undefined) updateData.city = data.city;
  if (data.state !== undefined) updateData.state = data.state;
  if (data.pincode !== undefined) updateData.pincode = data.pincode;
  if (data.category !== undefined) updateData.category = data.category;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.bannerUrl !== undefined) updateData.bannerUrl = data.bannerUrl;
  if (data.logoUrl !== undefined) updateData.logoUrl = data.logoUrl;
  if (data.gstNumber !== undefined) updateData.gstNumber = data.gstNumber;
  if (data.language !== undefined) updateData.language = data.language;
  if (data.invoicePrefix !== undefined) updateData.invoicePrefix = data.invoicePrefix;
  if (data.lowStockAlertDefault !== undefined) {
    updateData.lowStockAlertDefault = String(data.lowStockAlertDefault);
  }
  if (data.supportsDelivery !== undefined) updateData.supportsDelivery = data.supportsDelivery;
  if (data.supportsPickup !== undefined) updateData.supportsPickup = data.supportsPickup;
  if (data.deliveryFee !== undefined) updateData.deliveryFee = String(data.deliveryFee);
  if (data.minOrderAmount !== undefined) updateData.minOrderAmount = String(data.minOrderAmount);
  if (data.isOpen !== undefined) updateData.isOpen = data.isOpen;
  if (data.requestVerification) {
    updateData.verificationStatus = 'PENDING';
    updateData.verificationNotes = null;
  }

  const updated = await ShopModel.findByIdAndUpdate(shopId, { $set: updateData }, { returnDocument: 'after' }).lean();

  if (!updated) {
    throw new Error('Shop not found.');
  }

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId,
    action: 'SHOP_SETTINGS_UPDATED',
    entity: 'Shop',
    entityId: shopId,
    details: data,
  });

  if (data.requestVerification) {
    await dispatchNotification({
      recipientRole: 'ADMIN',
      shopId,
      title: `Approval Request: ${updated.name}`,
      message: `${updated.name} (${updated.category || 'retail'}) submitted an application for Super Admin verification.`,
      type: 'VERIFICATION',
      soundCategory: 'SHOP_REGISTRATION',
      priority: 'HIGH',
      eventKey: `shop:verification_requested:${shopId}:${Date.now()}`,
      link: '/founder/shops',
      metadata: {
        shopId,
        shopName: updated.name,
        category: updated.category || 'retail',
      },
    }).catch((err) => {
      console.error('[Notifications] Failed to dispatch verification request alert:', err);
    });
  }

  if (data.isOpen !== undefined) {
    invalidateMarketplaceCache();
    emitShopStatusChanged({
      shopId,
      isOpen: Boolean(updated.isOpen),
      updatedAt: new Date(updated.updatedAt || Date.now()).toISOString(),
    });
  }

  return { ...updated, id: updated._id };
}

export async function updateShopAvailability(
  shopId: string,
  userId: string,
  isOpen: boolean
) {
  const updated = await ShopModel.findByIdAndUpdate(
    shopId,
    { $set: { isOpen } },
    { returnDocument: 'after' }
  )
    .select('_id name isOpen updatedAt')
    .lean();

  if (!updated) {
    throw new Error('Shop not found.');
  }

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId,
    action: isOpen ? 'SHOP_OPENED' : 'SHOP_CLOSED',
    entity: 'Shop',
    entityId: shopId,
    details: { isOpen },
  });

  const payload = {
    shopId: String(updated._id),
    isOpen: updated.isOpen !== false,
    updatedAt: new Date(updated.updatedAt || Date.now()).toISOString(),
  };

  invalidateMarketplaceCache();
  emitShopStatusChanged(payload);

  return {
    id: String(updated._id),
    name: updated.name,
    isOpen: payload.isOpen,
    updatedAt: payload.updatedAt,
  };
}

export async function listShopMembers(shopId: string) {
  const members = await ShopMemberModel.find({ shopId }).sort({ joinedAt: 1 }).lean();
  const userIds = members.map((m) => m.userId);
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('_id name phone email createdAt')
    .lean();
  const userMap = new Map(users.map((u) => [u._id, { ...u, id: u._id }]));

  return members.map((m) => ({
    ...m,
    id: m._id,
    user: userMap.get(m.userId) || null,
  }));
}

export async function addStaffMember(
  shopId: string,
  callerUserId: string,
  input: {
    name: string;
    phone: string;
    role: 'STAFF' | 'CASHIER' | 'MANAGER' | 'INVENTORY_STAFF' | 'REPORTS_VIEWER';
    password: string;
  }
) {
  const maxAllowed = 10;
  const currentMemberCount = await ShopMemberModel.countDocuments({ shopId, status: 'ACTIVE' });

  if (currentMemberCount >= maxAllowed) {
    throw new Error(`Staff limit reached (${maxAllowed} members maximum).`);
  }

  return await withTransaction(async (session) => {
    let user = await UserModel.findOne({ phone: input.phone.trim() });

    if (!user) {
      const passwordHash = await bcrypt.hash(input.password, 10);
      const [newUser] = await UserModel.create(
        [
          {
            _id: uuidv4(),
            name: input.name.trim(),
            phone: input.phone.trim(),
            passwordHash,
          },
        ],
        session ? { session } : {}
      );
      user = newUser;
    }

    const existingMember = await ShopMemberModel.findOne({
      shopId,
      userId: user.id,
    });

    if (existingMember) {
      throw new Error('This user is already a member of this shop.');
    }

    const [membership] = await ShopMemberModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId: user.id,
          role: input.role,
          status: 'ACTIVE',
        },
      ],
      session ? { session } : {}
    );

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId: callerUserId,
          action: 'STAFF_ADDED',
          entity: 'ShopMember',
          entityId: membership.id,
          details: { staffName: input.name, role: input.role },
        },
      ],
      session ? { session } : {}
    );

    return {
      ...membership.toJSON(),
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
      },
    };
  });
}

export async function getShopDashboardStats(shopId: string) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const [
    todaySalesAgg,
    productCount,
    lowStockCount,
    customers,
    recentSalesDocs,
  ] = await Promise.all([
    SaleModel.aggregate([
      {
        $match: {
          shopId,
          status: 'COMPLETED',
          createdAt: { $gte: todayStart, $lte: todayEnd },
        },
      },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$totalAmount' },
          count: { $sum: 1 },
        },
      },
    ]),
    ProductModel.countDocuments({ shopId, isActive: true }),
    ProductModel.countDocuments({
      shopId,
      isActive: true,
      $expr: { $lte: ['$currentStock', '$lowStockThreshold'] },
    }),
    CustomerModel.find({ shopId }).lean(),
    SaleModel.find({ shopId }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);

  const todaySales = todaySalesAgg[0] ? toNumber(todaySalesAgg[0].totalAmount) : 0;
  const todayBills = todaySalesAgg[0] ? todaySalesAgg[0].count : 0;

  let totalCustomerCredit = 0;
  for (const c of customers) {
    const bal = toNumber(c.currentBalance);
    if (bal > 0) totalCustomerCredit += bal;
  }

  // Populate customer for recentSales
  const customerIds = recentSalesDocs.map((s) => s.customerId).filter((id): id is string => Boolean(id));
  const saleCustomers = await CustomerModel.find({ _id: { $in: customerIds } })
    .select('_id name phone')
    .lean();
  const customerMap = new Map((saleCustomers as any[]).map((c) => [c._id, { name: c.name, phone: c.phone }]));

  const recentSales = recentSalesDocs.map((s: any) => ({
    ...s,
    id: s._id,
    subtotal: toNumber(s.subtotal),
    taxAmount: toNumber(s.taxAmount),
    discountAmount: toNumber(s.discountAmount),
    totalAmount: toNumber(s.totalAmount),
    paidAmount: toNumber(s.paidAmount),
    changeAmount: s.changeAmount ? toNumber(s.changeAmount) : 0,
    customer: s.customerId ? customerMap.get(s.customerId) || null : null,
  }));

  return {
    todaySales,
    todayBills,
    totalProducts: productCount,
    lowStockCount,
    totalCustomerCredit,
    recentSales,
  };
}

export async function getShopSubscriptionOverview(shopId: string) {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [subscription, plans, payments, productsCount, activeStaffCount, monthlySalesCount] =
    await Promise.all([
      SubscriptionModel.findOne({ shopId }).lean(),
      SubscriptionPlanModel.find({ isActive: { $ne: false } }).sort({ displayOrder: 1 }).lean(),
      PlatformPaymentModel.find({ shopId }).sort({ createdAt: -1 }).limit(25).lean(),
      ProductModel.countDocuments({ shopId, isActive: true }),
      ShopMemberModel.countDocuments({ shopId, status: 'ACTIVE' }),
      SaleModel.countDocuments({ shopId, status: 'COMPLETED', createdAt: { $gte: monthStart } }),
    ]);

  const currentPlan = subscription?.planId
    ? plans.find((p) => p._id === subscription.planId) || null
    : plans.find((p) => p.code === (subscription?.planCode || 'FREE_TRIAL')) || null;

  return {
    subscription: subscription
      ? {
          id: subscription._id,
          planId: subscription.planId || null,
          planCode: subscription.planCode,
          planName: currentPlan?.name || subscription.planCode,
          status: subscription.status,
          billingCycle: subscription.billingCycle,
          startsAt: subscription.startsAt,
          expiresAt: subscription.expiresAt || null,
          cancelledAt: subscription.cancelledAt || null,
          amount: toNumber(subscription.amount),
          features: (currentPlan as any)?.features || [],
          limits: (currentPlan as any)?.limits || null,
        }
      : null,
    usage: {
      productsCount,
      activeStaffCount,
      monthlySalesCount,
    },
    plans: plans.map((p: any) => ({
      id: p._id,
      code: p.code,
      name: p.name,
      description: p.description || null,
      monthlyPrice: toNumber(p.monthlyPrice),
      annualPrice: toNumber(p.annualPrice),
      features: Array.isArray(p.features) ? p.features : [],
      limits: p.limits || null,
    })),
    payments: payments.map((pm: any) => ({
      id: pm._id,
      invoiceNumber: pm.invoiceNumber || null,
      amount: toNumber(pm.amount),
      currency: pm.currency || 'INR',
      status: pm.status,
      paymentMethod: pm.paymentMethod || null,
      billingCycle: pm.billingCycle || null,
      createdAt: pm.createdAt,
    })),
    onlineBillingConfigured: Boolean(process.env.RAZORPAY_KEY_ID || process.env.STRIPE_SECRET_KEY),
  };
}
