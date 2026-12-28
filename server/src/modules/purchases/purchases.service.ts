import { withTransaction, uuidv4, toNumber, toDecimal128 } from '../../config/database.js';
import {
  PurchaseModel,
  PurchaseReceiptModel,
  PurchaseReturnModel,
  ProductModel,
  SupplierModel,
  SupplierPaymentModel,
  SupplierLedgerEntryModel,
  StockMovementModel,
  AuditLogModel,
  IdempotencyKeyModel,
  UserModel,
  PaymentMethod,
  PurchaseStatus,
  Unit,
  StockMovementType,
  SupplierLedgerType,
} from '../../models/index.js';

const roundPaise = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;

export async function listPurchases(
  shopId: string,
  query: {
    supplierId?: string;
    paymentStatus?: 'PAID' | 'PARTIAL' | 'UNPAID';
    status?: 'COMPLETED' | 'CANCELLED';
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    limit?: number;
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter: any = { shopId };

  if (query.supplierId) {
    filter.supplierId = query.supplierId;
  }

  if (query.paymentStatus) {
    filter.paymentStatus = query.paymentStatus;
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.startDate || query.endDate) {
    filter.purchaseDate = {};
    if (query.startDate) {
      filter.purchaseDate.$gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.purchaseDate.$lte = end;
    }
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    const regex = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const matchingSuppliers = await SupplierModel.find({
      shopId,
      name: { $regex: regex },
    })
      .select('_id')
      .lean();

    const supplierIds = matchingSuppliers.map((sup) => sup._id);

    filter.$or = [
      { invoiceNumber: { $regex: regex } },
      { supplierInvoiceNumber: { $regex: regex } },
      ...(supplierIds.length > 0 ? [{ supplierId: { $in: supplierIds } }] : []),
    ];
  }

  const [purchases, total, aggregates] = await Promise.all([
    PurchaseModel.find(filter)
      .sort({ purchaseDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PurchaseModel.countDocuments(filter),
    PurchaseModel.aggregate([
      { $match: { shopId, status: 'COMPLETED' } },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$totalAmount' },
          paidAmount: { $sum: '$paidAmount' },
          dueAmount: { $sum: '$dueAmount' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const supplierIds = purchases.map((p) => p.supplierId).filter((id): id is string => Boolean(id));
  const userIds = purchases.map((p) => p.createdByUserId).filter((id): id is string => Boolean(id));

  const [suppliers, users] = await Promise.all([
    SupplierModel.find({ _id: { $in: supplierIds } })
      .select('_id name phone')
      .lean(),
    UserModel.find({ _id: { $in: userIds } })
      .select('_id name')
      .lean(),
  ]);

  const supplierMap = new Map((suppliers as any[]).map((s) => [s._id, { id: s._id, name: s.name, phone: s.phone }]));
  const userMap = new Map((users as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));

  const agg = aggregates[0] || { count: 0, totalAmount: 0, paidAmount: 0, dueAmount: 0 };

  return {
    purchases: purchases.map((p) => ({
      ...p,
      id: p._id,
      subtotal: toNumber(p.subtotal),
      discountAmount: toNumber(p.discountAmount),
      taxAmount: toNumber(p.taxAmount),
      totalAmount: toNumber(p.totalAmount),
      paidAmount: toNumber(p.paidAmount),
      dueAmount: toNumber(p.dueAmount),
      supplier: p.supplierId ? supplierMap.get(p.supplierId) || null : null,
      createdByUser: p.createdByUserId ? userMap.get(p.createdByUserId) || null : null,
      items: (p.items || []).map((it) => ({
        ...it,
        quantity: toNumber(it.quantity),
        unitCost: toNumber(it.unitCost),
        discount: toNumber(it.discount),
        taxRate: toNumber(it.taxRate),
        taxAmount: toNumber(it.taxAmount),
        totalCost: toNumber(it.totalCost),
      })),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    summary: {
      totalCompletedPurchases: agg.count || 0,
      totalPurchasedAmount: roundPaise(toNumber(agg.totalAmount)),
      totalPaidAmount: roundPaise(toNumber(agg.paidAmount)),
      totalDueAmount: roundPaise(toNumber(agg.dueAmount)),
    },
  };
}

export async function getPurchaseById(shopId: string, purchaseId: string) {
  const purchase = await PurchaseModel.findOne({ _id: purchaseId, shopId }).lean();

  if (!purchase) {
    return null;
  }

  const [supplier, payments, stockMovements, receipts, returns, user] = await Promise.all([
    purchase.supplierId
      ? SupplierModel.findById(purchase.supplierId)
        .select('_id name contactPerson phone email gstNumber currentBalance')
        .lean()
      : null,
    SupplierPaymentModel.find({ purchaseId, shopId }).sort({ createdAt: -1 }).lean(),
    StockMovementModel.find({ purchaseId, shopId }).sort({ createdAt: -1 }).lean(),
    PurchaseReceiptModel.find({ purchaseId, shopId }).sort({ createdAt: -1 }).lean(),
    PurchaseReturnModel.find({ purchaseId, shopId }).sort({ createdAt: -1 }).lean(),
    purchase.createdByUserId ? UserModel.findById(purchase.createdByUserId).select('_id name').lean() : null,
  ]);

  const paymentUserIds = payments.map((p) => p.recordedByUserId).filter((id): id is string => Boolean(id));
  const paymentUsers = await UserModel.find({ _id: { $in: paymentUserIds } })
    .select('_id name')
    .lean();
  const paymentUserMap = new Map((paymentUsers as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));

  const productIds = (purchase.items || []).map((i) => i.productId).filter((id): id is string => Boolean(id));
  const products = await ProductModel.find({ _id: { $in: productIds } })
    .select('_id name sku barcode currentStock')
    .lean();
  const productMap = new Map((products as any[]).map((p) => [p._id, { ...p, id: p._id, currentStock: toNumber(p.currentStock) }]));

  return {
    ...purchase,
    id: purchase._id,
    subtotal: toNumber(purchase.subtotal),
    discountAmount: toNumber(purchase.discountAmount),
    taxAmount: toNumber(purchase.taxAmount),
    totalAmount: toNumber(purchase.totalAmount),
    paidAmount: toNumber(purchase.paidAmount),
    dueAmount: toNumber(purchase.dueAmount),
    items: (purchase.items || []).map((it) => ({
      ...it,
      quantity: toNumber(it.quantity),
      receivedQuantity: toNumber(it.receivedQuantity ?? it.quantity),
      unitCost: toNumber(it.unitCost),
      discount: toNumber(it.discount),
      taxRate: toNumber(it.taxRate),
      taxAmount: toNumber(it.taxAmount),
      totalCost: toNumber(it.totalCost),
      product: it.productId ? productMap.get(it.productId) || null : null,
    })),
    payments: payments.map((pm) => ({
      ...pm,
      id: pm._id,
      amount: toNumber(pm.amount),
      recordedByUser: pm.recordedByUserId ? paymentUserMap.get(pm.recordedByUserId) || null : null,
    })),
    stockMovements: stockMovements.map((sm) => ({
      ...sm,
      id: sm._id,
      quantity: toNumber(sm.quantity),
      previousStock: toNumber(sm.previousStock),
      newStock: toNumber(sm.newStock),
    })),
    receipts: receipts.map((r) => ({
      ...r,
      id: r._id,
      items: (r.items || []).map((it) => ({
        ...it,
        quantityReceived: toNumber(it.quantityReceived),
        quantityRejected: toNumber(it.quantityRejected),
        unitCost: toNumber(it.unitCost),
      })),
    })),
    returns: returns.map((rt) => ({
      ...rt,
      id: rt._id,
      totalAmount: toNumber(rt.totalAmount),
      items: (rt.items || []).map((it) => ({
        ...it,
        quantity: toNumber(it.quantity),
        unitCost: toNumber(it.unitCost),
        totalAmount: toNumber(it.totalAmount),
      })),
    })),
    supplier: supplier ? { ...supplier, id: supplier._id, currentBalance: toNumber(supplier.currentBalance) } : null,
    createdByUser: user ? { id: user._id, name: user.name } : null,
  };
}

export async function createPurchase(
  shopId: string,
  userId: string,
  input: {
    supplierId?: string | null;
    supplierInvoiceNumber?: string | null;
    purchaseDate?: string | null;
    items: Array<{
      productId?: string | null;
      productName: string;
      sku?: string | null;
      barcode?: string | null;
      unit?: Unit;
      quantity: number;
      unitCost: number;
      sellingPrice?: number | null;
      discount?: number;
      taxRate?: number;
    }>;
    discountAmount?: number;
    taxAmount?: number;
    paymentMethod: PaymentMethod;
    paidAmount?: number;
    status?: PurchaseStatus;
    notes?: string | null;
    idempotencyKey?: string | null;
  }
) {
  // 1. Idempotency Check
  if (input.idempotencyKey) {
    const existing = await IdempotencyKeyModel.findOne({
      shopId,
      key: input.idempotencyKey,
    });
    if (existing) {
      return existing.responseBody as any;
    }
  }

  // 2. Validate supplier if provided
  let supplier: any = null;
  if (input.supplierId) {
    supplier = await SupplierModel.findOne({ _id: input.supplierId, shopId });
    if (!supplier) {
      throw new Error('Supplier not found in this shop.');
    }
  }

  const initialStatus: PurchaseStatus = input.status || 'COMPLETED';
  const isOrderOrDraft = initialStatus === 'DRAFT' || initialStatus === 'ORDERED';

  // 3. Authoritative Backend Decimal-Safe Calculations
  let subtotal = 0;
  let itemsDiscount = 0;
  let itemsTax = 0;

  const processedItems = input.items.map((item) => {
    const qty = Number(item.quantity);
    const unitCost = roundPaise(Number(item.unitCost));
    const discount = roundPaise(Number(item.discount || 0));
    const taxRate = Number(item.taxRate || 0);

    const lineGross = roundPaise(qty * unitCost);
    const lineNet = Math.max(0, lineGross - discount);
    const lineTax = roundPaise(lineNet * (taxRate / 100));
    const lineTotal = roundPaise(lineNet + lineTax);

    subtotal = roundPaise(subtotal + lineGross);
    itemsDiscount = roundPaise(itemsDiscount + discount);
    itemsTax = roundPaise(itemsTax + lineTax);

    return {
      productId: item.productId || null,
      productName: item.productName.trim(),
      sku: item.sku?.trim() || null,
      barcode: item.barcode?.trim() || null,
      unit: (item.unit || 'PCS') as Unit,
      quantity: qty,
      receivedQuantity: isOrderOrDraft ? 0 : qty,
      unitCost: toDecimal128(unitCost),
      discount: toDecimal128(discount),
      taxRate,
      taxAmount: toDecimal128(lineTax),
      totalCost: toDecimal128(lineTotal),
      sellingPrice: item.sellingPrice ? roundPaise(Number(item.sellingPrice)) : null,
      rawUnitCost: unitCost,
    };
  });

  const overallDiscount = roundPaise(Number(input.discountAmount || 0));
  const additionalTax = roundPaise(Number(input.taxAmount || 0));

  const totalDiscount = roundPaise(itemsDiscount + overallDiscount);
  const totalTax = roundPaise(itemsTax + additionalTax);
  const finalPurchaseTotal = roundPaise(Math.max(0, subtotal - totalDiscount + totalTax));

  let paidAmount = isOrderOrDraft ? 0 : roundPaise(Number(input.paidAmount || 0));
  if (paidAmount > finalPurchaseTotal) {
    throw new Error(
      `Paid amount (₹${paidAmount}) cannot exceed purchase total (₹${finalPurchaseTotal}).`
    );
  }

  // If cash purchase without supplier, must be fully paid
  if (!isOrderOrDraft && !input.supplierId && paidAmount < finalPurchaseTotal) {
    throw new Error(
      `Direct cash purchase without a registered supplier cannot have an unpaid credit balance of ₹${roundPaise(
        finalPurchaseTotal - paidAmount
      )}. Please select or create a supplier for credit purchases.`
    );
  }

  const dueAmount = isOrderOrDraft ? finalPurchaseTotal : roundPaise(finalPurchaseTotal - paidAmount);
  let paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' = 'PAID';
  if (dueAmount > 0) {
    paymentStatus = paidAmount > 0 ? 'PARTIAL' : 'UNPAID';
  }

  const purchaseDate = input.purchaseDate ? new Date(input.purchaseDate) : new Date();

  // 4. Atomic Multi-Document Transaction
  const result = await withTransaction(async (session) => {
    // Generate sequential purchase invoice number PO-00001
    const purchaseCount = await PurchaseModel.countDocuments({ shopId });
    const invoiceNumber = `PO-${String(purchaseCount + 1).padStart(5, '0')}`;

    const purchaseId = uuidv4();

    // Ensure products exist or create catalog items if needed
    const finalizedItems = [];
    for (const item of processedItems) {
      let productId = item.productId;

      if (!productId) {
        const newProdId = uuidv4();
        const [newProd] = await ProductModel.create(
          [
            {
              _id: newProdId,
              shopId,
              name: item.productName,
              sku: item.sku,
              barcode: item.barcode,
              unit: item.unit,
              purchaseCost: item.unitCost,
              sellingPrice: toDecimal128(item.sellingPrice || roundPaise(item.rawUnitCost * 1.2)),
              currentStock: 0,
              isActive: true,
            },
          ],
          session ? { session } : {}
        );
        productId = newProd.id;
      } else {
        const existingProd = await ProductModel.findOne(
          { _id: productId, shopId },
          null,
          session ? { session } : {}
        );
        if (!existingProd) {
          throw new Error(`Product ${item.productName} (${productId}) does not belong to this shop.`);
        }
      }

      finalizedItems.push({
        productId,
        productName: item.productName,
        sku: item.sku,
        unit: item.unit,
        quantity: item.quantity,
        receivedQuantity: item.receivedQuantity,
        unitCost: item.unitCost,
        discount: item.discount,
        taxRate: item.taxRate,
        taxAmount: item.taxAmount,
        totalCost: item.totalCost,
      });
    }

    const [purchase] = await PurchaseModel.create(
      [
        {
          _id: purchaseId,
          shopId,
          invoiceNumber,
          supplierInvoiceNumber: input.supplierInvoiceNumber?.trim() || null,
          supplierId: input.supplierId || null,
          subtotal: toDecimal128(subtotal),
          discountAmount: toDecimal128(totalDiscount),
          taxAmount: toDecimal128(totalTax),
          totalAmount: toDecimal128(finalPurchaseTotal),
          paidAmount: toDecimal128(paidAmount),
          dueAmount: toDecimal128(dueAmount),
          paymentStatus,
          paymentMethod: input.paymentMethod,
          status: initialStatus,
          purchaseDate,
          notes: input.notes?.trim() || null,
          createdByUserId: userId,
          items: finalizedItems,
        },
      ],
      session ? { session } : {}
    );

    const stockMovements = [];

    // Only update inventory & ledger if COMPLETED immediately
    if (!isOrderOrDraft) {
      for (const item of finalizedItems) {
        const currentProd = await ProductModel.findById(item.productId, null, session ? { session } : {});
        if (!currentProd) throw new Error(`Product ${item.productId} not found.`);

        const previousStock = toNumber(currentProd.currentStock);
        const newStock = previousStock + item.quantity;

        currentProd.currentStock = newStock;
        currentProd.purchaseCost = item.unitCost;
        await currentProd.save(session ? { session } : {});

        const movementId = uuidv4();
        const [movement] = await StockMovementModel.create(
          [
            {
              _id: movementId,
              shopId,
              productId: item.productId,
              type: 'PURCHASE_IN' as StockMovementType,
              quantity: item.quantity,
              previousStock,
              newStock,
              reason: `Goods received from purchase bill #${invoiceNumber}`,
              referenceType: 'PURCHASE',
              referenceId: purchase.id,
              purchaseId: purchase.id,
              createdByUserId: userId,
            },
          ],
          session ? { session } : {}
        );
        stockMovements.push(movement);
      }

      // Generate GRN receipt for full receipt
      const receiptCount = await PurchaseReceiptModel.countDocuments({ shopId });
      const receiptNumber = `GRN-${String(receiptCount + 1).padStart(5, '0')}`;
      await PurchaseReceiptModel.create(
        [
          {
            _id: uuidv4(),
            shopId,
            purchaseId: purchase.id,
            supplierId: input.supplierId || null,
            receiptNumber,
            receiptDate: purchaseDate,
            receivedByUserId: userId,
            notes: 'Goods received upon order placement',
            items: finalizedItems.map((fi) => ({
              productId: fi.productId,
              productName: fi.productName,
              quantityReceived: fi.quantity,
              quantityRejected: 0,
              unitCost: fi.unitCost,
            })),
          },
        ],
        session ? { session } : {}
      );

      // Supplier Financial Ledger & Disbursements Integration
      if (input.supplierId && supplier) {
        const balanceBefore = toNumber(supplier.currentBalance);
        let runningBalance = balanceBefore;

        runningBalance = roundPaise(runningBalance + finalPurchaseTotal);
        await SupplierLedgerEntryModel.create(
          [
            {
              _id: uuidv4(),
              shopId,
              supplierId: supplier.id,
              type: 'PURCHASE_BILL' as SupplierLedgerType,
              amount: toDecimal128(finalPurchaseTotal),
              balanceBefore: toDecimal128(balanceBefore),
              balanceAfter: toDecimal128(runningBalance),
              referenceType: 'PURCHASE',
              referenceId: purchase.id,
              notes: `Purchase Bill #${invoiceNumber}${input.supplierInvoiceNumber ? ` (Ref: ${input.supplierInvoiceNumber})` : ''
                }`,
              createdByUserId: userId,
            },
          ],
          session ? { session } : {}
        );

        if (paidAmount > 0) {
          const paymentId = uuidv4();
          const [payment] = await SupplierPaymentModel.create(
            [
              {
                _id: paymentId,
                shopId,
                supplierId: supplier.id,
                purchaseId: purchase.id,
                amount: toDecimal128(paidAmount),
                method: input.paymentMethod,
                referenceNumber: input.supplierInvoiceNumber || null,
                notes: `Payment made on purchase bill #${invoiceNumber}`,
                recordedByUserId: userId,
              },
            ],
            session ? { session } : {}
          );

          const balanceBeforePayment = runningBalance;
          runningBalance = roundPaise(runningBalance - paidAmount);

          await SupplierLedgerEntryModel.create(
            [
              {
                _id: uuidv4(),
                shopId,
                supplierId: supplier.id,
                type: 'PAYMENT_MADE' as SupplierLedgerType,
                amount: toDecimal128(paidAmount),
                balanceBefore: toDecimal128(balanceBeforePayment),
                balanceAfter: toDecimal128(runningBalance),
                referenceType: 'PAYMENT',
                referenceId: payment.id,
                notes: `Payment against Bill #${invoiceNumber}`,
                createdByUserId: userId,
              },
            ],
            session ? { session } : {}
          );
        }

        supplier.currentBalance = toDecimal128(runningBalance);
        await supplier.save(session ? { session } : {});
      }
    }

    // 6. Audit Trail
    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId,
          action: isOrderOrDraft ? 'PURCHASE_ORDER_CREATED' : 'PURCHASE_COMPLETED',
          entity: 'Purchase',
          entityId: purchase.id,
          details: {
            invoiceNumber,
            totalAmount: finalPurchaseTotal,
            paidAmount,
            dueAmount,
            status: initialStatus,
            itemsCount: finalizedItems.length,
            supplierId: input.supplierId,
          },
        },
      ],
      session ? { session } : {}
    );

    const responseData = {
      purchase: {
        ...purchase.toJSON(),
        subtotal,
        discountAmount: totalDiscount,
        taxAmount: totalTax,
        totalAmount: finalPurchaseTotal,
        paidAmount,
        dueAmount,
      },
      items: purchase.items,
      stockMovementsCount: stockMovements.length,
    };

    if (input.idempotencyKey) {
      await IdempotencyKeyModel.create({
        _id: uuidv4(),
        key: input.idempotencyKey,
        shopId,
        endpoint: '/api/v1/purchases',
        requestPayloadHash: JSON.stringify(input),
        responseStatusCode: 201,
        responseBody: responseData,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      }).catch(() => { });
    }

    return responseData;
  });

  return result;
}

export async function receivePurchaseOrder(
  shopId: string,
  userId: string,
  purchaseId: string,
  input: {
    items: Array<{
      productId: string;
      quantityReceived: number;
      quantityRejected?: number;
    }>;
    receiptNumber?: string | null;
    receiptDate?: string | null;
    notes?: string | null;
  }
) {
  const purchase = await PurchaseModel.findOne({ _id: purchaseId, shopId });
  if (!purchase) {
    throw new Error('Purchase order not found.');
  }

  if (purchase.status === 'CANCELLED') {
    throw new Error('Cannot receive items for a cancelled purchase order.');
  }

  if (purchase.status === 'COMPLETED' || purchase.status === 'RECEIVED') {
    // Check if there are outstanding items
    const hasRemaining = (purchase.items || []).some(
      (it) => toNumber(it.quantity) > toNumber(it.receivedQuantity ?? 0)
    );
    if (!hasRemaining) {
      throw new Error('This purchase order has already been fully received.');
    }
  }

  return await withTransaction(async (session) => {
    const receiptCount = await PurchaseReceiptModel.countDocuments({ shopId });
    const receiptNumber = input.receiptNumber?.trim() || `GRN-${String(receiptCount + 1).padStart(5, '0')}`;
    const receiptDate = input.receiptDate ? new Date(input.receiptDate) : new Date();

    const receivedItemsData = [];
    let incrementalValue = 0;

    for (const recItem of input.items) {
      const lineItem = (purchase.items || []).find((it) => it.productId === recItem.productId);
      if (!lineItem) {
        throw new Error(`Product ${recItem.productId} was not found in this purchase order.`);
      }

      const orderedQty = toNumber(lineItem.quantity);
      const prevReceived = toNumber(lineItem.receivedQuantity ?? 0);
      const remainingQty = orderedQty - prevReceived;
      const receivingQty = Number(recItem.quantityReceived);

      if (receivingQty <= 0) {
        continue;
      }

      if (receivingQty > remainingQty) {
        throw new Error(
          `Received quantity (${receivingQty}) exceeds remaining ordered quantity (${remainingQty}) for ${lineItem.productName}.`
        );
      }

      const unitCost = toNumber(lineItem.unitCost);
      const lineCost = roundPaise(receivingQty * unitCost);
      incrementalValue = roundPaise(incrementalValue + lineCost);

      lineItem.receivedQuantity = toDecimal128(prevReceived + receivingQty);

      // Inventory increment
      const prod = await ProductModel.findById(recItem.productId, null, session ? { session } : {});
      if (!prod) {
        throw new Error(`Product ${recItem.productId} not found.`);
      }

      const prevStock = toNumber(prod.currentStock);
      const newStock = prevStock + receivingQty;
      prod.currentStock = newStock;
      prod.purchaseCost = toDecimal128(unitCost);
      await prod.save(session ? { session } : {});

      // Stock Movement
      await StockMovementModel.create(
        [
          {
            _id: uuidv4(),
            shopId,
            productId: prod.id,
            type: 'PURCHASE_IN' as StockMovementType,
            quantity: receivingQty,
            previousStock: prevStock,
            newStock,
            reason: `Goods receipt #${receiptNumber} against PO #${purchase.invoiceNumber}`,
            referenceType: 'PURCHASE',
            referenceId: purchase.id,
            purchaseId: purchase.id,
            createdByUserId: userId,
          },
        ],
        session ? { session } : {}
      );

      receivedItemsData.push({
        productId: prod.id,
        productName: lineItem.productName,
        quantityReceived: toDecimal128(receivingQty),
        quantityRejected: toDecimal128(Number(recItem.quantityRejected || 0)),
        unitCost: toDecimal128(unitCost),
      });
    }

    if (receivedItemsData.length === 0) {
      throw new Error('No items were received.');
    }

    // Save Goods Receipt record
    const [receipt] = await PurchaseReceiptModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          purchaseId: purchase.id,
          supplierId: purchase.supplierId || null,
          receiptNumber,
          receiptDate,
          receivedByUserId: userId,
          notes: input.notes?.trim() || null,
          items: receivedItemsData,
        },
      ],
      session ? { session } : {}
    );

    // Update PO status
    const allFullyReceived = (purchase.items || []).every(
      (it) => toNumber(it.receivedQuantity ?? 0) >= toNumber(it.quantity)
    );
    purchase.status = allFullyReceived ? 'COMPLETED' : 'PARTIALLY_RECEIVED';
    await purchase.save(session ? { session } : {});

    // If purchase was draft/ordered and has supplier, book incremental goods to ledger
    if (purchase.supplierId && incrementalValue > 0) {
      const supplier = await SupplierModel.findById(purchase.supplierId, null, session ? { session } : {});
      if (supplier) {
        const balanceBefore = toNumber(supplier.currentBalance);
        const balanceAfter = roundPaise(balanceBefore + incrementalValue);
        supplier.currentBalance = toDecimal128(balanceAfter);
        await supplier.save(session ? { session } : {});

        await SupplierLedgerEntryModel.create(
          [
            {
              _id: uuidv4(),
              shopId,
              supplierId: supplier.id,
              type: 'PURCHASE_BILL' as SupplierLedgerType,
              amount: toDecimal128(incrementalValue),
              balanceBefore: toDecimal128(balanceBefore),
              balanceAfter: toDecimal128(balanceAfter),
              referenceType: 'PURCHASE',
              referenceId: purchase.id,
              notes: `Goods Received #${receiptNumber} against PO #${purchase.invoiceNumber}`,
              createdByUserId: userId,
            },
          ],
          session ? { session } : {}
        );
      }
    }

    // Audit Log
    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId,
          action: 'PURCHASE_GOODS_RECEIVED',
          entity: 'PurchaseReceipt',
          entityId: receipt.id,
          details: {
            receiptNumber,
            purchaseInvoiceNumber: purchase.invoiceNumber,
            itemsCount: receivedItemsData.length,
            incrementalValue,
            newStatus: purchase.status,
          },
        },
      ],
      session ? { session } : {}
    );

    return {
      receipt: {
        ...receipt.toJSON(),
        items: receivedItemsData.map((it) => ({
          ...it,
          quantityReceived: toNumber(it.quantityReceived),
          quantityRejected: toNumber(it.quantityRejected),
          unitCost: toNumber(it.unitCost),
        })),
      },
      purchaseStatus: purchase.status,
      purchaseId: purchase.id,
    };
  });
}

export async function returnPurchaseItems(
  shopId: string,
  userId: string,
  purchaseId: string,
  input: {
    items: Array<{
      productId: string;
      quantity: number;
      reason?: string | null;
    }>;
    reason: string;
    returnNumber?: string | null;
    returnDate?: string | null;
  }
) {
  const purchase = await PurchaseModel.findOne({ _id: purchaseId, shopId });
  if (!purchase) {
    throw new Error('Purchase order not found.');
  }

  if (purchase.status === 'CANCELLED') {
    throw new Error('Cannot process returns against a cancelled purchase.');
  }

  return await withTransaction(async (session) => {
    const returnCount = await PurchaseReturnModel.countDocuments({ shopId });
    const returnNumber = input.returnNumber?.trim() || `PR-${String(returnCount + 1).padStart(5, '0')}`;
    const returnDate = input.returnDate ? new Date(input.returnDate) : new Date();

    let totalReturnAmount = 0;
    const returnedItemsData = [];

    for (const retItem of input.items) {
      const lineItem = (purchase.items || []).find((it) => it.productId === retItem.productId);
      if (!lineItem) {
        throw new Error(`Product ${retItem.productId} was not found in this purchase order.`);
      }

      const receivedQty = toNumber(lineItem.receivedQuantity ?? lineItem.quantity);
      const retQty = Number(retItem.quantity);

      if (retQty <= 0) {
        continue;
      }

      if (retQty > receivedQty) {
        throw new Error(
          `Return quantity (${retQty}) cannot exceed received quantity (${receivedQty}) for ${lineItem.productName}.`
        );
      }

      const unitCost = toNumber(lineItem.unitCost);
      const lineTotal = roundPaise(retQty * unitCost);
      totalReturnAmount = roundPaise(totalReturnAmount + lineTotal);

      // Decrement receivedQuantity
      lineItem.receivedQuantity = toDecimal128(Math.max(0, receivedQty - retQty));

      // Decrement product stock
      const prod = await ProductModel.findById(retItem.productId, null, session ? { session } : {});
      if (!prod) {
        throw new Error(`Product ${retItem.productId} not found.`);
      }

      const prevStock = toNumber(prod.currentStock);
      const newStock = prevStock - retQty;
      prod.currentStock = newStock;
      await prod.save(session ? { session } : {});

      // Stock Movement: PURCHASE_RETURN_OUT
      await StockMovementModel.create(
        [
          {
            _id: uuidv4(),
            shopId,
            productId: prod.id,
            type: 'PURCHASE_RETURN_OUT' as StockMovementType,
            quantity: -retQty,
            previousStock: prevStock,
            newStock,
            reason: `Purchase Return #${returnNumber} against PO #${purchase.invoiceNumber}: ${input.reason.trim()}`,
            referenceType: 'PURCHASE',
            referenceId: purchase.id,
            purchaseId: purchase.id,
            createdByUserId: userId,
          },
        ],
        session ? { session } : {}
      );

      returnedItemsData.push({
        productId: prod.id,
        productName: lineItem.productName,
        quantity: toDecimal128(retQty),
        unitCost: toDecimal128(unitCost),
        totalAmount: toDecimal128(lineTotal),
        reason: retItem.reason?.trim() || input.reason.trim(),
      });
    }

    if (returnedItemsData.length === 0) {
      throw new Error('No items were returned.');
    }

    // Save Return Model
    const [purchaseReturn] = (await PurchaseReturnModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          purchaseId: purchase.id,
          supplierId: purchase.supplierId || null,
          returnNumber,
          returnDate,
          totalAmount: toDecimal128(totalReturnAmount),
          reason: input.reason.trim(),
          returnedByUserId: userId,
          items: returnedItemsData,
        },
      ],
      session ? { session } : {}
    )) as any[];

    // Save purchase updates
    await purchase.save(session ? { session } : {});

    // Supplier Ledger: RETURN_DEBIT entry & balance adjustment
    if (purchase.supplierId && totalReturnAmount > 0) {
      const supplier = await SupplierModel.findById(purchase.supplierId, null, session ? { session } : {});
      if (supplier) {
        const balanceBefore = toNumber(supplier.currentBalance);
        const balanceAfter = roundPaise(balanceBefore - totalReturnAmount);
        supplier.currentBalance = toDecimal128(balanceAfter);
        await supplier.save(session ? { session } : {});

        await SupplierLedgerEntryModel.create(
          [
            {
              _id: uuidv4(),
              shopId,
              supplierId: supplier.id,
              type: 'RETURN_DEBIT' as SupplierLedgerType,
              amount: toDecimal128(totalReturnAmount),
              balanceBefore: toDecimal128(balanceBefore),
              balanceAfter: toDecimal128(balanceAfter),
              referenceType: 'RETURN',
              referenceId: purchaseReturn.id,
              notes: `Purchase Return #${returnNumber} for PO #${purchase.invoiceNumber}: ${input.reason.trim()}`,
              createdByUserId: userId,
            },
          ],
          session ? { session } : {}
        );
      }
    }

    // Audit Log
    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId,
          action: 'PURCHASE_RETURN_PROCESSED',
          entity: 'PurchaseReturn',
          entityId: purchaseReturn.id,
          details: {
            returnNumber,
            purchaseInvoiceNumber: purchase.invoiceNumber,
            totalReturnAmount,
            reason: input.reason,
          },
        },
      ],
      session ? { session } : {}
    );

    return {
      returnRecord: {
        ...purchaseReturn.toJSON(),
        totalAmount: totalReturnAmount,
        items: returnedItemsData.map((it) => ({
          ...it,
          quantity: toNumber(it.quantity),
          unitCost: toNumber(it.unitCost),
          totalAmount: toNumber(it.totalAmount),
        })),
      },
      purchaseId: purchase.id,
    };
  });
}

export async function cancelPurchase(
  shopId: string,
  userId: string,
  purchaseId: string,
  reason: string
) {
  const purchase = await PurchaseModel.findOne({ _id: purchaseId, shopId });

  if (!purchase) {
    throw new Error('Purchase not found.');
  }

  if (purchase.status === 'CANCELLED') {
    throw new Error('This purchase has already been cancelled.');
  }

  return await withTransaction(async (session) => {
    // 1. Mark Purchase as CANCELLED
    const prevStatus = purchase.status;
    purchase.status = 'CANCELLED';
    purchase.cancelledAt = new Date();
    purchase.cancellationReason = reason.trim();
    await purchase.save(session ? { session } : {});

    // 2. Revert inventory stock ONLY for items that were actually received!
    for (const item of purchase.items || []) {
      if (item.productId) {
        const receivedQty = toNumber(item.receivedQuantity ?? (prevStatus === 'COMPLETED' ? item.quantity : 0));

        if (receivedQty > 0) {
          const prod = await ProductModel.findById(item.productId, null, session ? { session } : {});

          if (prod) {
            const prevStock = toNumber(prod.currentStock);
            const newStock = prevStock - receivedQty;

            prod.currentStock = newStock;
            await prod.save(session ? { session } : {});

            await StockMovementModel.create(
              [
                {
                  _id: uuidv4(),
                  shopId,
                  productId: prod.id,
                  type: 'ADJUSTMENT_DOWN' as StockMovementType,
                  quantity: -receivedQty,
                  previousStock: prevStock,
                  newStock,
                  reason: `Purchase #${purchase.invoiceNumber} cancelled: ${reason.trim()}`,
                  referenceType: 'PURCHASE',
                  referenceId: purchase.id,
                  purchaseId: purchase.id,
                  createdByUserId: userId,
                },
              ],
              session ? { session } : {}
            );
          }
        }
      }
    }

    // 3. Reconcile Supplier Ledger if debt was booked
    if (purchase.supplierId && prevStatus !== 'DRAFT' && prevStatus !== 'ORDERED') {
      const dueAmount = toNumber(purchase.dueAmount);
      const supplier = await SupplierModel.findById(purchase.supplierId, null, session ? { session } : {});

      if (supplier && dueAmount > 0) {
        const balanceBefore = toNumber(supplier.currentBalance);
        const balanceAfter = roundPaise(balanceBefore - dueAmount);

        supplier.currentBalance = toDecimal128(balanceAfter);
        await supplier.save(session ? { session } : {});

        await SupplierLedgerEntryModel.create(
          [
            {
              _id: uuidv4(),
              shopId,
              supplierId: supplier.id,
              type: 'RETURN_DEBIT' as SupplierLedgerType,
              amount: toDecimal128(dueAmount),
              balanceBefore: toDecimal128(balanceBefore),
              balanceAfter: toDecimal128(balanceAfter),
              referenceType: 'REVERSAL',
              referenceId: purchase.id,
              notes: `Purchase #${purchase.invoiceNumber} cancelled: ${reason.trim()}`,
              createdByUserId: userId,
            },
          ],
          session ? { session } : {}
        );
      }
    }

    // 4. Audit Log
    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId,
          action: 'PURCHASE_CANCELLED',
          entity: 'Purchase',
          entityId: purchase.id,
          details: {
            invoiceNumber: purchase.invoiceNumber,
            reason,
          },
        },
      ],
      session ? { session } : {}
    );

    return purchase.toJSON();
  });
}
