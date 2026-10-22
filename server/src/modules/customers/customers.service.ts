import { PrismaClient, Prisma, CustomerLedgerType, PaymentMethod } from '@prisma/client';

const prisma = new PrismaClient();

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

  const where: Prisma.CustomerWhereInput = {
    shopId,
  };

  if (query.isActive !== undefined) {
    where.isActive = query.isActive === 'true' || query.isActive === true;
  }

  if (query.hasBalance === 'true' || query.hasBalance === true) {
    where.currentBalance = { gt: 0 };
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    where.OR = [
      { name: { contains: s, mode: 'insensitive' } },
      { phone: { contains: s } },
    ];
  }

  const [customers, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      include: {
        _count: {
          select: { sales: true, ledgerEntries: true, payments: true },
        },
      },
      orderBy: [{ currentBalance: 'desc' }, { name: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    items: customers.map((c) => ({
      ...c,
      currentBalance: Number(c.currentBalance),
      creditLimit: c.creditLimit ? Number(c.creditLimit) : null,
    })),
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

  // Duplicate phone check within the same shop
  if (phone) {
    const existing = await prisma.customer.findFirst({
      where: {
        shopId,
        phone,
        isActive: true,
      },
    });

    if (existing) {
      throw new Error(
        `A customer with phone number "${phone}" already exists in this shop (${existing.name}).`
      );
    }
  }

  const openingBalance = roundPaise(Number(input.openingBalance) || 0);

  return await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        shopId,
        name: input.name.trim(),
        phone,
        email: input.email?.trim() || null,
        address: input.address?.trim() || null,
        notes: input.notes?.trim() || null,
        creditLimit: input.creditLimit !== undefined && input.creditLimit !== null ? roundPaise(input.creditLimit) : null,
        currentBalance: openingBalance,
      },
    });

    // If opening debt balance is provided, record initial ledger entry
    if (openingBalance > 0) {
      await tx.customerLedgerEntry.create({
        data: {
          shopId,
          customerId: customer.id,
          type: 'DEBIT_ADJUSTMENT',
          amount: openingBalance,
          balanceBefore: 0,
          balanceAfter: openingBalance,
          referenceType: 'OPENING_BALANCE',
          notes: 'Opening Udhaar balance recorded upon customer registration',
          createdByUserId: userId,
        },
      });
    }

    return {
      ...customer,
      currentBalance: Number(customer.currentBalance),
      creditLimit: customer.creditLimit ? Number(customer.creditLimit) : null,
    };
  });
}

export async function getCustomerById(shopId: string, customerId: string) {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, shopId },
    include: {
      _count: {
        select: { sales: true, ledgerEntries: true, payments: true },
      },
      sales: {
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          paidAmount: true,
          dueAmount: true,
          paymentStatus: true,
          paymentMethod: true,
          status: true,
          createdAt: true,
        },
      },
      payments: {
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
    },
  });

  if (!customer) {
    throw new Error('Customer not found in this shop.');
  }

  return {
    ...customer,
    currentBalance: Number(customer.currentBalance),
    creditLimit: customer.creditLimit ? Number(customer.creditLimit) : null,
    sales: customer.sales.map((s) => ({
      ...s,
      totalAmount: Number(s.totalAmount),
      paidAmount: Number(s.paidAmount),
      dueAmount: Number(s.dueAmount),
    })),
    payments: customer.payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
    })),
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
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, shopId },
  });

  if (!customer) {
    throw new Error('Customer not found in this shop.');
  }

  const phone = input.phone !== undefined ? (input.phone?.trim() || null) : undefined;

  if (phone && phone !== customer.phone) {
    const existing = await prisma.customer.findFirst({
      where: {
        shopId,
        phone,
        isActive: true,
        id: { not: customerId },
      },
    });

    if (existing) {
      throw new Error(`Another customer with phone number "${phone}" already exists (${existing.name}).`);
    }
  }

  const updated = await prisma.customer.update({
    where: { id: customerId },
    data: {
      ...(input.name ? { name: input.name.trim() } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(input.email !== undefined ? { email: input.email?.trim() || null } : {}),
      ...(input.address !== undefined ? { address: input.address?.trim() || null } : {}),
      ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
      ...(input.creditLimit !== undefined
        ? { creditLimit: input.creditLimit !== null ? roundPaise(input.creditLimit) : null }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

  return {
    ...updated,
    currentBalance: Number(updated.currentBalance),
    creditLimit: updated.creditLimit ? Number(updated.creditLimit) : null,
  };
}

export async function getCustomerLedger(
  shopId: string,
  customerId: string,
  query: { page?: number; limit?: number }
) {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, shopId },
  });

  if (!customer) {
    throw new Error('Customer not found in this shop.');
  }

  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const [entries, total] = await Promise.all([
    prisma.customerLedgerEntry.findMany({
      where: { customerId, shopId },
      include: {
        createdByUser: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.customerLedgerEntry.count({
      where: { customerId, shopId },
    }),
  ]);

  return {
    customer: {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      currentBalance: Number(customer.currentBalance),
      creditLimit: customer.creditLimit ? Number(customer.creditLimit) : null,
    },
    items: entries.map((e) => ({
      ...e,
      amount: Number(e.amount),
      balanceBefore: Number(e.balanceBefore),
      balanceAfter: Number(e.balanceAfter),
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
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, shopId },
  });

  if (!customer) {
    throw new Error('Customer not found in this shop.');
  }

  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const [sales, total] = await Promise.all([
    prisma.sale.findMany({
      where: { customerId, shopId },
      include: {
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.sale.count({ where: { customerId, shopId } }),
  ]);

  return {
    items: sales.map((s) => ({
      ...s,
      subtotal: Number(s.subtotal),
      totalAmount: Number(s.totalAmount),
      paidAmount: Number(s.paidAmount),
      dueAmount: Number(s.dueAmount),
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
    const existing = await prisma.idempotencyKey.findUnique({
      where: {
        shopId_key: {
          shopId,
          key: input.idempotencyKey,
        },
      },
    });

    if (existing) {
      return { data: existing.responseBody as any, isCached: true };
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: customerId, shopId },
    });

    if (!customer) {
      throw new Error('Customer not found in this shop.');
    }

    const balanceBefore = Number(customer.currentBalance);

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
    const payment = await tx.payment.create({
      data: {
        shopId,
        customerId,
        amount: paymentAmount,
        method: input.method,
        referenceNumber: input.referenceNumber?.trim() || null,
        notes: input.notes?.trim() || null,
        recordedByUserId: userId,
      },
    });

    // 2. Append-only CustomerLedgerEntry
    const ledgerEntry = await tx.customerLedgerEntry.create({
      data: {
        shopId,
        customerId,
        type: 'PAYMENT_RECEIVED',
        amount: paymentAmount,
        balanceBefore,
        balanceAfter,
        referenceType: 'PAYMENT',
        referenceId: payment.id,
        notes: input.notes?.trim() || `Payment received via ${input.method}`,
        createdByUserId: userId,
      },
    });

    // 3. Atomically update Customer balance
    const updatedCustomer = await tx.customer.update({
      where: { id: customerId },
      data: { currentBalance: balanceAfter },
    });

    return {
      payment: {
        ...payment,
        amount: Number(payment.amount),
      },
      ledgerEntry: {
        ...ledgerEntry,
        amount: Number(ledgerEntry.amount),
        balanceBefore: Number(ledgerEntry.balanceBefore),
        balanceAfter: Number(ledgerEntry.balanceAfter),
      },
      customer: {
        id: updatedCustomer.id,
        name: updatedCustomer.name,
        currentBalance: Number(updatedCustomer.currentBalance),
      },
      isCached: false,
    };
  });

  // Store idempotency key if provided
  if (input.idempotencyKey) {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 1); // 24 hours expiry

    await prisma.idempotencyKey.create({
      data: {
        shopId,
        key: input.idempotencyKey,
        endpoint: `/api/v1/customers/${customerId}/payments`,
        requestPayloadHash: 'hash',
        responseStatusCode: 201,
        responseBody: result as any,
        expiresAt,
      },
    }).catch(() => {});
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
    prisma.payment.findMany({
      where: { customerId, shopId },
      include: {
        recordedByUser: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.payment.count({ where: { customerId, shopId } }),
  ]);

  return {
    items: payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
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
    reversalOfEntryId?: string | null;
  }
) {
  const amount = roundPaise(input.amount);
  if (amount <= 0) {
    throw new Error('Adjustment amount must be greater than zero.');
  }

  return await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: customerId, shopId },
    });

    if (!customer) {
      throw new Error('Customer not found in this shop.');
    }

    const balanceBefore = Number(customer.currentBalance);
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

      const originalEntry = await tx.customerLedgerEntry.findFirst({
        where: { id: input.reversalOfEntryId, customerId, shopId },
      });

      if (!originalEntry) {
        throw new Error('Referenced ledger entry to reverse was not found.');
      }

      // Check if entry was already reversed
      const existingReversal = await tx.customerLedgerEntry.findFirst({
        where: { reversalOfEntryId: originalEntry.id, shopId },
      });

      if (existingReversal) {
        throw new Error('This ledger entry has already been reversed.');
      }

      // If original was debit (e.g. CREDIT_SALE, DEBIT_ADJUSTMENT), reversing decreases debt
      if (originalEntry.type === 'CREDIT_SALE' || originalEntry.type === 'DEBIT_ADJUSTMENT') {
        balanceAfter = roundPaise(balanceBefore - amount);
        if (balanceAfter < 0) {
          throw new Error('Reversal would result in a negative customer balance.');
        }
      } else {
        // Original was payment or credit adjustment, reversing increases debt
        balanceAfter = roundPaise(balanceBefore + amount);
      }
    } else {
      throw new Error('Invalid adjustment type.');
    }

    const entry = await tx.customerLedgerEntry.create({
      data: {
        shopId,
        customerId,
        type: input.type,
        amount,
        balanceBefore,
        balanceAfter,
        referenceType: input.type === 'REVERSAL' ? 'REVERSAL' : 'ADJUSTMENT',
        reversalOfEntryId: input.reversalOfEntryId || null,
        notes: input.reason.trim(),
        createdByUserId: userId,
      },
    });

    const updatedCustomer = await tx.customer.update({
      where: { id: customerId },
      data: { currentBalance: balanceAfter },
    });

    return {
      entry: {
        ...entry,
        amount: Number(entry.amount),
        balanceBefore: Number(entry.balanceBefore),
        balanceAfter: Number(entry.balanceAfter),
      },
      customer: {
        id: updatedCustomer.id,
        name: updatedCustomer.name,
        currentBalance: Number(updatedCustomer.currentBalance),
      },
    };
  });
}

export async function getKhataOverview(shopId: string) {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const [
    totalDebtorsAgg,
    todayPaymentsAgg,
    topDebtors,
    recentEntries,
  ] = await Promise.all([
    prisma.customer.aggregate({
      where: { shopId, currentBalance: { gt: 0 } },
      _sum: { currentBalance: true },
      _count: { id: true },
    }),
    prisma.payment.aggregate({
      where: {
        shopId,
        customerId: { not: null },
        createdAt: { gte: todayStart, lte: todayEnd },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.customer.findMany({
      where: { shopId, currentBalance: { gt: 0 } },
      orderBy: { currentBalance: 'desc' },
      take: 6,
      select: {
        id: true,
        name: true,
        phone: true,
        currentBalance: true,
        creditLimit: true,
        updatedAt: true,
      },
    }),
    prisma.customerLedgerEntry.findMany({
      where: { shopId },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        createdByUser: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  return {
    totalUdhaar: Number(totalDebtorsAgg._sum.currentBalance || 0),
    totalDebtorsCount: totalDebtorsAgg._count.id || 0,
    todayCollectionAmount: Number(todayPaymentsAgg._sum.amount || 0),
    todayPaymentsCount: todayPaymentsAgg._count.id || 0,
    topDebtors: topDebtors.map((d) => ({
      ...d,
      currentBalance: Number(d.currentBalance),
      creditLimit: d.creditLimit ? Number(d.creditLimit) : null,
    })),
    recentEntries: recentEntries.map((e) => ({
      ...e,
      amount: Number(e.amount),
      balanceBefore: Number(e.balanceBefore),
      balanceAfter: Number(e.balanceAfter),
    })),
  };
}
