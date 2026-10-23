import { Prisma, PaymentMethod } from '@prisma/client';
import { prisma } from '../../config/prisma.js';

const roundPaise = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;

export async function listExpenses(
  shopId: string,
  query: {
    startDate?: string;
    endDate?: string;
    category?: string;
    paymentMethod?: PaymentMethod;
    search?: string;
    page?: number;
    limit?: number;
  }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const where: Prisma.ExpenseWhereInput = {
    shopId,
  };

  if (query.category) {
    where.category = query.category;
  }

  if (query.paymentMethod) {
    where.paymentMethod = query.paymentMethod;
  }

  if (query.startDate || query.endDate) {
    where.expenseDate = {};
    if (query.startDate) {
      where.expenseDate.gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      where.expenseDate.lte = end;
    }
  }

  if (query.search && query.search.trim()) {
    const s = query.search.trim();
    where.OR = [
      { title: { contains: s, mode: 'insensitive' } },
      { payeeName: { contains: s, mode: 'insensitive' } },
      { notes: { contains: s, mode: 'insensitive' } },
      { referenceNumber: { contains: s, mode: 'insensitive' } },
      { supplier: { name: { contains: s, mode: 'insensitive' } } },
    ];
  }

  const [expenses, total] = await Promise.all([
    prisma.expense.findMany({
      where,
      orderBy: { expenseDate: 'desc' },
      skip,
      take: limit,
      include: {
        supplier: {
          select: { id: true, name: true },
        },
        recordedByUser: {
          select: { id: true, name: true },
        },
      },
    }),
    prisma.expense.count({ where }),
  ]);

  return {
    expenses: expenses.map((e) => ({
      ...e,
      amount: Number(e.amount),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getExpenseSummary(shopId: string) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [todayAgg, monthAgg, totalAgg, allExpensesThisMonth] = await Promise.all([
    prisma.expense.aggregate({
      where: {
        shopId,
        expenseDate: { gte: startOfToday },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.expense.aggregate({
      where: {
        shopId,
        expenseDate: { gte: startOfMonth },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.expense.aggregate({
      where: { shopId },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.expense.findMany({
      where: {
        shopId,
        expenseDate: { gte: startOfMonth },
      },
      select: {
        category: true,
        amount: true,
        paymentMethod: true,
      },
    }),
  ]);

  const monthTotal = Number(monthAgg._sum.amount || 0);

  // Group by category for current month
  const categoryMap = new Map<string, { totalAmount: number; count: number }>();
  const methodMap = new Map<string, number>();

  for (const exp of allExpensesThisMonth) {
    const amt = Number(exp.amount);
    const cat = exp.category;
    const existing = categoryMap.get(cat) || { totalAmount: 0, count: 0 };
    existing.totalAmount = roundPaise(existing.totalAmount + amt);
    existing.count += 1;
    categoryMap.set(cat, existing);

    const m = exp.paymentMethod;
    methodMap.set(m, roundPaise((methodMap.get(m) || 0) + amt));
  }

  const categoryBreakdown = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({
      category,
      totalAmount: stats.totalAmount,
      count: stats.count,
      percentage: monthTotal > 0 ? roundPaise((stats.totalAmount / monthTotal) * 100) : 0,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const paymentMethodBreakdown = Array.from(methodMap.entries()).map(([method, amount]) => ({
    method,
    amount,
  }));

  return {
    today: {
      totalAmount: roundPaise(Number(todayAgg._sum.amount || 0)),
      count: todayAgg._count.id || 0,
    },
    thisMonth: {
      totalAmount: roundPaise(monthTotal),
      count: monthAgg._count.id || 0,
    },
    allTime: {
      totalAmount: roundPaise(Number(totalAgg._sum.amount || 0)),
      count: totalAgg._count.id || 0,
    },
    categoryBreakdown,
    paymentMethodBreakdown,
  };
}

export async function getExpenseById(shopId: string, expenseId: string) {
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, shopId },
    include: {
      supplier: {
        select: { id: true, name: true, phone: true },
      },
      recordedByUser: {
        select: { id: true, name: true },
      },
    },
  });

  if (!expense) {
    return null;
  }

  return {
    ...expense,
    amount: Number(expense.amount),
  };
}

export async function createExpense(
  shopId: string,
  userId: string,
  input: {
    title: string;
    category: string;
    amount: number;
    paymentMethod?: PaymentMethod;
    expenseDate?: string | null;
    supplierId?: string | null;
    payeeName?: string | null;
    referenceNumber?: string | null;
    receiptUrl?: string | null;
    notes?: string | null;
  }
) {
  const amount = roundPaise(Number(input.amount));
  const expenseDate = input.expenseDate ? new Date(input.expenseDate) : new Date();

  // Validate supplier if provided
  if (input.supplierId) {
    const supplier = await prisma.supplier.findFirst({
      where: { id: input.supplierId, shopId },
    });
    if (!supplier) {
      throw new Error('Supplier not found in this shop.');
    }
  }

  return await prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        shopId,
        title: input.title.trim(),
        category: input.category.trim(),
        amount,
        paymentMethod: input.paymentMethod || PaymentMethod.CASH,
        expenseDate,
        supplierId: input.supplierId || null,
        payeeName: input.payeeName?.trim() || null,
        referenceNumber: input.referenceNumber?.trim() || null,
        receiptUrl: input.receiptUrl?.trim() || null,
        notes: input.notes?.trim() || null,
        recordedByUserId: userId,
      },
      include: {
        supplier: {
          select: { id: true, name: true },
        },
        recordedByUser: {
          select: { id: true, name: true },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        shopId,
        userId,
        action: 'EXPENSE_RECORDED',
        entity: 'Expense',
        entityId: expense.id,
        details: {
          title: expense.title,
          category: expense.category,
          amount,
          paymentMethod: expense.paymentMethod,
        },
      },
    });

    return {
      ...expense,
      amount: Number(expense.amount),
    };
  });
}

export async function updateExpense(
  shopId: string,
  expenseId: string,
  input: {
    title?: string;
    category?: string;
    amount?: number;
    paymentMethod?: PaymentMethod;
    expenseDate?: string | null;
    supplierId?: string | null;
    payeeName?: string | null;
    referenceNumber?: string | null;
    receiptUrl?: string | null;
    notes?: string | null;
  }
) {
  const existing = await prisma.expense.findFirst({
    where: { id: expenseId, shopId },
  });

  if (!existing) {
    return null;
  }

  const updateData: Prisma.ExpenseUpdateInput = {};
  if (input.title !== undefined) updateData.title = input.title.trim();
  if (input.category !== undefined) updateData.category = input.category.trim();
  if (input.amount !== undefined) updateData.amount = roundPaise(Number(input.amount));
  if (input.paymentMethod !== undefined) updateData.paymentMethod = input.paymentMethod;
  if (input.expenseDate !== undefined) updateData.expenseDate = input.expenseDate ? new Date(input.expenseDate) : new Date();
  if (input.supplierId !== undefined) updateData.supplier = input.supplierId ? { connect: { id: input.supplierId } } : { disconnect: true };
  if (input.payeeName !== undefined) updateData.payeeName = input.payeeName?.trim() || null;
  if (input.referenceNumber !== undefined) updateData.referenceNumber = input.referenceNumber?.trim() || null;
  if (input.receiptUrl !== undefined) updateData.receiptUrl = input.receiptUrl?.trim() || null;
  if (input.notes !== undefined) updateData.notes = input.notes?.trim() || null;

  const updated = await prisma.expense.update({
    where: { id: expenseId },
    data: updateData,
    include: {
      supplier: {
        select: { id: true, name: true },
      },
      recordedByUser: {
        select: { id: true, name: true },
      },
    },
  });

  return {
    ...updated,
    amount: Number(updated.amount),
  };
}

export async function deleteExpense(shopId: string, expenseId: string) {
  const existing = await prisma.expense.findFirst({
    where: { id: expenseId, shopId },
  });

  if (!existing) {
    return false;
  }

  await prisma.expense.delete({
    where: { id: expenseId },
  });

  return true;
}
