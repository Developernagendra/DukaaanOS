import { withTransaction, uuidv4, toNumber, toDecimal128 } from '../../config/database.js';
import {
  SupplierModel,
  SupplierLedgerEntryModel,
  SupplierPaymentModel,
  PurchaseModel,
  PurchaseReceiptModel,
  PurchaseReturnModel,
  ShopModel,
  AuditLogModel,
  IdempotencyKeyModel,
  UserModel,
  PaymentMethod,
  SupplierLedgerType,
} from '../../models/index.js';
import type { DisbursementVoucherData } from './voucherPdf.js';

const roundPaise = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;

export async function listSuppliers(
  shopId: string,
  query: {
    search?: string;
    status?: 'all' | 'due' | 'settled' | 'active' | 'inactive';
    category?: string;
    page?: number;
    limit?: number;
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter: any = { shopId };

  if (query.category) {
    filter.category = query.category;
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    const regex = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { name: { $regex: regex } },
      { contactPerson: { $regex: regex } },
      { phone: { $regex: regex } },
      { gstNumber: { $regex: regex } },
      { category: { $regex: regex } },
      { city: { $regex: regex } },
    ];
  }

  if (query.status === 'due') {
    filter.currentBalance = { $gt: 0 };
  } else if (query.status === 'settled') {
    filter.currentBalance = { $lte: 0 };
  } else if (query.status === 'active') {
    filter.isActive = { $ne: false };
  } else if (query.status === 'inactive') {
    filter.isActive = false;
  }

  const [suppliers, total, allSuppliers] = await Promise.all([
    SupplierModel.find(filter)
      .sort({ currentBalance: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SupplierModel.countDocuments(filter),
    SupplierModel.find({ shopId }).select('currentBalance').lean(),
  ]);

  const supplierIds = suppliers.map((s) => s._id);

  const [purchaseCounts, paymentCounts] = await Promise.all([
    PurchaseModel.aggregate([
      { $match: { supplierId: { $in: supplierIds } } },
      { $group: { _id: '$supplierId', count: { $sum: 1 } } },
    ]),
    SupplierPaymentModel.aggregate([
      { $match: { supplierId: { $in: supplierIds } } },
      { $group: { _id: '$supplierId', count: { $sum: 1 } } },
    ]),
  ]);

  const purchaseMap = new Map(purchaseCounts.map((p) => [p._id, p.count]));
  const paymentMap = new Map(paymentCounts.map((p) => [p._id, p.count]));

  const totalPayableBalance = allSuppliers.reduce(
    (acc, curr) => acc + Math.max(toNumber(curr.currentBalance), 0),
    0
  );
  const suppliersWithDuesCount = allSuppliers.filter((s) => toNumber(s.currentBalance) > 0).length;

  return {
    suppliers: suppliers.map((s) => ({
      ...s,
      id: s._id,
      currentBalance: toNumber(s.currentBalance),
      totalPurchasesCount: purchaseMap.get(s._id) || 0,
      totalPaymentsCount: paymentMap.get(s._id) || 0,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
    summary: {
      totalSuppliers: allSuppliers.length,
      suppliersWithDuesCount,
      totalPayableBalance: roundPaise(totalPayableBalance),
    },
  };
}

export async function getSupplierDashboardMetrics(
  shopId: string,
  query?: {
    startDate?: string;
    endDate?: string;
  }
) {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // 1. Supplier counts and total payable
  const allSuppliers = await SupplierModel.find({ shopId }).select('currentBalance isActive createdAt').lean();

  const totalSuppliers = allSuppliers.length;
  const activeSuppliers = allSuppliers.filter((s) => s.isActive !== false).length;
  const inactiveSuppliers = allSuppliers.filter((s) => s.isActive === false).length;
  const suppliersAddedThisMonth = allSuppliers.filter((s) => new Date(s.createdAt) >= startOfMonth).length;

  const totalOutstandingPayable = roundPaise(
    allSuppliers.reduce((sum, s) => sum + Math.max(0, toNumber(s.currentBalance)), 0)
  );

  // 2. Purchase Orders breakdown
  const poAggregates = await PurchaseModel.aggregate([
    { $match: { shopId } },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalAmount: { $sum: '$totalAmount' },
      },
    },
  ]);

  const poStatusMap = new Map(poAggregates.map((item) => [item._id, item.count]));

  const totalPurchaseOrders = poAggregates.reduce((sum, item) => sum + item.count, 0);
  const draftPurchaseOrders = poStatusMap.get('DRAFT') || 0;
  const pendingDeliveries = poStatusMap.get('ORDERED') || 0;
  const partiallyReceivedOrders = poStatusMap.get('PARTIALLY_RECEIVED') || 0;
  const fullyReceivedOrders = (poStatusMap.get('COMPLETED') || 0) + (poStatusMap.get('RECEIVED') || 0);

  // 3. Payments made in selected period
  const paymentFilter: any = { shopId };
  if (query?.startDate || query?.endDate) {
    paymentFilter.createdAt = {};
    if (query.startDate) {
      paymentFilter.createdAt.$gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      paymentFilter.createdAt.$lte = end;
    }
  }

  const paymentAgg = await SupplierPaymentModel.aggregate([
    { $match: paymentFilter },
    {
      $group: {
        _id: null,
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);

  const paymentsMadePeriod = roundPaise(paymentAgg[0] ? toNumber(paymentAgg[0].total) : 0);
  const paymentsCountPeriod = paymentAgg[0] ? paymentAgg[0].count : 0;

  return {
    totalSuppliers,
    activeSuppliers,
    inactiveSuppliers,
    suppliersAddedThisMonth,
    totalPurchaseOrders,
    draftPurchaseOrders,
    pendingDeliveries,
    partiallyReceivedOrders,
    fullyReceivedOrders,
    totalOutstandingSupplierPayable: totalOutstandingPayable,
    paymentsMadePeriod,
    paymentsCountPeriod,
  };
}

export async function getSupplierById(shopId: string, supplierId: string) {
  const supplier = await SupplierModel.findOne({ _id: supplierId, shopId }).lean();

  if (!supplier) {
    return null;
  }

  const [purchases, payments, ledgerEntries, purchaseTotals, paymentTotals, receipts, returns] = await Promise.all([
    PurchaseModel.find({ shopId, supplierId })
      .sort({ purchaseDate: -1 })
      .limit(20)
      .select('_id invoiceNumber supplierInvoiceNumber totalAmount paidAmount dueAmount paymentStatus status purchaseDate createdAt items')
      .lean(),
    SupplierPaymentModel.find({ shopId, supplierId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    SupplierLedgerEntryModel.find({ shopId, supplierId })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
    PurchaseModel.aggregate([
      { $match: { shopId, supplierId, status: { $in: ['COMPLETED', 'RECEIVED'] } } },
      { $group: { _id: null, totalAmount: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
    ]),
    SupplierPaymentModel.aggregate([
      { $match: { shopId, supplierId } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    PurchaseReceiptModel.find({ shopId, supplierId })
      .sort({ receiptDate: -1 })
      .limit(20)
      .lean(),
    PurchaseReturnModel.find({ shopId, supplierId })
      .sort({ returnDate: -1 })
      .limit(20)
      .lean(),
  ]);

  const userIds = [
    ...payments.map((p) => p.recordedByUserId),
    ...ledgerEntries.map((l) => l.createdByUserId),
  ].filter((id): id is string => Boolean(id));

  const users = await UserModel.find({ _id: { $in: userIds } }).select('_id name').lean();
  const userMap = new Map((users as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));

  return {
    ...supplier,
    id: supplier._id,
    currentBalance: toNumber(supplier.currentBalance),
    purchases: purchases.map((p) => ({
      ...p,
      id: p._id,
      totalAmount: toNumber(p.totalAmount),
      paidAmount: toNumber(p.paidAmount),
      dueAmount: toNumber(p.dueAmount),
      itemsCount: (p.items || []).length,
    })),
    payments: payments.map((p) => ({
      ...p,
      id: p._id,
      amount: toNumber(p.amount),
      recordedByUser: p.recordedByUserId ? userMap.get(p.recordedByUserId) || null : null,
    })),
    ledgerEntries: ledgerEntries.map((l) => ({
      ...l,
      id: l._id,
      amount: toNumber(l.amount),
      balanceBefore: toNumber(l.balanceBefore),
      balanceAfter: toNumber(l.balanceAfter),
      createdByUser: l.createdByUserId ? userMap.get(l.createdByUserId) || null : null,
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
    lifetimeStats: {
      totalPurchasesCount: purchaseTotals[0] ? purchaseTotals[0].count : 0,
      totalPurchasedAmount: purchaseTotals[0] ? toNumber(purchaseTotals[0].totalAmount) : 0,
      totalPaymentsCount: paymentTotals[0] ? paymentTotals[0].count : 0,
      totalPaidAmount: paymentTotals[0] ? toNumber(paymentTotals[0].totalAmount) : 0,
      currentPayableBalance: toNumber(supplier.currentBalance),
    },
  };
}

export async function createSupplier(
  shopId: string,
  userId: string,
  input: {
    name: string;
    contactPerson?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    category?: string | null;
    paymentTerms?: string | null;
    gstNumber?: string | null;
    notes?: string | null;
    openingBalance?: number | null;
  }
) {
  const openingBalance = roundPaise(Number(input.openingBalance || 0));

  return await withTransaction(async (session) => {
    const supplierId = uuidv4();
    const [supplier] = await SupplierModel.create(
      [
        {
          _id: supplierId,
          shopId,
          name: input.name.trim(),
          contactPerson: input.contactPerson?.trim() || null,
          phone: input.phone?.trim() || null,
          email: input.email?.trim() || null,
          address: input.address?.trim() || null,
          city: input.city?.trim() || null,
          state: input.state?.trim() || null,
          pincode: input.pincode?.trim() || null,
          category: input.category?.trim() || null,
          paymentTerms: input.paymentTerms?.trim() || null,
          gstNumber: input.gstNumber?.trim() || null,
          notes: input.notes?.trim() || null,
          currentBalance: toDecimal128(openingBalance),
        },
      ],
      session ? { session } : {}
    );

    if (openingBalance > 0) {
      await SupplierLedgerEntryModel.create(
        [
          {
            _id: uuidv4(),
            shopId,
            supplierId: supplier.id,
            type: 'PURCHASE_BILL',
            amount: toDecimal128(openingBalance),
            balanceBefore: toDecimal128(0),
            balanceAfter: toDecimal128(openingBalance),
            referenceType: 'OPENING_BALANCE',
            notes: 'Opening payable balance recorded at supplier creation',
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
          action: 'SUPPLIER_CREATED',
          entity: 'Supplier',
          entityId: supplier.id,
          details: { name: supplier.name, openingBalance },
        },
      ],
      session ? { session } : {}
    );

    return {
      ...supplier.toJSON(),
      currentBalance: openingBalance,
    };
  });
}

export async function updateSupplier(
  shopId: string,
  supplierId: string,
  input: {
    name?: string;
    contactPerson?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    category?: string | null;
    paymentTerms?: string | null;
    gstNumber?: string | null;
    notes?: string | null;
    isActive?: boolean;
  }
) {
  const existing = await SupplierModel.findOne({ _id: supplierId, shopId });

  if (!existing) {
    return null;
  }

  const updateData: any = {};
  if (input.name !== undefined) updateData.name = input.name.trim();
  if (input.contactPerson !== undefined) updateData.contactPerson = input.contactPerson?.trim() || null;
  if (input.phone !== undefined) updateData.phone = input.phone?.trim() || null;
  if (input.email !== undefined) updateData.email = input.email?.trim() || null;
  if (input.address !== undefined) updateData.address = input.address?.trim() || null;
  if (input.city !== undefined) updateData.city = input.city?.trim() || null;
  if (input.state !== undefined) updateData.state = input.state?.trim() || null;
  if (input.pincode !== undefined) updateData.pincode = input.pincode?.trim() || null;
  if (input.category !== undefined) updateData.category = input.category?.trim() || null;
  if (input.paymentTerms !== undefined) updateData.paymentTerms = input.paymentTerms?.trim() || null;
  if (input.gstNumber !== undefined) updateData.gstNumber = input.gstNumber?.trim() || null;
  if (input.notes !== undefined) updateData.notes = input.notes?.trim() || null;
  if (input.isActive !== undefined) updateData.isActive = input.isActive;

  const updated = await SupplierModel.findOneAndUpdate({ _id: supplierId, shopId }, { $set: updateData }, { returnDocument: 'after' }).lean();

  return updated ? { ...updated, id: updated._id, currentBalance: toNumber(updated.currentBalance) } : null;
}

export async function deleteOrArchiveSupplier(shopId: string, userId: string, supplierId: string) {
  const supplier = await SupplierModel.findOne({ _id: supplierId, shopId });
  if (!supplier) {
    throw new Error('Supplier not found in this shop.');
  }

  const [purchaseCount, paymentCount, ledgerCount] = await Promise.all([
    PurchaseModel.countDocuments({ shopId, supplierId }),
    SupplierPaymentModel.countDocuments({ shopId, supplierId }),
    SupplierLedgerEntryModel.countDocuments({ shopId, supplierId }),
  ]);

  const currentBal = toNumber(supplier.currentBalance);
  const hasHistory = purchaseCount > 0 || paymentCount > 0 || ledgerCount > 0 || currentBal !== 0;

  if (hasHistory) {
    // Preserve financial and audit integrity: Deactivate / Archive
    supplier.isActive = false;
    await supplier.save();

    await AuditLogModel.create({
      _id: uuidv4(),
      shopId,
      userId,
      action: 'SUPPLIER_ARCHIVED',
      entity: 'Supplier',
      entityId: supplier.id,
      details: {
        name: supplier.name,
        reason: 'Supplier deactivated/archived to protect historical purchases, payments, and ledger records',
        purchaseCount,
        paymentCount,
        ledgerCount,
        currentBalance: currentBal,
      },
    });

    return {
      archived: true,
      message: 'Supplier has linked financial or purchase history and was safely deactivated/archived to preserve ledger integrity.',
      supplier: {
        ...supplier.toJSON(),
        currentBalance: currentBal,
      },
    };
  }

  // Safe to permanently delete since no records are attached
  await SupplierModel.deleteOne({ _id: supplierId, shopId });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId,
    action: 'SUPPLIER_DELETED',
    entity: 'Supplier',
    entityId: supplierId,
    details: {
      name: supplier.name,
    },
  });

  return {
    deleted: true,
    message: 'Supplier has been permanently deleted as no historical records were attached.',
  };
}

export async function recordSupplierPayment(
  shopId: string,
  userId: string,
  supplierId: string,
  input: {
    amount: number;
    method: PaymentMethod | 'CHEQUE' | 'OTHER';
    purchaseId?: string | null;
    referenceNumber?: string | null;
    notes?: string | null;
    idempotencyKey?: string | null;
  }
) {
  const paymentAmount = roundPaise(Number(input.amount));

  // Check idempotency if key provided
  if (input.idempotencyKey) {
    const existingKey = await IdempotencyKeyModel.findOne({
      shopId,
      key: input.idempotencyKey,
    });
    if (existingKey) {
      return existingKey.responseBody as any;
    }
  }

  const supplier = await SupplierModel.findOne({ _id: supplierId, shopId });

  if (!supplier) {
    throw new Error('Supplier not found in this shop.');
  }

  const currentBalance = toNumber(supplier.currentBalance);

  // Prevent accidental overpayment beyond current debt
  if (paymentAmount > currentBalance) {
    throw new Error(
      `Payment amount (₹${paymentAmount}) cannot exceed current outstanding payable balance (₹${currentBalance}).`
    );
  }

  const result = await withTransaction(async (session) => {
    let linkedPurchase = null;

    if (input.purchaseId) {
      linkedPurchase = await PurchaseModel.findOne(
        { _id: input.purchaseId, shopId, supplierId },
        null,
        session ? { session } : {}
      );

      if (!linkedPurchase) {
        throw new Error('Linked purchase not found for this supplier.');
      }

      if (paymentAmount > toNumber(linkedPurchase.dueAmount)) {
        throw new Error(
          `Payment amount (₹${paymentAmount}) exceeds purchase due amount (₹${toNumber(linkedPurchase.dueAmount)}).`
        );
      }

      const updatedPaidAmount = roundPaise(toNumber(linkedPurchase.paidAmount) + paymentAmount);
      const updatedDueAmount = roundPaise(toNumber(linkedPurchase.totalAmount) - updatedPaidAmount);
      const newPaymentStatus = updatedDueAmount <= 0 ? 'PAID' : 'PARTIAL';

      linkedPurchase.paidAmount = toDecimal128(updatedPaidAmount);
      linkedPurchase.dueAmount = toDecimal128(updatedDueAmount);
      linkedPurchase.paymentStatus = newPaymentStatus;
      await linkedPurchase.save(session ? { session } : {});
    }

    // 1. Create SupplierPayment record
    const paymentId = uuidv4();
    const [payment] = await SupplierPaymentModel.create(
      [
        {
          _id: paymentId,
          shopId,
          supplierId,
          purchaseId: input.purchaseId || null,
          amount: toDecimal128(paymentAmount),
          method: input.method,
          referenceNumber: input.referenceNumber?.trim() || null,
          notes: input.notes?.trim() || null,
          recordedByUserId: userId,
        },
      ],
      session ? { session } : {}
    );

    // 2. Decrement supplier payable balance
    const balanceBefore = currentBalance;
    const balanceAfter = roundPaise(balanceBefore - paymentAmount);

    supplier.currentBalance = toDecimal128(balanceAfter);
    await supplier.save(session ? { session } : {});

    // 3. Append to SupplierLedgerEntry
    const ledgerEntryId = uuidv4();
    const [ledgerEntry] = await SupplierLedgerEntryModel.create(
      [
        {
          _id: ledgerEntryId,
          shopId,
          supplierId,
          type: 'PAYMENT_MADE',
          amount: toDecimal128(paymentAmount),
          balanceBefore: toDecimal128(balanceBefore),
          balanceAfter: toDecimal128(balanceAfter),
          referenceType: 'PAYMENT',
          referenceId: payment.id,
          notes:
            input.notes?.trim() ||
            (linkedPurchase ? `Payment for Bill #${linkedPurchase.invoiceNumber}` : 'Supplier payment disbursement'),
          createdByUserId: userId,
        },
      ],
      session ? { session } : {}
    );

    // 4. Audit Log
    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId,
          action: 'SUPPLIER_PAYMENT_RECORDED',
          entity: 'SupplierPayment',
          entityId: payment.id,
          details: {
            supplierId,
            amount: paymentAmount,
            method: input.method,
            balanceBefore,
            balanceAfter,
            purchaseId: input.purchaseId,
          },
        },
      ],
      session ? { session } : {}
    );

    const responseData = {
      payment: { ...payment.toJSON(), amount: paymentAmount },
      ledgerEntry: {
        ...ledgerEntry.toJSON(),
        amount: paymentAmount,
        balanceBefore,
        balanceAfter,
      },
      supplier: {
        id: supplier.id,
        name: supplier.name,
        currentBalance: balanceAfter,
      },
    };

    if (input.idempotencyKey) {
      await IdempotencyKeyModel.create({
        _id: uuidv4(),
        key: input.idempotencyKey,
        shopId,
        endpoint: `/api/v1/suppliers/${supplierId}/payments`,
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

export async function getSupplierLedger(
  shopId: string,
  supplierId: string,
  query: {
    startDate?: string;
    endDate?: string;
    type?: SupplierLedgerType;
    page?: number;
    limit?: number;
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const supplier = await SupplierModel.findOne({ _id: supplierId, shopId }).lean();

  if (!supplier) {
    return null;
  }

  const filter: any = {
    shopId,
    supplierId,
  };

  if (query.type) {
    filter.type = query.type;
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

  const [entries, total] = await Promise.all([
    SupplierLedgerEntryModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SupplierLedgerEntryModel.countDocuments(filter),
  ]);

  const userIds = entries.map((e) => e.createdByUserId).filter((id): id is string => Boolean(id));
  const users = await UserModel.find({ _id: { $in: userIds } }).select('_id name').lean();
  const userMap = new Map((users as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));

  return {
    supplier: {
      id: supplier._id,
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      phone: supplier.phone,
      gstNumber: supplier.gstNumber,
      currentBalance: toNumber(supplier.currentBalance),
    },
    entries: entries.map((e) => ({
      ...e,
      id: e._id,
      amount: toNumber(e.amount),
      balanceBefore: toNumber(e.balanceBefore),
      balanceAfter: toNumber(e.balanceAfter),
      createdByUser: e.createdByUserId ? userMap.get(e.createdByUserId) || null : null,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function createSupplierAdjustment(
  shopId: string,
  userId: string,
  supplierId: string,
  input: {
    type: 'DEBIT_ADJUSTMENT' | 'CREDIT_ADJUSTMENT' | 'REVERSAL';
    amount: number;
    reason: string;
    reversalOfEntryId?: string | null;
  }
) {
  const supplier = await SupplierModel.findOne({ _id: supplierId, shopId });

  if (!supplier) {
    throw new Error('Supplier not found.');
  }

  const amount = roundPaise(Number(input.amount));
  const currentBalance = toNumber(supplier.currentBalance);

  let balanceAfter = currentBalance;
  let ledgerType: SupplierLedgerType;

  if (input.type === 'DEBIT_ADJUSTMENT' || input.type === 'REVERSAL') {
    // Reduces amount owed to supplier
    balanceAfter = roundPaise(currentBalance - amount);
    ledgerType = input.type === 'REVERSAL' ? 'REVERSAL' : 'DEBIT_ADJUSTMENT';
  } else {
    // CREDIT_ADJUSTMENT increases amount owed to supplier
    balanceAfter = roundPaise(currentBalance + amount);
    ledgerType = 'CREDIT_ADJUSTMENT';
  }

  return await withTransaction(async (session) => {
    supplier.currentBalance = toDecimal128(balanceAfter);
    await supplier.save(session ? { session } : {});

    const entryId = uuidv4();
    const [entry] = await SupplierLedgerEntryModel.create(
      [
        {
          _id: entryId,
          shopId,
          supplierId,
          type: ledgerType,
          amount: toDecimal128(amount),
          balanceBefore: toDecimal128(currentBalance),
          balanceAfter: toDecimal128(balanceAfter),
          referenceType: input.type,
          reversalOfEntryId: input.reversalOfEntryId || null,
          notes: input.reason.trim(),
          createdByUserId: userId,
        },
      ],
      session ? { session } : {}
    );

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId,
          action: 'SUPPLIER_ADJUSTMENT_CREATED',
          entity: 'SupplierLedgerEntry',
          entityId: entry.id,
          details: {
            type: input.type,
            amount,
            balanceBefore: currentBalance,
            balanceAfter,
            reason: input.reason,
          },
        },
      ],
      session ? { session } : {}
    );

    return {
      ...entry.toJSON(),
      amount,
      balanceBefore: currentBalance,
      balanceAfter,
    };
  });
}

/**
 * Strictly read-only: fetches authoritative Disbursement Voucher data from MongoDB.
 * Enforces shopId tenant isolation and never fabricates missing fields or modifies balances.
 */
export async function getDisbursementVoucher(
  shopId: string,
  paymentId: string
): Promise<DisbursementVoucherData | null> {
  if (!paymentId || typeof paymentId !== 'string' || !paymentId.trim()) {
    return null;
  }

  const payment = await SupplierPaymentModel.findOne({ _id: paymentId.trim(), shopId }).lean();
  if (!payment) {
    return null;
  }

  const [shop, supplier, ledgerEntry, purchase, user] = await Promise.all([
    ShopModel.findById(shopId)
      .select('_id name legalName phone email address city state pincode gstNumber logoUrl currency language timezone')
      .lean(),
    SupplierModel.findOne({ _id: payment.supplierId, shopId }).lean(),
    SupplierLedgerEntryModel.findOne({
      shopId,
      supplierId: payment.supplierId,
      referenceType: 'PAYMENT',
      referenceId: payment._id,
    }).lean(),
    payment.purchaseId
      ? PurchaseModel.findOne({ _id: payment.purchaseId, shopId }).lean()
      : Promise.resolve(null),
    payment.recordedByUserId
      ? UserModel.findById(payment.recordedByUserId).select('_id name').lean()
      : Promise.resolve(null),
  ]);

  const voucherNumber = `DV-${payment._id.slice(0, 8).toUpperCase()}`;
  const amount = roundPaise(toNumber(payment.amount));
  const balanceBefore = ledgerEntry ? roundPaise(toNumber(ledgerEntry.balanceBefore)) : null;
  const balanceAfter = ledgerEntry ? roundPaise(toNumber(ledgerEntry.balanceAfter)) : null;

  return {
    voucherNumber,
    paymentId: payment._id,
    paymentDate: new Date(payment.createdAt).toISOString(),
    method: payment.method,
    amount,
    referenceNumber: payment.referenceNumber || null,
    notes: payment.notes || null,
    balanceBefore,
    balanceAfter,
    shop: {
      id: shop?._id || shopId,
      name: shop?.name || 'DukaanOS Store',
      legalName: shop?.legalName || null,
      phone: shop?.phone || null,
      email: shop?.email || null,
      address: shop?.address || null,
      city: shop?.city || null,
      state: shop?.state || null,
      pincode: shop?.pincode || null,
      gstNumber: shop?.gstNumber || null,
      logoUrl: shop?.logoUrl || null,
      currency: shop?.currency || 'INR',
      timezone: (shop as any)?.timezone || 'Asia/Kolkata',
    },
    supplier: supplier
      ? {
        id: supplier._id,
        name: supplier.name,
        contactPerson: supplier.contactPerson || null,
        phone: supplier.phone || null,
        email: supplier.email || null,
        address: supplier.address || null,
        city: supplier.city || null,
        state: supplier.state || null,
        pincode: supplier.pincode || null,
        gstNumber: supplier.gstNumber || null,
        currentBalance: roundPaise(toNumber(supplier.currentBalance)),
      }
      : null,
    purchase: purchase
      ? {
        id: purchase._id,
        invoiceNumber: purchase.invoiceNumber,
        supplierInvoiceNumber: purchase.supplierInvoiceNumber || null,
        purchaseDate: new Date(purchase.purchaseDate).toISOString(),
        totalAmount: roundPaise(toNumber(purchase.totalAmount)),
        paidAmount: roundPaise(toNumber(purchase.paidAmount)),
        dueAmount: roundPaise(toNumber(purchase.dueAmount)),
        paymentStatus: purchase.paymentStatus,
        status: purchase.status,
        items: (purchase.items || []).map((it: any) => ({
          productName: it.productName,
          sku: it.sku || null,
          unit: it.unit || null,
          quantity: toNumber(it.quantity),
          unitCost: roundPaise(toNumber(it.unitCost)),
          discount: roundPaise(toNumber(it.discount)),
          taxRate: toNumber(it.taxRate),
          totalCost: roundPaise(toNumber(it.totalCost)),
        })),
      }
      : null,
    preparedBy: user ? { id: (user as any)._id, name: (user as any).name } : null,
  };
}
