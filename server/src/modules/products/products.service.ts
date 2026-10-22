import { Prisma, Unit } from '@prisma/client';
import { prisma } from '../../config/prisma.js';

export async function listProducts(
  shopId: string,
  query: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    status?: 'all' | 'active' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'archived';
    sortBy?: 'name' | 'currentStock' | 'sellingPrice' | 'createdAt';
    sortOrder?: 'asc' | 'desc';
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const where: Prisma.ProductWhereInput = {
    shopId,
  };

  // Status Filter
  if (query.status === 'archived') {
    where.isActive = false;
  } else if (query.status === 'all') {
    // Show both active and archived
  } else {
    // Default: active products only
    where.isActive = true;

    if (query.status === 'out_of_stock') {
      where.currentStock = { lte: 0 };
    } else if (query.status === 'in_stock') {
      where.currentStock = { gt: 0 };
    }
  }

  // Category Filter
  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }

  // Search Filter (name, SKU, Barcode)
  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    where.OR = [
      { name: { contains: s, mode: 'insensitive' } },
      { sku: { contains: s, mode: 'insensitive' } },
      { barcode: { contains: s, mode: 'insensitive' } },
    ];
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput = {
    [query.sortBy || 'createdAt']: query.sortOrder || 'desc',
  };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
      orderBy,
      skip,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);

  // Compute low_stock flag in response for convenient UI rendering
  const itemsWithStatus = products.map((p) => {
    const stock = Number(p.currentStock);
    const threshold = Number(p.lowStockThreshold);
    let stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock' = 'in_stock';
    if (stock <= 0) {
      stockStatus = 'out_of_stock';
    } else if (stock <= threshold) {
      stockStatus = 'low_stock';
    }

    return {
      ...p,
      stockStatus,
      stockValuation: Number(p.currentStock) * Number(p.purchaseCost),
    };
  });

  return {
    items: itemsWithStatus,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function createProduct(
  shopId: string,
  userId: string,
  input: {
    name: string;
    sku?: string | null;
    barcode?: string | null;
    categoryId?: string | null;
    unit: Unit;
    purchaseCost: number;
    sellingPrice: number;
    openingStock: number;
    lowStockThreshold: number;
    expiryDate?: Date | null;
    batchNumber?: string | null;
    description?: string | null;
  }
) {
  // 1. Check SKU uniqueness in shop if provided
  if (input.sku) {
    const existingSku = await prisma.product.findFirst({
      where: { shopId, sku: input.sku },
    });
    if (existingSku) {
      throw new Error(`A product with SKU "${input.sku}" already exists in your shop.`);
    }
  }

  // 2. Check Barcode uniqueness in shop if provided
  if (input.barcode) {
    const existingBarcode = await prisma.product.findFirst({
      where: { shopId, barcode: input.barcode },
    });
    if (existingBarcode) {
      throw new Error(`A product with Barcode "${input.barcode}" already exists in your shop.`);
    }
  }

  // 3. Verify category belongs to shop if provided
  if (input.categoryId) {
    const cat = await prisma.productCategory.findFirst({
      where: { id: input.categoryId, shopId },
    });
    if (!cat) {
      throw new Error('Selected category does not exist in your shop.');
    }
  }

  // 4. Atomic Product & Opening Stock Movement creation
  return await prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        shopId,
        name: input.name,
        sku: input.sku,
        barcode: input.barcode,
        categoryId: input.categoryId,
        unit: input.unit,
        purchaseCost: input.purchaseCost,
        sellingPrice: input.sellingPrice,
        currentStock: input.openingStock,
        lowStockThreshold: input.lowStockThreshold,
        expiryDate: input.expiryDate,
        batchNumber: input.batchNumber,
        description: input.description,
      },
      include: {
        category: true,
      },
    });

    if (input.openingStock > 0) {
      await tx.stockMovement.create({
        data: {
          shopId,
          productId: product.id,
          type: 'OPENING_STOCK',
          quantity: input.openingStock,
          previousStock: 0,
          newStock: input.openingStock,
          reason: 'Initial Opening Stock Entry',
          referenceType: 'OPENING_STOCK',
          referenceId: product.id,
          createdByUserId: userId,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        shopId,
        userId,
        action: 'PRODUCT_CREATED',
        entity: 'Product',
        entityId: product.id,
        details: {
          name: product.name,
          sku: product.sku,
          sellingPrice: input.sellingPrice,
          openingStock: input.openingStock,
        },
      },
    });

    return product;
  });
}

export async function getProductById(shopId: string, productId: string) {
  const product = await prisma.product.findFirst({
    where: { id: productId, shopId },
    include: {
      category: true,
      stockMovements: {
        include: {
          createdByUser: {
            select: { id: true, name: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });

  if (!product) {
    throw new Error('Product not found.');
  }

  return {
    ...product,
    stockValuation: Number(product.currentStock) * Number(product.purchaseCost),
  };
}

export async function updateProduct(
  shopId: string,
  userId: string,
  productId: string,
  input: {
    name?: string;
    sku?: string | null;
    barcode?: string | null;
    categoryId?: string | null;
    unit?: Unit;
    purchaseCost?: number;
    sellingPrice?: number;
    lowStockThreshold?: number;
    expiryDate?: Date | null;
    batchNumber?: string | null;
    description?: string | null;
    isActive?: boolean;
  }
) {
  const existing = await prisma.product.findFirst({
    where: { id: productId, shopId },
  });

  if (!existing) {
    throw new Error('Product not found.');
  }

  // SKU uniqueness check if changed
  if (input.sku && input.sku !== existing.sku) {
    const skuDuplicate = await prisma.product.findFirst({
      where: {
        shopId,
        id: { not: productId },
        sku: input.sku,
      },
    });
    if (skuDuplicate) {
      throw new Error(`Another product with SKU "${input.sku}" already exists.`);
    }
  }

  // Barcode uniqueness check if changed
  if (input.barcode && input.barcode !== existing.barcode) {
    const barcodeDuplicate = await prisma.product.findFirst({
      where: {
        shopId,
        id: { not: productId },
        barcode: input.barcode,
      },
    });
    if (barcodeDuplicate) {
      throw new Error(`Another product with Barcode "${input.barcode}" already exists.`);
    }
  }

  // Update product fields (note: currentStock is NOT modified here)
  const updated = await prisma.product.update({
    where: { id: productId },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.sku !== undefined ? { sku: input.sku } : {}),
      ...(input.barcode !== undefined ? { barcode: input.barcode } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.unit ? { unit: input.unit } : {}),
      ...(input.purchaseCost !== undefined ? { purchaseCost: input.purchaseCost } : {}),
      ...(input.sellingPrice !== undefined ? { sellingPrice: input.sellingPrice } : {}),
      ...(input.lowStockThreshold !== undefined ? { lowStockThreshold: input.lowStockThreshold } : {}),
      ...(input.expiryDate !== undefined ? { expiryDate: input.expiryDate } : {}),
      ...(input.batchNumber !== undefined ? { batchNumber: input.batchNumber } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      category: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      shopId,
      userId,
      action: 'PRODUCT_UPDATED',
      entity: 'Product',
      entityId: productId,
      details: input,
    },
  });

  return updated;
}

export async function archiveProduct(shopId: string, userId: string, productId: string) {
  const existing = await prisma.product.findFirst({
    where: { id: productId, shopId },
  });

  if (!existing) {
    throw new Error('Product not found.');
  }

  const updated = await prisma.product.update({
    where: { id: productId },
    data: { isActive: false },
  });

  await prisma.auditLog.create({
    data: {
      shopId,
      userId,
      action: 'PRODUCT_ARCHIVED',
      entity: 'Product',
      entityId: productId,
      details: { name: existing.name },
    },
  });

  return { success: true, message: `Product "${existing.name}" archived successfully.`, product: updated };
}
