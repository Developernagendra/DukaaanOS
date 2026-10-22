import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma.js';
import { generateToken } from '../../utils/jwt.js';

export const defaultCategories = [
  'General Kirana',
  'Grains, Atta & Dal',
  'Spices & Masala',
  'Edible Oils & Ghee',
  'Dairy & Bread',
  'Snacks & Namkeen',
  'Beverages & Cold Drinks',
  'Personal Care & Soaps',
  'Household & Cleaning',
];

export async function registerUser(input: {
  name: string;
  phone?: string;
  email?: string;
  password: string;
  shopName?: string;
  language?: 'en' | 'hi';
}) {
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        ...(input.email ? [{ email: input.email }] : []),
        ...(input.phone ? [{ phone: input.phone }] : []),
      ],
    },
  });

  if (existingUser) {
    throw new Error('A user with this mobile number or email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  // Execute user and initial shop creation inside transaction
  return await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email || null,
        phone: input.phone || null,
        passwordHash,
      },
    });

    let shop = null;
    if (input.shopName) {
      shop = await tx.shop.create({
        data: {
          name: input.shopName,
          phone: input.phone || '0000000000',
          email: input.email || null,
          language: input.language || 'hi',
          currency: 'INR',
          invoicePrefix: 'INV-',
          members: {
            create: {
              userId: user.id,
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
      });

      await tx.auditLog.create({
        data: {
          shopId: shop.id,
          userId: user.id,
          action: 'SHOP_CREATED_ONBOARDING',
          entity: 'Shop',
          entityId: shop.id,
          details: { shopName: input.shopName },
        },
      });
    }

    const token = generateToken({
      userId: user.id,
      isSuperAdmin: user.isSuperAdmin,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        isSuperAdmin: user.isSuperAdmin,
        createdAt: user.createdAt,
      },
      token,
      shop,
    };
  });
}

export async function loginUser(input: { identifier: string; password: string }) {
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ phone: input.identifier }, { email: input.identifier }],
    },
    include: {
      memberships: {
        where: { status: 'ACTIVE' },
        include: {
          shop: true,
        },
      },
    },
  });

  if (!user) {
    throw new Error('Invalid mobile number/email or password.');
  }

  const isValidPassword = await bcrypt.compare(input.password, user.passwordHash);
  if (!isValidPassword) {
    throw new Error('Invalid mobile number/email or password.');
  }

  const token = generateToken({
    userId: user.id,
    isSuperAdmin: user.isSuperAdmin,
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      isSuperAdmin: user.isSuperAdmin,
      createdAt: user.createdAt,
    },
    token,
    shops: user.memberships.map((m) => ({
      membershipId: m.id,
      role: m.role,
      shop: m.shop,
    })),
  };
}

export async function getCurrentUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        where: { status: 'ACTIVE' },
        include: {
          shop: true,
        },
      },
    },
  });

  if (!user) {
    throw new Error('User not found.');
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      isSuperAdmin: user.isSuperAdmin,
      createdAt: user.createdAt,
    },
    shops: user.memberships.map((m) => ({
      membershipId: m.id,
      role: m.role,
      shop: m.shop,
    })),
  };
}
