import { createHash } from 'crypto';
import { withTransaction, uuidv4, toNumber, toDecimal128 } from '../../config/database.js';
import {
  CustomerModel,
  CustomerLedgerEntryModel,
  MarketplaceOrderModel,
  PaymentModel,
  SaleModel,
  IdempotencyKeyModel,
  AuditLogModel,
  UserModel,
  PaymentMethod,
} from '../../models/index.js';

function roundPaise(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function listCustomers(
  shopId: string,
  query: {
    search?: string;
    hasBalance?: boolean | string;
    isActive?: boolean | string;
    page?: number;
    limit?: number;
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const filter: any = { shopId };

  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === 'true' || query.isActive === true;
  }

  if (query.hasBalance === 'true' || query.hasBalance === true) {
    filter.currentBalance = { $gt: 0 };
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    const regex = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: { $regex: regex } }, { phone: { $regex: regex } }];
  }

  const [customers, total] = await Promise.all([
    CustomerModel.find(filter)
      .sort({ currentBalance: -1, name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CustomerModel.countDocuments(filter),
  ]);

  const customerIds = customers.map((c) => c._id);

  // Aggregated counts & purchase totals (strictly tenant-scoped)
  const [salesCounts, ledgerCounts, paymentCounts, posSalesTotals] = await Promise.all([
    SaleModel.aggregate([
      { $match: { shopId, customerId: { $in: customerIds } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]),
    CustomerLedgerEntryModel.aggregate([
      { $match: { shopId, customerId: { $in: customerIds } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]),
    PaymentModel.aggregate([
      { $match: { shopId, customerId: { $in: customerIds } } },
      { $group: { _id: '$customerId', count: { $sum: 1 } } },
    ]),
    SaleModel.aggregate([
      { $match: { shopId, customerId: { $in: customerIds }, status: 'COMPLETED' } },
      { $group: { _id: '$customerId', total: { $sum: { $toDouble: '$totalAmount' } } } },
    ]),
  ]);

  const salesMap = new Map(salesCounts.map((s) => [s._id, s.count]));
  const ledgerMap = new Map(ledgerCounts.map((l) => [l._id, l.count]));
  const paymentMap = new Map(paymentCounts.map((p) => [p._id, p.count]));
  const posTotalsMap = new Map(posSalesTotals.map((s) => [s._id, roundPaise(Number(s.total || 0))]));

  return {
    items: customers.map((c) => {
      const posTotal = posTotalsMap.get(c._id) || 0;
      const onlineTotal = roundPaise(Number(c.totalPurchases || 0));
      const pendingOrderAmount = roundPaise(Number(c.pendingOrderAmount || 0));
      const creditBal = toNumber(c.currentBalance);
      return {
        ...c,
        id: c._id,
        currentBalance: creditBal,
        pendingOrderAmount,
        outstandingTotal: roundPaise(creditBal + pendingOrderAmount),
        totalPurchases: roundPaise(posTotal + onlineTotal),
        onlineOrdersCount: Number(c.onlineOrdersCount || 0),
        isPhoneVerified: Boolean(c.isPhoneVerified),
        creditLimit: c.creditLimit ? toNumber(c.creditLimit) : null,
        _count: {
          sales: salesMap.get(c._id) || 0,
          onlineOrders: Number(c.onlineOrdersCount || 0),
          ledgerEntries: ledgerMap.get(c._id) || 0,
          payments: paymentMap.get(c._id) || 0,
        },
      };
    }),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function createCustomer(
  shopId: string,
  userId: string,
  input: {
    name: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
    creditLimit?: number | null;
    openingBalance?: number | null;
  }
) {
  const phone = input.phone?.trim() || null;

  if (phone) {
    const existing = await CustomerModel.findOne({
      shopId,
      phone,
      isActive: true,
    });

    if (existing) {
      throw new Error(
        `A customer with phone number "${phone}" already exists in this shop (${existing.name}).`
      );
    }
  }

  const openingBalance = roundPaise(Number(input.openingBalance) || 0);

  return await withTransaction(async (session) => {
    const customerId = uuidv4();
    const [customer] = await CustomerModel.create(
      [
        {
          _id: customerId,
          shopId,
          name: input.name.trim(),
          phone,
          email: input.email?.trim() || null,
          address: input.address?.trim() || null,
          notes: input.notes?.trim() || null,
          creditLimit:
            input.creditLimit !== undefined && input.creditLimit !== null
              ? toDecimal128(roundPaise(input.creditLimit))
              : null,
          currentBalance: toDecimal128(openingBalance),
          isActive: true,
        },
      ],
      session ? { session } : {}
    );

    if (openingBalance > 0) {
      await CustomerLedgerEntryModel.create(
        [
          {
            _id: uuidv4(),
            shopId,
            customerId: customer.id,
            type: 'DEBIT_ADJUSTMENT',
            amount: toDecimal128(openingBalance),
            balanceBefore: toDecimal128(0),
            balanceAfter: toDecimal128(openingBalance),
            referenceType: 'OPENING_BALANCE',
            notes: 'Opening Udhaar balance recorded upon customer registration',
            createdByUserId: userId,
          },
        ],
        session ? { session } : {}
      );
    }

    return {
      ...customer.toJSON(),
      currentBalance: toNumber(customer.currentBalance),
      creditLimit: customer.creditLimit ? toNumber(customer.creditLimit) : null,
    };
  });
}

export async function getCustomerById(shopId: string, customerId: string) {
  const customer = await CustomerModel.findOne({ _id: customerId, shopId }).lean();

  if (!customer) {
    throw new Error('Customer not found in this shop.');
  }

  const orderOrClauses: any[] = [{ shopCustomerId: customerId }];
  if (customer.marketplaceUserId) orderOrClauses.push({ customerId: customer.marketplaceUserId });
  if (customer.phone) orderOrClauses.push({ 'deliveryAddress.phone': customer.phone });

  const [sales, onlineOrders, payments, saleCount, onlineOrderCount, ledgerCount, paymentCount, posAgg] =
    await Promise.all([
      SaleModel.find({ customerId, shopId })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('_id invoiceNumber totalAmount paidAmount dueAmount paymentStatus paymentMethod status createdAt')
        .lean(),
      MarketplaceOrderModel.find({ shopId, $or: orderOrClauses })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('_id orderNumber totalAmount paymentMethod paymentStatus status fulfillmentType items createdAt')
        .lean(),
      PaymentModel.find({ customerId, shopId })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      SaleModel.countDocuments({ customerId, shopId }),
      MarketplaceOrderModel.countDocuments({ shopId, $or: orderOrClauses }),
      CustomerLedgerEntryModel.countDocuments({ customerId, shopId }),
      PaymentModel.countDocuments({ customerId, shopId }),
      SaleModel.aggregate([
        { $match: { shopId, customerId, status: 'COMPLETED' } },
        { $group: { _id: null, total: { $sum: { $toDouble: '$totalAmount' } } } },
      ]),
    ]);

  const posTotal = roundPaise(Number(posAgg[0]?.total || 0));
  const onlineTotal = roundPaise(Number(customer.totalPurchases || 0));
  const pendingOrderAmount = roundPaise(Number(customer.pendingOrderAmount || 0));

  return {
    ...customer,
    id: customer._id,
    currentBalance: toNumber(customer.currentBalance),
    pendingOrderAmount,
    outstandingTotal: roundPaise(toNumber(customer.currentBalance) + pendingOrderAmount),
    totalPurchases: roundPaise(posTotal + onlineTotal),
    onlineOrdersCount: Number(customer.onlineOrdersCount || onlineOrderCount || 0),
    isPhoneVerified: Boolean(customer.isPhoneVerified),
    creditLimit: customer.creditLimit ? toNumber(customer.creditLimit) : null,
    sales: sales.map((s) => ({
      ...s,
      id: s._id,
      totalAmount: toNumber(s.totalAmount),
      paidAmount: toNumber(s.paidAmount),
      dueAmount: toNumber(s.dueAmount),
    })),
    onlineOrders: onlineOrders.map((o: any) => ({
      id: o._id,
      orderNumber: o.orderNumber,
      totalAmount: toNumber(o.totalAmount),
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      status: o.status,
      fulfillmentType: o.fulfillmentType,
      itemsCount: Array.isArray(o.items) ? o.items.length : 0,
      createdAt: o.createdAt,
    })),
    payments: payments.map((p) => ({
      ...p,
      id: p._id,
      amount: toNumber(p.amount),
    })),
    _count: {
      sales: saleCount,
      onlineOrders: onlineOrderCount,
      ledgerEntries: ledgerCount,
      payments: paymentCount,
    },
  };
}

export async function updateCustomer(
  shopId: string,
  customerId: string,
  input: {
    name?: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    notes?: string | null;
    creditLimit?: number | null;
    isActive?: boolean;
  }
) {
  const customer = await CustomerModel.findOne({ _id: customerId, shopId });

  if (!customer) {
    throw new Error('Customer not found in this shop.');
  }

  const phone = input.phone !== undefined ? (input.phone?.trim() || null) : undefined;

  if (phone && phone !== customer.phone) {
    const existing = await CustomerModel.findOne({
      shopId,
      phone,
      isActive: true,
      _id: { $ne: customerId },
    });

    if (existing) {
      throw new Error(`Another customer with phone number "${phone}" already exists (${existing.name}).`);
    }
  }

  const updateData: any = {};
  if (input.name) updateData.name = input.name.trim();
  if (phone !== undefined) updateData.phone = phone;
  if (input.email !== undefined) updateData.email = input.email?.trim() || null;
  if (input.address !== undefined) updateData.address = input.address?.trim() || null;
  if (input.notes !== undefined) updateData.notes = input.notes?.trim() || null;
  if (input.creditLimit !== undefined) {
    updateData.creditLimit = input.creditLimit !== null ? toDecimal128(roundPaise(input.creditLimit)) : null;
  }
  if (input.isActive !== undefined) updateData.isActive = input.isActive;

  const updated = await CustomerModel.findOneAndUpdate({ _id: customerId, shopId }, { $set: updateData }, { returnDocument: 'after' }).lean();

  if (!updated) {
    throw new Error('Customer not found in this shop.');
  }

  return {
    ...updated,
    id: updated._id,
    currentBalance: toNumber(updated.currentBalance),
    creditLimit: updated.creditLimit ? toNumber(updated.creditLimit) : null,
  };
}

export async function getCustomerLedger(
  shopId: string,
  customerId: string,
  query: { page?: number; limit?: number }
) {
  const customer = await CustomerModel.findOne({ _id: customerId, shopId }).lean();

  if (!customer) {
    throw new Error('Customer not found in this shop.');
  }

  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const [entries, total] = await Promise.all([
    CustomerLedgerEntryModel.find({ customerId, shopId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CustomerLedgerEntryModel.countDocuments({ customerId, shopId }),
  ]);

  const userIds = entries.map((e) => e.createdByUserId).filter((id): id is string => Boolean(id));
  const entryIds = entries.map((e) => e._id);
  const [users, reversals] = await Promise.all([
    UserModel.find({ _id: { $in: userIds } })
      .select('_id name')
      .lean(),
    entryIds.length > 0
      ? CustomerLedgerEntryModel.find({
        shopId,
        customerId,
        reversalOfEntryId: { $in: entryIds },
      })
        .select('reversalOfEntryId')
        .lean()
      : Promise.resolve([]),
  ]);
  const userMap = new Map((users as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));
  const reversedIds = new Set(
    (reversals as any[]).map((r) => r.reversalOfEntryId).filter(Boolean)
  );

  return {
    customer: {
      id: customer._id,
      name: customer.name,
      phone: customer.phone,
      currentBalance: toNumber(customer.currentBalance),
      creditLimit: customer.creditLimit ? toNumber(customer.creditLimit) : null,
    },
    items: entries.map((e) => ({
      ...e,
      id: e._id,
      amount: toNumber(e.amount),
      balanceBefore: toNumber(e.balanceBefore),
      balanceAfter: toNumber(e.balanceAfter),
      reason: e.reason || e.notes || null,
      referenceNumber: e.referenceNumber || null,
      adjustmentDate: e.adjustmentDate || null,
      isReversed: reversedIds.has(e._id),
      createdByUser: e.createdByUserId ? userMap.get(e.createdByUserId) || null : null,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getCustomerSales(
  shopId: string,
  customerId: string,
  query: { page?: number; limit?: number }
) {
  const customer = await CustomerModel.findOne({ _id: customerId, shopId }).lean();

  if (!customer) {
    throw new Error('Customer not found in this shop.');
  }

  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const [sales, total] = await Promise.all([
    SaleModel.find({ customerId, shopId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SaleModel.countDocuments({ customerId, shopId }),
  ]);

  return {
    items: sales.map((s) => ({
      ...s,
      id: s._id,
      subtotal: toNumber(s.subtotal),
      totalAmount: toNumber(s.totalAmount),
      paidAmount: toNumber(s.paidAmount),
      dueAmount: toNumber(s.dueAmount),
      _count: { items: s.items ? s.items.length : 0 },
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function recordCustomerPayment(
  shopId: string,
  userId: string,
  customerId: string,
  input: {
    amount: number;
    method: PaymentMethod;
    referenceNumber?: string | null;
    notes?: string | null;
    idempotencyKey?: string | null;
  }
) {
  const paymentAmount = roundPaise(input.amount);
  if (paymentAmount <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }

  // Idempotency check
  if (input.idempotencyKey) {
    const existing = await IdempotencyKeyModel.findOne({
      shopId,
      key: input.idempotencyKey,
    });

    if (existing) {
      return { data: existing.responseBody as any, isCached: true };
    }
  }

  const result = await withTransaction(async (session) => {
    const customer = await CustomerModel.findOne(
      { _id: customerId, shopId },
      null,
      session ? { session } : {}
    );

    if (!customer) {
      throw new Error('Customer not found in this shop.');
    }

    const balanceBefore = toNumber(customer.currentBalance);

    if (balanceBefore <= 0) {
      throw new Error('Customer has no outstanding balance to pay.');
    }

    if (paymentAmount > balanceBefore) {
      throw new Error(
        `Payment amount (₹${paymentAmount.toFixed(2)}) cannot exceed the outstanding balance of ₹${balanceBefore.toFixed(2)}.`
      );
    }

    const balanceAfter = roundPaise(balanceBefore - paymentAmount);

    // 1. Create Payment Record
    const paymentId = uuidv4();
    const [payment] = await PaymentModel.create(
      [
        {
          _id: paymentId,
          shopId,
          customerId,
          amount: toDecimal128(paymentAmount),
          method: input.method,
          referenceNumber: input.referenceNumber?.trim() || null,
          notes: input.notes?.trim() || null,
          recordedByUserId: userId,
        },
      ],
      session ? { session } : {}
    );

    // 2. Append-only CustomerLedgerEntry
    const ledgerId = uuidv4();
    const [ledgerEntry] = await CustomerLedgerEntryModel.create(
      [
        {
          _id: ledgerId,
          shopId,
          customerId,
          type: 'PAYMENT_RECEIVED',
          amount: toDecimal128(paymentAmount),
          balanceBefore: toDecimal128(balanceBefore),
          balanceAfter: toDecimal128(balanceAfter),
          referenceType: 'PAYMENT',
          referenceId: payment.id,
          notes: input.notes?.trim() || `Payment received via ${input.method}`,
          createdByUserId: userId,
        },
      ],
      session ? { session } : {}
    );

    // 3. Atomically update Customer balance
    customer.currentBalance = toDecimal128(balanceAfter);
    await customer.save(session ? { session } : {});

    return {
      payment: {
        ...payment.toJSON(),
        amount: toNumber(payment.amount),
      },
      ledgerEntry: {
        ...ledgerEntry.toJSON(),
        amount: toNumber(ledgerEntry.amount),
        balanceBefore: toNumber(ledgerEntry.balanceBefore),
        balanceAfter: toNumber(ledgerEntry.balanceAfter),
      },
      customer: {
        id: customer.id,
        name: customer.name,
        currentBalance: balanceAfter,
      },
      isCached: false,
    };
  });

  // Store idempotency key if provided
  if (input.idempotencyKey) {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 1);

    await IdempotencyKeyModel.create({
      _id: uuidv4(),
      shopId,
      key: input.idempotencyKey,
      endpoint: `/api/v1/customers/${customerId}/payments`,
      requestPayloadHash: 'hash',
      responseStatusCode: 201,
      responseBody: result as any,
      expiresAt,
    }).catch(() => { });
  }

  return { data: result, isCached: false };
}

export async function getCustomerPayments(
  shopId: string,
  customerId: string,
  query: { page?: number; limit?: number }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const [payments, total] = await Promise.all([
    PaymentModel.find({ customerId, shopId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PaymentModel.countDocuments({ customerId, shopId }),
  ]);

  const userIds = payments.map((p) => p.recordedByUserId).filter((id): id is string => Boolean(id));
  const users = await UserModel.find({ _id: { $in: userIds } })
    .select('_id name')
    .lean();
  const userMap = new Map((users as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));

  return {
    items: payments.map((p) => ({
      ...p,
      id: p._id,
      amount: toNumber(p.amount),
      recordedByUser: p.recordedByUserId ? userMap.get(p.recordedByUserId) || null : null,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function createLedgerAdjustment(
  shopId: string,
  userId: string,
  customerId: string,
  input: {
    type: 'DEBIT_ADJUSTMENT' | 'CREDIT_ADJUSTMENT' | 'REVERSAL';
    amount: number;
    reason: string;
    adjustmentDate?: Date | null;
    referenceNumber?: string | null;
    notes?: string | null;
    reversalOfEntryId?: string | null;
    idempotencyKey?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
) {
  const amount = roundPaise(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Adjustment amount must be greater than zero.');
  }

  const trimmedReason = input.reason.trim();
  if (trimmedReason.length < 3) {
    throw new Error('A clear reason of at least 3 characters is required.');
  }

  const trimmedRef = input.referenceNumber?.trim() || null;
  const trimmedNotes = input.notes?.trim() || null;
  const effectiveDate = input.adjustmentDate instanceof Date && !isNaN(input.adjustmentDate.getTime())
    ? input.adjustmentDate
    : new Date();
  const idempotencyKey = input.idempotencyKey?.trim() || null;
  const endpoint = `/api/v1/customers/${customerId}/adjustments`;

  const payloadHash = createHash('sha256')
    .update(
      JSON.stringify({
        customerId,
        type: input.type,
        amount,
        reason: trimmedReason,
        referenceNumber: trimmedRef,
        notes: trimmedNotes,
        reversalOfEntryId: input.reversalOfEntryId || null,
        adjustmentDate: input.adjustmentDate ? input.adjustmentDate.toISOString().slice(0, 10) : null,
      })
    )
    .digest('hex');

  if (idempotencyKey) {
    const existing = await IdempotencyKeyModel.findOne({ shopId, key: idempotencyKey }).lean();
    if (existing) {
      if (existing.endpoint !== endpoint || existing.requestPayloadHash !== payloadHash) {
        throw new Error('Idempotency key has already been used for a different adjustment payload.');
      }
      return { data: existing.responseBody as any, isCached: true };
    }
  }

  const MAX_RETRIES = 5;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const responseData = await withTransaction(async (session) => {
        if (idempotencyKey) {
          const existingInTx = await IdempotencyKeyModel.findOne(
            { shopId, key: idempotencyKey },
            null,
            session ? { session } : {}
          ).lean();
          if (existingInTx) {
            if (existingInTx.endpoint !== endpoint || existingInTx.requestPayloadHash !== payloadHash) {
              throw new Error('Idempotency key has already been used for a different adjustment payload.');
            }
            return { cached: true, payload: existingInTx.responseBody as any };
          }
        }

        const customer = await CustomerModel.findOne(
          { _id: customerId, shopId },
          null,
          session ? { session } : {}
        );

        if (!customer) {
          throw new Error('Customer not found in this shop.');
        }

        const expectedBalanceDecimal = customer.currentBalance;
        const balanceBefore = toNumber(expectedBalanceDecimal);
        let balanceAfter: number;

        if (input.type === 'DEBIT_ADJUSTMENT') {
          balanceAfter = roundPaise(balanceBefore + amount);
        } else if (input.type === 'CREDIT_ADJUSTMENT') {
          if (amount > balanceBefore) {
            throw new Error(
              `Credit adjustment (₹${amount.toFixed(2)}) cannot exceed customer's outstanding balance of ₹${balanceBefore.toFixed(2)}.`
            );
          }
          balanceAfter = roundPaise(balanceBefore - amount);
        } else if (input.type === 'REVERSAL') {
          if (!input.reversalOfEntryId) {
            throw new Error('Reversal requires referencing a valid entry ID.');
          }

          const originalEntry = await CustomerLedgerEntryModel.findOne(
            { _id: input.reversalOfEntryId, customerId, shopId },
            null,
            session ? { session } : {}
          );

          if (!originalEntry) {
            throw new Error('Referenced ledger entry to reverse was not found.');
          }

          if (originalEntry.type === 'REVERSAL') {
            throw new Error('A reversal entry cannot be reversed directly.');
          }

          const existingReversal = await CustomerLedgerEntryModel.findOne(
            { reversalOfEntryId: originalEntry.id, shopId },
            null,
            session ? { session } : {}
          );

          if (existingReversal) {
            throw new Error('This ledger entry has already been reversed.');
          }

          const origAmount = toNumber(originalEntry.amount);
          if (Math.abs(amount - origAmount) > 0.01) {
            throw new Error(
              `Reversal amount (₹${amount.toFixed(2)}) must match the original entry amount of ₹${origAmount.toFixed(2)}.`
            );
          }

          if (originalEntry.type === 'CREDIT_SALE' || originalEntry.type === 'DEBIT_ADJUSTMENT') {
            balanceAfter = roundPaise(balanceBefore - amount);
            if (balanceAfter < 0) {
              throw new Error('Reversal would result in a negative customer balance.');
            }
          } else {
            balanceAfter = roundPaise(balanceBefore + amount);
          }
        } else {
          throw new Error('Invalid adjustment type.');
        }

        // Atomic conditional update to prevent lost updates under concurrent adjustments
        const updatedCustomer = await CustomerModel.findOneAndUpdate(
          { _id: customerId, shopId, currentBalance: expectedBalanceDecimal },
          { $set: { currentBalance: toDecimal128(balanceAfter) } },
          { returnDocument: 'after', ...(session ? { session } : {}) }
        );

        if (!updatedCustomer) {
          const retryErr: any = new Error('CONCURRENT_BALANCE_CONFLICT');
          retryErr.isRetryableConflict = true;
          throw retryErr;
        }

        let entry;
        try {
          const [created] = await CustomerLedgerEntryModel.create(
            [
              {
                _id: uuidv4(),
                shopId,
                customerId,
                type: input.type,
                amount: toDecimal128(amount),
                balanceBefore: toDecimal128(balanceBefore),
                balanceAfter: toDecimal128(balanceAfter),
                referenceType: input.type === 'REVERSAL' ? 'REVERSAL' : 'ADJUSTMENT',
                referenceNumber: trimmedRef,
                reversalOfEntryId: input.reversalOfEntryId || null,
                reason: trimmedReason,
                adjustmentDate: effectiveDate,
                // Preserve `notes` matching `reason` when separate notes are omitted for backwards compatibility
                notes: trimmedNotes || trimmedReason,
                createdByUserId: userId,
              },
            ],
            session ? { session } : {}
          );
          entry = created;
        } catch (createErr) {
          // Best-effort rollback in standalone MongoDB mode (transactions auto-rollback on error)
          if (!session) {
            await CustomerModel.findOneAndUpdate(
              { _id: customerId, shopId, currentBalance: toDecimal128(balanceAfter) },
              { $set: { currentBalance: expectedBalanceDecimal } }
            ).catch(() => { });
          }
          throw createErr;
        }

        await AuditLogModel.create(
          [
            {
              _id: uuidv4(),
              shopId,
              userId,
              action: input.type === 'REVERSAL' ? 'LEDGER_REVERSAL' : 'LEDGER_ADJUSTMENT',
              entity: 'CustomerLedgerEntry',
              entityId: entry.id,
              details: {
                customerId,
                customerName: updatedCustomer.name,
                type: input.type,
                amount,
                balanceBefore,
                balanceAfter,
                reason: trimmedReason,
                referenceNumber: trimmedRef,
                adjustmentDate: effectiveDate.toISOString(),
                notes: trimmedNotes,
                reversalOfEntryId: input.reversalOfEntryId || null,
              },
              ipAddress: input.ipAddress || null,
              userAgent: input.userAgent || null,
            },
          ],
          session ? { session } : {}
        ).catch((auditErr) => {
          // Do not swallow inside transaction; propagate only if transaction aborted
          if (session) throw auditErr;
        });

        const creator = await UserModel.findById(userId)
          .select('_id name')
          .session(session || null)
          .lean();

        const payload = {
          entry: {
            ...entry.toJSON(),
            amount,
            balanceBefore,
            balanceAfter,
            reason: trimmedReason,
            referenceNumber: trimmedRef,
            adjustmentDate: effectiveDate.toISOString(),
            createdByUser: creator ? { id: creator._id, name: creator.name } : null,
          },
          customer: {
            id: updatedCustomer.id,
            name: updatedCustomer.name,
            currentBalance: balanceAfter,
          },
        };

        if (idempotencyKey) {
          const expiresAt = new Date();
          expiresAt.setDate(expiresAt.getDate() + 1);
          await IdempotencyKeyModel.create(
            [
              {
                _id: uuidv4(),
                shopId,
                key: idempotencyKey,
                endpoint,
                requestPayloadHash: payloadHash,
                responseStatusCode: 201,
                responseBody: payload as any,
                expiresAt,
              },
            ],
            session ? { session } : {}
          );
        }

        return { cached: false, payload };
      });

      return { data: responseData.payload, isCached: responseData.cached };
    } catch (err: any) {
      if (err?.code === 11000 && idempotencyKey) {
        const existing = await IdempotencyKeyModel.findOne({ shopId, key: idempotencyKey }).lean();
        if (existing) {
          if (existing.endpoint !== endpoint || existing.requestPayloadHash !== payloadHash) {
            throw new Error('Idempotency key has already been used for a different adjustment payload.');
          }
          return { data: existing.responseBody as any, isCached: true };
        }
      }
      const isTransient =
        err?.isRetryableConflict ||
        err?.code === 112 ||
        err?.hasErrorLabel?.('TransientTransactionError');
      if (isTransient && attempt < MAX_RETRIES) {
        continue;
      }
      if (isTransient) {
        throw new Error('Concurrent ledger update conflict. Please refresh and try again.');
      }
      throw err;
    }
  }

  throw new Error('Concurrent ledger update conflict. Please refresh and try again.');
}

export async function getKhataOverview(shopId: string) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const [
    totalDebtorsAgg,
    todayPaymentsAgg,
    todayCreditAgg,
    topDebtors,
    recentEntries,
    onlineOrderDebtors,
  ] = await Promise.all([
    CustomerModel.aggregate([
      { $match: { shopId, currentBalance: { $gt: 0 } } },
      { $group: { _id: null, totalBalance: { $sum: '$currentBalance' }, count: { $sum: 1 } } },
    ]),
    PaymentModel.aggregate([
      {
        $match: {
          shopId,
          customerId: { $ne: null },
          createdAt: { $gte: todayStart, $lte: todayEnd },
        },
      },
      { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    CustomerLedgerEntryModel.aggregate([
      {
        $match: {
          shopId,
          type: 'CREDIT_SALE',
          createdAt: { $gte: todayStart, $lte: todayEnd },
        },
      },
      { $group: { _id: null, totalAmount: { $sum: '$amount' } } },
    ]),
    CustomerModel.find({ shopId, currentBalance: { $gt: 0 } })
      .sort({ currentBalance: -1 })
      .limit(100)
      .select('_id name phone currentBalance pendingOrderAmount creditLimit notes updatedAt')
      .lean(),
    CustomerLedgerEntryModel.find({ shopId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
    CustomerModel.find({ shopId, pendingOrderAmount: { $gt: 0 } })
      .sort({ pendingOrderAmount: -1 })
      .limit(25)
      .select('_id name phone currentBalance pendingOrderAmount totalPurchases onlineOrdersCount updatedAt')
      .lean(),
  ]);

  const customerIds = recentEntries.map((e) => e.customerId).filter((id): id is string => Boolean(id));
  const userIds = recentEntries.map((e) => e.createdByUserId).filter((id): id is string => Boolean(id));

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
  const onlinePendingTotal = roundPaise(
    onlineOrderDebtors.reduce((sum, d) => sum + Number(d.pendingOrderAmount || 0), 0)
  );

  return {
    totalUdhaar: totalDebtorsAgg[0] ? toNumber(totalDebtorsAgg[0].totalBalance) : 0,
    totalDebtorsCount: totalDebtorsAgg[0] ? totalDebtorsAgg[0].count : 0,
    onlinePendingTotal,
    onlineDebtorsCount: onlineOrderDebtors.length,
    todayCollectionAmount: todayPaymentsAgg[0] ? toNumber(todayPaymentsAgg[0].totalAmount) : 0,
    todayCreditSales: todayCreditAgg[0] ? toNumber(todayCreditAgg[0].totalAmount) : 0,
    todayPaymentsCount: todayPaymentsAgg[0] ? todayPaymentsAgg[0].count : 0,
    topDebtors: topDebtors.map((d) => ({
      ...d,
      id: d._id,
      currentBalance: toNumber(d.currentBalance),
      pendingOrderAmount: roundPaise(Number(d.pendingOrderAmount || 0)),
      creditLimit: d.creditLimit ? toNumber(d.creditLimit) : null,
    })),
    onlineOrderDebtors: onlineOrderDebtors.map((d) => ({
      id: d._id,
      name: d.name,
      phone: d.phone,
      currentBalance: toNumber(d.currentBalance),
      pendingOrderAmount: roundPaise(Number(d.pendingOrderAmount || 0)),
      totalPurchases: roundPaise(Number(d.totalPurchases || 0)),
      onlineOrdersCount: Number(d.onlineOrdersCount || 0),
    })),
    recentEntries: recentEntries.map((e) => ({
      ...e,
      id: e._id,
      amount: toNumber(e.amount),
      balanceBefore: toNumber(e.balanceBefore),
      balanceAfter: toNumber(e.balanceAfter),
      reason: e.reason || e.notes || null,
      referenceNumber: e.referenceNumber || null,
      adjustmentDate: e.adjustmentDate || null,
      customer: customerMap.get(e.customerId) || null,
      createdByUser: e.createdByUserId ? userMap.get(e.createdByUserId) || null : null,
    })),
  };
}
