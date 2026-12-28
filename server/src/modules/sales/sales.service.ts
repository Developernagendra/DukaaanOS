import { withTransaction, uuidv4, toNumber, toDecimal128 } from '../../config/database.js';
import {
  SaleModel,
  PaymentModel,
  ProductModel,
  CategoryModel,
  CustomerModel,
  CustomerLedgerEntryModel,
  StockMovementModel,
  ShopModel,
  AuditLogModel,
  IdempotencyKeyModel,
  UserModel,
  PaymentMethod,
  DiscountType,
  Unit,
} from '../../models/index.js';

const roundPaise = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;

export async function searchPosProducts(
  shopId: string,
  query: { search?: string; categoryId?: string; limit?: number }
) {
  const limit = Math.min(Math.max(Number(query.limit) || 40, 1), 100);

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
    const matchingCategories = await CategoryModel.find({
      shopId,
      name: { $regex: regex },
    })
      .select('_id')
      .lean();
    const matchingCategoryIds = matchingCategories.map((c) => c._id);

    const orClauses: any[] = [
      { name: { $regex: regex } },
      { sku: { $regex: regex } },
      { barcode: { $regex: regex } },
    ];
    if (matchingCategoryIds.length > 0) {
      orClauses.push({ categoryId: { $in: matchingCategoryIds } });
    }
    filter.$or = orClauses;
  }

  const products = await ProductModel.find(filter)
    .sort({ name: 1 })
    .limit(limit)
    .lean();

  const categoryIds = Array.from(
    new Set(products.map((p) => p.categoryId).filter((id): id is string => Boolean(id)))
  );
  const categories =
    categoryIds.length > 0
      ? await CategoryModel.find({ shopId, _id: { $in: categoryIds } })
          .select('_id name')
          .lean()
      : [];
  const categoryMap = new Map(
    categories.map((c) => [c._id, { id: c._id, name: c.name }])
  );

  return products.map((p) => {
    const images: string[] = [];
    const seenImages = new Set<string>();
    if (Array.isArray(p.images)) {
      for (const rawUrl of p.images) {
        if (typeof rawUrl === 'string') {
          const trimmed = rawUrl.trim();
          if (trimmed && !seenImages.has(trimmed)) {
            seenImages.add(trimmed);
            images.push(trimmed);
          }
        }
      }
    }
    const primaryImageUrl =
      typeof p.imageUrl === 'string' && p.imageUrl.trim().length > 0
        ? p.imageUrl.trim()
        : images[0] || null;

    return {
      id: p._id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      categoryId: p.categoryId || null,
      category: p.categoryId ? categoryMap.get(p.categoryId) || null : null,
      unit: p.unit,
      purchaseCost: toNumber(p.purchaseCost),
      sellingPrice: toNumber(p.sellingPrice),
      mrp: p.mrp != null ? toNumber(p.mrp) : null,
      currentStock: toNumber(p.currentStock),
      lowStockThreshold: toNumber(p.lowStockThreshold),
      imageUrl: primaryImageUrl,
      images,
      variants: Array.isArray(p.variants) ? p.variants : [],
    };
  });
}

export async function createSale(
  shopId: string,
  userId: string,
  input: {
    items: Array<{
      productId: string;
      quantity: number;
      discount?: number;
      taxRate?: number;
    }>;
    discountType?: 'PERCENT' | 'FIXED' | null;
    discountValue?: number;
    taxRate?: number;
    paymentMethod: PaymentMethod;
    payments?: Array<{
      method: PaymentMethod;
      amount: number;
      referenceNumber?: string | null;
      notes?: string | null;
    }>;
    customerId?: string | null;
    notes?: string | null;
    idempotencyKey?: string | null;
  }
) {
  // 1. Idempotency Check
  if (input.idempotencyKey) {
    const existingKey = await IdempotencyKeyModel.findOne({
      shopId,
      key: input.idempotencyKey,
    });

    if (existingKey) {
      return { sale: existingKey.responseBody, isCached: true };
    }
  }

  // 2. Fetch authoritative products from database
  const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
  const products = await ProductModel.find({
    $or: [{ _id: { $in: productIds } }, { id: { $in: productIds } }],
    shopId,
    isActive: true,
  }).lean();

  const productMap = new Map();
  for (const p of products) {
    if (p._id) productMap.set(p._id, p);
    if ((p as any).id) productMap.set((p as any).id, p);
  }

  // Verify all products exist and check stock availability
  for (const item of input.items) {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new Error(`Product with ID "${item.productId}" not found or inactive in this shop.`);
    }

    const availableStock = toNumber(product.currentStock);
    if (item.quantity > availableStock) {
      throw new Error(
        `Insufficient stock for "${product.name}". Requested: ${item.quantity} ${product.unit}, Available: ${availableStock} ${product.unit}.`
      );
    }
  }

  // 3. Authoritative Calculations (Server-side price protection)
  let subtotal = 0;
  let totalLineDiscounts = 0;

  const processedItems = input.items.map((item) => {
    const product = productMap.get(item.productId)!;
    const unitPrice = toNumber(product.sellingPrice);
    const costPrice = toNumber(product.purchaseCost);
    const lineDiscount = roundPaise(item.discount || 0);

    const lineSubtotal = roundPaise(unitPrice * item.quantity);
    const lineTaxRate = Number(item.taxRate || 0);
    const taxableLineAmount = Math.max(0, lineSubtotal - lineDiscount);
    const lineTaxAmount = roundPaise(taxableLineAmount * (lineTaxRate / 100));
    const lineTotal = roundPaise(taxableLineAmount + lineTaxAmount);

    subtotal += lineSubtotal;
    totalLineDiscounts += lineDiscount;

    return {
      productId: product._id,
      productName: product.name,
      sku: product.sku || null,
      unit: product.unit as Unit,
      quantity: item.quantity,
      unitPrice: toDecimal128(unitPrice),
      costPriceSnapshot: toDecimal128(costPrice),
      discount: toDecimal128(lineDiscount),
      taxRate: lineTaxRate,
      taxAmount: toDecimal128(lineTaxAmount),
      totalPrice: toDecimal128(lineTotal),
    };
  });

  subtotal = roundPaise(subtotal);
  totalLineDiscounts = roundPaise(totalLineDiscounts);

  // Bill-level discount calculation
  let billDiscount = 0;
  if (input.discountValue && input.discountValue > 0) {
    if (input.discountType === 'PERCENT') {
      const discountableAmount = Math.max(0, subtotal - totalLineDiscounts);
      billDiscount = roundPaise(discountableAmount * (input.discountValue / 100));
    } else {
      billDiscount = roundPaise(input.discountValue);
    }
  }

  const totalDiscountAmount = roundPaise(totalLineDiscounts + billDiscount);
  const taxableSubtotal = Math.max(0, subtotal - totalDiscountAmount);

  // Bill-level tax calculation
  const billTaxRate = Number(input.taxRate || 0);
  const billTaxAmount = roundPaise(taxableSubtotal * (billTaxRate / 100));

  const grandTotal = roundPaise(Math.max(0, taxableSubtotal + billTaxAmount));

  // 4. Payment & Credit Reconciliation Validation
  let totalPaid = 0;
  let paymentRecords: Array<{
    method: PaymentMethod;
    amount: number;
    referenceNumber?: string | null;
    notes?: string | null;
  }> = [];

  if (input.payments && input.payments.length > 0) {
    totalPaid = roundPaise(
      input.payments.reduce((acc, p) => acc + Number(p.amount), 0)
    );

    paymentRecords = input.payments.map((p) => ({
      method: p.method,
      amount: roundPaise(p.amount),
      referenceNumber: p.referenceNumber || null,
      notes: p.notes || null,
    }));
  } else if (input.paymentMethod !== 'CREDIT') {
    totalPaid = grandTotal;
    paymentRecords = [
      {
        method: input.paymentMethod,
        amount: grandTotal,
        referenceNumber: null,
        notes: null,
      },
    ];
  }

  const dueAmount = roundPaise(Math.max(0, grandTotal - totalPaid));
  let paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' = 'PAID';

  if (dueAmount > 0) {
    const isExplicitCredit =
      input.paymentMethod === 'CREDIT' ||
      (input.payments && input.payments.some((p) => p.method === 'CREDIT'));

    if (!isExplicitCredit) {
      throw new Error(
        `Payment amount mismatch. Total payable: ₹${grandTotal.toFixed(2)}, Recorded payments total: ₹${totalPaid.toFixed(2)}.`
      );
    }

    if (!input.customerId) {
      throw new Error('A customer must be selected to record a credit (Udhaar) sale.');
    }
    paymentStatus = totalPaid > 0 ? 'PARTIAL' : 'UNPAID';
  } else if (totalPaid > grandTotal + 0.05) {
    throw new Error(
      `Payment amount mismatch. Total payable: ₹${grandTotal.toFixed(2)}, Recorded payments total: ₹${totalPaid.toFixed(2)}.`
    );
  }

  // 5. Atomic Checkout Transaction
  const createdSaleResult = await withTransaction(async (session) => {
    // Validate customer belongs to this shop (prevents cross-tenant customer linkage)
    if (input.customerId) {
      const customer = await CustomerModel.findOne(
        { $or: [{ _id: input.customerId }, { id: input.customerId }], shopId },
        null,
        session ? { session } : {}
      );

      if (!customer) {
        throw new Error('Customer not found in this shop.');
      }

      if (dueAmount > 0) {
        const balanceBefore = toNumber(customer.currentBalance);
        const balanceAfter = roundPaise(balanceBefore + dueAmount);

        if (customer.creditLimit && balanceAfter > toNumber(customer.creditLimit)) {
          throw new Error(
            `Credit limit of ₹${toNumber(customer.creditLimit).toFixed(2)} exceeded for ${customer.name}. New outstanding balance would be ₹${balanceAfter.toFixed(2)}.`
          );
        }
      }
    }

    // Fetch shop and generate sequential invoice number atomically
    const shop = await ShopModel.findById(shopId, null, session ? { session } : {});

    if (!shop) {
      throw new Error('Shop not found.');
    }

    const invoiceSeq = shop.nextInvoiceNumber || 1;
    const prefix = shop.invoicePrefix || 'INV-';
    const invoiceNumber = `${prefix}${invoiceSeq}`;

    shop.nextInvoiceNumber = invoiceSeq + 1;
    await shop.save(session ? { session } : {});

    // Create Sale Record
    const saleId = uuidv4();
    const [sale] = await SaleModel.create(
      [
        {
          _id: saleId,
          shopId,
          invoiceNumber,
          customerId: input.customerId || null,
          subtotal: toDecimal128(subtotal),
          discountType: (input.discountType as DiscountType) || null,
          discountValue: input.discountValue || 0,
          discountAmount: toDecimal128(totalDiscountAmount),
          taxRate: billTaxRate,
          taxAmount: toDecimal128(billTaxAmount),
          totalAmount: toDecimal128(grandTotal),
          paidAmount: toDecimal128(totalPaid),
          dueAmount: toDecimal128(dueAmount),
          paymentStatus,
          paymentMethod: input.paymentMethod,
          status: 'COMPLETED',
          notes: input.notes?.trim() || null,
          createdByUserId: userId,
          items: processedItems,
        },
      ],
      session ? { session } : {}
    );

    // Create Payment documents
    const paymentDocs = paymentRecords.map((p) => ({
      _id: uuidv4(),
      shopId,
      saleId: sale.id,
      customerId: input.customerId || null,
      amount: toDecimal128(p.amount),
      method: p.method,
      referenceNumber: p.referenceNumber,
      notes: p.notes,
      recordedByUserId: userId,
    }));

    if (paymentDocs.length > 0) {
      await PaymentModel.insertMany(paymentDocs, session ? { session } : {});
    }

    // Update customer balance & create CustomerLedgerEntry if credit is involved
    if (dueAmount > 0 && input.customerId) {
      const customer = await CustomerModel.findOne(
        { $or: [{ _id: input.customerId }, { id: input.customerId }], shopId },
        null,
        session ? { session } : {}
      );

      if (customer) {
        const balanceBefore = toNumber(customer.currentBalance);
        const balanceAfter = roundPaise(balanceBefore + dueAmount);

        customer.currentBalance = toDecimal128(balanceAfter);
        await customer.save(session ? { session } : {});

        await CustomerLedgerEntryModel.create(
          [
            {
              _id: uuidv4(),
              shopId,
              customerId: customer.id,
              type: 'CREDIT_SALE',
              amount: toDecimal128(dueAmount),
              balanceBefore: toDecimal128(balanceBefore),
              balanceAfter: toDecimal128(balanceAfter),
              referenceType: 'SALE',
              referenceId: sale.id,
              notes: `Credit invoice #${invoiceNumber}`,
              createdByUserId: userId,
            },
          ],
          session ? { session } : {}
        );
      }
    }

    // 6. Atomically deduct inventory & record StockMovement for each item
    for (const item of input.items) {
      const product = await ProductModel.findOne(
        { $or: [{ _id: item.productId }, { id: item.productId }], shopId },
        null,
        session ? { session } : {}
      );
      if (!product) continue;

      const currentStock = toNumber(product.currentStock);
      const newStock = roundPaise(currentStock - item.quantity);

      if (newStock < 0) {
        throw new Error(
          `Concurrent sale conflict: Stock depleted for "${product.name}". Available: ${currentStock}, Requested: ${item.quantity}.`
        );
      }

      product.currentStock = newStock;
      await product.save(session ? { session } : {});

      await StockMovementModel.create(
        [
          {
            _id: uuidv4(),
            shopId,
            productId: product.id,
            type: 'SALE_OUT',
            quantity: -item.quantity,
            previousStock: currentStock,
            newStock,
            reason: `POS Sale Invoice #${invoiceNumber}`,
            referenceType: 'SALE',
            referenceId: sale.id,
            createdByUserId: userId,
          },
        ],
        session ? { session } : {}
      );
    }

    // 7. Audit Log
    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId,
          action: 'SALE_COMPLETED',
          entity: 'Sale',
          entityId: sale.id,
          details: {
            invoiceNumber,
            totalAmount: grandTotal,
            itemCount: processedItems.length,
            paymentMethod: input.paymentMethod,
          },
        },
      ],
      session ? { session } : {}
    );

    let customerInfo = null;
    if (sale.customerId) {
      const c = await CustomerModel.findById(sale.customerId).select('_id name phone').lean();
      if (c) customerInfo = { id: c._id, name: c.name, phone: c.phone };
    }

    const saleObj = sale.toJSON();
    return {
      ...saleObj,
      id: sale._id,
      subtotal: toNumber(saleObj.subtotal),
      discountValue: toNumber(saleObj.discountValue),
      discountAmount: toNumber(saleObj.discountAmount),
      taxRate: toNumber(saleObj.taxRate),
      taxAmount: toNumber(saleObj.taxAmount),
      totalAmount: toNumber(saleObj.totalAmount),
      paidAmount: toNumber(saleObj.paidAmount),
      dueAmount: toNumber(saleObj.dueAmount),
      items: (saleObj.items || []).map((i: any) => ({
        ...i,
        id: i._id || i.id,
        quantity: toNumber(i.quantity),
        unitPrice: toNumber(i.unitPrice),
        costPriceSnapshot: toNumber(i.costPriceSnapshot),
        discount: toNumber(i.discount),
        taxRate: toNumber(i.taxRate),
        taxAmount: toNumber(i.taxAmount),
        totalPrice: toNumber(i.totalPrice),
      })),
      payments: paymentDocs.map((p) => ({ ...p, id: p._id, amount: toNumber(p.amount) })),
      customer: customerInfo,
    };
  });

  // Record Idempotency Key if provided
  if (input.idempotencyKey) {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 1);

    await IdempotencyKeyModel.create({
      _id: uuidv4(),
      key: input.idempotencyKey,
      shopId,
      endpoint: '/api/v1/sales',
      requestPayloadHash: 'hash',
      responseStatusCode: 201,
      responseBody: createdSaleResult as any,
      expiresAt,
    }).catch(() => {});
  }

  return { sale: createdSaleResult, isCached: false };
}

export async function listSales(
  shopId: string,
  query: {
    page?: number;
    limit?: number;
    search?: string;
    startDate?: string;
    endDate?: string;
    paymentMethod?: PaymentMethod;
    status?: 'COMPLETED' | 'CANCELLED';
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter: any = { shopId };

  if (query.status) {
    filter.status = query.status;
  }

  if (query.paymentMethod) {
    filter.paymentMethod = query.paymentMethod;
  }

  if (query.startDate || query.endDate) {
    filter.createdAt = {};
    if (query.startDate) {
      filter.createdAt.$gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    const regex = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const matchingCustomers = await CustomerModel.find({
      shopId,
      $or: [{ name: { $regex: regex } }, { phone: { $regex: regex } }],
    })
      .select('_id')
      .lean();

    const customerIds = matchingCustomers.map((c) => c._id);

    filter.$or = [
      { invoiceNumber: { $regex: regex } },
      ...(customerIds.length > 0 ? [{ customerId: { $in: customerIds } }] : []),
    ];
  }

  const [sales, total] = await Promise.all([
    SaleModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    SaleModel.countDocuments(filter),
  ]);

  const customerIds = sales.map((s) => s.customerId).filter((id): id is string => Boolean(id));
  const userIds = sales.map((s) => s.createdByUserId).filter((id): id is string => Boolean(id));

  const [customers, users] = await Promise.all([
    CustomerModel.find({ _id: { $in: customerIds } })
      .select('_id name phone')
      .lean(),
    UserModel.find({ _id: { $in: userIds } })
      .select('_id name')
      .lean(),
  ]);

  const customerMap = new Map((customers as any[]).map((c) => [c._id, { id: c._id, name: c.name, phone: c.phone }]));
  const userMap = new Map((users as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));

  const items = sales.map((s) => ({
    ...s,
    id: s._id,
    subtotal: toNumber(s.subtotal),
    discountAmount: toNumber(s.discountAmount),
    taxAmount: toNumber(s.taxAmount),
    totalAmount: toNumber(s.totalAmount),
    paidAmount: toNumber(s.paidAmount),
    dueAmount: toNumber(s.dueAmount),
    customer: s.customerId ? customerMap.get(s.customerId) || null : null,
    createdByUser: s.createdByUserId ? userMap.get(s.createdByUserId) || null : null,
    _count: { items: s.items ? s.items.length : 0 },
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

export async function getSaleById(shopId: string, saleId: string) {
  const sale = await SaleModel.findOne({
    $or: [{ _id: saleId }, { id: saleId }],
    shopId,
  }).lean();

  if (!sale) {
    throw new Error('Sale invoice not found.');
  }

  const [payments, customer, user] = await Promise.all([
    PaymentModel.find({ saleId: sale._id }).lean(),
    sale.customerId ? CustomerModel.findById(sale.customerId).lean() : null,
    sale.createdByUserId ? UserModel.findById(sale.createdByUserId).select('_id name').lean() : null,
  ]);

  return {
    ...sale,
    id: sale._id,
    subtotal: toNumber(sale.subtotal),
    discountValue: toNumber(sale.discountValue),
    discountAmount: toNumber(sale.discountAmount),
    taxRate: toNumber(sale.taxRate),
    taxAmount: toNumber(sale.taxAmount),
    totalAmount: toNumber(sale.totalAmount),
    paidAmount: toNumber(sale.paidAmount),
    dueAmount: toNumber(sale.dueAmount),
    items: (sale.items || []).map((i) => ({
      ...i,
      id: i._id,
      quantity: toNumber(i.quantity),
      unitPrice: toNumber(i.unitPrice),
      costPriceSnapshot: toNumber(i.costPriceSnapshot),
      discount: toNumber(i.discount),
      taxRate: toNumber(i.taxRate),
      taxAmount: toNumber(i.taxAmount),
      totalPrice: toNumber(i.totalPrice),
    })),
    payments: payments.map((p) => ({
      ...p,
      id: p._id,
      amount: toNumber(p.amount),
    })),
    customer: customer ? { ...customer, id: customer._id, currentBalance: toNumber(customer.currentBalance) } : null,
    createdByUser: user ? { id: user._id, name: user.name } : null,
  };
}

export async function getSaleReceipt(shopId: string, saleId: string) {
  const [sale, shop] = await Promise.all([
    getSaleById(shopId, saleId),
    ShopModel.findOne({
      $or: [{ _id: shopId }, { id: shopId }],
    }).select('_id name legalName phone email address city state pincode logoUrl gstNumber currency language').lean(),
  ]);

  if (!sale) {
    throw new Error('Sale invoice not found.');
  }

  return {
    shop: shop ? { ...shop, id: shop._id } : { id: shopId, name: 'DukaanOS Store' },
    sale,
  };
}

export async function cancelSale(
  shopId: string,
  userId: string,
  saleId: string,
  reason: string
) {
  return await withTransaction(async (session) => {
    const sale = await SaleModel.findOne(
      { $or: [{ _id: saleId }, { id: saleId }], shopId },
      null,
      session ? { session } : {}
    );

    if (!sale) {
      throw new Error('Sale invoice not found.');
    }

    if (sale.status === 'CANCELLED') {
      throw new Error('This sale invoice has already been cancelled.');
    }

    // 1. Mark sale as CANCELLED
    sale.status = 'CANCELLED';
    sale.cancelledAt = new Date();
    sale.cancellationReason = reason.trim();
    await sale.save(session ? { session } : {});

    // 2. Restore stock for each item & write RETURN_IN StockMovement
    for (const item of sale.items || []) {
      if (item.productId) {
        const product = await ProductModel.findOne(
          { $or: [{ _id: item.productId }, { id: item.productId }], shopId },
          null,
          session ? { session } : {}
        );

        if (product) {
          const prevStock = toNumber(product.currentStock);
          const restoredStock = roundPaise(prevStock + Number(item.quantity));

          product.currentStock = restoredStock;
          await product.save(session ? { session } : {});

          await StockMovementModel.create(
            [
              {
                _id: uuidv4(),
                shopId,
                productId: product.id,
                type: 'RETURN_IN',
                quantity: item.quantity,
                previousStock: prevStock,
                newStock: restoredStock,
                reason: `Sale Cancelled Invoice #${sale.invoiceNumber}: ${reason.trim()}`,
                referenceType: 'SALE_CANCEL',
                referenceId: sale.id,
                createdByUserId: userId,
              },
            ],
            session ? { session } : {}
          );
        }
      }
    }

    // 3. Reverse customer credit in ledger if sale had outstanding credit
    const dueAmount = toNumber(sale.dueAmount);
    if (sale.customerId && dueAmount > 0) {
      const customer = await CustomerModel.findById(sale.customerId, null, session ? { session } : {});

      if (customer) {
        const balanceBefore = toNumber(customer.currentBalance);
        const creditReversed = dueAmount;
        const balanceAfter = roundPaise(Math.max(0, balanceBefore - creditReversed));

        customer.currentBalance = toDecimal128(balanceAfter);
        await customer.save(session ? { session } : {});

        await CustomerLedgerEntryModel.create(
          [
            {
              _id: uuidv4(),
              shopId,
              customerId: customer.id,
              type: 'RETURN_CREDIT',
              amount: toDecimal128(creditReversed),
              balanceBefore: toDecimal128(balanceBefore),
              balanceAfter: toDecimal128(balanceAfter),
              referenceType: 'SALE_CANCEL',
              referenceId: sale.id,
              notes: `Credit reversed for cancelled invoice #${sale.invoiceNumber}: ${reason.trim()}`,
              createdByUserId: userId,
            },
          ],
          session ? { session } : {}
        );
      }
    }

    // 4. Audit log
    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId,
          action: 'SALE_CANCELLED',
          entity: 'Sale',
          entityId: sale.id,
          details: {
            invoiceNumber: sale.invoiceNumber,
            totalAmount: toNumber(sale.totalAmount),
            reason: reason.trim(),
          },
        },
      ],
      session ? { session } : {}
    );

    return sale.toJSON();
  });
}
