import { Prisma, SupplierLedgerType, PaymentMethod } from '@prisma/client';
import { prisma } from '../../config/prisma.js';

const roundPaise = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;

export async function listSuppliers(
  shopId: string,
  query: {
    search?: string;
    status?: 'all' | 'due' | 'settled';
    page?: number;
    limit?: number;
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const where: Prisma.SupplierWhereInput = {
    shopId,
  };

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    where.OR = [
      { name: { contains: s, mode: 'insensitive' } },
      { contactPerson: { contains: s, mode: 'insensitive' } },
      { phone: { contains: s, mode: 'insensitive' } },
      { gstNumber: { contains: s, mode: 'insensitive' } },
    ];
  }

  if (query.status === 'due') {
    where.currentBalance = { gt: 0 };
  } else if (query.status === 'settled') {
    where.currentBalance = { lte: 0 };
  }

  const [suppliers, total] = await Promise.all([
    prisma.supplier.findMany({
      where,
      orderBy: [{ currentBalance: 'desc' }, { updatedAt: 'desc' }],
      skip,
      take: limit,
      include: {
        _count: {
          select: {
            purchases: true,
            payments: true,
          },
        },
      },
    }),
    prisma.supplier.count({ where }),
  ]);

  // Aggregate shop-wide supplier stats
  const allSuppliers = await prisma.supplier.findMany({
    where: { shopId },
    select: { currentBalance: true },
  });

  const totalPayableBalance = allSuppliers.reduce(
    (acc, curr) => acc + Math.max(Number(curr.currentBalance), 0),
    0
  );
  const suppliersWithDuesCount = allSuppliers.filter((s) => Number(s.currentBalance) > 0).length;

  return {
    suppliers: suppliers.map((s) => ({
      ...s,
      currentBalance: Number(s.currentBalance),
      totalPurchasesCount: s._count.purchases,
      totalPaymentsCount: s._count.payments,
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

export async function getSupplierById(shopId: string, supplierId: string) {
  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, shopId },
    include: {
      purchases: {
        where: { shopId },
        orderBy: { purchaseDate: 'desc' },
        take: 10,
        select: {
          id: true,
          invoiceNumber: true,
          supplierInvoiceNumber: true,
          totalAmount: true,
          paidAmount: true,
          dueAmount: true,
          paymentStatus: true,
          status: true,
          purchaseDate: true,
          createdAt: true,
        },
      },
      payments: {
        where: { shopId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          recordedByUser: {
            select: { id: true, name: true },
          },
        },
      },
      ledgerEntries: {
        where: { shopId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          createdByUser: {
            select: { id: true, name: true },
          },
        },
      },
    },
  });

  if (!supplier) {
    return null;
  }

  // Calculate lifetime totals
  const [purchaseTotals, paymentTotals] = await Promise.all([
    prisma.purchase.aggregate({
      where: { shopId, supplierId, status: 'COMPLETED' },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    prisma.supplierPayment.aggregate({
      where: { shopId, supplierId },
      _sum: { amount: true },
      _count: { id: true },
    }),
  ]);

  return {
    ...supplier,
    currentBalance: Number(supplier.currentBalance),
    lifetimeStats: {
      totalPurchasesCount: purchaseTotals._count.id || 0,
      totalPurchasedAmount: Number(purchaseTotals._sum.totalAmount || 0),
      totalPaymentsCount: paymentTotals._count.id || 0,
      totalPaidAmount: Number(paymentTotals._sum.amount || 0),
      currentPayableBalance: Number(supplier.currentBalance),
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
    gstNumber?: string | null;
    notes?: string | null;
    openingBalance?: number | null;
  }
) {
  const openingBalance = roundPaise(Number(input.openingBalance || 0));

  return await prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.create({
      data: {
        shopId,
        name: input.name.trim(),
        contactPerson: input.contactPerson?.trim() || null,
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        address: input.address?.trim() || null,
        gstNumber: input.gstNumber?.trim() || null,
        notes: input.notes?.trim() || null,
        currentBalance: openingBalance,
      },
    });

    if (openingBalance > 0) {
      await tx.supplierLedgerEntry.create({
        data: {
          shopId,
          supplierId: supplier.id,
          type: SupplierLedgerType.PURCHASE_BILL,
          amount: openingBalance,
          balanceBefore: 0,
          balanceAfter: openingBalance,
          referenceType: 'OPENING_BALANCE',
          notes: 'Opening payable balance recorded at supplier creation',
          createdByUserId: userId,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        shopId,
        userId,
        action: 'SUPPLIER_CREATED',
        entity: 'Supplier',
        entityId: supplier.id,
        details: { name: supplier.name, openingBalance },
      },
    });

    return supplier;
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
    gstNumber?: string | null;
    notes?: string | null;
    isActive?: boolean;
  }
) {
  const existing = await prisma.supplier.findFirst({
    where: { id: supplierId, shopId },
  });

  if (!existing) {
    return null;
  }

  const updateData: Prisma.SupplierUpdateInput = {};
  if (input.name !== undefined) updateData.name = input.name.trim();
  if (input.contactPerson !== undefined) updateData.contactPerson = input.contactPerson?.trim() || null;
  if (input.phone !== undefined) updateData.phone = input.phone?.trim() || null;
  if (input.email !== undefined) updateData.email = input.email?.trim() || null;
  if (input.address !== undefined) updateData.address = input.address?.trim() || null;
  if (input.gstNumber !== undefined) updateData.gstNumber = input.gstNumber?.trim() || null;
  if (input.notes !== undefined) updateData.notes = input.notes?.trim() || null;
  if (input.isActive !== undefined) updateData.isActive = input.isActive;

  return await prisma.supplier.update({
    where: { id: supplierId },
    data: updateData,
  });
}

export async function recordSupplierPayment(
  shopId: string,
  userId: string,
  supplierId: string,
  input: {
    amount: number;
    method: PaymentMethod;
    purchaseId?: string | null;
    referenceNumber?: string | null;
    notes?: string | null;
    idempotencyKey?: string | null;
  }
) {
  const paymentAmount = roundPaise(Number(input.amount));

  // Check idempotency if key provided
  if (input.idempotencyKey) {
    const existingKey = await prisma.idempotencyKey.findUnique({
      where: {
        shopId_key: {
          shopId,
          key: input.idempotencyKey,
        },
      },
    });
    if (existingKey) {
      return existingKey.responseBody as any;
    }
  }

  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, shopId },
  });

  if (!supplier) {
    throw new Error('Supplier not found in this shop.');
  }

  const currentBalance = Number(supplier.currentBalance);

  // Prevent accidental overpayment beyond current debt
  if (paymentAmount > currentBalance) {
    throw new Error(
      `Payment amount (₹${paymentAmount}) cannot exceed current outstanding payable balance (₹${currentBalance}).`
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    let linkedPurchase = null;

    if (input.purchaseId) {
      linkedPurchase = await tx.purchase.findFirst({
        where: { id: input.purchaseId, shopId, supplierId },
      });

      if (!linkedPurchase) {
        throw new Error('Linked purchase not found for this supplier.');
      }

      if (paymentAmount > Number(linkedPurchase.dueAmount)) {
        throw new Error(
          `Payment amount (₹${paymentAmount}) exceeds purchase due amount (₹${Number(linkedPurchase.dueAmount)}).`
        );
      }

      const updatedPaidAmount = roundPaise(Number(linkedPurchase.paidAmount) + paymentAmount);
      const updatedDueAmount = roundPaise(Number(linkedPurchase.totalAmount) - updatedPaidAmount);
      const newPaymentStatus = updatedDueAmount <= 0 ? 'PAID' : 'PARTIAL';

      await tx.purchase.update({
        where: { id: linkedPurchase.id },
        data: {
          paidAmount: updatedPaidAmount,
          dueAmount: updatedDueAmount,
          paymentStatus: newPaymentStatus,
        },
      });
    }

    // 1. Create SupplierPayment record
    const payment = await tx.supplierPayment.create({
      data: {
        shopId,
        supplierId,
        purchaseId: input.purchaseId || null,
        amount: paymentAmount,
        method: input.method,
        referenceNumber: input.referenceNumber?.trim() || null,
        notes: input.notes?.trim() || null,
        recordedByUserId: userId,
      },
    });

    // 2. Decrement supplier payable balance
    const balanceBefore = currentBalance;
    const balanceAfter = roundPaise(balanceBefore - paymentAmount);

    const updatedSupplier = await tx.supplier.update({
      where: { id: supplierId },
      data: { currentBalance: balanceAfter },
    });

    // 3. Append to SupplierLedgerEntry
    const ledgerEntry = await tx.supplierLedgerEntry.create({
      data: {
        shopId,
        supplierId,
        type: SupplierLedgerType.PAYMENT_MADE,
        amount: paymentAmount,
        balanceBefore,
        balanceAfter,
        referenceType: 'PAYMENT',
        referenceId: payment.id,
        notes: input.notes?.trim() || (linkedPurchase ? `Payment for Bill #${linkedPurchase.invoiceNumber}` : 'Supplier payment disbursement'),
        createdByUserId: userId,
      },
    });

    // 4. Audit Log
    await tx.auditLog.create({
      data: {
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
    });

    const responseData = {
      payment,
      ledgerEntry,
      supplier: {
        id: updatedSupplier.id,
        name: updatedSupplier.name,
        currentBalance: Number(updatedSupplier.currentBalance),
      },
    };

    if (input.idempotencyKey) {
      await tx.idempotencyKey.create({
        data: {
          key: input.idempotencyKey,
          shopId,
          endpoint: `/api/v1/suppliers/${supplierId}/payments`,
          requestPayloadHash: JSON.stringify(input),
          responseStatusCode: 201,
          responseBody: responseData,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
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

  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, shopId },
  });

  if (!supplier) {
    return null;
  }

  const where: Prisma.SupplierLedgerEntryWhereInput = {
    shopId,
    supplierId,
  };

  if (query.type) {
    where.type = query.type;
  }

  if (query.startDate || query.endDate) {
    where.createdAt = {};
    if (query.startDate) {
      where.createdAt.gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  const [entries, total] = await Promise.all([
    prisma.supplierLedgerEntry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        createdByUser: {
          select: { id: true, name: true },
        },
      },
    }),
    prisma.supplierLedgerEntry.count({ where }),
  ]);

  return {
    supplier: {
      id: supplier.id,
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      phone: supplier.phone,
      gstNumber: supplier.gstNumber,
      currentBalance: Number(supplier.currentBalance),
    },
    entries: entries.map((e) => ({
      ...e,
      amount: Number(e.amount),
      balanceBefore: Number(e.balanceBefore),
      balanceAfter: Number(e.balanceAfter),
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
  const supplier = await prisma.supplier.findFirst({
    where: { id: supplierId, shopId },
  });

  if (!supplier) {
    throw new Error('Supplier not found.');
  }

  const amount = roundPaise(Number(input.amount));
  const currentBalance = Number(supplier.currentBalance);

  let balanceAfter = currentBalance;
  let ledgerType: SupplierLedgerType;

  if (input.type === 'DEBIT_ADJUSTMENT' || input.type === 'REVERSAL') {
    // Reduces amount owed to supplier
    balanceAfter = roundPaise(currentBalance - amount);
    ledgerType = input.type === 'REVERSAL' ? SupplierLedgerType.REVERSAL : SupplierLedgerType.DEBIT_ADJUSTMENT;
  } else {
    // CREDIT_ADJUSTMENT increases amount owed to supplier
    balanceAfter = roundPaise(currentBalance + amount);
    ledgerType = SupplierLedgerType.CREDIT_ADJUSTMENT;
  }

  return await prisma.$transaction(async (tx) => {
    await tx.supplier.update({
      where: { id: supplierId },
      data: { currentBalance: balanceAfter },
    });

    const entry = await tx.supplierLedgerEntry.create({
      data: {
        shopId,
        supplierId,
        type: ledgerType,
        amount,
        balanceBefore: currentBalance,
        balanceAfter,
        referenceType: input.type,
        reversalOfEntryId: input.reversalOfEntryId || null,
        notes: input.reason.trim(),
        createdByUserId: userId,
      },
    });

    await tx.auditLog.create({
      data: {
        shopId,
        userId,
        action: 'SUPPLIER_ADJUSTMENT_CREATED',
        entity: 'SupplierLedgerEntry',
        entityId: entry.id,
        details: { type: input.type, amount, balanceBefore: currentBalance, balanceAfter, reason: input.reason },
      },
    });

    return entry;
  });
}
