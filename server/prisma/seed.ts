import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const defaultCategories = [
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

async function main() {
  console.log('🌱 Starting DukaanOS Database Seeding (Development only)...');

  // Clean existing seed data
  await prisma.auditLog.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.productCategory.deleteMany();
  await prisma.shopMember.deleteMany();
  await prisma.shop.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Create Owner User
  const owner = await prisma.user.create({
    data: {
      name: 'Ramesh Sharma',
      phone: '9876543210',
      email: 'ramesh@sharmakiranastore.in',
      passwordHash,
    },
  });

  // 2. Create Shop
  const shop = await prisma.shop.create({
    data: {
      name: 'Sharma Kirana Store',
      legalName: 'Sharma Kirana & General Store Proprietary',
      phone: '9876543210',
      email: 'ramesh@sharmakiranastore.in',
      address: 'Shop No. 4, Main Market, Jaipur, Rajasthan',
      gstNumber: '08AAAAA0000A1Z5',
      language: 'hi',
      currency: 'INR',
      invoicePrefix: 'INV-',
      members: {
        create: {
          userId: owner.id,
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

  // 3. Create Cashier Staff
  const cashierPassword = await bcrypt.hash('cashierpassword', 10);
  const cashier = await prisma.user.create({
    data: {
      name: 'Mohan Kumar',
      phone: '9876543212',
      passwordHash: cashierPassword,
    },
  });

  await prisma.shopMember.create({
    data: {
      shopId: shop.id,
      userId: cashier.id,
      role: 'CASHIER',
      status: 'ACTIVE',
    },
  });

  console.log(`✅ Seed complete!`);
  console.log(`Owner Login: Phone "9876543210" / Password "password123"`);
  console.log(`Cashier Login: Phone "9876543212" / Password "cashierpassword"`);
  console.log(`Shop Created: "${shop.name}" (${shop.id})`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
