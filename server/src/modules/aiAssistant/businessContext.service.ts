import {
  SaleModel,
  ProductModel,
  ExpenseModel,
  PurchaseModel,
  CustomerModel,
  SupplierModel,
  ShopModel,
} from '../../models/index.js';
import { toNumber } from '../../config/database.js';

export type ReportingPeriod =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month';

export interface ShopBusinessContext {
  shop: {
    id: string;
    name: string;
    city: string | null;
    state: string | null;
    currency: string;
  };
  period: {
    key: ReportingPeriod;
    label: string;
    startDate: string;
    endDate: string;
    daysCovered: number;
  };
  generatedAt: string;
  sales: {
    invoiceCount: number;
    totalRevenue: number;
    totalPaid: number;
    totalDue: number;
    averageInvoiceValue: number;
    previousPeriodRevenue: number;
    revenueChangePercent: number | null;
    paymentBreakdown: Array<{ method: string; amount: number; count: number }>;
  };
  profitability: {
    grossProfit: number;
    grossProfitLabel: 'EXACT' | 'ESTIMATED';
    missingCostItemsCount: number;
    totalExpenses: number;
    netProfit: number;
    netProfitMarginPercent: number;
    note: string;
  };
  inventory: {
    totalActiveProducts: number;
    outOfStockCount: number;
    lowStockCount: number;
    lowStockItems: Array<{
      productId: string;
      name: string;
      unit: string;
      currentStock: number;
      lowStockThreshold: number;
      suggestedReorderQty: number;
    }>;
  };
  products: {
    bestSellers: Array<{
      name: string;
      quantitySold: number;
      revenue: number;
      grossProfit: number;
    }>;
    slowMovers: Array<{
      name: string;
      currentStock: number;
      unit: string;
      quantitySoldInPeriod: number;
    }>;
  };
  khataAndPayments: {
    totalCustomers: number;
    customersWithDueCount: number;
    totalCustomerDue: number;
    topDebtors: Array<{ name: string; phone: string | null; balance: number }>;
    totalSuppliers: number;
    totalSupplierPayable: number;
  };
  purchases: {
    purchaseBillCount: number;
    totalPurchaseAmount: number;
    totalPurchaseDue: number;
    topSuppliers: Array<{ supplierName: string; billCount: number; totalAmount: number; dueAmount: number }>;
  };
  expenses: {
    count: number;
    totalAmount: number;
    byCategory: Array<{ category: string; amount: number; count: number }>;
  };
  forecast: {
    hasSufficientData: boolean;
    basis: string;
    estimatedNext7DaysRevenue: number | null;
    estimatedNext30DaysRevenue: number | null;
    dailyAverageRevenue: number | null;
  };
}

function getPeriodBounds(period: ReportingPeriod): {
  start: Date;
  end: Date;
  label: string;
  daysCovered: number;
} {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  switch (period) {
    case 'today':
      return { start: startOfToday, end: endOfToday, label: 'Today', daysCovered: 1 };
    case 'yesterday': {
      const yStart = new Date(startOfToday);
      yStart.setDate(yStart.getDate() - 1);
      const yEnd = new Date(startOfToday.getTime() - 1);
      return { start: yStart, end: yEnd, label: 'Yesterday', daysCovered: 1 };
    }
    case 'last_7_days': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 6);
      return { start: s, end: endOfToday, label: 'Last 7 Days', daysCovered: 7 };
    }
    case 'this_month': {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const days = Math.max(1, now.getDate());
      return { start: s, end: endOfToday, label: 'This Month', daysCovered: days };
    }
    case 'last_month': {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { start: s, end: e, label: 'Last Month', daysCovered: e.getDate() };
    }
    case 'last_30_days':
    default: {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 29);
      return { start: s, end: endOfToday, label: 'Last 30 Days', daysCovered: 30 };
    }
  }
}

const round2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

/**
 * Builds a strictly tenant-isolated, verified business context snapshot for `shopId`.
 * Caller MUST pass the authenticated server-verified `req.shop.id`.
 */
export async function buildShopBusinessContext(
  shopId: string,
  period: ReportingPeriod = 'last_30_days'
): Promise<ShopBusinessContext> {
  if (!shopId || typeof shopId !== 'string') {
    throw new Error('Verified shopId is required for AI business context.');
  }

  const { start, end, label, daysCovered } = getPeriodBounds(period);
  const now = new Date();
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - (end.getTime() - start.getTime()));

  const [shop, salesDocs, prevSalesDocs, productsDocs, expensesDocs, purchasesDocs, customersDocs, suppliersDocs] =
    await Promise.all([
      ShopModel.findById(shopId).select('_id name city state currency').lean(),
      SaleModel.find({
        shopId,
        status: 'COMPLETED',
        createdAt: { $gte: start, $lte: end },
      })
        .select('totalAmount paidAmount dueAmount paymentMethod items createdAt')
        .lean(),
      SaleModel.find({
        shopId,
        status: 'COMPLETED',
        createdAt: { $gte: prevStart, $lte: prevEnd },
      })
        .select('totalAmount')
        .lean(),
      ProductModel.find({
        shopId,
        isActive: true,
      })
        .select('_id name unit currentStock lowStockThreshold purchaseCost sellingPrice')
        .lean(),
      ExpenseModel.find({
        shopId,
        expenseDate: { $gte: start, $lte: end },
      })
        .select('category amount')
        .lean(),
      PurchaseModel.find({
        shopId,
        status: { $ne: 'CANCELLED' },
        purchaseDate: { $gte: start, $lte: end },
      })
        .select('supplierId totalAmount dueAmount')
        .lean(),
      CustomerModel.find({
        shopId,
        isActive: true,
      })
        .select('name phone currentBalance')
        .lean(),
      SupplierModel.find({
        shopId,
        isActive: true,
      })
        .select('_id name currentBalance')
        .lean(),
    ]);

  // 1. Sales & Profitability (using costPriceSnapshot for gross profit accuracy)
  let totalRevenue = 0;
  let totalPaid = 0;
  let totalDue = 0;
  let grossProfit = 0;
  let missingCostItemsCount = 0;
  const paymentMap = new Map<string, { amount: number; count: number }>();
  const productSalesMap = new Map<
    string,
    { productId: string | null; name: string; qty: number; revenue: number; grossProfit: number }
  >();
  const activeSalesDays = new Set<string>();

  for (const s of salesDocs) {
    const amt = toNumber(s.totalAmount);
    totalRevenue += amt;
    totalPaid += toNumber(s.paidAmount);
    totalDue += toNumber(s.dueAmount);

    const method = String(s.paymentMethod || 'CASH');
    const pm = paymentMap.get(method) || { amount: 0, count: 0 };
    pm.amount += amt;
    pm.count += 1;
    paymentMap.set(method, pm);

    if (s.createdAt) {
      activeSalesDays.add(new Date(s.createdAt).toISOString().slice(0, 10));
    }

    for (const it of s.items || []) {
      const qty = toNumber(it.quantity);
      const unitPrice = toNumber(it.unitPrice);
      const discount = toNumber(it.discount);
      const costSnapshot = toNumber(it.costPriceSnapshot);
      const lineRevenue = toNumber(it.totalPrice) || Math.max(0, unitPrice * qty - discount);

      let lineProfit = 0;
      if (costSnapshot > 0) {
        lineProfit = Math.max(-lineRevenue, unitPrice * qty - discount - costSnapshot * qty);
      } else {
        missingCostItemsCount += 1;
        // Do NOT invent fake cost — record 0 contribution and flag as ESTIMATED
        lineProfit = 0;
      }
      grossProfit += lineProfit;

      const key = String(it.productId || it.productName || 'unknown');
      const agg = productSalesMap.get(key) || {
        productId: it.productId ? String(it.productId) : null,
        name: String(it.productName || 'Unnamed Item'),
        qty: 0,
        revenue: 0,
        grossProfit: 0,
      };
      agg.qty += qty;
      agg.revenue += lineRevenue;
      agg.grossProfit += lineProfit;
      productSalesMap.set(key, agg);
    }
  }

  // 2. Expenses
  let totalExpenses = 0;
  const expenseCatMap = new Map<string, { amount: number; count: number }>();
  for (const e of expensesDocs) {
    const amt = toNumber(e.amount);
    totalExpenses += amt;
    const cat = String(e.category || 'Other');
    const prev = expenseCatMap.get(cat) || { amount: 0, count: 0 };
    prev.amount += amt;
    prev.count += 1;
    expenseCatMap.set(cat, prev);
  }

  const netProfit = grossProfit - totalExpenses;
  const netProfitMarginPercent = totalRevenue > 0 ? round2((netProfit / totalRevenue) * 100) : 0;

  // 3. Inventory & Reorder suggestions
  let outOfStockCount = 0;
  let lowStockCount = 0;
  const lowStockItems: ShopBusinessContext['inventory']['lowStockItems'] = [];
  const slowMovers: ShopBusinessContext['products']['slowMovers'] = [];

  for (const p of productsDocs) {
    const stock = toNumber(p.currentStock);
    const threshold = toNumber(p.lowStockThreshold) || 5;
    const soldEntry = productSalesMap.get(String(p._id));
    const soldQty = soldEntry?.qty || 0;

    if (stock <= 0) outOfStockCount += 1;
    if (stock <= threshold) {
      lowStockCount += 1;
      const avgDaily = daysCovered > 0 ? soldQty / daysCovered : 0;
      const targetBuffer = avgDaily > 0 ? Math.ceil(avgDaily * 10) : Math.max(threshold * 2, 10);
      lowStockItems.push({
        productId: String(p._id),
        name: p.name,
        unit: p.unit,
        currentStock: round2(stock),
        lowStockThreshold: round2(threshold),
        suggestedReorderQty: Math.max(1, targetBuffer - Math.max(0, Math.floor(stock))),
      });
    }

    if (stock > 0 && soldQty === 0) {
      slowMovers.push({
        name: p.name,
        currentStock: round2(stock),
        unit: p.unit,
        quantitySoldInPeriod: 0,
      });
    }
  }

  const bestSellers = Array.from(productSalesMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10)
    .map((p) => ({
      name: p.name,
      quantitySold: round2(p.qty),
      revenue: round2(p.revenue),
      grossProfit: round2(p.grossProfit),
    }));

  // 4. Purchases & Top Suppliers
  const supplierNameMap = new Map(suppliersDocs.map((s) => [String(s._id), s.name]));
  const supplierAgg = new Map<string, { billCount: number; totalAmount: number; dueAmount: number }>();
  let totalPurchaseAmount = 0;
  let totalPurchaseDue = 0;
  for (const pur of purchasesDocs) {
    const pAmt = toNumber(pur.totalAmount);
    const pDue = toNumber(pur.dueAmount);
    totalPurchaseAmount += pAmt;
    totalPurchaseDue += pDue;
    const sKey = pur.supplierId ? supplierNameMap.get(String(pur.supplierId)) || 'Supplier' : 'Direct / Unassigned';
    const prev = supplierAgg.get(sKey) || { billCount: 0, totalAmount: 0, dueAmount: 0 };
    prev.billCount += 1;
    prev.totalAmount += pAmt;
    prev.dueAmount += pDue;
    supplierAgg.set(sKey, prev);
  }
  const topSuppliers = Array.from(supplierAgg.entries())
    .map(([supplierName, v]) => ({
      supplierName,
      billCount: v.billCount,
      totalAmount: round2(v.totalAmount),
      dueAmount: round2(v.dueAmount),
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 5);

  const previousPeriodRevenue = round2(prevSalesDocs.reduce((acc, s) => acc + toNumber(s.totalAmount), 0));
  const revenueChangePercent =
    previousPeriodRevenue > 0
      ? round2(((totalRevenue - previousPeriodRevenue) / previousPeriodRevenue) * 100)
      : null;

  // 5. Khata (Customer dues & Supplier payables)
  let totalCustomerDue = 0;
  const debtors: Array<{ name: string; phone: string | null; balance: number }> = [];
  for (const c of customersDocs) {
    const bal = toNumber(c.currentBalance);
    if (bal > 0) {
      totalCustomerDue += bal;
      debtors.push({ name: c.name, phone: c.phone || null, balance: round2(bal) });
    }
  }
  debtors.sort((a, b) => b.balance - a.balance);

  let totalSupplierPayable = 0;
  for (const sup of suppliersDocs) {
    const bal = toNumber(sup.currentBalance);
    if (bal > 0) totalSupplierPayable += bal;
  }

  // 6. Transparent demand forecast (only when >= 3 distinct active sales days exist)
  const hasSufficientForecast = activeSalesDays.size >= 3 && totalRevenue > 0;
  const dailyAvg = hasSufficientForecast ? round2(totalRevenue / daysCovered) : null;

  return {
    shop: {
      id: shopId,
      name: shop?.name || 'Your Shop',
      city: shop?.city || null,
      state: shop?.state || null,
      currency: shop?.currency || 'INR',
    },
    period: {
      key: period,
      label,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      daysCovered,
    },
    generatedAt: now.toISOString(),
    sales: {
      invoiceCount: salesDocs.length,
      totalRevenue: round2(totalRevenue),
      totalPaid: round2(totalPaid),
      totalDue: round2(totalDue),
      averageInvoiceValue: salesDocs.length > 0 ? round2(totalRevenue / salesDocs.length) : 0,
      previousPeriodRevenue,
      revenueChangePercent,
      paymentBreakdown: Array.from(paymentMap.entries())
        .map(([method, v]) => ({ method, amount: round2(v.amount), count: v.count }))
        .sort((a, b) => b.amount - a.amount),
    },
    profitability: {
      grossProfit: round2(grossProfit),
      grossProfitLabel: missingCostItemsCount > 0 ? 'ESTIMATED' : 'EXACT',
      missingCostItemsCount,
      totalExpenses: round2(totalExpenses),
      netProfit: round2(netProfit),
      netProfitMarginPercent,
      note:
        missingCostItemsCount > 0
          ? `${missingCostItemsCount} sold line item(s) lacked purchase cost snapshots, so gross/net profit is conservative/estimated.`
          : 'Calculated from exact line-item cost snapshots minus recorded operating expenses.',
    },
    inventory: {
      totalActiveProducts: productsDocs.length,
      outOfStockCount,
      lowStockCount,
      lowStockItems: lowStockItems.slice(0, 8),
    },
    products: {
      bestSellers,
      slowMovers: slowMovers.slice(0, 8),
    },
    khataAndPayments: {
      totalCustomers: customersDocs.length,
      customersWithDueCount: debtors.length,
      totalCustomerDue: round2(totalCustomerDue),
      topDebtors: debtors.slice(0, 5),
      totalSuppliers: suppliersDocs.length,
      totalSupplierPayable: round2(totalSupplierPayable),
    },
    purchases: {
      purchaseBillCount: purchasesDocs.length,
      totalPurchaseAmount: round2(totalPurchaseAmount),
      totalPurchaseDue: round2(totalPurchaseDue),
      topSuppliers,
    },
    expenses: {
      count: expensesDocs.length,
      totalAmount: round2(totalExpenses),
      byCategory: Array.from(expenseCatMap.entries())
        .map(([category, v]) => ({ category, amount: round2(v.amount), count: v.count }))
        .sort((a, b) => b.amount - a.amount),
    },
    forecast: {
      hasSufficientData: hasSufficientForecast,
      basis: hasSufficientForecast
        ? `Based on ${activeSalesDays.size} active billing day(s) inside ${label}.`
        : 'Insufficient historical sales data (at least 3 active billing days required).',
      dailyAverageRevenue: dailyAvg,
      estimatedNext7DaysRevenue: dailyAvg !== null ? round2(dailyAvg * 7) : null,
      estimatedNext30DaysRevenue: dailyAvg !== null ? round2(dailyAvg * 30) : null,
    },
  };
}
