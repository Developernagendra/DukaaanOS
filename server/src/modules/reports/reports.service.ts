import { toNumber } from '../../config/database.js';
import {
  SaleModel,
  PaymentModel,
  ExpenseModel,
  CustomerModel,
  SupplierModel,
  CustomerLedgerEntryModel,
  ProductModel,
  CategoryModel,
  StockMovementModel,
  PurchaseModel,
  SupplierPaymentModel,
  MarketplaceOrderModel,
  RefundRequestModel,
  UserModel,
} from '../../models/index.js';
import { parseReportDateRange, formatLocalIsoDate } from './reports.dates.js';
import { buildCsvString } from './reports.csv.js';

const roundPaise = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;

export async function getDashboardReport(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string }
) {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const { startDate, endDate, compStartDate, compEndDate } = dateRange;

  // 1. Completed Sales in current period
  const completedSales = await SaleModel.find({
    shopId,
    status: 'COMPLETED',
    createdAt: { $gte: startDate, $lte: endDate },
  }).lean();

  // 2. Cancelled Sales in current period
  const cancelledSalesAgg = await SaleModel.aggregate([
    {
      $match: {
        shopId,
        status: 'CANCELLED',
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        totalAmount: { $sum: '$totalAmount' },
      },
    },
  ]);

  // 3. Payments received (Collections) in current period
  const paymentsAgg = await PaymentModel.aggregate([
    {
      $match: {
        shopId,
        createdAt: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        totalAmount: { $sum: '$amount' },
      },
    },
  ]);

  // 4. Expenses recorded in current period
  const expensesAgg = await ExpenseModel.aggregate([
    {
      $match: {
        shopId,
        expenseDate: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        totalAmount: { $sum: '$amount' },
      },
    },
  ]);

  // 5. Customer outstanding credit balance
  const customerBalanceAgg = await CustomerModel.aggregate([
    { $match: { shopId, isActive: true } },
    { $group: { _id: null, totalBalance: { $sum: '$currentBalance' } } },
  ]);

  // 6. Supplier outstanding payables balance
  const supplierBalanceAgg = await SupplierModel.aggregate([
    { $match: { shopId, isActive: true } },
    { $group: { _id: null, totalBalance: { $sum: '$currentBalance' } } },
  ]);

  // 7. Inventory stock alerts & valuation
  const products = await ProductModel.find({ shopId, isActive: true })
    .select('currentStock lowStockThreshold purchaseCost')
    .lean();

  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalInventoryValue = 0;
  products.forEach((p) => {
    const stock = toNumber(p.currentStock);
    const threshold = toNumber(p.lowStockThreshold);
    const cost = toNumber(p.purchaseCost);
    if (stock > 0 && cost > 0) {
      totalInventoryValue += stock * cost;
    }
    if (stock <= 0) {
      outOfStockCount++;
    } else if (stock <= threshold) {
      lowStockCount++;
    }
  });
  totalInventoryValue = roundPaise(totalInventoryValue);

  // 8. Purchases, Today/Month rollups, Customers, Online Orders & Pending Payments
  const todayRange = parseReportDateRange('today');
  const monthRange = parseReportDateRange('thisMonth');

  const [
    periodPurchases,
    todaySalesAgg,
    monthlySalesAgg,
    totalCustomersCount,
    posPendingAgg,
    onlineOrdersStatusAgg,
    onlinePendingPayAgg,
    periodExpenseDocs,
  ] = await Promise.all([
    PurchaseModel.find({
      shopId,
      status: { $ne: 'CANCELLED' },
      purchaseDate: { $gte: startDate, $lte: endDate },
    })
      .select('totalAmount purchaseDate')
      .lean(),
    SaleModel.aggregate([
      {
        $match: {
          shopId,
          status: 'COMPLETED',
          createdAt: { $gte: todayRange.startDate, $lte: todayRange.endDate },
        },
      },
      { $group: { _id: null, totalAmount: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
    ]),
    SaleModel.aggregate([
      {
        $match: {
          shopId,
          status: 'COMPLETED',
          createdAt: { $gte: monthRange.startDate, $lte: monthRange.endDate },
        },
      },
      { $group: { _id: null, totalAmount: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
    ]),
    CustomerModel.countDocuments({ shopId, isActive: true }),
    SaleModel.aggregate([
      {
        $match: {
          shopId,
          status: 'COMPLETED',
          paymentStatus: { $in: ['UNPAID', 'PARTIAL'] },
        },
      },
      { $group: { _id: null, totalDue: { $sum: '$dueAmount' } } },
    ]),
    MarketplaceOrderModel.aggregate([
      { $match: { shopId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    MarketplaceOrderModel.aggregate([
      {
        $match: {
          shopId,
          status: { $nin: ['CANCELLED', 'REJECTED'] },
          paymentStatus: { $ne: 'PAID' },
        },
      },
      { $group: { _id: null, totalAmount: { $sum: '$totalAmount' } } },
    ]),
    ExpenseModel.find({
      shopId,
      expenseDate: { $gte: startDate, $lte: endDate },
    })
      .select('amount expenseDate')
      .lean(),
  ]);

  const totalPurchases = roundPaise(
    periodPurchases.reduce((sum, p) => sum + toNumber(p.totalAmount), 0)
  );
  const purchasesCount = periodPurchases.length;
  const todaySales = roundPaise(todaySalesAgg[0] ? toNumber(todaySalesAgg[0].totalAmount) : 0);
  const todayOrdersCount = todaySalesAgg[0] ? Number(todaySalesAgg[0].count) : 0;
  const monthlySales = roundPaise(monthlySalesAgg[0] ? toNumber(monthlySalesAgg[0].totalAmount) : 0);

  const orderStatusBreakdown = (onlineOrdersStatusAgg as any[]).map((r) => ({
    status: String(r._id || 'UNKNOWN'),
    count: Number(r.count || 0),
  }));
  const pendingOrderStatuses = new Set([
    'PENDING',
    'PLACED',
    'NEW',
    'ACCEPTED',
    'CONFIRMED',
    'PREPARING',
    'PROCESSING',
    'PACKED',
    'READY',
    'READY_FOR_PICKUP',
    'OUT_FOR_DELIVERY',
  ]);
  const pendingOrdersCount = orderStatusBreakdown
    .filter((o) => pendingOrderStatuses.has(o.status))
    .reduce((sum, o) => sum + o.count, 0);

  const pendingPaymentsAmount = roundPaise(
    (posPendingAgg[0] ? toNumber(posPendingAgg[0].totalDue) : 0) +
      (onlinePendingPayAgg[0] ? toNumber(onlinePendingPayAgg[0].totalAmount) : 0)
  );

  // Compute Completed Sales Aggregations & Cost of Goods Sold (COGS)
  let completedSalesAmount = 0;
  let completedTaxAmount = 0;
  let completedDiscountAmount = 0;
  let estimatedCOGS = 0;

  const paymentMethodBreakdown: Record<string, { amount: number; count: number }> = {};
  const dailyTrendMap: Record<string, { sales: number; bills: number; expenses: number; purchases: number }> = {};
  const customerSpendMap = new Map<string, { total: number; bills: number }>();

  const ensureDay = (dayKey: string) => {
    if (!dailyTrendMap[dayKey]) {
      dailyTrendMap[dayKey] = { sales: 0, bills: 0, expenses: 0, purchases: 0 };
    }
    return dailyTrendMap[dayKey];
  };

  completedSales.forEach((sale) => {
    const amount = toNumber(sale.totalAmount);
    completedSalesAmount += amount;
    completedTaxAmount += toNumber(sale.taxAmount);
    completedDiscountAmount += toNumber(sale.discountAmount);

    // Method breakdown
    const m = sale.paymentMethod;
    if (!paymentMethodBreakdown[m]) {
      paymentMethodBreakdown[m] = { amount: 0, count: 0 };
    }
    paymentMethodBreakdown[m].amount += amount;
    paymentMethodBreakdown[m].count += 1;

    // Daily trend
    const dayBucket = ensureDay(formatLocalIsoDate(sale.createdAt));
    dayBucket.sales += amount;
    dayBucket.bills += 1;

    if (sale.customerId) {
      const prev = customerSpendMap.get(sale.customerId) || { total: 0, bills: 0 };
      customerSpendMap.set(sale.customerId, {
        total: prev.total + amount,
        bills: prev.bills + 1,
      });
    }

    // Items for COGS calculation
    (sale.items || []).forEach((item: any) => {
      const qty = toNumber(item.quantity);
      const costPerUnit = toNumber(item.costPriceSnapshot) || 0;
      estimatedCOGS += qty * costPerUnit;
    });
  });

  periodExpenseDocs.forEach((exp) => {
    const dayBucket = ensureDay(formatLocalIsoDate(exp.expenseDate));
    dayBucket.expenses += toNumber(exp.amount);
  });

  periodPurchases.forEach((pur) => {
    const dayBucket = ensureDay(formatLocalIsoDate(pur.purchaseDate));
    dayBucket.purchases += toNumber(pur.totalAmount);
  });

  completedSalesAmount = roundPaise(completedSalesAmount);
  completedTaxAmount = roundPaise(completedTaxAmount);
  completedDiscountAmount = roundPaise(completedDiscountAmount);
  estimatedCOGS = roundPaise(estimatedCOGS);

  // Net Sales (excluding pass-through taxes)
  const netSalesExTax = roundPaise(Math.max(0, completedSalesAmount - completedTaxAmount));
  const estimatedGrossProfit = roundPaise(netSalesExTax - estimatedCOGS);
  const estimatedGrossMarginPercent =
    netSalesExTax > 0 ? roundPaise((estimatedGrossProfit / netSalesExTax) * 100) : 0;

  const totalExpenses = roundPaise(expensesAgg[0] ? toNumber(expensesAgg[0].totalAmount) : 0);
  const estimatedOperatingResult = roundPaise(estimatedGrossProfit - totalExpenses);
  const receivedAmount = roundPaise(paymentsAgg[0] ? toNumber(paymentsAgg[0].totalAmount) : 0);

  // Comparison period metrics
  const compSales = await SaleModel.find({
    shopId,
    status: 'COMPLETED',
    createdAt: { $gte: compStartDate, $lte: compEndDate },
  }).lean();

  const compExpensesAgg = await ExpenseModel.aggregate([
    {
      $match: {
        shopId,
        expenseDate: { $gte: compStartDate, $lte: compEndDate },
      },
    },
    { $group: { _id: null, totalAmount: { $sum: '$amount' } } },
  ]);

  let compSalesAmount = 0;
  let compTaxAmount = 0;
  let compCOGS = 0;
  compSales.forEach((sale) => {
    compSalesAmount += toNumber(sale.totalAmount);
    compTaxAmount += toNumber(sale.taxAmount);
    (sale.items || []).forEach((item: any) => {
      const qty = toNumber(item.quantity);
      const cost = toNumber(item.costPriceSnapshot) || 0;
      compCOGS += qty * cost;
    });
  });

  compSalesAmount = roundPaise(compSalesAmount);
  const compNetSalesExTax = roundPaise(Math.max(0, compSalesAmount - compTaxAmount));
  const compGrossProfit = roundPaise(compNetSalesExTax - compCOGS);
  const compExpenses = roundPaise(compExpensesAgg[0] ? toNumber(compExpensesAgg[0].totalAmount) : 0);

  const salesGrowthPercent =
    compSalesAmount > 0
      ? roundPaise(((completedSalesAmount - compSalesAmount) / compSalesAmount) * 100)
      : null;

  const grossProfitGrowthPercent =
    compGrossProfit > 0
      ? roundPaise(((estimatedGrossProfit - compGrossProfit) / compGrossProfit) * 100)
      : null;

  const customerReceivables = roundPaise(
    customerBalanceAgg[0] ? toNumber(customerBalanceAgg[0].totalBalance) : 0
  );
  const supplierPayables = roundPaise(
    supplierBalanceAgg[0] ? toNumber(supplierBalanceAgg[0].totalBalance) : 0
  );

  const dailyTrend = Object.entries(dailyTrendMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => ({
      date,
      sales: roundPaise(d.sales),
      expenses: roundPaise(d.expenses),
      purchases: roundPaise(d.purchases),
      bills: d.bills,
    }));

  const topCustomerIds = Array.from(customerSpendMap.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5)
    .map(([id]) => id);
  const topCustomerDocs = topCustomerIds.length
    ? await CustomerModel.find({ shopId, _id: { $in: topCustomerIds } })
        .select('_id name phone')
        .lean()
    : [];
  const topCustMap = new Map((topCustomerDocs as any[]).map((c) => [c._id, c]));
  const topCustomers = topCustomerIds.map((id) => {
    const info = topCustMap.get(id);
    const stats = customerSpendMap.get(id)!;
    return {
      id,
      name: info?.name || 'Customer',
      phone: info?.phone || null,
      totalSpent: roundPaise(stats.total),
      billsCount: stats.bills,
    };
  });

  const paymentMethods = Object.entries(paymentMethodBreakdown).map(([method, d]) => ({
    method,
    amount: roundPaise(d.amount),
    count: d.count,
    percentage: completedSalesAmount > 0 ? roundPaise((d.amount / completedSalesAmount) * 100) : 0,
  }));

  const [recentSalesRaw, recentPurchasesRaw, recentExpensesRaw, topDebtorsRaw, topCreditorsRaw] =
    await Promise.all([
      SaleModel.find({ shopId })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      PurchaseModel.find({ shopId })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      ExpenseModel.find({ shopId })
        .sort({ expenseDate: -1 })
        .limit(5)
        .lean(),
      CustomerModel.find({ shopId, currentBalance: { $gt: 0 } })
        .sort({ currentBalance: -1 })
        .limit(5)
        .select('_id name phone currentBalance')
        .lean(),
      SupplierModel.find({ shopId, currentBalance: { $gt: 0 } })
        .sort({ currentBalance: -1 })
        .limit(5)
        .select('_id name phone currentBalance')
        .lean(),
    ]);

  const customerIds = recentSalesRaw.map((s) => s.customerId).filter((id): id is string => Boolean(id));
  const saleCustomers = await CustomerModel.find({ _id: { $in: customerIds } })
    .select('_id name phone')
    .lean();
  const scMap = new Map((saleCustomers as any[]).map((c) => [c._id, c]));

  const supplierIds = recentPurchasesRaw.map((p) => p.supplierId).filter((id): id is string => Boolean(id));
  const purchaseSuppliers = await SupplierModel.find({ _id: { $in: supplierIds } })
    .select('_id name phone')
    .lean();
  const psMap = new Map((purchaseSuppliers as any[]).map((s) => [s._id, s]));

  const recentSales = recentSalesRaw.map((s) => {
    const cust = s.customerId ? scMap.get(s.customerId) : null;
    return {
      id: s._id,
      invoiceNumber: s.invoiceNumber,
      customerName: cust?.name || 'Cash Customer',
      customerPhone: cust?.phone || null,
      totalAmount: toNumber(s.totalAmount),
      paymentMethod: s.paymentMethod,
      paymentStatus: s.paymentStatus,
      status: s.status,
      createdAt: s.createdAt.toISOString(),
    };
  });

  const recentPurchases = recentPurchasesRaw.map((p) => {
    const supp = p.supplierId ? psMap.get(p.supplierId) : null;
    return {
      id: p._id,
      invoiceNumber: p.invoiceNumber,
      supplierInvoiceNumber: p.supplierInvoiceNumber,
      supplierName: supp?.name || 'Direct Dealer',
      totalAmount: toNumber(p.totalAmount),
      paidAmount: toNumber(p.paidAmount),
      dueAmount: toNumber(p.dueAmount),
      paymentStatus: p.paymentStatus,
      status: p.status,
      purchaseDate: p.purchaseDate.toISOString(),
    };
  });

  const recentExpenses = recentExpensesRaw.map((e) => ({
    id: e._id,
    title: e.title,
    category: e.category,
    amount: toNumber(e.amount),
    paymentMethod: e.paymentMethod,
    expenseDate: e.expenseDate.toISOString(),
  }));

  const topDebtors = topDebtorsRaw.map((c) => ({
    id: c._id,
    name: c.name,
    phone: c.phone,
    balance: toNumber(c.currentBalance),
  }));

  const topCreditors = topCreditorsRaw.map((s) => ({
    id: s._id,
    name: s.name,
    phone: s.phone,
    balance: toNumber(s.currentBalance),
  }));

  return {
    period: {
      type: dateRange.period,
      label: dateRange.label,
      startDate: dateRange.startDate.toISOString(),
      endDate: dateRange.endDate.toISOString(),
      comparisonLabel: dateRange.comparisonLabel,
      compStartDate: dateRange.compStartDate.toISOString(),
      compEndDate: dateRange.compEndDate.toISOString(),
      daysInPeriod: dateRange.daysInPeriod,
    },
    summary: {
      todaySales,
      todayOrdersCount,
      monthlySales,
      completedSales: completedSalesAmount,
      completedSalesCount: completedSales.length,
      cancelledSalesCount: cancelledSalesAgg[0] ? cancelledSalesAgg[0].count : 0,
      cancelledSalesAmount: roundPaise(cancelledSalesAgg[0] ? toNumber(cancelledSalesAgg[0].totalAmount) : 0),
      receivedAmount,
      totalPurchases,
      purchasesCount,
      totalExpenses,
      estimatedCOGS,
      netSalesExTax,
      estimatedGrossProfit,
      estimatedGrossMarginPercent,
      estimatedOperatingResult,
      totalProductsCount: products.length,
      totalCustomersCount,
      activeCustomersCount: customerSpendMap.size,
      totalInventoryValue,
      pendingOrdersCount,
      pendingPaymentsAmount,
      customerOutstandingCredit: customerReceivables,
      supplierOutstandingPayables: supplierPayables,
      lowStockCount,
      outOfStockCount,
    },
    comparison: {
      salesAmount: compSalesAmount,
      billsCount: compSales.length,
      grossProfit: compGrossProfit,
      expenses: compExpenses,
      salesGrowthPercent,
      billsGrowthPercent: compSales.length > 0 ? roundPaise(((completedSales.length - compSales.length) / compSales.length) * 100) : null,
    },
    salesTrend: dailyTrend,
    dailyTrend,
    orderStatusBreakdown,
    paymentMethods,
    topCustomers,
    recentSales,
    recentPurchases,
    recentExpenses,
    topDebtors,
    topCreditors,
    metrics: {
      sales: {
        totalAmount: completedSalesAmount,
        billsCount: completedSales.length,
        averageBillValue:
          completedSales.length > 0 ? roundPaise(completedSalesAmount / completedSales.length) : 0,
        taxAmount: completedTaxAmount,
        discountAmount: completedDiscountAmount,
        netSalesExTax,
        growthPercent: salesGrowthPercent,
        comparisonAmount: compSalesAmount,
      },
      profitability: {
        estimatedCOGS,
        estimatedGrossProfit,
        estimatedGrossMarginPercent,
        growthPercent: grossProfitGrowthPercent,
        comparisonGrossProfit: compGrossProfit,
      },
      cashflow: {
        totalReceived: receivedAmount,
        totalExpenses,
        estimatedOperatingResult,
        comparisonExpenses: compExpenses,
      },
      balances: {
        customerReceivables,
        supplierPayables,
      },
      inventoryAlerts: {
        lowStockCount,
        outOfStockCount,
      },
      cancelledSales: {
        count: cancelledSalesAgg[0] ? cancelledSalesAgg[0].count : 0,
        totalAmount: roundPaise(cancelledSalesAgg[0] ? toNumber(cancelledSalesAgg[0].totalAmount) : 0),
      },
    },
  };
}

export async function getSalesReport(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string; groupBy?: string }
) {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const { startDate, endDate } = dateRange;

  const sales = await SaleModel.find({
    shopId,
    createdAt: { $gte: startDate, $lte: endDate },
  })
    .sort({ createdAt: -1 })
    .lean();

  const customerIds = sales.map((s) => s.customerId).filter((id): id is string => Boolean(id));
  const customers = await CustomerModel.find({ _id: { $in: customerIds } })
    .select('_id name phone')
    .lean();
  const customerMap = new Map((customers as any[]).map((c) => [c._id, { name: c.name, phone: c.phone }]));

  let completedAmount = 0;
  let completedCount = 0;
  let cancelledAmount = 0;
  let cancelledCount = 0;
  let totalTax = 0;
  let totalDiscount = 0;
  let estimatedCOGS = 0;

  const dailyMap: Record<
    string,
    { sales: number; bills: number; discounts: number; tax: number; cogs: number }
  > = {};
  const paymentMethodMap: Record<string, { amount: number; count: number }> = {};
  const categoryMap: Record<string, { sales: number; itemsCount: number; quantity: number }> = {};
  const productMap: Record<
    string,
    { id: string; name: string; sku: string | null; quantity: number; revenue: number; cogs: number }
  > = {};

  sales.forEach((sale) => {
    const amount = toNumber(sale.totalAmount);
    if (sale.status === 'CANCELLED') {
      cancelledCount++;
      cancelledAmount += amount;
      return;
    }

    completedCount++;
    completedAmount += amount;
    totalTax += toNumber(sale.taxAmount);
    totalDiscount += toNumber(sale.discountAmount);

    const method = sale.paymentMethod;
    if (!paymentMethodMap[method]) {
      paymentMethodMap[method] = { amount: 0, count: 0 };
    }
    paymentMethodMap[method].amount += amount;
    paymentMethodMap[method].count += 1;

    const dayKey = formatLocalIsoDate(sale.createdAt);
    if (!dailyMap[dayKey]) {
      dailyMap[dayKey] = { sales: 0, bills: 0, discounts: 0, tax: 0, cogs: 0 };
    }
    dailyMap[dayKey].sales += amount;
    dailyMap[dayKey].bills += 1;
    dailyMap[dayKey].discounts += toNumber(sale.discountAmount);
    dailyMap[dayKey].tax += toNumber(sale.taxAmount);

    (sale.items || []).forEach((item: any) => {
      const qty = toNumber(item.quantity);
      const rev = toNumber(item.totalPrice);
      const unitCost = toNumber(item.costPriceSnapshot) || 0;
      const itemCost = qty * unitCost;

      estimatedCOGS += itemCost;
      dailyMap[dayKey].cogs += itemCost;

      const catName = 'General';
      if (!categoryMap[catName]) {
        categoryMap[catName] = { sales: 0, itemsCount: 0, quantity: 0 };
      }
      categoryMap[catName].sales += rev;
      categoryMap[catName].itemsCount += 1;
      categoryMap[catName].quantity += qty;

      const pId = item.productId || item.productName;
      if (!productMap[pId]) {
        productMap[pId] = {
          id: item.productId || '',
          name: item.productName,
          sku: item.sku || null,
          quantity: 0,
          revenue: 0,
          cogs: 0,
        };
      }
      productMap[pId].quantity += qty;
      productMap[pId].revenue += rev;
      productMap[pId].cogs += itemCost;
    });
  });

  completedAmount = roundPaise(completedAmount);
  cancelledAmount = roundPaise(cancelledAmount);
  totalTax = roundPaise(totalTax);
  totalDiscount = roundPaise(totalDiscount);
  estimatedCOGS = roundPaise(estimatedCOGS);

  const netSalesExTax = roundPaise(Math.max(0, completedAmount - totalTax));
  const grossProfit = roundPaise(netSalesExTax - estimatedCOGS);
  const marginPercent = netSalesExTax > 0 ? roundPaise((grossProfit / netSalesExTax) * 100) : 0;

  const dailyTrend = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => {
      const dayNet = roundPaise(Math.max(0, d.sales - d.tax));
      const dayProfit = roundPaise(dayNet - d.cogs);
      return {
        date,
        sales: roundPaise(d.sales),
        bills: d.bills,
        discounts: roundPaise(d.discounts),
        tax: roundPaise(d.tax),
        netSales: dayNet,
        estimatedCOGS: roundPaise(d.cogs),
        estimatedGrossProfit: dayProfit,
      };
    });

  const paymentMethods = Object.entries(paymentMethodMap).map(([method, d]) => ({
    method,
    amount: roundPaise(d.amount),
    count: d.count,
    percentage: completedAmount > 0 ? roundPaise((d.amount / completedAmount) * 100) : 0,
  }));

  const byCategory = Object.entries(categoryMap)
    .map(([category, d]) => ({
      category,
      sales: roundPaise(d.sales),
      itemsCount: d.itemsCount,
      quantity: roundPaise(d.quantity),
      percentage: completedAmount > 0 ? roundPaise((d.sales / completedAmount) * 100) : 0,
    }))
    .sort((a, b) => b.sales - a.sales);

  const topProducts = Object.values(productMap)
    .map((p) => {
      const revenue = roundPaise(p.revenue);
      const cogs = roundPaise(p.cogs);
      const profit = roundPaise(revenue - cogs);
      return {
        ...p,
        quantity: roundPaise(p.quantity),
        revenue,
        cogs,
        profit,
        grossProfit: profit,
        marginPercent: revenue > 0 ? roundPaise((profit / revenue) * 100) : 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 20);

  return {
    period: {
      type: dateRange.period,
      label: dateRange.label,
      startDate: dateRange.startDate.toISOString(),
      endDate: dateRange.endDate.toISOString(),
    },
    summary: {
      completedSalesAmount: completedAmount,
      completedSalesCount: completedCount,
      completedBillsCount: completedCount,
      averageBillValue: completedCount > 0 ? roundPaise(completedAmount / completedCount) : 0,
      cancelledSalesAmount: cancelledAmount,
      cancelledSalesCount: cancelledCount,
      cancelledBillsCount: cancelledCount,
      totalTax,
      totalDiscount,
      netSalesExTax,
      estimatedCOGS,
      estimatedGrossProfit: grossProfit,
      estimatedGrossMarginPercent: marginPercent,
      grossMarginPercent: marginPercent,
    },
    salesOverTime: dailyTrend,
    dailyTrend,
    byPaymentMethod: paymentMethods,
    paymentMethods,
    byCategory,
    topProducts,
    salesList: sales.slice(0, 100).map((s) => ({
      id: s._id,
      invoiceNumber: s.invoiceNumber,
      customerName: s.customerId ? customerMap.get(s.customerId)?.name || null : null,
      customerPhone: s.customerId ? customerMap.get(s.customerId)?.phone || null : null,
      paymentMethod: s.paymentMethod,
      paymentStatus: s.paymentStatus,
      status: s.status,
      totalAmount: toNumber(s.totalAmount),
      paidAmount: toNumber(s.paidAmount),
      dueAmount: toNumber(s.dueAmount),
      itemsCount: s.items ? s.items.length : 0,
      createdAt: s.createdAt.toISOString(),
    })),
  };
}

export async function getProductsReport(
  shopId: string,
  query: {
    period?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    sortBy?: 'revenue' | 'quantity' | 'profit';
  }
) {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const { startDate, endDate } = dateRange;

  const sales = await SaleModel.find({
    shopId,
    status: 'COMPLETED',
    createdAt: { $gte: startDate, $lte: endDate },
  }).lean();

  const productAgg: Record<
    string,
    {
      productId: string | null;
      name: string;
      sku: string | null;
      category: string;
      unit: string;
      currentStock: number;
      sellingPrice: number;
      purchaseCost: number;
      quantitySold: number;
      revenue: number;
      cogs: number;
    }
  > = {};

  sales.forEach((sale) => {
    (sale.items || []).forEach((item: any) => {
      const key = item.productId || item.productName;
      if (!productAgg[key]) {
        productAgg[key] = {
          productId: item.productId,
          name: item.productName,
          sku: item.sku || null,
          category: 'General',
          unit: item.unit || 'PCS',
          currentStock: 0,
          sellingPrice: toNumber(item.unitPrice),
          purchaseCost: toNumber(item.costPriceSnapshot),
          quantitySold: 0,
          revenue: 0,
          cogs: 0,
        };
      }

      const qty = toNumber(item.quantity);
      const rev = toNumber(item.totalPrice);
      const unitCost = toNumber(item.costPriceSnapshot) || 0;

      productAgg[key].quantitySold += qty;
      productAgg[key].revenue += rev;
      productAgg[key].cogs += qty * unitCost;
    });
  });

  const productList = Object.values(productAgg).map((p) => {
    const revenue = roundPaise(p.revenue);
    const cogs = roundPaise(p.cogs);
    const grossProfit = roundPaise(revenue - cogs);
    const marginPercent = revenue > 0 ? roundPaise((grossProfit / revenue) * 100) : 0;
    return {
      ...p,
      quantitySold: roundPaise(p.quantitySold),
      revenue,
      cogs,
      grossProfit,
      marginPercent,
    };
  });

  const sortBy = query.sortBy || 'revenue';
  if (sortBy === 'quantity') {
    productList.sort((a, b) => b.quantitySold - a.quantitySold);
  } else if (sortBy === 'profit') {
    productList.sort((a, b) => b.grossProfit - a.grossProfit);
  } else {
    productList.sort((a, b) => b.revenue - a.revenue);
  }

  const limit = query.limit || 50;
  return {
    period: {
      type: dateRange.period,
      label: dateRange.label,
      startDate: dateRange.startDate.toISOString(),
      endDate: dateRange.endDate.toISOString(),
    },
    totalProductsSold: productList.length,
    products: productList.slice(0, limit),
  };
}

export async function getInventoryReport(
  shopId: string,
  query: {
    status?: string;
    search?: string;
    categoryId?: string;
    limit?: number;
    page?: number;
  }
) {
  const allProducts = await ProductModel.find({ shopId, isActive: true })
    .sort({ name: 1 })
    .lean();

  const categoryIds = allProducts.map((p) => p.categoryId).filter((id): id is string => Boolean(id));
  const categories = await CategoryModel.find({ _id: { $in: categoryIds } })
    .select('_id name')
    .lean();
  const categoryMap = new Map((categories as any[]).map((c) => [c._id, c.name]));

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const recentSales = await SaleModel.find({
    shopId,
    status: 'COMPLETED',
    createdAt: { $gte: thirtyDaysAgo },
  })
    .select('items.productId')
    .lean();

  const activeSoldProductIds = new Set<string>();
  recentSales.forEach((s) => {
    (s.items || []).forEach((item: any) => {
      if (item.productId) activeSoldProductIds.add(item.productId);
    });
  });

  let totalItems = 0;
  let totalStockUnits = 0;
  let totalPurchaseCostValuation = 0;
  let totalRetailValuation = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let deadStockCount = 0;

  const processedList = allProducts.map((p) => {
    totalItems++;
    const stock = toNumber(p.currentStock);
    const threshold = toNumber(p.lowStockThreshold);
    const cost = toNumber(p.purchaseCost);
    const price = toNumber(p.sellingPrice);

    if (stock > 0) {
      totalStockUnits += stock;
      totalPurchaseCostValuation += stock * cost;
      totalRetailValuation += stock * price;
    }

    let stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' = 'IN_STOCK';
    if (stock <= 0) {
      stockStatus = 'OUT_OF_STOCK';
      outOfStockCount++;
    } else if (stock <= threshold) {
      stockStatus = 'LOW_STOCK';
      lowStockCount++;
    }

    const isDeadStock = stock > 0 && !activeSoldProductIds.has(p._id);
    if (isDeadStock) {
      deadStockCount++;
    }

    return {
      id: p._id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      categoryId: p.categoryId,
      categoryName: p.categoryId ? categoryMap.get(p.categoryId) || 'General' : 'General',
      unit: p.unit,
      currentStock: stock,
      lowStockThreshold: threshold,
      purchaseCost: cost,
      sellingPrice: price,
      costValuation: roundPaise(Math.max(0, stock) * cost),
      retailValuation: roundPaise(Math.max(0, stock) * price),
      stockStatus,
      isDeadStock,
      expiryDate: p.expiryDate ? new Date(p.expiryDate).toISOString() : null,
      updatedAt: p.updatedAt ? new Date(p.updatedAt).toISOString() : new Date().toISOString(),
    };
  });

  let filtered = processedList;
  if (query.status === 'low_stock') {
    filtered = filtered.filter((p) => p.stockStatus === 'LOW_STOCK');
  } else if (query.status === 'out_of_stock') {
    filtered = filtered.filter((p) => p.stockStatus === 'OUT_OF_STOCK');
  } else if (query.status === 'dead_stock') {
    filtered = filtered.filter((p) => p.isDeadStock);
  }

  if (query.categoryId) {
    filtered = filtered.filter((p) => p.categoryId === query.categoryId);
  }

  if (query.search && query.search.trim()) {
    const q = query.search.toLowerCase().trim();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
    );
  }

  const movementAgg = await StockMovementModel.aggregate([
    { $match: { shopId, createdAt: { $gte: thirtyDaysAgo } } },
    { $group: { _id: '$type', count: { $sum: 1 }, quantity: { $sum: '$quantity' } } },
  ]);

  const movementSummary = movementAgg.map((m) => ({
    type: m._id,
    count: m.count,
    quantity: roundPaise(toNumber(m.quantity)),
  }));

  const page = query.page || 1;
  const limit = query.limit || 50;
  const paginated = filtered.slice((page - 1) * limit, page * limit);

  return {
    valuation: {
      totalItems,
      totalStockUnits: roundPaise(totalStockUnits),
      totalPurchaseCostValuation: roundPaise(totalPurchaseCostValuation),
      totalRetailValuation: roundPaise(totalRetailValuation),
      potentialGrossProfit: roundPaise(
        Math.max(0, totalRetailValuation - totalPurchaseCostValuation)
      ),
      potentialGrossMarginPercent:
        totalRetailValuation > 0
          ? roundPaise(
              ((totalRetailValuation - totalPurchaseCostValuation) / totalRetailValuation) * 100
            )
          : 0,
      lowStockCount,
      outOfStockCount,
      deadStockCount,
    },
    products: paginated,
    pagination: {
      page,
      limit,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / limit) || 1,
    },
    movementSummary,
  };
}

export async function getCustomersReport(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string }
) {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const { startDate, endDate } = dateRange;

  const [allCustomers, creditSalesAgg, collectionsAgg] = await Promise.all([
    CustomerModel.find({ shopId, isActive: true })
      .sort({ currentBalance: -1 })
      .lean(),
    CustomerLedgerEntryModel.aggregate([
      {
        $match: {
          shopId,
          type: 'CREDIT_SALE',
          createdAt: { $gte: startDate, $lte: endDate },
        },
      },
      { $group: { _id: null, amount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    CustomerLedgerEntryModel.aggregate([
      {
        $match: {
          shopId,
          type: 'PAYMENT_RECEIVED',
          createdAt: { $gte: startDate, $lte: endDate },
        },
      },
      { $group: { _id: null, amount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
  ]);

  let totalCreditBalance = 0;
  let customersWithDues = 0;

  const customerList = allCustomers.map((c) => {
    const bal = toNumber(c.currentBalance);
    totalCreditBalance += bal;
    if (bal > 0) customersWithDues++;

    return {
      id: c._id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      currentBalance: roundPaise(bal),
      balance: roundPaise(bal),
      creditLimit: c.creditLimit ? toNumber(c.creditLimit) : null,
      totalSalesCount: 0,
      createdAt: c.createdAt ? new Date(c.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: c.updatedAt ? new Date(c.updatedAt).toISOString() : new Date().toISOString(),
    };
  });

  return {
    period: {
      type: dateRange.period,
      label: dateRange.label,
      startDate: dateRange.startDate.toISOString(),
      endDate: dateRange.endDate.toISOString(),
    },
    summary: {
      totalCustomers: customerList.length,
      customersWithDues,
      totalOutstandingCredit: roundPaise(totalCreditBalance),
      creditSalesInPeriod: roundPaise(creditSalesAgg[0] ? toNumber(creditSalesAgg[0].amount) : 0),
      collectionsInPeriod: roundPaise(collectionsAgg[0] ? toNumber(collectionsAgg[0].amount) : 0),
    },
    topDebtors: customerList.filter((c) => c.currentBalance > 0).slice(0, 15),
    customers: customerList,
  };
}

export async function getSuppliersReport(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string }
) {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const { startDate, endDate } = dateRange;

  const [allSuppliers, purchasesAgg, disbursementsAgg] = await Promise.all([
    SupplierModel.find({ shopId, isActive: true })
      .sort({ currentBalance: -1 })
      .lean(),
    PurchaseModel.aggregate([
      {
        $match: {
          shopId,
          status: 'COMPLETED',
          purchaseDate: { $gte: startDate, $lte: endDate },
        },
      },
      { $group: { _id: null, totalAmount: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
    ]),
    SupplierPaymentModel.aggregate([
      {
        $match: {
          shopId,
          createdAt: { $gte: startDate, $lte: endDate },
        },
      },
      { $group: { _id: null, amount: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
  ]);

  let totalPayables = 0;
  let suppliersWithPayables = 0;

  const supplierList = allSuppliers.map((s) => {
    const bal = toNumber(s.currentBalance);
    totalPayables += bal;
    if (bal > 0) suppliersWithPayables++;

    return {
      id: s._id,
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      gstNumber: s.gstNumber,
      currentBalance: roundPaise(bal),
      balance: roundPaise(bal),
      totalPurchasesCount: 0,
      createdAt: s.createdAt ? new Date(s.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: s.updatedAt ? new Date(s.updatedAt).toISOString() : new Date().toISOString(),
    };
  });

  return {
    period: {
      type: dateRange.period,
      label: dateRange.label,
      startDate: dateRange.startDate.toISOString(),
      endDate: dateRange.endDate.toISOString(),
    },
    summary: {
      totalSuppliers: supplierList.length,
      suppliersWithPayables,
      totalOutstandingPayables: roundPaise(totalPayables),
      purchasesInPeriod: roundPaise(purchasesAgg[0] ? toNumber(purchasesAgg[0].totalAmount) : 0),
      disbursementsInPeriod: roundPaise(disbursementsAgg[0] ? toNumber(disbursementsAgg[0].amount) : 0),
    },
    topCreditors: supplierList.filter((s) => s.currentBalance > 0).slice(0, 15),
    suppliers: supplierList,
  };
}

export async function getExpensesReport(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string }
) {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const { startDate, endDate } = dateRange;

  const expenses = await ExpenseModel.find({
    shopId,
    expenseDate: { $gte: startDate, $lte: endDate },
  })
    .sort({ expenseDate: -1 })
    .lean();

  const supplierIds = expenses.map((e) => e.supplierId).filter((id): id is string => Boolean(id));
  const suppliers = await SupplierModel.find({ _id: { $in: supplierIds } }).select('_id name').lean();
  const supplierMap = new Map((suppliers as any[]).map((s) => [s._id, s.name]));

  let totalAmount = 0;
  const categoryMap: Record<string, { amount: number; count: number }> = {};
  const methodMap: Record<string, { amount: number; count: number }> = {};
  const dailyMap: Record<string, { amount: number; count: number }> = {};

  expenses.forEach((e) => {
    const amt = toNumber(e.amount);
    totalAmount += amt;

    if (!categoryMap[e.category]) {
      categoryMap[e.category] = { amount: 0, count: 0 };
    }
    categoryMap[e.category].amount += amt;
    categoryMap[e.category].count += 1;

    const m = e.paymentMethod;
    if (!methodMap[m]) {
      methodMap[m] = { amount: 0, count: 0 };
    }
    methodMap[m].amount += amt;
    methodMap[m].count += 1;

    const dayKey = formatLocalIsoDate(e.expenseDate);
    if (!dailyMap[dayKey]) {
      dailyMap[dayKey] = { amount: 0, count: 0 };
    }
    dailyMap[dayKey].amount += amt;
    dailyMap[dayKey].count += 1;
  });

  totalAmount = roundPaise(totalAmount);

  const byCategory = Object.entries(categoryMap)
    .map(([category, d]) => ({
      category,
      amount: roundPaise(d.amount),
      count: d.count,
      percentage: totalAmount > 0 ? roundPaise((d.amount / totalAmount) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const byPaymentMethod = Object.entries(methodMap).map(([method, d]) => ({
    method,
    amount: roundPaise(d.amount),
    count: d.count,
    percentage: totalAmount > 0 ? roundPaise((d.amount / totalAmount) * 100) : 0,
  }));

  const dailyTrend = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => ({
      date,
      amount: roundPaise(d.amount),
      count: d.count,
    }));

  return {
    period: {
      type: dateRange.period,
      label: dateRange.label,
      startDate: dateRange.startDate.toISOString(),
      endDate: dateRange.endDate.toISOString(),
    },
    summary: {
      totalExpenses: totalAmount,
      expensesCount: expenses.length,
      topCategory: byCategory.length > 0 ? byCategory[0].category : null,
    },
    byCategory,
    byPaymentMethod,
    dailyTrend,
    expenses: expenses.map((e) => ({
      id: e._id,
      title: e.title,
      category: e.category,
      amount: toNumber(e.amount),
      paymentMethod: e.paymentMethod,
      payeeName: e.payeeName || (e.supplierId ? supplierMap.get(e.supplierId) || null : null),
      referenceNumber: e.referenceNumber,
      notes: e.notes,
      expenseDate: new Date(e.expenseDate).toISOString(),
    })),
  };
}

export async function exportSalesCsv(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string }
): Promise<string> {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const sales = await SaleModel.find({
    shopId,
    createdAt: { $gte: dateRange.startDate, $lte: dateRange.endDate },
  })
    .sort({ createdAt: -1 })
    .lean();

  const customerIds = sales.map((s) => s.customerId).filter((id): id is string => Boolean(id));
  const customers = await CustomerModel.find({ _id: { $in: customerIds } }).select('_id name phone').lean();
  const customerMap = new Map((customers as any[]).map((c) => [c._id, { name: c.name, phone: c.phone }]));

  const headers = [
    'Invoice Number',
    'Date',
    'Customer Name',
    'Customer Phone',
    'Payment Method',
    'Payment Status',
    'Sale Status',
    'Subtotal (INR)',
    'Discount (INR)',
    'Tax (INR)',
    'Total Amount (INR)',
    'Paid Amount (INR)',
    'Due Amount (INR)',
  ];

  const rows = sales.map((s) => [
    s.invoiceNumber,
    formatLocalIsoDate(s.createdAt),
    s.customerId ? customerMap.get(s.customerId)?.name || 'Cash Customer' : 'Cash Customer',
    s.customerId ? customerMap.get(s.customerId)?.phone || '' : '',
    s.paymentMethod,
    s.paymentStatus,
    s.status,
    toNumber(s.subtotal),
    toNumber(s.discountAmount),
    toNumber(s.taxAmount),
    toNumber(s.totalAmount),
    toNumber(s.paidAmount),
    toNumber(s.dueAmount),
  ]);

  return buildCsvString(headers, rows);
}

export async function exportInventoryCsv(shopId: string): Promise<string> {
  const products = await ProductModel.find({ shopId, isActive: true })
    .sort({ name: 1 })
    .lean();

  const categoryIds = products.map((p) => p.categoryId).filter((id): id is string => Boolean(id));
  const categories = await CategoryModel.find({ _id: { $in: categoryIds } }).select('_id name').lean();
  const categoryMap = new Map((categories as any[]).map((c) => [c._id, c.name]));

  const headers = [
    'Product Name',
    'SKU',
    'Barcode',
    'Category',
    'Unit',
    'Current Stock',
    'Low Stock Alert Threshold',
    'Purchase Cost (INR)',
    'Selling Price (INR)',
    'Cost Valuation (INR)',
    'Retail Valuation (INR)',
    'Potential Profit (INR)',
    'Stock Status',
  ];

  const rows = products.map((p) => {
    const stock = toNumber(p.currentStock);
    const cost = toNumber(p.purchaseCost);
    const price = toNumber(p.sellingPrice);
    const costVal = roundPaise(Math.max(0, stock) * cost);
    const retailVal = roundPaise(Math.max(0, stock) * price);
    const status = stock <= 0 ? 'OUT_OF_STOCK' : stock <= toNumber(p.lowStockThreshold) ? 'LOW_STOCK' : 'IN_STOCK';

    return [
      p.name,
      p.sku || '',
      p.barcode || '',
      p.categoryId ? categoryMap.get(p.categoryId) || 'General' : 'General',
      p.unit,
      stock,
      toNumber(p.lowStockThreshold),
      cost,
      price,
      costVal,
      retailVal,
      roundPaise(Math.max(0, retailVal - costVal)),
      status,
    ];
  });

  return buildCsvString(headers, rows);
}

export async function exportExpensesCsv(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string }
): Promise<string> {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const expenses = await ExpenseModel.find({
    shopId,
    expenseDate: { $gte: dateRange.startDate, $lte: dateRange.endDate },
  })
    .sort({ expenseDate: -1 })
    .lean();

  const supplierIds = expenses.map((e) => e.supplierId).filter((id): id is string => Boolean(id));
  const suppliers = await SupplierModel.find({ _id: { $in: supplierIds } }).select('_id name').lean();
  const supplierMap = new Map((suppliers as any[]).map((s) => [s._id, s.name]));

  const headers = [
    'Date',
    'Expense Title',
    'Category',
    'Amount (INR)',
    'Payment Method',
    'Payee / Supplier',
    'Reference / Bill No',
    'Notes',
  ];

  const rows = expenses.map((e) => [
    formatLocalIsoDate(e.expenseDate),
    e.title,
    e.category,
    toNumber(e.amount),
    e.paymentMethod,
    e.payeeName || (e.supplierId ? supplierMap.get(e.supplierId) || '' : ''),
    e.referenceNumber || '',
    e.notes || '',
  ]);

  return buildCsvString(headers, rows);
}

export async function exportCustomersCsv(shopId: string): Promise<string> {
  const customers = await CustomerModel.find({ shopId, isActive: true })
    .sort({ currentBalance: -1 })
    .lean();

  const headers = [
    'Customer Name',
    'Phone',
    'Email',
    'Outstanding Balance (INR)',
    'Credit Limit (INR)',
    'Address',
    'Notes',
  ];

  const rows = customers.map((c) => [
    c.name,
    c.phone || '',
    c.email || '',
    toNumber(c.currentBalance),
    c.creditLimit ? toNumber(c.creditLimit) : '',
    c.address || '',
    c.notes || '',
  ]);

  return buildCsvString(headers, rows);
}

export async function exportSuppliersCsv(shopId: string): Promise<string> {
  const suppliers = await SupplierModel.find({ shopId, isActive: true })
    .sort({ currentBalance: -1 })
    .lean();

  const headers = [
    'Supplier Name',
    'Contact Person',
    'Phone',
    'GSTIN',
    'Outstanding Payable (INR)',
    'Address',
    'Notes',
  ];

  const rows = suppliers.map((s) => [
    s.name,
    s.contactPerson || '',
    s.phone || '',
    s.gstNumber || '',
    toNumber(s.currentBalance),
    s.address || '',
    s.notes || '',
  ]);

  return buildCsvString(headers, rows);
}

export async function getPaymentsReport(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string }
) {
  const dateRange = parseReportDateRange(query.period || 'thisMonth', query.startDate, query.endDate);
  const { startDate, endDate } = dateRange;

  const [
    customerPayments,
    supplierPayments,
    refunds,
    salesAgg,
    expensesAgg,
    custBalAgg,
    suppBalAgg,
  ] = await Promise.all([
    PaymentModel.find({ shopId, createdAt: { $gte: startDate, $lte: endDate } })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean(),
    SupplierPaymentModel.find({ shopId, createdAt: { $gte: startDate, $lte: endDate } })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean(),
    RefundRequestModel.find({ shopId, createdAt: { $gte: startDate, $lte: endDate } })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    SaleModel.aggregate([
      { $match: { shopId, status: 'COMPLETED', createdAt: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
    ]),
    ExpenseModel.aggregate([
      { $match: { shopId, expenseDate: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    CustomerModel.aggregate([
      { $match: { shopId, isActive: true } },
      { $group: { _id: null, total: { $sum: '$currentBalance' } } },
    ]),
    SupplierModel.aggregate([
      { $match: { shopId, isActive: true } },
      { $group: { _id: null, total: { $sum: '$currentBalance' } } },
    ]),
  ]);

  const customerIds = Array.from(
    new Set(customerPayments.map((p) => p.customerId).filter((id): id is string => Boolean(id)))
  );
  const supplierIds = Array.from(
    new Set(supplierPayments.map((p) => p.supplierId).filter((id): id is string => Boolean(id)))
  );
  const userIds = Array.from(
    new Set(
      [
        ...customerPayments.map((p) => p.recordedByUserId),
        ...supplierPayments.map((p) => p.recordedByUserId),
      ].filter((id): id is string => Boolean(id))
    )
  );
  const refundOrderIds = Array.from(
    new Set(refunds.map((r) => r.orderId).filter((id): id is string => Boolean(id)))
  );

  const [customers, suppliers, users, orders] = await Promise.all([
    customerIds.length
      ? CustomerModel.find({ shopId, _id: { $in: customerIds } }).select('_id name phone').lean()
      : Promise.resolve([]),
    supplierIds.length
      ? SupplierModel.find({ shopId, _id: { $in: supplierIds } }).select('_id name phone').lean()
      : Promise.resolve([]),
    userIds.length
      ? UserModel.find({ _id: { $in: userIds } }).select('_id name').lean()
      : Promise.resolve([]),
    refundOrderIds.length
      ? MarketplaceOrderModel.find({ shopId, _id: { $in: refundOrderIds } }).select('_id orderNumber').lean()
      : Promise.resolve([]),
  ]);

  const custMap = new Map((customers as any[]).map((c) => [c._id, c]));
  const suppMap = new Map((suppliers as any[]).map((s) => [s._id, s]));
  const userMap = new Map((users as any[]).map((u) => [u._id, u.name]));
  const orderMap = new Map((orders as any[]).map((o) => [o._id, o.orderNumber]));

  const methodTotals: Record<string, { inflow: number; outflow: number }> = {};
  const addMethod = (method: string, amount: number, kind: 'inflow' | 'outflow') => {
    const key = method || 'OTHER';
    if (!methodTotals[key]) methodTotals[key] = { inflow: 0, outflow: 0 };
    methodTotals[key][kind] += amount;
  };

  let moneyCollected = 0;
  const serializedCustomerPayments = customerPayments.map((p) => {
    const amount = roundPaise(toNumber(p.amount));
    moneyCollected += amount;
    addMethod(p.method, amount, 'inflow');
    const cust = p.customerId ? custMap.get(p.customerId) : null;
    return {
      id: p._id,
      kind: 'CUSTOMER_PAYMENT' as const,
      amount,
      method: p.method,
      partyName: cust?.name || 'Walk-in Customer',
      partyPhone: cust?.phone || null,
      referenceNumber: p.referenceNumber || null,
      notes: p.notes || null,
      recordedBy: p.recordedByUserId ? userMap.get(p.recordedByUserId) || null : null,
      createdAt: p.createdAt,
    };
  });

  let supplierDisbursed = 0;
  const serializedSupplierPayments = supplierPayments.map((p) => {
    const amount = roundPaise(toNumber(p.amount));
    supplierDisbursed += amount;
    addMethod(p.method, amount, 'outflow');
    const supp = suppMap.get(p.supplierId);
    return {
      id: p._id,
      kind: 'SUPPLIER_PAYMENT' as const,
      amount,
      method: p.method,
      partyName: supp?.name || 'Supplier',
      partyPhone: supp?.phone || null,
      purchaseId: p.purchaseId || null,
      referenceNumber: p.referenceNumber || null,
      notes: p.notes || null,
      recordedBy: p.recordedByUserId ? userMap.get(p.recordedByUserId) || null : null,
      createdAt: p.createdAt,
    };
  });

  const refundsProcessed = roundPaise(
    refunds
      .filter((r) => r.status === 'PROCESSED' || r.status === 'APPROVED')
      .reduce((sum, r) => sum + Number(r.amount || 0), 0)
  );
  const serializedRefunds = refunds.map((r) => ({
    id: r._id,
    orderId: r.orderId,
    orderNumber: orderMap.get(r.orderId) || r.orderId.slice(0, 8),
    amount: roundPaise(Number(r.amount || 0)),
    reason: r.reason,
    status: r.status,
    adminNotes: r.adminNotes || null,
    createdAt: r.createdAt,
  }));

  return {
    period: {
      type: dateRange.period,
      label: dateRange.label,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    },
    summary: {
      salesRevenue: roundPaise(salesAgg[0] ? toNumber(salesAgg[0].total) : 0),
      moneyCollected: roundPaise(moneyCollected),
      supplierDisbursed: roundPaise(supplierDisbursed),
      refundsTotal: refundsProcessed,
      businessExpenses: roundPaise(expensesAgg[0] ? toNumber(expensesAgg[0].total) : 0),
      customerOutstanding: roundPaise(custBalAgg[0] ? toNumber(custBalAgg[0].total) : 0),
      supplierOutstanding: roundPaise(suppBalAgg[0] ? toNumber(suppBalAgg[0].total) : 0),
    },
    byMethod: Object.entries(methodTotals).map(([method, v]) => ({
      method,
      inflow: roundPaise(v.inflow),
      outflow: roundPaise(v.outflow),
    })),
    customerPayments: serializedCustomerPayments,
    supplierPayments: serializedSupplierPayments,
    refunds: serializedRefunds,
  };
}
