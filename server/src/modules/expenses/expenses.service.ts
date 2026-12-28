import { withTransaction, uuidv4, toNumber, toDecimal128 } from '../../config/database.js';
import {
  ExpenseModel,
  SupplierModel,
  UserModel,
  AuditLogModel,
  PaymentMethod,
} from '../../models/index.js';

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

  const filter: any = { shopId };

  if (query.category) {
    filter.category = query.category;
  }

  if (query.paymentMethod) {
    filter.paymentMethod = query.paymentMethod;
  }

  if (query.startDate || query.endDate) {
    filter.expenseDate = {};
    if (query.startDate) {
      filter.expenseDate.$gte = new Date(query.startDate);
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.expenseDate.$lte = end;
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
      { title: { $regex: regex } },
      { payeeName: { $regex: regex } },
      { notes: { $regex: regex } },
      { referenceNumber: { $regex: regex } },
      ...(supplierIds.length > 0 ? [{ supplierId: { $in: supplierIds } }] : []),
    ];
  }

  const [expenses, total] = await Promise.all([
    ExpenseModel.find(filter)
      .sort({ expenseDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ExpenseModel.countDocuments(filter),
  ]);

  const supplierIds = expenses.map((e) => e.supplierId).filter((id): id is string => Boolean(id));
  const userIds = expenses.map((e) => e.recordedByUserId).filter((id): id is string => Boolean(id));

  const [suppliers, users] = await Promise.all([
    SupplierModel.find({ _id: { $in: supplierIds } }).select('_id name').lean(),
    UserModel.find({ _id: { $in: userIds } }).select('_id name').lean(),
  ]);

  const supplierMap = new Map((suppliers as any[]).map((s) => [s._id, { id: s._id, name: s.name }]));
  const userMap = new Map((users as any[]).map((u) => [u._id, { id: u._id, name: u.name }]));

  return {
    expenses: expenses.map((e) => ({
      ...e,
      id: e._id,
      amount: toNumber(e.amount),
      supplier: e.supplierId ? supplierMap.get(e.supplierId) || null : null,
      recordedByUser: e.recordedByUserId ? userMap.get(e.recordedByUserId) || null : null,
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
    ExpenseModel.aggregate([
      { $match: { shopId, expenseDate: { $gte: startOfToday } } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    ExpenseModel.aggregate([
      { $match: { shopId, expenseDate: { $gte: startOfMonth } } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    ExpenseModel.aggregate([
      { $match: { shopId } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    ExpenseModel.find({
      shopId,
      expenseDate: { $gte: startOfMonth },
    })
      .select('category amount paymentMethod')
      .lean(),
  ]);

  const monthTotal = monthAgg[0] ? toNumber(monthAgg[0].totalAmount) : 0;

  const categoryMap = new Map<string, { totalAmount: number; count: number }>();
  const methodMap = new Map<string, number>();

  for (const exp of allExpensesThisMonth) {
    const amt = toNumber(exp.amount);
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
      totalAmount: todayAgg[0] ? roundPaise(toNumber(todayAgg[0].totalAmount)) : 0,
      count: todayAgg[0] ? todayAgg[0].count : 0,
    },
    thisMonth: {
      totalAmount: roundPaise(monthTotal),
      count: monthAgg[0] ? monthAgg[0].count : 0,
    },
    allTime: {
      totalAmount: totalAgg[0] ? roundPaise(toNumber(totalAgg[0].totalAmount)) : 0,
      count: totalAgg[0] ? totalAgg[0].count : 0,
    },
    categoryBreakdown,
    paymentMethodBreakdown,
  };
}

export async function getExpenseById(shopId: string, expenseId: string) {
  const expense = await ExpenseModel.findOne({ _id: expenseId, shopId }).lean();

  if (!expense) {
    return null;
  }

  const [supplier, user] = await Promise.all([
    expense.supplierId ? SupplierModel.findById(expense.supplierId).select('_id name phone').lean() : null,
    expense.recordedByUserId ? UserModel.findById(expense.recordedByUserId).select('_id name').lean() : null,
  ]);

  return {
    ...expense,
    id: expense._id,
    amount: toNumber(expense.amount),
    supplier: supplier ? { id: supplier._id, name: supplier.name, phone: supplier.phone } : null,
    recordedByUser: user ? { id: user._id, name: user.name } : null,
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
    const supplier = await SupplierModel.findOne({ _id: input.supplierId, shopId });
    if (!supplier) {
      throw new Error('Supplier not found in this shop.');
    }
  }

  return await withTransaction(async (session) => {
    const expenseId = uuidv4();
    const [expense] = await ExpenseModel.create(
      [
        {
          _id: expenseId,
          shopId,
          title: input.title.trim(),
          category: input.category.trim(),
          amount: toDecimal128(amount),
          paymentMethod: input.paymentMethod || 'CASH',
          expenseDate,
          supplierId: input.supplierId || null,
          payeeName: input.payeeName?.trim() || null,
          referenceNumber: input.referenceNumber?.trim() || null,
          receiptUrl: input.receiptUrl?.trim() || null,
          notes: input.notes?.trim() || null,
          recordedByUserId: userId,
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
      ],
      session ? { session } : {}
    );

    let supplier = null;
    if (expense.supplierId) {
      const s = await SupplierModel.findById(expense.supplierId).select('_id name').lean();
      if (s) supplier = { id: s._id, name: s.name };
    }

    const user = await UserModel.findById(userId).select('_id name').lean();

    return {
      ...expense.toJSON(),
      amount,
      supplier,
      recordedByUser: user ? { id: user._id, name: user.name } : null,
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
  const existing = await ExpenseModel.findOne({ _id: expenseId, shopId });

  if (!existing) {
    return null;
  }

  // Validate supplier belongs to shop if updating supplier
  if (input.supplierId) {
    const supplier = await SupplierModel.findOne({ _id: input.supplierId, shopId });
    if (!supplier) {
      throw new Error('Supplier not found in this shop.');
    }
  }

  const updateData: any = {};
  if (input.title !== undefined) updateData.title = input.title.trim();
  if (input.category !== undefined) updateData.category = input.category.trim();
  if (input.amount !== undefined) updateData.amount = toDecimal128(roundPaise(Number(input.amount)));
  if (input.paymentMethod !== undefined) updateData.paymentMethod = input.paymentMethod;
  if (input.expenseDate !== undefined) {
    updateData.expenseDate = input.expenseDate ? new Date(input.expenseDate) : new Date();
  }
  if (input.supplierId !== undefined) updateData.supplierId = input.supplierId || null;
  if (input.payeeName !== undefined) updateData.payeeName = input.payeeName?.trim() || null;
  if (input.referenceNumber !== undefined) updateData.referenceNumber = input.referenceNumber?.trim() || null;
  if (input.receiptUrl !== undefined) updateData.receiptUrl = input.receiptUrl?.trim() || null;
  if (input.notes !== undefined) updateData.notes = input.notes?.trim() || null;

  const updated = await ExpenseModel.findOneAndUpdate({ _id: expenseId, shopId }, { $set: updateData }, { returnDocument: 'after' }).lean();

  if (!updated) {
    return null;
  }

  const [supplier, user] = await Promise.all([
    updated.supplierId ? SupplierModel.findById(updated.supplierId).select('_id name').lean() : null,
    updated.recordedByUserId ? UserModel.findById(updated.recordedByUserId).select('_id name').lean() : null,
  ]);

  return {
    ...updated,
    id: updated._id,
    amount: toNumber(updated.amount),
    supplier: supplier ? { id: supplier._id, name: supplier.name } : null,
    recordedByUser: user ? { id: user._id, name: user.name } : null,
  };
}

export async function deleteExpense(shopId: string, expenseId: string) {
  const existing = await ExpenseModel.findOne({ _id: expenseId, shopId });

  if (!existing) {
    return false;
  }

  await ExpenseModel.deleteOne({ _id: expenseId, shopId });
  return true;
}
