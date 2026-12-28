import { withTransaction, uuidv4, toNumber, toDecimal128 } from '../../config/database.js';
import { dispatchNotification } from '../notifications/notifications.service.js';
import {
  ProductModel,
  CategoryModel,
  StockMovementModel,
  AuditLogModel,
  UserModel,
  Unit,
} from '../../models/index.js';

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

  const filter: any = { shopId };

  // Status Filter
  if (query.status === 'archived') {
    filter.isActive = false;
  } else if (query.status === 'all') {
    // Show both active and archived
  } else {
    // Default: active products only
    filter.isActive = true;

    if (query.status === 'out_of_stock') {
      filter.currentStock = { $lte: 0 };
    } else if (query.status === 'in_stock') {
      filter.currentStock = { $gt: 0 };
    } else if (query.status === 'low_stock') {
      filter.$expr = { $lte: ['$currentStock', '$lowStockThreshold'] };
    }
  }

  // Category Filter
  if (query.categoryId) {
    filter.categoryId = query.categoryId;
  }

  // Search Filter (name, SKU, Barcode)
  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    const regex = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { name: { $regex: regex } },
      { sku: { $regex: regex } },
      { barcode: { $regex: regex } },
    ];
  }

  const sortField = query.sortBy || 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const sortOptions: any = { [sortField]: sortDirection };

  const [products, total] = await Promise.all([
    ProductModel.find(filter).sort(sortOptions).skip(skip).limit(limit).lean(),
    ProductModel.countDocuments(filter),
  ]);

  // Fetch categories for products
  const categoryIds = products.map((p) => p.categoryId).filter((id): id is string => Boolean(id));
  const categories = await CategoryModel.find({ _id: { $in: categoryIds } })
    .select('_id name')
    .lean();
  const categoryMap = new Map((categories as any[]).map((c) => [c._id, { id: c._id, name: c.name }]));

  // Compute low_stock flag in response for convenient UI rendering
  const itemsWithStatus = products.map((p) => {
    const stock = toNumber(p.currentStock);
    const threshold = toNumber(p.lowStockThreshold);
    const purchaseCost = toNumber(p.purchaseCost);
    const sellingPrice = toNumber(p.sellingPrice);
    const mrp = p.mrp != null ? toNumber(p.mrp) : null;

    let stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock' = 'in_stock';
    if (stock <= 0) {
      stockStatus = 'out_of_stock';
    } else if (stock <= threshold) {
      stockStatus = 'low_stock';
    }

    return {
      ...p,
      id: p._id,
      currentStock: stock,
      lowStockThreshold: threshold,
      purchaseCost,
      sellingPrice,
      mrp,
      stockStatus,
      stockValuation: stock * purchaseCost,
      category: p.categoryId ? categoryMap.get(p.categoryId) || null : null,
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
    mrp?: number | null;
    openingStock: number;
    lowStockThreshold: number;
    expiryDate?: Date | null;
    batchNumber?: string | null;
    productAttributes?: Record<string, string | number | boolean | null>;
    variants?: any[];
    sizeChart?: any;
    description?: string | null;
    imageUrl?: string | null;
    images?: string[];
    tags?: string[];
    isMarketplaceListed?: boolean;
  }
) {
  // 1. Check SKU uniqueness in shop if provided
  if (input.sku && input.sku.trim()) {
    const existingSku = await ProductModel.findOne({
      shopId,
      sku: input.sku.trim(),
    });
    if (existingSku) {
      throw new Error(`A product with SKU "${input.sku}" already exists in your shop.`);
    }
  }

  // 2. Check Barcode uniqueness in shop if provided
  if (input.barcode && input.barcode.trim()) {
    const existingBarcode = await ProductModel.findOne({
      shopId,
      barcode: input.barcode.trim(),
    });
    if (existingBarcode) {
      throw new Error(`A product with Barcode "${input.barcode}" already exists in your shop.`);
    }
  }

  // 3. Verify category belongs to shop if provided
  if (input.categoryId) {
    const cat = await CategoryModel.findOne({ _id: input.categoryId, shopId });
    if (!cat) {
      throw new Error('Selected category does not exist in your shop.');
    }
  }

  // 4. Atomic Product & Opening Stock Movement creation
  return await withTransaction(async (session) => {
    const productId = uuidv4();
    const trimmedSku = input.sku?.trim() || undefined;
    const trimmedBarcode = input.barcode?.trim() || undefined;
    const trimmedBatchNumber = input.batchNumber?.trim() || undefined;

    const [product] = await ProductModel.create(
      [
        {
          _id: productId,
          shopId,
          name: input.name.trim(),
          ...(trimmedSku ? { sku: trimmedSku } : {}),
          ...(trimmedBarcode ? { barcode: trimmedBarcode } : {}),
          categoryId: input.categoryId || null,
          unit: input.unit,
          purchaseCost: toDecimal128(input.purchaseCost),
          sellingPrice: toDecimal128(input.sellingPrice),
          mrp: input.mrp != null ? toDecimal128(input.mrp) : null,
          currentStock: input.openingStock,
          lowStockThreshold: input.lowStockThreshold,
          expiryDate: input.expiryDate || null,
          ...(trimmedBatchNumber ? { batchNumber: trimmedBatchNumber } : {}),
          productAttributes: input.productAttributes || {},
          variants: Array.isArray(input.variants) ? input.variants : [],
          sizeChart: input.sizeChart || null,
          description: input.description?.trim() || null,
          imageUrl: input.imageUrl?.trim() || null,
          images: input.images || [],
          tags: input.tags || [],
          isMarketplaceListed: input.isMarketplaceListed ?? true,
          moderationStatus: 'APPROVED',
          isActive: true,
        },
      ],
      session ? { session } : {}
    );

    if (input.openingStock > 0) {
      await StockMovementModel.create(
        [
          {
            _id: uuidv4(),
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
        ],
        session ? { session } : {}
      );
    }

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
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
      ],
      session ? { session } : {}
    );

    let category = null;
    if (product.categoryId) {
      const cat = await CategoryModel.findById(product.categoryId).lean();
      if (cat) {
        category = { id: cat._id, name: cat.name };
      }
    }

    return {
      ...product.toJSON(),
      category,
    };
  }).then(async (createdProduct: any) => {
    await dispatchNotification({
      recipientRole: 'ADMIN',
      shopId,
      title: `New Product Submitted: ${createdProduct.name}`,
      message: `A shopkeeper added "${createdProduct.name}" (₹${toNumber(createdProduct.sellingPrice).toFixed(2)}) to the catalog.`,
      type: 'PRODUCT',
      soundCategory: 'GENERAL',
      eventKey: `product:created:admin:${createdProduct.id || createdProduct._id}`,
      link: '/founder/moderation',
    }).catch(() => {});
    return createdProduct;
  });
}

export async function getProductById(shopId: string, productId: string) {
  const product = await ProductModel.findOne({ _id: productId, shopId }).lean();

  if (!product) {
    throw new Error('Product not found.');
  }

  const category = product.categoryId
    ? await CategoryModel.findById(product.categoryId).lean()
    : null;

  const stockMovements = await StockMovementModel.find({ shopId, productId })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  const userIds = stockMovements.map((m) => m.createdByUserId).filter((id): id is string => Boolean(id));
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('_id name')
    .lean();
  const userMap = new Map((users as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));

  const populatedMovements = stockMovements.map((m) => ({
    ...m,
    id: m._id,
    createdByUser: m.createdByUserId ? userMap.get(m.createdByUserId) || null : null,
  }));

  const currentStock = toNumber(product.currentStock);
  const purchaseCost = toNumber(product.purchaseCost);
  const sellingPrice = toNumber(product.sellingPrice);
  const mrp = product.mrp != null ? toNumber(product.mrp) : null;

  return {
    ...product,
    id: product._id,
    currentStock,
    purchaseCost,
    sellingPrice,
    mrp,
    lowStockThreshold: toNumber(product.lowStockThreshold),
    category: category ? { id: category._id, name: category.name } : null,
    stockMovements: populatedMovements,
    stockValuation: currentStock * purchaseCost,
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
    mrp?: number | null;
    lowStockThreshold?: number;
    expiryDate?: Date | null;
    batchNumber?: string | null;
    productAttributes?: Record<string, string | number | boolean | null>;
    variants?: any[];
    sizeChart?: any;
    description?: string | null;
    imageUrl?: string | null;
    images?: string[];
    tags?: string[];
    isMarketplaceListed?: boolean;
    isActive?: boolean;
  }
) {
  const existing = await ProductModel.findOne({ _id: productId, shopId });

  if (!existing) {
    throw new Error('Product not found.');
  }

  // SKU uniqueness check if changed
  if (input.sku && input.sku !== existing.sku) {
    const skuDuplicate = await ProductModel.findOne({
      shopId,
      _id: { $ne: productId },
      sku: input.sku.trim(),
    });
    if (skuDuplicate) {
      throw new Error(`Another product with SKU "${input.sku}" already exists.`);
    }
  }

  // Barcode uniqueness check if changed
  if (input.barcode && input.barcode !== existing.barcode) {
    const barcodeDuplicate = await ProductModel.findOne({
      shopId,
      _id: { $ne: productId },
      barcode: input.barcode.trim(),
    });
    if (barcodeDuplicate) {
      throw new Error(`Another product with Barcode "${input.barcode}" already exists.`);
    }
  }

  // Category validation if updating category
  if (input.categoryId) {
    const cat = await CategoryModel.findOne({ _id: input.categoryId, shopId });
    if (!cat) {
      throw new Error('Selected category does not exist in your shop.');
    }
  }

  // Update product fields (note: currentStock is NOT modified here)
  const updateData: any = {};
  const unsetData: any = {};
  if (input.name) updateData.name = input.name.trim();
  if (input.sku !== undefined) {
    const trimmed = input.sku?.trim();
    if (trimmed) updateData.sku = trimmed;
    else unsetData.sku = 1;
  }
  if (input.barcode !== undefined) {
    const trimmed = input.barcode?.trim();
    if (trimmed) updateData.barcode = trimmed;
    else unsetData.barcode = 1;
  }
  if (input.categoryId !== undefined) updateData.categoryId = input.categoryId || null;
  if (input.unit) updateData.unit = input.unit;
  if (input.purchaseCost !== undefined) updateData.purchaseCost = toDecimal128(input.purchaseCost);
  if (input.sellingPrice !== undefined) updateData.sellingPrice = toDecimal128(input.sellingPrice);
  if (input.mrp !== undefined) updateData.mrp = input.mrp != null ? toDecimal128(input.mrp) : null;
  if (input.lowStockThreshold !== undefined) updateData.lowStockThreshold = input.lowStockThreshold;
  if (input.expiryDate !== undefined) updateData.expiryDate = input.expiryDate || null;
  if (input.batchNumber !== undefined) {
    const trimmed = input.batchNumber?.trim();
    if (trimmed) updateData.batchNumber = trimmed;
    else unsetData.batchNumber = 1;
  }
  if (input.productAttributes !== undefined) updateData.productAttributes = input.productAttributes || {};
  if (input.variants !== undefined) updateData.variants = Array.isArray(input.variants) ? input.variants : [];
  if (input.sizeChart !== undefined) updateData.sizeChart = input.sizeChart || null;
  if (input.description !== undefined) updateData.description = input.description ? input.description.trim() : null;
  if (input.imageUrl !== undefined) updateData.imageUrl = input.imageUrl ? input.imageUrl.trim() : null;
  if (input.images !== undefined) updateData.images = input.images;
  if (input.tags !== undefined) updateData.tags = input.tags;
  if (input.isMarketplaceListed !== undefined) updateData.isMarketplaceListed = input.isMarketplaceListed;
  if (input.isActive !== undefined) updateData.isActive = input.isActive;

  const updateOps: any = {};
  if (Object.keys(updateData).length > 0) updateOps.$set = updateData;
  if (Object.keys(unsetData).length > 0) updateOps.$unset = unsetData;

  const updated = await ProductModel.findOneAndUpdate({ _id: productId, shopId }, updateOps, { returnDocument: 'after' }).lean();

  if (!updated) {
    throw new Error('Product not found.');
  }

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId,
    action: 'PRODUCT_UPDATED',
    entity: 'Product',
    entityId: productId,
    details: input,
  });

  const category = updated.categoryId
    ? await CategoryModel.findById(updated.categoryId).lean()
    : null;

  const updatedStock = toNumber(updated.currentStock);
  const updatedThreshold = toNumber(updated.lowStockThreshold);

  await dispatchNotification({
    recipientRole: 'ADMIN',
    shopId,
    title: `Product Updated: ${updated.name}`,
    message: `Updated pricing/details for "${updated.name}" (₹${toNumber(updated.sellingPrice).toFixed(2)}, stock: ${updatedStock}).`,
    type: 'PRODUCT',
    soundCategory: 'GENERAL',
    eventKey: `product:updated:${productId}:${Date.now()}`,
    link: '/founder/moderation',
  }).catch(() => {});

  if (updatedStock <= 0) {
    await dispatchNotification({
      shopId,
      recipientRole: 'SHOPKEEPER',
      title: `Out of Stock: ${updated.name}`,
      message: `"${updated.name}" is now out of stock. Restock to keep accepting orders.`,
      type: 'STOCK',
      soundCategory: 'GENERAL',
      priority: 'HIGH',
      eventKey: `stock:out:${productId}:${Date.now()}`,
      link: '/inventory',
    }).catch(() => {});
  } else if (updatedStock <= updatedThreshold) {
    await dispatchNotification({
      shopId,
      recipientRole: 'SHOPKEEPER',
      title: `Low Stock Alert: ${updated.name}`,
      message: `Only ${updatedStock} left for "${updated.name}" (threshold: ${updatedThreshold}).`,
      type: 'STOCK',
      soundCategory: 'GENERAL',
      eventKey: `stock:low:${productId}:${updatedStock}`,
      link: '/inventory',
    }).catch(() => {});
  }

  return {
    ...updated,
    id: updated._id,
    purchaseCost: toNumber(updated.purchaseCost),
    sellingPrice: toNumber(updated.sellingPrice),
    mrp: updated.mrp != null ? toNumber(updated.mrp) : null,
    currentStock: toNumber(updated.currentStock),
    lowStockThreshold: toNumber(updated.lowStockThreshold),
    category: category ? { id: category._id, name: category.name } : null,
  };
}

export async function archiveProduct(shopId: string, userId: string, productId: string) {
  const existing = await ProductModel.findOne({ _id: productId, shopId });

  if (!existing) {
    throw new Error('Product not found.');
  }

  existing.isActive = false;
  await existing.save();

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId,
    action: 'PRODUCT_ARCHIVED',
    entity: 'Product',
    entityId: productId,
    details: { name: existing.name },
  });

  await dispatchNotification({
    recipientRole: 'ADMIN',
    shopId,
    title: `Product Archived: ${existing.name}`,
    message: `"${existing.name}" was archived by the shopkeeper.`,
    type: 'PRODUCT',
    soundCategory: 'GENERAL',
    eventKey: `product:archived:${productId}:${Date.now()}`,
    link: '/founder/moderation',
  }).catch(() => {});

  return {
    success: true,
    message: `Product "${existing.name}" archived successfully.`,
    product: existing.toJSON(),
  };
}
