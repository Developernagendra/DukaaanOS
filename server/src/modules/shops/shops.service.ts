import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma.js';
import { defaultCategories } from '../auth/auth.service.js';

export async function createShop(
  userId: string,
  input: {
    name: string;
    legalName?: string;
    phone: string;
    email?: string;
    address?: string;
    gstNumber?: string;
    language?: 'en' | 'hi';
    invoicePrefix?: string;
  }
) {
  return await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.create({
      data: {
        name: input.name,
        legalName: input.legalName,
        phone: input.phone,
        email: input.email || null,
        address: input.address,
        gstNumber: input.gstNumber || null,
        language: input.language || 'hi',
        invoicePrefix: input.invoicePrefix || 'INV-',
        members: {
          create: {
            userId,
            role: 'OWNER',
            status: 'ACTIVE',
          },
        },
        subscriptions: {
          create: {
            plan: 'FREE_TRIAL',
            status: 'TRIAL',
            maxStaff: 3,
          },
        },
        categories: {
          createMany: {
            data: defaultCategories.map((name) => ({ name })),
          },
        },
      },
      include: {
        subscriptions: true,
        categories: true,
      },
    });

    await tx.auditLog.create({
      data: {
        shopId: shop.id,
        userId,
        action: 'SHOP_CREATED',
        entity: 'Shop',
        entityId: shop.id,
        details: { shopName: input.name },
      },
    });

    return shop;
  });
}

export async function getUserShops(userId: string) {
  const memberships = await prisma.shopMember.findMany({
    where: {
      userId,
      status: 'ACTIVE',
    },
    include: {
      shop: {
        include: {
          subscriptions: {
            where: { status: { in: ['ACTIVE', 'TRIAL'] } },
            take: 1,
          },
        },
      },
    },
    orderBy: { joinedAt: 'asc' },
  });

  return memberships.map((m) => ({
    membershipId: m.id,
    role: m.role,
    shop: m.shop,
  }));
}

export async function getShopDetails(shopId: string) {
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    include: {
      subscriptions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
      _count: {
        select: {
          products: true,
          customers: true,
          members: true,
          sales: true,
        },
      },
    },
  });

  if (!shop) {
    throw new Error('Shop not found.');
  }

  return shop;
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
    gstNumber?: string | null;
    language?: 'en' | 'hi';
    invoicePrefix?: string;
    lowStockAlertDefault?: number;
  }
) {
  const updated = await prisma.shop.update({
    where: { id: shopId },
    data: {
      ...(data.name ? { name: data.name } : {}),
      ...(data.legalName !== undefined ? { legalName: data.legalName } : {}),
      ...(data.phone ? { phone: data.phone } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.gstNumber !== undefined ? { gstNumber: data.gstNumber } : {}),
      ...(data.language ? { language: data.language } : {}),
      ...(data.invoicePrefix ? { invoicePrefix: data.invoicePrefix } : {}),
      ...(data.lowStockAlertDefault !== undefined ? { lowStockAlertDefault: data.lowStockAlertDefault } : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      shopId,
      userId,
      action: 'SHOP_SETTINGS_UPDATED',
      entity: 'Shop',
      entityId: shopId,
      details: data,
    },
  });

  return updated;
}

export async function listShopMembers(shopId: string) {
  return await prisma.shopMember.findMany({
    where: { shopId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          createdAt: true,
        },
      },
    },
    orderBy: { joinedAt: 'asc' },
  });
}

export async function addStaffMember(
  shopId: string,
  callerUserId: string,
  input: {
    name: string;
    phone: string;
    role: 'STAFF' | 'CASHIER' | 'MANAGER';
    password: string;
  }
) {
  // Check subscription staff limit
  const activeSub = await prisma.subscription.findFirst({
    where: {
      shopId,
      status: { in: ['ACTIVE', 'TRIAL'] },
    },
  });

  const maxAllowed = activeSub?.maxStaff ?? 3;
  const currentMemberCount = await prisma.shopMember.count({
    where: { shopId, status: 'ACTIVE' },
  });

  if (currentMemberCount >= maxAllowed) {
    throw new Error(`Staff limit reached (${maxAllowed} members maximum for your current plan).`);
  }

  return await prisma.$transaction(async (tx) => {
    // Find or create user
    let user = await tx.user.findFirst({
      where: { phone: input.phone },
    });

    if (!user) {
      const passwordHash = await bcrypt.hash(input.password, 10);
      user = await tx.user.create({
        data: {
          name: input.name,
          phone: input.phone,
          passwordHash,
        },
      });
    }

    // Check if already a member
    const existingMember = await tx.shopMember.findUnique({
      where: {
        shopId_userId: {
          shopId,
          userId: user.id,
        },
      },
    });

    if (existingMember) {
      throw new Error('This user is already a member of this shop.');
    }

    const membership = await tx.shopMember.create({
      data: {
        shopId,
        userId: user.id,
        role: input.role,
        status: 'ACTIVE',
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        shopId,
        userId: callerUserId,
        action: 'STAFF_ADDED',
        entity: 'ShopMember',
        entityId: membership.id,
        details: { staffName: input.name, role: input.role },
      },
    });

    return membership;
  });
}

export async function getShopDashboardStats(shopId: string) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  // Fetch real counts and sums from PostgreSQL
  const [
    todaySalesAgg,
    productCount,
    lowStockCount,
    customerCreditAgg,
    recentSales,
  ] = await Promise.all([
    prisma.sale.aggregate({
      where: {
        shopId,
        status: 'COMPLETED',
        createdAt: {
          gte: todayStart,
          lte: todayEnd,
        },
      },
      _sum: {
        totalAmount: true,
      },
      _count: {
        id: true,
      },
    }),
    prisma.product.count({
      where: { shopId, isActive: true },
    }),
    prisma.product.count({
      where: {
        shopId,
        isActive: true,
        currentStock: {
          lte: prisma.product.fields.lowStockThreshold,
        },
      },
    }),
    prisma.customer.aggregate({
      where: {
        shopId,
        currentBalance: { gt: 0 },
      },
      _sum: {
        currentBalance: true,
      },
    }),
    prisma.sale.findMany({
      where: { shopId },
      include: {
        customer: { select: { name: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  return {
    todaySales: todaySalesAgg._sum.totalAmount || 0,
    todayBills: todaySalesAgg._count.id || 0,
    totalProducts: productCount,
    lowStockCount,
    totalCustomerCredit: customerCreditAgg._sum.currentBalance || 0,
    recentSales,
  };
}

