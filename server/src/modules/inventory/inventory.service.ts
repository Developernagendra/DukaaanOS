import { Prisma, StockMovementType } from '@prisma/client';
import { prisma } from '../../config/prisma.js';

export async function getInventoryOverview(
  shopId: string,
  query: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    stockStatus?: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  // Overview summary metrics
  const allActiveProducts = await prisma.product.findMany({
    where: { shopId, isActive: true },
    select: {
      id: true,
      currentStock: true,
      purchaseCost: true,
      lowStockThreshold: true,
    },
  });

  let totalValuation = 0;
  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const p of allActiveProducts) {
    const stock = Number(p.currentStock);
    const cost = Number(p.purchaseCost);
    const threshold = Number(p.lowStockThreshold);

    totalValuation += Math.max(stock, 0) * cost;

    if (stock <= 0) {
      outOfStockCount++;
    } else if (stock <= threshold) {
      lowStockCount++;
      inStockCount++;
    } else {
      inStockCount++;
    }
  }

  // Filtered paginated list
  const where: Prisma.ProductWhereInput = {
    shopId,
    isActive: true,
  };

  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    where.OR = [
      { name: { contains: s, mode: 'insensitive' } },
      { sku: { contains: s, mode: 'insensitive' } },
      { barcode: { contains: s, mode: 'insensitive' } },
    ];
  }

  if (query.stockStatus === 'out_of_stock') {
    where.currentStock = { lte: 0 };
  } else if (query.stockStatus === 'in_stock') {
    where.currentStock = { gt: 0 };
  }

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
      orderBy: { currentStock: 'asc' }, // Prioritize low items
      skip,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);

  const items = products.map((p) => {
    const stock = Number(p.currentStock);
    const threshold = Number(p.lowStockThreshold);
    let status: 'in_stock' | 'low_stock' | 'out_of_stock' = 'in_stock';
    if (stock <= 0) {
      status = 'out_of_stock';
    } else if (stock <= threshold) {
      status = 'low_stock';
    }

    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      category: p.category,
      unit: p.unit,
      purchaseCost: Number(p.purchaseCost),
      sellingPrice: Number(p.sellingPrice),
      currentStock: stock,
      lowStockThreshold: threshold,
      stockStatus: status,
      stockValuation: stock * Number(p.purchaseCost),
      updatedAt: p.updatedAt,
    };
  });

  return {
    summary: {
      totalProducts: allActiveProducts.length,
      totalValuation: Math.round(totalValuation * 100) / 100,
      inStockCount,
      lowStockCount,
      outOfStockCount,
    },
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getStockMovements(
  shopId: string,
  query: {
    page?: number;
    limit?: number;
    productId?: string;
    type?: StockMovementType;
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 25, 1), 100);
  const skip = (page - 1) * limit;

  const where: Prisma.StockMovementWhereInput = {
    shopId,
  };

  if (query.productId) {
    where.productId = query.productId;
  }

  if (query.type) {
    where.type = query.type;
  }

  const [movements, total] = await Promise.all([
    prisma.stockMovement.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            unit: true,
          },
        },
        createdByUser: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.stockMovement.count({ where }),
  ]);

  return {
    items: movements,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function adjustStock(
  shopId: string,
  userId: string,
  input: {
    productId: string;
    action: 'ADD' | 'REDUCE' | 'DAMAGED_EXPIRED' | 'SET_COUNT';
    quantity: number;
    reason: string;
  }
) {
  return await prisma.$transaction(async (tx) => {
    // 1. Fetch product with row-lock awareness
    const product = await tx.product.findFirst({
      where: { id: input.productId, shopId },
    });

    if (!product) {
      throw new Error('Product not found in this shop.');
    }

    const previousStock = Number(product.currentStock);
    let newStock = previousStock;
    let quantityDelta = 0;
    let movementType: StockMovementType = 'ADJUSTMENT_UP';

    switch (input.action) {
      case 'ADD':
        quantityDelta = input.quantity;
        newStock = previousStock + input.quantity;
        movementType = 'ADJUSTMENT_UP';
        break;

      case 'REDUCE':
        quantityDelta = -input.quantity;
        newStock = previousStock - input.quantity;
        movementType = 'ADJUSTMENT_DOWN';
        break;

      case 'DAMAGED_EXPIRED':
        quantityDelta = -input.quantity;
        newStock = previousStock - input.quantity;
        movementType = 'DAMAGED_EXPIRED';
        break;

      case 'SET_COUNT':
        newStock = input.quantity;
        quantityDelta = newStock - previousStock;
        movementType = quantityDelta >= 0 ? 'ADJUSTMENT_UP' : 'ADJUSTMENT_DOWN';
        break;
    }

    // 2. Prevent negative stock
    if (newStock < 0) {
      throw new Error(
        `Negative stock rejected. Adjustment would result in ${newStock} ${product.unit}. Current stock is ${previousStock} ${product.unit}.`
      );
    }

    // 3. Atomically update product stock
    const updatedProduct = await tx.product.update({
      where: { id: product.id },
      data: {
        currentStock: newStock,
      },
    });

    // 4. Create immutable StockMovement audit record
    const movement = await tx.stockMovement.create({
      data: {
        shopId,
        productId: product.id,
        type: movementType,
        quantity: quantityDelta,
        previousStock,
        newStock,
        reason: input.reason.trim(),
        referenceType: 'MANUAL_ADJUSTMENT',
        createdByUserId: userId,
      },
      include: {
        product: { select: { id: true, name: true, unit: true } },
        createdByUser: { select: { id: true, name: true } },
      },
    });

    // 5. Audit log
    await tx.auditLog.create({
      data: {
        shopId,
        userId,
        action: 'STOCK_ADJUSTED',
        entity: 'Product',
        entityId: product.id,
        details: {
          action: input.action,
          quantityDelta,
          previousStock,
          newStock,
          reason: input.reason,
        },
      },
    });

    return {
      product: updatedProduct,
      movement,
    };
  });
}
