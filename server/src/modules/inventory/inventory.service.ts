import { withTransaction, uuidv4, toNumber } from '../../config/database.js';
import {
  ProductModel,
  CategoryModel,
  StockMovementModel,
  UserModel,
  AuditLogModel,
  StockMovementType,
} from '../../models/index.js';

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
  const allActiveProducts = await ProductModel.find({ shopId, isActive: true })
    .select('_id currentStock purchaseCost lowStockThreshold')
    .lean();

  let totalValuation = 0;
  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const p of allActiveProducts) {
    const stock = toNumber(p.currentStock);
    const cost = toNumber(p.purchaseCost);
    const threshold = toNumber(p.lowStockThreshold);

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
  const filter: any = {
    shopId,
    isActive: true,
  };

  if (query.categoryId) {
    filter.categoryId = query.categoryId;
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    const regex = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { name: { $regex: regex } },
      { sku: { $regex: regex } },
      { barcode: { $regex: regex } },
    ];
  }

  if (query.stockStatus === 'out_of_stock') {
    filter.currentStock = { $lte: 0 };
  } else if (query.stockStatus === 'in_stock') {
    filter.currentStock = { $gt: 0 };
  } else if (query.stockStatus === 'low_stock') {
    filter.$expr = { $lte: ['$currentStock', '$lowStockThreshold'] };
  }

  const [products, total] = await Promise.all([
    ProductModel.find(filter).sort({ currentStock: 1 }).skip(skip).limit(limit).lean(),
    ProductModel.countDocuments(filter),
  ]);

  const categoryIds = products.map((p) => p.categoryId).filter((id): id is string => Boolean(id));
  const categories = await CategoryModel.find({ _id: { $in: categoryIds } })
    .select('_id name')
    .lean();
  const categoryMap = new Map((categories as any[]).map((c) => [c._id, { id: c._id, name: c.name }]));

  const items = products.map((p) => {
    const stock = toNumber(p.currentStock);
    const threshold = toNumber(p.lowStockThreshold);
    let status: 'in_stock' | 'low_stock' | 'out_of_stock' = 'in_stock';
    if (stock <= 0) {
      status = 'out_of_stock';
    } else if (stock <= threshold) {
      status = 'low_stock';
    }

    return {
      id: p._id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      category: p.categoryId ? categoryMap.get(p.categoryId) || null : null,
      unit: p.unit,
      purchaseCost: toNumber(p.purchaseCost),
      sellingPrice: toNumber(p.sellingPrice),
      currentStock: stock,
      lowStockThreshold: threshold,
      stockStatus: status,
      stockValuation: stock * toNumber(p.purchaseCost),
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

  const filter: any = { shopId };

  if (query.productId) {
    filter.productId = query.productId;
  }

  if (query.type) {
    filter.type = query.type;
  }

  const [movements, total] = await Promise.all([
    StockMovementModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    StockMovementModel.countDocuments(filter),
  ]);

  const productIds = movements.map((m) => m.productId).filter((id): id is string => Boolean(id));
  const userIds = movements.map((m) => m.createdByUserId).filter((id): id is string => Boolean(id));

  const [products, users] = await Promise.all([
    ProductModel.find({ _id: { $in: productIds } })
      .select('_id name sku unit')
      .lean(),
    UserModel.find({ _id: { $in: userIds } })
      .select('_id name')
      .lean(),
  ]);

  const productMap = new Map((products as any[]).map((p) => [p._id, { id: p._id, name: p.name, sku: p.sku, unit: p.unit }]));
  const userMap = new Map((users as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));

  const items = movements.map((m) => ({
    ...m,
    id: m._id,
    quantity: toNumber(m.quantity),
    previousStock: toNumber(m.previousStock),
    newStock: toNumber(m.newStock),
    product: productMap.get(m.productId) || null,
    createdByUser: m.createdByUserId ? userMap.get(m.createdByUserId) || null : null,
  }));

  return {
    items,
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
  return await withTransaction(async (session) => {
    const qty = Number(input.quantity);
    if (!Number.isFinite(qty)) {
      throw new Error('Adjustment quantity must be a valid finite number.');
    }

    // 1. Fetch product
    const product = await ProductModel.findOne(
      {
        $or: [{ _id: input.productId }, { id: input.productId }],
        shopId,
      },
      null,
      session ? { session } : {}
    );

    if (!product) {
      throw new Error('Product not found in this shop.');
    }

    if (product.isActive === false) {
      throw new Error('Cannot adjust stock for an archived or inactive product.');
    }

    const previousStock = toNumber(product.currentStock);
    let newStock = previousStock;
    let quantityDelta = 0;
    let movementType: StockMovementType = 'ADJUSTMENT_UP';

    switch (input.action) {
      case 'ADD':
        quantityDelta = qty;
        newStock = previousStock + qty;
        movementType = 'ADJUSTMENT_UP';
        break;

      case 'REDUCE':
        quantityDelta = -qty;
        newStock = previousStock - qty;
        movementType = 'ADJUSTMENT_DOWN';
        break;

      case 'DAMAGED_EXPIRED':
        quantityDelta = -qty;
        newStock = previousStock - qty;
        movementType = 'DAMAGED_EXPIRED';
        break;

      case 'SET_COUNT':
        newStock = qty;
        quantityDelta = newStock - previousStock;
        movementType = quantityDelta >= 0 ? 'ADJUSTMENT_UP' : 'ADJUSTMENT_DOWN';
        break;
    }

    // Precision rounding to avoid JS floating point artifacts
    newStock = Math.round(newStock * 10000) / 10000;
    quantityDelta = Math.round(quantityDelta * 10000) / 10000;

    // 2. Prevent negative stock
    if (newStock < 0) {
      throw new Error(
        `Negative stock rejected. Adjustment would result in ${newStock} ${product.unit}. Current stock is ${previousStock} ${product.unit}.`
      );
    }

    // 3. Update product stock
    product.currentStock = newStock;
    await product.save(session ? { session } : {});

    // 4. Create immutable StockMovement audit record
    const movementId = uuidv4();
    const [movement] = await StockMovementModel.create(
      [
        {
          _id: movementId,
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
      ],
      session ? { session } : {}
    );

    // 5. Audit log
    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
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
      ],
      session ? { session } : {}
    );

    const user = await UserModel.findById(userId).select('_id name').lean();

    return {
      product: {
        ...product.toJSON(),
        currentStock: newStock,
        purchaseCost: toNumber(product.purchaseCost),
        sellingPrice: toNumber(product.sellingPrice),
      },
      movement: {
        ...movement.toJSON(),
        quantity: quantityDelta,
        previousStock,
        newStock,
        product: { id: product.id, name: product.name, unit: product.unit },
        createdByUser: user ? { id: user._id, name: user.name } : null,
      },
    };
  });
}
