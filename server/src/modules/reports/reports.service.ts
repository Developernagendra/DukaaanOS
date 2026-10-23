import { prisma } from '../../config/prisma.js';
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
  const completedSales = await prisma.sale.findMany({
    where: {
      shopId,
      status: 'COMPLETED',
      createdAt: { gte: startDate, lte: endDate },
    },
    include: {
      items: {
        include: {
          product: {
            select: { purchaseCost: true },
          },
        },
      },
    },
  });

  // 2. Cancelled Sales in current period
  const cancelledSalesAgg = await prisma.sale.aggregate({
    where: {
      shopId,
      status: 'CANCELLED',
      createdAt: { gte: startDate, lte: endDate },
    },
    _count: { id: true },
    _sum: { totalAmount: true },
  });

  // 3. Payments received (Collections) in current period
  const paymentsAgg = await prisma.payment.aggregate({
    where: {
      shopId,
      createdAt: { gte: startDate, lte: endDate },
    },
    _sum: { amount: true },
    _count: { id: true },
  });

  // 4. Expenses recorded in current period
  const expensesAgg = await prisma.expense.aggregate({
    where: {
      shopId,
      expenseDate: { gte: startDate, lte: endDate },
    },
    _sum: { amount: true },
    _count: { id: true },
  });

  // 5. Customer outstanding credit balance
  const customerBalanceAgg = await prisma.customer.aggregate({
    where: { shopId, isActive: true },
    _sum: { currentBalance: true },
  });

  // 6. Supplier outstanding payables balance
  const supplierBalanceAgg = await prisma.supplier.aggregate({
    where: { shopId, isActive: true },
    _sum: { currentBalance: true },
  });

  // 7. Inventory stock alerts
  const products = await prisma.product.findMany({
    where: { shopId, isActive: true },
    select: { currentStock: true, lowStockThreshold: true },
  });

  let lowStockCount = 0;
  let outOfStockCount = 0;
  products.forEach((p) => {
    const stock = Number(p.currentStock);
    const threshold = Number(p.lowStockThreshold);
    if (stock <= 0) {
      outOfStockCount++;
    } else if (stock <= threshold) {
      lowStockCount++;
    }
  });

  // Compute Completed Sales Aggregations & Cost of Goods Sold (COGS)
  let completedSalesAmount = 0;
  let completedTaxAmount = 0;
  let completedDiscountAmount = 0;
  let estimatedCOGS = 0;

  const paymentMethodBreakdown: Record<string, { amount: number; count: number }> = {};
  const dailyTrendMap: Record<string, { sales: number; bills: number }> = {};

  completedSales.forEach((sale) => {
    const amount = Number(sale.totalAmount);
    completedSalesAmount += amount;
    completedTaxAmount += Number(sale.taxAmount);
    completedDiscountAmount += Number(sale.discountAmount);

    // Method breakdown
    const m = sale.paymentMethod;
    if (!paymentMethodBreakdown[m]) {
      paymentMethodBreakdown[m] = { amount: 0, count: 0 };
    }
    paymentMethodBreakdown[m].amount += amount;
    paymentMethodBreakdown[m].count += 1;

    // Daily trend
    const dayKey = formatLocalIsoDate(sale.createdAt);
    if (!dailyTrendMap[dayKey]) {
      dailyTrendMap[dayKey] = { sales: 0, bills: 0 };
    }
    dailyTrendMap[dayKey].sales += amount;
    dailyTrendMap[dayKey].bills += 1;

    // Items for COGS calculation
    sale.items.forEach((item) => {
      const qty = Number(item.quantity);
      // Cost policy: Use snapshot if > 0, fallback to current purchaseCost, otherwise 0
      const costPerUnit =
        Number(item.costPriceSnapshot) > 0
          ? Number(item.costPriceSnapshot)
          : item.product && Number(item.product.purchaseCost) > 0
          ? Number(item.product.purchaseCost)
          : 0;
      estimatedCOGS += qty * costPerUnit;
    });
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

  const totalExpenses = roundPaise(Number(expensesAgg._sum.amount || 0));
  const estimatedOperatingResult = roundPaise(estimatedGrossProfit - totalExpenses);
  const receivedAmount = roundPaise(Number(paymentsAgg._sum.amount || 0));

  // Comparison period metrics
  const compSales = await prisma.sale.findMany({
    where: {
      shopId,
      status: 'COMPLETED',
      createdAt: { gte: compStartDate, lte: compEndDate },
    },
    include: {
      items: {
        include: { product: { select: { purchaseCost: true } } },
      },
    },
  });

  const compExpensesAgg = await prisma.expense.aggregate({
    where: {
      shopId,
      expenseDate: { gte: compStartDate, lte: compEndDate },
    },
    _sum: { amount: true },
  });

  let compSalesAmount = 0;
  let compTaxAmount = 0;
  let compCOGS = 0;
  compSales.forEach((sale) => {
    compSalesAmount += Number(sale.totalAmount);
    compTaxAmount += Number(sale.taxAmount);
    sale.items.forEach((item) => {
      const qty = Number(item.quantity);
      const cost =
        Number(item.costPriceSnapshot) > 0
          ? Number(item.costPriceSnapshot)
          : item.product && Number(item.product.purchaseCost) > 0
          ? Number(item.product.purchaseCost)
          : 0;
      compCOGS += qty * cost;
    });
  });

  compSalesAmount = roundPaise(compSalesAmount);
  const compNetSalesExTax = roundPaise(Math.max(0, compSalesAmount - compTaxAmount));
  const compGrossProfit = roundPaise(compNetSalesExTax - compCOGS);
  const compExpenses = roundPaise(Number(compExpensesAgg._sum.amount || 0));

  const salesGrowthPercent =
    compSalesAmount > 0
      ? roundPaise(((completedSalesAmount - compSalesAmount) / compSalesAmount) * 100)
      : null;
  const billsGrowthPercent =
    compSales.length > 0
      ? roundPaise(((completedSales.length - compSales.length) / compSales.length) * 100)
      : null;

  // Format payment methods
  const paymentMethods = Object.entries(paymentMethodBreakdown).map(([method, data]) => ({
    method,
    amount: roundPaise(data.amount),
    count: data.count,
    percentage:
      completedSalesAmount > 0 ? roundPaise((data.amount / completedSalesAmount) * 100) : 0,
  }));

  // Format sales trend as ordered list
  const salesTrend = Object.entries(dailyTrendMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, data]) => ({
      date,
      sales: roundPaise(data.sales),
      bills: data.bills,
    }));

  // Fetch recent entities (limit 5)
  const [recentSales, recentPurchases, recentExpenses, topDebtors, topCreditors] =
    await Promise.all([
      prisma.sale.findMany({
        where: { shopId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { customer: { select: { name: true, phone: true } } },
      }),
      prisma.purchase.findMany({
        where: { shopId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { supplier: { select: { name: true, phone: true } } },
      }),
      prisma.expense.findMany({
        where: { shopId },
        orderBy: { expenseDate: 'desc' },
        take: 5,
      }),
      prisma.customer.findMany({
        where: { shopId, currentBalance: { gt: 0 } },
        orderBy: { currentBalance: 'desc' },
        take: 5,
        select: { id: true, name: true, phone: true, currentBalance: true },
      }),
      prisma.supplier.findMany({
        where: { shopId, currentBalance: { gt: 0 } },
        orderBy: { currentBalance: 'desc' },
        take: 5,
        select: { id: true, name: true, phone: true, currentBalance: true },
      }),
    ]);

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
      completedSales: completedSalesAmount,
      completedSalesCount: completedSales.length,
      cancelledSalesCount: cancelledSalesAgg._count.id || 0,
      cancelledSalesAmount: roundPaise(Number(cancelledSalesAgg._sum.totalAmount || 0)),
      receivedAmount,
      totalExpenses,
      estimatedCOGS,
      netSalesExTax,
      estimatedGrossProfit,
      estimatedGrossMarginPercent,
      estimatedOperatingResult,
      customerOutstandingCredit: roundPaise(Number(customerBalanceAgg._sum.currentBalance || 0)),
      supplierOutstandingPayables: roundPaise(Number(supplierBalanceAgg._sum.currentBalance || 0)),
      lowStockCount,
      outOfStockCount,
    },
    comparison: {
      salesAmount: compSalesAmount,
      billsCount: compSales.length,
      grossProfit: compGrossProfit,
      expenses: compExpenses,
      salesGrowthPercent,
      billsGrowthPercent,
    },
    salesTrend,
    paymentMethods,
    recentSales: recentSales.map((s) => ({
      id: s.id,
      invoiceNumber: s.invoiceNumber,
      customerName: s.customer?.name || 'Cash Customer',
      customerPhone: s.customer?.phone || null,
      totalAmount: Number(s.totalAmount),
      paymentMethod: s.paymentMethod,
      paymentStatus: s.paymentStatus,
      status: s.status,
      createdAt: s.createdAt.toISOString(),
    })),
    recentPurchases: recentPurchases.map((p) => ({
      id: p.id,
      invoiceNumber: p.invoiceNumber,
      supplierInvoiceNumber: p.supplierInvoiceNumber,
      supplierName: p.supplier?.name || 'Direct Dealer',
      totalAmount: Number(p.totalAmount),
      paidAmount: Number(p.paidAmount),
      dueAmount: Number(p.dueAmount),
      paymentStatus: p.paymentStatus,
      status: p.status,
      purchaseDate: p.purchaseDate.toISOString(),
    })),
    recentExpenses: recentExpenses.map((e) => ({
      id: e.id,
      title: e.title,
      category: e.category,
      amount: Number(e.amount),
      paymentMethod: e.paymentMethod,
      expenseDate: e.expenseDate.toISOString(),
    })),
    topDebtors: topDebtors.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      balance: Number(c.currentBalance),
    })),
    topCreditors: topCreditors.map((s) => ({
      id: s.id,
      name: s.name,
      phone: s.phone,
      balance: Number(s.currentBalance),
    })),
  };
}

export async function getSalesReport(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string; groupBy?: string }
) {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const { startDate, endDate } = dateRange;

  const sales = await prisma.sale.findMany({
    where: {
      shopId,
      createdAt: { gte: startDate, lte: endDate },
    },
    include: {
      customer: { select: { name: true, phone: true } },
      items: {
        include: {
          product: {
            select: { categoryId: true, category: { select: { name: true } }, purchaseCost: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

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
    const amount = Number(sale.totalAmount);
    if (sale.status === 'CANCELLED') {
      cancelledCount++;
      cancelledAmount += amount;
      return;
    }

    // Completed sale
    completedCount++;
    completedAmount += amount;
    totalTax += Number(sale.taxAmount);
    totalDiscount += Number(sale.discountAmount);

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
    dailyMap[dayKey].discounts += Number(sale.discountAmount);
    dailyMap[dayKey].tax += Number(sale.taxAmount);

    // Items aggregation
    sale.items.forEach((item) => {
      const qty = Number(item.quantity);
      const rev = Number(item.totalPrice);
      const unitCost =
        Number(item.costPriceSnapshot) > 0
          ? Number(item.costPriceSnapshot)
          : item.product && Number(item.product.purchaseCost) > 0
          ? Number(item.product.purchaseCost)
          : 0;
      const itemCost = qty * unitCost;

      estimatedCOGS += itemCost;
      dailyMap[dayKey].cogs += itemCost;

      // Category breakdown
      const catName = item.product?.category?.name || 'General';
      if (!categoryMap[catName]) {
        categoryMap[catName] = { sales: 0, itemsCount: 0, quantity: 0 };
      }
      categoryMap[catName].sales += rev;
      categoryMap[catName].itemsCount += 1;
      categoryMap[catName].quantity += qty;

      // Product breakdown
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
  const estimatedGrossProfit = roundPaise(netSalesExTax - estimatedCOGS);
  const grossMarginPercent =
    netSalesExTax > 0 ? roundPaise((estimatedGrossProfit / netSalesExTax) * 100) : 0;
  const averageBillValue = completedCount > 0 ? roundPaise(completedAmount / completedCount) : 0;

  const salesOverTime = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => ({
      date,
      sales: roundPaise(d.sales),
      bills: d.bills,
      discounts: roundPaise(d.discounts),
      tax: roundPaise(d.tax),
      cogs: roundPaise(d.cogs),
      grossProfit: roundPaise(Math.max(0, d.sales - d.tax) - d.cogs),
    }));

  const byPaymentMethod = Object.entries(paymentMethodMap).map(([method, d]) => ({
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
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      quantity: roundPaise(p.quantity),
      revenue: roundPaise(p.revenue),
      cogs: roundPaise(p.cogs),
      grossProfit: roundPaise(p.revenue - p.cogs),
      marginPercent: p.revenue > 0 ? roundPaise(((p.revenue - p.cogs) / p.revenue) * 100) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 15);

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
      cancelledSalesAmount: cancelledAmount,
      cancelledSalesCount: cancelledCount,
      averageBillValue,
      totalTax,
      totalDiscount,
      netSalesExTax,
      estimatedCOGS,
      estimatedGrossProfit,
      grossMarginPercent,
    },
    salesOverTime,
    byPaymentMethod,
    byCategory,
    topProducts,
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

  const saleItems = await prisma.saleItem.findMany({
    where: {
      sale: {
        shopId,
        status: 'COMPLETED',
        createdAt: { gte: startDate, lte: endDate },
      },
    },
    include: {
      product: {
        select: {
          id: true,
          sku: true,
          currentStock: true,
          purchaseCost: true,
          sellingPrice: true,
          unit: true,
          category: { select: { name: true } },
        },
      },
    },
  });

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

  saleItems.forEach((item) => {
    const key = item.productId || item.productName;
    if (!productAgg[key]) {
      productAgg[key] = {
        productId: item.productId,
        name: item.productName,
        sku: item.sku || item.product?.sku || null,
        category: item.product?.category?.name || 'General',
        unit: item.unit || item.product?.unit || 'PCS',
        currentStock: Number(item.product?.currentStock || 0),
        sellingPrice: Number(item.product?.sellingPrice || item.unitPrice),
        purchaseCost: Number(item.product?.purchaseCost || 0),
        quantitySold: 0,
        revenue: 0,
        cogs: 0,
      };
    }

    const qty = Number(item.quantity);
    const rev = Number(item.totalPrice);
    const unitCost =
      Number(item.costPriceSnapshot) > 0
        ? Number(item.costPriceSnapshot)
        : Number(item.product?.purchaseCost || 0);

    productAgg[key].quantitySold += qty;
    productAgg[key].revenue += rev;
    productAgg[key].cogs += qty * unitCost;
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
  // 1. Fetch all active products for total stock valuation
  const allProducts = await prisma.product.findMany({
    where: { shopId, isActive: true },
    include: { category: { select: { id: true, name: true } } },
    orderBy: { name: 'asc' },
  });

  // 2. Fetch sales from last 30 days to identify dead stock
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const activeSoldProductIds = new Set(
    (
      await prisma.saleItem.findMany({
        where: {
          sale: { shopId, status: 'COMPLETED', createdAt: { gte: thirtyDaysAgo } },
          productId: { not: null },
        },
        select: { productId: true },
        distinct: ['productId'],
      })
    )
      .map((item) => item.productId)
      .filter(Boolean) as string[]
  );

  let totalItems = 0;
  let totalStockUnits = 0;
  let totalPurchaseCostValuation = 0;
  let totalRetailValuation = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let deadStockCount = 0;

  const processedList = allProducts.map((p) => {
    totalItems++;
    const stock = Number(p.currentStock);
    const threshold = Number(p.lowStockThreshold);
    const cost = Number(p.purchaseCost);
    const price = Number(p.sellingPrice);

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

    const isDeadStock = stock > 0 && !activeSoldProductIds.has(p.id);
    if (isDeadStock) {
      deadStockCount++;
    }

    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      categoryId: p.categoryId,
      categoryName: p.category?.name || 'General',
      unit: p.unit,
      currentStock: stock,
      lowStockThreshold: threshold,
      purchaseCost: cost,
      sellingPrice: price,
      costValuation: roundPaise(Math.max(0, stock) * cost),
      retailValuation: roundPaise(Math.max(0, stock) * price),
      stockStatus,
      isDeadStock,
      expiryDate: p.expiryDate ? p.expiryDate.toISOString() : null,
      updatedAt: p.updatedAt.toISOString(),
    };
  });

  // Filter based on user query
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

  // Stock Movements summary in past 30 days
  const movementAgg = await prisma.stockMovement.groupBy({
    by: ['type'],
    where: { shopId, createdAt: { gte: thirtyDaysAgo } },
    _sum: { quantity: true },
    _count: { id: true },
  });

  const movementSummary = movementAgg.map((m) => ({
    type: m.type,
    count: m._count.id,
    quantity: roundPaise(Number(m._sum.quantity || 0)),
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
    prisma.customer.findMany({
      where: { shopId, isActive: true },
      orderBy: { currentBalance: 'desc' },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        address: true,
        currentBalance: true,
        creditLimit: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { sales: true } },
      },
    }),
    prisma.customerLedgerEntry.aggregate({
      where: {
        shopId,
        type: 'CREDIT_SALE',
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.customerLedgerEntry.aggregate({
      where: {
        shopId,
        type: 'PAYMENT_RECEIVED',
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
  ]);

  let totalCreditBalance = 0;
  let customersWithDues = 0;

  const customerList = allCustomers.map((c) => {
    const bal = Number(c.currentBalance);
    totalCreditBalance += bal;
    if (bal > 0) customersWithDues++;

    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      currentBalance: roundPaise(bal),
      balance: roundPaise(bal),
      creditLimit: c.creditLimit ? Number(c.creditLimit) : null,
      totalSalesCount: c._count.sales,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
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
      creditSalesInPeriod: roundPaise(Number(creditSalesAgg._sum.amount || 0)),
      collectionsInPeriod: roundPaise(Number(collectionsAgg._sum.amount || 0)),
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
    prisma.supplier.findMany({
      where: { shopId, isActive: true },
      orderBy: { currentBalance: 'desc' },
      select: {
        id: true,
        name: true,
        contactPerson: true,
        phone: true,
        email: true,
        gstNumber: true,
        currentBalance: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { purchases: true } },
      },
    }),
    prisma.purchase.aggregate({
      where: {
        shopId,
        status: 'COMPLETED',
        purchaseDate: { gte: startDate, lte: endDate },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    prisma.supplierPayment.aggregate({
      where: {
        shopId,
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
  ]);

  let totalPayables = 0;
  let suppliersWithPayables = 0;

  const supplierList = allSuppliers.map((s) => {
    const bal = Number(s.currentBalance);
    totalPayables += bal;
    if (bal > 0) suppliersWithPayables++;

    return {
      id: s.id,
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      gstNumber: s.gstNumber,
      currentBalance: roundPaise(bal),
      balance: roundPaise(bal),
      totalPurchasesCount: s._count.purchases,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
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
      purchasesInPeriod: roundPaise(Number(purchasesAgg._sum.totalAmount || 0)),
      disbursementsInPeriod: roundPaise(Number(disbursementsAgg._sum.amount || 0)),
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

  const expenses = await prisma.expense.findMany({
    where: {
      shopId,
      expenseDate: { gte: startDate, lte: endDate },
    },
    orderBy: { expenseDate: 'desc' },
    include: {
      supplier: { select: { name: true } },
    },
  });

  let totalAmount = 0;
  const categoryMap: Record<string, { amount: number; count: number }> = {};
  const methodMap: Record<string, { amount: number; count: number }> = {};
  const dailyMap: Record<string, { amount: number; count: number }> = {};

  expenses.forEach((e) => {
    const amt = Number(e.amount);
    totalAmount += amt;

    // Category
    if (!categoryMap[e.category]) {
      categoryMap[e.category] = { amount: 0, count: 0 };
    }
    categoryMap[e.category].amount += amt;
    categoryMap[e.category].count += 1;

    // Method
    const m = e.paymentMethod;
    if (!methodMap[m]) {
      methodMap[m] = { amount: 0, count: 0 };
    }
    methodMap[m].amount += amt;
    methodMap[m].count += 1;

    // Daily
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
      id: e.id,
      title: e.title,
      category: e.category,
      amount: Number(e.amount),
      paymentMethod: e.paymentMethod,
      payeeName: e.payeeName || e.supplier?.name || null,
      referenceNumber: e.referenceNumber,
      notes: e.notes,
      expenseDate: e.expenseDate.toISOString(),
    })),
  };
}

// -------------------------------------------------------------
// CSV EXPORT METHODS (Formula Injection Resistant)
// -------------------------------------------------------------

export async function exportSalesCsv(
  shopId: string,
  query: { period?: string; startDate?: string; endDate?: string }
): Promise<string> {
  const dateRange = parseReportDateRange(query.period, query.startDate, query.endDate);
  const sales = await prisma.sale.findMany({
    where: {
      shopId,
      createdAt: { gte: dateRange.startDate, lte: dateRange.endDate },
    },
    include: {
      customer: { select: { name: true, phone: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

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
    s.customer?.name || 'Cash Customer',
    s.customer?.phone || '',
    s.paymentMethod,
    s.paymentStatus,
    s.status,
    Number(s.subtotal),
    Number(s.discountAmount),
    Number(s.taxAmount),
    Number(s.totalAmount),
    Number(s.paidAmount),
    Number(s.dueAmount),
  ]);

  return buildCsvString(headers, rows);
}

export async function exportInventoryCsv(shopId: string): Promise<string> {
  const products = await prisma.product.findMany({
    where: { shopId, isActive: true },
    include: { category: { select: { name: true } } },
    orderBy: { name: 'asc' },
  });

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
    const stock = Number(p.currentStock);
    const cost = Number(p.purchaseCost);
    const price = Number(p.sellingPrice);
    const costVal = roundPaise(Math.max(0, stock) * cost);
    const retailVal = roundPaise(Math.max(0, stock) * price);
    const status = stock <= 0 ? 'OUT_OF_STOCK' : stock <= Number(p.lowStockThreshold) ? 'LOW_STOCK' : 'IN_STOCK';

    return [
      p.name,
      p.sku || '',
      p.barcode || '',
      p.category?.name || 'General',
      p.unit,
      stock,
      Number(p.lowStockThreshold),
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
  const expenses = await prisma.expense.findMany({
    where: {
      shopId,
      expenseDate: { gte: dateRange.startDate, lte: dateRange.endDate },
    },
    include: { supplier: { select: { name: true } } },
    orderBy: { expenseDate: 'desc' },
  });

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
    Number(e.amount),
    e.paymentMethod,
    e.payeeName || e.supplier?.name || '',
    e.referenceNumber || '',
    e.notes || '',
  ]);

  return buildCsvString(headers, rows);
}

export async function exportCustomersCsv(shopId: string): Promise<string> {
  const customers = await prisma.customer.findMany({
    where: { shopId, isActive: true },
    orderBy: { currentBalance: 'desc' },
  });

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
    Number(c.currentBalance),
    c.creditLimit ? Number(c.creditLimit) : '',
    c.address || '',
    c.notes || '',
  ]);

  return buildCsvString(headers, rows);
}

export async function exportSuppliersCsv(shopId: string): Promise<string> {
  const suppliers = await prisma.supplier.findMany({
    where: { shopId, isActive: true },
    orderBy: { currentBalance: 'desc' },
  });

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
    Number(s.currentBalance),
    s.address || '',
    s.notes || '',
  ]);

  return buildCsvString(headers, rows);
}
