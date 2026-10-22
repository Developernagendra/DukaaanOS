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

  // 4. Seed Realistic Kirana Products
  const categoriesMap = await prisma.productCategory.findMany({
    where: { shopId: shop.id },
  });
  const catByName = Object.fromEntries(categoriesMap.map((c) => [c.name, c.id]));

  const sampleProducts = [
    {
      name: 'Aashirvaad Shudh Chakki Atta 5kg',
      sku: 'ATT-5KG-01',
      barcode: '8901030382910',
      category: 'Grains, Atta & Dal',
      unit: 'PACK' as const,
      purchaseCost: 225.0,
      sellingPrice: 265.0,
      stock: 45,
      lowStockThreshold: 10,
    },
    {
      name: 'Tata Salt Vacuum Evaporated 1kg',
      sku: 'SLT-1KG-01',
      barcode: '8901058852334',
      category: 'General Kirana',
      unit: 'PACK' as const,
      purchaseCost: 22.0,
      sellingPrice: 28.0,
      stock: 60,
      lowStockThreshold: 15,
    },
    {
      name: 'Fortune Sunlite Refined Sunflower Oil 1L Pouch',
      sku: 'OIL-SUN-1L',
      barcode: '8906007281023',
      category: 'Edible Oils & Ghee',
      unit: 'PACK' as const,
      purchaseCost: 118.0,
      sellingPrice: 135.0,
      stock: 30,
      lowStockThreshold: 8,
    },
    {
      name: 'Amul Butter Pasteurised 500g',
      sku: 'BTR-500G-01',
      barcode: '8901262010054',
      category: 'Dairy & Bread',
      unit: 'PACK' as const,
      purchaseCost: 250.0,
      sellingPrice: 275.0,
      stock: 4, // Low stock on purpose to test alerts!
      lowStockThreshold: 6,
    },
    {
      name: 'Maggi 2-Minute Noodles 70g',
      sku: 'MAG-70G-01',
      barcode: '8901058857414',
      category: 'Snacks & Namkeen',
      unit: 'PACK' as const,
      purchaseCost: 11.5,
      sellingPrice: 14.0,
      stock: 120,
      lowStockThreshold: 24,
    },
    {
      name: 'Dettol Original Germ Protection Soap 125g',
      sku: 'SOP-DET-125',
      barcode: '8901396316206',
      category: 'Personal Care & Soaps',
      unit: 'PCS' as const,
      purchaseCost: 45.0,
      sellingPrice: 55.0,
      stock: 0, // Out of stock on purpose!
      lowStockThreshold: 10,
    },
  ];

  for (const item of sampleProducts) {
    const prod = await prisma.product.create({
      data: {
        shopId: shop.id,
        name: item.name,
        sku: item.sku,
        barcode: item.barcode,
        categoryId: catByName[item.category] || null,
        unit: item.unit,
        purchaseCost: item.purchaseCost,
        sellingPrice: item.sellingPrice,
        currentStock: item.stock,
        lowStockThreshold: item.lowStockThreshold,
      },
    });

    if (item.stock > 0) {
      await prisma.stockMovement.create({
        data: {
          shopId: shop.id,
          productId: prod.id,
          type: 'OPENING_STOCK',
          quantity: item.stock,
          previousStock: 0,
          newStock: item.stock,
          reason: 'Initial Opening Stock Entry',
          referenceType: 'OPENING_STOCK',
          referenceId: prod.id,
          createdByUserId: owner.id,
        },
      });
    }
  }

  console.log(`✅ Seed complete! Added ${sampleProducts.length} realistic Kirana products.`);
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

