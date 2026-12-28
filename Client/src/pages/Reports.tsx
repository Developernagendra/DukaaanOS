import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  Receipt,
  Package,
  BookOpen,
  Truck,
  Wallet,
  Download,
  Calendar,
  Sparkles,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useToast } from '../context/ToastContext.js';
import { apiRequest, downloadReportCsv } from '../services/api.js';
import { Badge, Button, Card } from '../components/ui/index.js';
import { formatCurrency } from '../utils/format.js';

type TabType = 'sales' | 'profit' | 'inventory' | 'customers' | 'suppliers' | 'expenses';

export const Reports: React.FC = () => {
  const { activeShop } = useAuth();
  const { t, language } = useLanguage();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<TabType>('sales');
  const [period, setPeriod] = useState<string>('thisMonth');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [isCustomOpen, setIsCustomOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tab data states
  const [salesData, setSalesData] = useState<any>(null);
  const [inventoryData, setInventoryData] = useState<any>(null);
  const [customersData, setCustomersData] = useState<any>(null);
  const [suppliersData, setSuppliersData] = useState<any>(null);
  const [expensesData, setExpensesData] = useState<any>(null);

  // Inventory sub-filter
  const [inventoryStatus, setInventoryStatus] = useState<string>('all');

  const buildDateQuery = () => {
    let q = `?period=${period}`;
    if (period === 'custom' && customStart && customEnd) {
      q += `&startDate=${customStart}&endDate=${customEnd}`;
    }
    return q;
  };

  const fetchTabData = async () => {
    if (!activeShop) return;
    setIsLoading(true);
    setError(null);
    try {
      const q = buildDateQuery();
      if (activeTab === 'sales' || activeTab === 'profit') {
        const data = await apiRequest(`/reports/sales${q}`);
        setSalesData(data);
        if (activeTab === 'profit') {
          // Also fetch expenses for operating result calculation
          const exp = await apiRequest(`/reports/expenses${q}`);
          setExpensesData(exp);
        }
      } else if (activeTab === 'inventory') {
        const data = await apiRequest(
          `/reports/inventory?status=${inventoryStatus}&limit=100`
        );
        setInventoryData(data);
      } else if (activeTab === 'customers') {
        const data = await apiRequest(`/reports/customers${q}`);
        setCustomersData(data);
      } else if (activeTab === 'suppliers') {
        const data = await apiRequest(`/reports/suppliers${q}`);
        setSuppliersData(data);
      } else if (activeTab === 'expenses') {
        const data = await apiRequest(`/reports/expenses${q}`);
        setExpensesData(data);
      }
    } catch (err: any) {
      console.error('Failed to load reports', err);
      setError(err.message || 'Failed to load report data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTabData();
  }, [activeShop, activeTab, period, inventoryStatus]);

  const handlePeriodChange = (p: string) => {
    if (p === 'custom') {
      setIsCustomOpen(true);
    } else {
      setIsCustomOpen(false);
      setPeriod(p);
    }
  };

  const applyCustomRange = () => {
    if (customStart && customEnd) {
      setPeriod('custom');
      setIsCustomOpen(false);
      fetchTabData();
    }
  };

  const handleExportCsv = async () => {
    try {
      const q = buildDateQuery();
      const dateStr = new Date().toISOString().slice(0, 10);
      if (activeTab === 'sales' || activeTab === 'profit') {
        await downloadReportCsv(`/reports/sales/export${q}`, `sales-report-${dateStr}.csv`);
      } else if (activeTab === 'inventory') {
        await downloadReportCsv(`/reports/inventory/export`, `inventory-valuation-${dateStr}.csv`);
      } else if (activeTab === 'customers') {
        await downloadReportCsv(`/reports/customers/export`, `customer-udhaar-${dateStr}.csv`);
      } else if (activeTab === 'suppliers') {
        await downloadReportCsv(`/reports/suppliers/export`, `suppliers-payables-${dateStr}.csv`);
      } else if (activeTab === 'expenses') {
        await downloadReportCsv(`/reports/expenses/export${q}`, `expenses-report-${dateStr}.csv`);
      }
    } catch {
      showToast('Failed to download CSV export', 'error');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <span>{t('reportsTitle')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t('reportsSubtitle')}
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleExportCsv}
        >
          <Download className="w-4 h-4 mr-1.5 text-emerald-600" />
          <span>{t('exportCsvLabel')}</span>
        </Button>
      </div>

      {/* Date Range Selector Bar (except inventory tab which uses live stock) */}
      {activeTab !== 'inventory' && (
        <Card className="p-3 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center space-x-2 text-xs text-slate-500 font-medium">
            <Calendar className="w-4 h-4 text-indigo-600" />
            <span>{language === 'hi' ? 'रिपोर्ट अवधि:' : 'Report Period:'}</span>
            <span className="font-semibold text-slate-800">
              {salesData?.period?.label || expensesData?.period?.label || period}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'today', label: t('periodToday') },
              { id: 'yesterday', label: t('periodYesterday') },
              { id: 'last7days', label: t('periodLast7Days') },
              { id: 'thisMonth', label: t('periodThisMonth') },
              { id: 'lastMonth', label: t('periodLastMonth') },
              { id: 'custom', label: t('periodCustom') },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => handlePeriodChange(item.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  period === item.id
                    ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Custom Range Drawer */}
      {isCustomOpen && activeTab !== 'inventory' && (
        <Card className="p-4 flex flex-wrap items-center gap-4 bg-indigo-50/40 border-indigo-200">
          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-slate-700">From:</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
            />
          </div>
          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold text-slate-700">To:</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
            />
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={applyCustomRange}
            disabled={!customStart || !customEnd}
          >
            {language === 'hi' ? 'लागू करें' : 'Apply Range'}
          </Button>
          <button
            onClick={() => setIsCustomOpen(false)}
            className="text-xs text-slate-500 hover:text-slate-800 ml-auto"
          >
            {language === 'hi' ? 'रद्द करें' : 'Cancel'}
          </button>
        </Card>
      )}

      {/* Main Tab Bar */}
      <div className="flex overflow-x-auto space-x-2 pb-1 scrollbar-none">
        {[
          { id: 'sales', label: t('tabSales'), icon: Receipt },
          { id: 'profit', label: t('tabProfit'), icon: Sparkles },
          { id: 'inventory', label: t('tabInventory'), icon: Package },
          { id: 'customers', label: t('tabCustomers'), icon: BookOpen },
          { id: 'suppliers', label: t('tabSuppliers'), icon: Truck },
          { id: 'expenses', label: t('tabExpenses'), icon: Wallet },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="py-24 flex flex-col items-center justify-center space-y-3">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-500 font-medium">
            {language === 'hi' ? 'डेटा संकलित किया जा रहा है...' : 'Compiling reports...'}
          </p>
        </div>
      ) : error ? (
        <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-2">
          <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-rose-700">{error}</p>
        </div>
      ) : (
        <>
          {/* TAB 1: SALES & REVENUE */}
          {activeTab === 'sales' && salesData && (
            <div className="space-y-6">
              {/* Sales KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Completed Sales
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {formatCurrency(salesData.summary.completedSalesAmount)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {salesData.summary.completedSalesCount} bills issued
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Average Basket Value
                  </div>
                  <div className="text-2xl font-bold font-mono text-indigo-600 mt-1">
                    {formatCurrency(salesData.summary.averageBillValue)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Per bill average basket
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Discounts Given
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-600 mt-1">
                    {formatCurrency(salesData.summary.totalDiscount)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Item & bill discounts
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Taxes Collected
                  </div>
                  <div className="text-2xl font-bold font-mono text-teal-600 mt-1">
                    {formatCurrency(salesData.summary.totalTax)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Pass-through tax amount
                  </div>
                </Card>
              </div>

              {/* Sales Trend Chart */}
              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                    <TrendingUp className="w-4 h-4 text-indigo-600" />
                    <span>Sales Revenue Over Time</span>
                  </h3>
                </div>
                {salesData.salesOverTime && salesData.salesOverTime.length > 0 ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={salesData.salesOverTime}>
                        <defs>
                          <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#625BF6" stopOpacity={0.22} />
                            <stop offset="95%" stopColor="#625BF6" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F1F3F9" />
                        <XAxis dataKey="date" stroke="#9CA3AF" fontSize={11} tickLine={false} />
                        <YAxis stroke="#9CA3AF" fontSize={11} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            border: '1px solid #E8EAF2',
                            borderRadius: '0.75rem',
                            color: '#20243A',
                            fontSize: '12px',
                            boxShadow: '0 10px 25px -5px rgba(21, 27, 53, 0.1)',
                          }}
                          formatter={(v: any) => [`₹${v}`, 'Sales']}
                        />
                        <Area type="monotone" dataKey="sales" stroke="#625BF6" strokeWidth={2.5} fill="url(#salesGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-12">No sales trend data.</p>
                )}
              </Card>

              {/* Payment Methods & Top Products Tables */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Payment Methods */}
                <Card className="p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Payment Method Distribution</h3>
                  <div className="space-y-3">
                    {salesData.byPaymentMethod?.map((m: any) => (
                      <div key={m.method} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-slate-700">{m.method}</span>
                          <span className="font-bold font-mono text-slate-900">{formatCurrency(m.amount)}</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${m.percentage}%` }} />
                        </div>
                        <div className="text-right text-[10px] text-slate-400">{m.percentage}% ({m.count} bills)</div>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Top Selling Products */}
                <Card className="lg:col-span-2 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Top 10 Selling Products</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-slate-500 border-b border-slate-200 text-[11px] uppercase font-semibold">
                        <tr>
                          <th className="py-2">Product</th>
                          <th className="py-2 text-right">Units</th>
                          <th className="py-2 text-right">Revenue</th>
                          <th className="py-2 text-right">COGS</th>
                          <th className="py-2 text-right">Profit</th>
                          <th className="py-2 text-right">Margin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {salesData.topProducts?.map((p: any) => (
                          <tr key={p.name} className="hover:bg-slate-50">
                            <td className="py-2.5 font-semibold text-slate-900">
                              {p.name}
                              {p.sku && <div className="text-[10px] text-slate-400">{p.sku}</div>}
                            </td>
                            <td className="py-2.5 text-right font-medium text-slate-600">{p.quantity}</td>
                            <td className="py-2.5 text-right font-bold font-mono text-slate-900">{formatCurrency(p.revenue)}</td>
                            <td className="py-2.5 text-right font-mono text-slate-500">{formatCurrency(p.cogs)}</td>
                            <td className="py-2.5 text-right font-bold font-mono text-emerald-600">{formatCurrency(p.grossProfit)}</td>
                            <td className="py-2.5 text-right font-bold font-mono text-indigo-600">{p.marginPercent}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* TAB 2: PROFIT & LOSS (P&L) */}
          {activeTab === 'profit' && salesData && (
            <div className="space-y-6">
              {/* P&L Statement Card */}
              <Card className="p-6 space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                    Estimated Profit & Loss Statement (Income Statement)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    For period: {salesData.period?.label} • Accounting Basis: Invoiced Revenue (Accrual Method)
                  </p>
                </div>

                <div className="space-y-3 divide-y divide-slate-100 text-sm">
                  {/* Revenue Section */}
                  <div className="pt-2 flex justify-between items-center">
                    <div>
                      <span className="font-semibold text-slate-900">Total Completed Sales (Invoiced)</span>
                      <p className="text-xs text-slate-400">Total gross billed revenue</p>
                    </div>
                    <span className="font-bold font-mono text-slate-900 text-base">
                      {formatCurrency(salesData.summary.completedSalesAmount)}
                    </span>
                  </div>

                  <div className="pt-3 flex justify-between items-center text-slate-600">
                    <div>
                      <span>Less: Applicable Pass-Through Taxes</span>
                      <p className="text-xs text-slate-400">Taxes collected for government remittances</p>
                    </div>
                    <span className="font-mono text-rose-600">
                      - {formatCurrency(salesData.summary.totalTax)}
                    </span>
                  </div>

                  <div className="pt-3 flex justify-between items-center bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-800">Net Sales Revenue (Excluding Tax)</span>
                    <span className="font-bold font-mono text-slate-900 text-base">
                      {formatCurrency(salesData.summary.netSalesExTax)}
                    </span>
                  </div>

                  {/* COGS Section */}
                  <div className="pt-3 flex justify-between items-center text-slate-600">
                    <div>
                      <span>Less: Cost of Goods Sold (COGS)</span>
                      <p className="text-xs text-slate-400">
                        Calculated from historical product cost snapshots at time of sale
                      </p>
                    </div>
                    <span className="font-mono text-rose-600">
                      - {formatCurrency(salesData.summary.estimatedCOGS)}
                    </span>
                  </div>

                  {/* Gross Profit */}
                  <div className="pt-3 flex justify-between items-center bg-indigo-50/50 border border-indigo-200 px-4 py-3 rounded-xl">
                    <div>
                      <span className="font-bold text-indigo-950 text-base">
                        Estimated Gross Profit
                      </span>
                      <p className="text-xs text-indigo-700/80">
                        Net Sales Revenue minus Cost of Goods Sold
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold font-mono text-indigo-950 text-xl">
                        {formatCurrency(salesData.summary.estimatedGrossProfit)}
                      </span>
                      <div className="text-xs font-bold text-indigo-700">
                        {salesData.summary.grossMarginPercent}% Margin
                      </div>
                    </div>
                  </div>

                  {/* Operating Expenses */}
                  <div className="pt-3 flex justify-between items-center text-slate-600">
                    <div>
                      <span>Less: Recorded Business Operating Expenses</span>
                      <p className="text-xs text-slate-400">
                        Rent, electricity, staff salary, transport, packaging, repairs, etc.
                      </p>
                    </div>
                    <span className="font-mono text-rose-600">
                      - {formatCurrency(expensesData?.summary?.totalExpenses || 0)}
                    </span>
                  </div>

                  {/* Net Operating Result */}
                  <div className="pt-3 flex justify-between items-center bg-emerald-50/60 border border-emerald-200 px-4 py-3 rounded-xl">
                    <div>
                      <span className="font-bold text-emerald-950 text-base">
                        Estimated Operating Result (Net Profit Before Tax)
                      </span>
                      <p className="text-xs text-emerald-700/80">
                        Gross Profit minus Recorded Operating Expenses
                      </p>
                    </div>
                    <span className="font-bold font-mono text-emerald-900 text-xl">
                      {formatCurrency(
                        salesData.summary.estimatedGrossProfit -
                          (expensesData?.summary?.totalExpenses || 0)
                      )}
                    </span>
                  </div>
                </div>

                {/* Methodology Notice */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1.5">
                  <div className="flex items-center space-x-2 font-bold text-slate-800">
                    <HelpCircle className="w-4 h-4 text-indigo-600" />
                    <span>DukaanOS Financial Costing Policy</span>
                  </div>
                  <p className="text-slate-500">
                    • <strong>Historical Item Snapshots:</strong> Every POS sale line item snapshots the exact purchase replacement cost at the moment of sale.
                  </p>
                  <p className="text-slate-500">
                    • <strong>Credit Collections:</strong> Customer credit payments increase cash collections but are NOT counted as new revenue (preventing double counting).
                  </p>
                  <p className="text-slate-500">
                    • <strong>Supplier Disbursements:</strong> Supplier payments satisfy existing trade payables and are NOT double-counted as operating expenses.
                  </p>
                </div>
              </Card>
            </div>
          )}

          {/* TAB 3: INVENTORY VALUATION */}
          {activeTab === 'inventory' && inventoryData && (
            <div className="space-y-6">
              {/* Valuation Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Valuation at Purchase Cost
                  </div>
                  <div className="text-2xl font-bold font-mono text-indigo-600 mt-1">
                    {formatCurrency(inventoryData.valuation.totalPurchaseCostValuation)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {inventoryData.valuation.totalStockUnits} total stock units
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Valuation at Retail Price
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {formatCurrency(inventoryData.valuation.totalRetailValuation)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Estimated gross sales potential
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Potential Gross Margin
                  </div>
                  <div className="text-2xl font-bold font-mono text-emerald-600 mt-1">
                    {formatCurrency(inventoryData.valuation.potentialGrossProfit)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {inventoryData.valuation.potentialGrossMarginPercent}% potential markup
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Dead Stock (&gt;30d Inactive)
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-600 mt-1">
                    {inventoryData.valuation.deadStockCount} items
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Positive stock, zero sales in 30 days
                  </div>
                </Card>
              </div>

              {/* Status Filter Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: 'All Products' },
                  { id: 'low_stock', label: `Low Stock (${inventoryData.valuation.lowStockCount})` },
                  { id: 'out_of_stock', label: `Out of Stock (${inventoryData.valuation.outOfStockCount})` },
                  { id: 'dead_stock', label: `Dead Stock (${inventoryData.valuation.deadStockCount})` },
                ].map((btn) => (
                  <button
                    key={btn.id}
                    onClick={() => setInventoryStatus(btn.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      inventoryStatus === btn.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              {/* Inventory Table */}
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left text-slate-700">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 uppercase text-[11px] font-semibold">
                      <tr>
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 text-right">Stock</th>
                        <th className="py-3 px-4 text-right">Cost Rate</th>
                        <th className="py-3 px-4 text-right">Retail Rate</th>
                        <th className="py-3 px-4 text-right">Cost Valuation</th>
                        <th className="py-3 px-4 text-right">Retail Valuation</th>
                        <th className="py-3 px-4 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {inventoryData.products?.map((p: any) => (
                        <tr key={p.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-4 font-semibold text-slate-900 font-sans">
                            {p.name}
                            {p.sku && <span className="text-[10px] text-slate-400 ml-1.5 font-normal">({p.sku})</span>}
                          </td>
                          <td className="py-3 px-4 text-slate-600 font-sans">{p.categoryName}</td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900 font-sans">
                            {p.currentStock} {p.unit}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-500">{formatCurrency(p.purchaseCost)}</td>
                          <td className="py-3 px-4 text-right text-slate-700">{formatCurrency(p.sellingPrice)}</td>
                          <td className="py-3 px-4 text-right font-medium text-indigo-600">{formatCurrency(p.costValuation)}</td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900">{formatCurrency(p.retailValuation)}</td>
                          <td className="py-3 px-4 text-center font-sans">
                            <Badge
                              variant={
                                p.stockStatus === 'OUT_OF_STOCK'
                                  ? 'danger'
                                  : p.stockStatus === 'LOW_STOCK'
                                  ? 'warning'
                                  : 'success'
                              }
                              size="sm"
                              dot
                            >
                              {p.stockStatus}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* TAB 4: CUSTOMERS & UDHAAR */}
          {activeTab === 'customers' && customersData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Total Customer Udhaar
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-600 mt-1">
                    {formatCurrency(customersData.summary.totalOutstandingCredit)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {customersData.summary.customersWithDues} debtors with pending dues
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Credit Sales in Period
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {formatCurrency(customersData.summary.creditSalesInPeriod)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    New Udhaar extended
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Collections in Period
                  </div>
                  <div className="text-2xl font-bold font-mono text-emerald-600 mt-1">
                    {formatCurrency(customersData.summary.collectionsInPeriod)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Cash & UPI repayments recovered
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Total Registered Customers
                  </div>
                  <div className="text-2xl font-bold font-mono text-indigo-600 mt-1">
                    {customersData.summary.totalCustomers}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Active Khata directory
                  </div>
                </Card>
              </div>

              {/* Debtors List Table */}
              <Card className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Customer Balances & Credit Register</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left text-slate-700">
                    <thead className="text-slate-500 border-b border-slate-200 text-[11px] uppercase font-semibold">
                      <tr>
                        <th className="py-2.5">Customer Name</th>
                        <th className="py-2.5">Mobile Phone</th>
                        <th className="py-2.5 text-right">Bills Count</th>
                        <th className="py-2.5 text-right">Credit Limit</th>
                        <th className="py-2.5 text-right">Outstanding Udhaar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customersData.customers?.map((c: any) => (
                        <tr key={c.id} className="hover:bg-slate-50">
                          <td className="py-2.5 font-semibold text-slate-900">{c.name}</td>
                          <td className="py-2.5 text-slate-600 font-mono">{c.phone || '—'}</td>
                          <td className="py-2.5 text-right text-slate-500">{c.totalSalesCount}</td>
                          <td className="py-2.5 text-right text-slate-500 font-mono">
                            {c.creditLimit ? formatCurrency(c.creditLimit) : 'Unlimited'}
                          </td>
                          <td className="py-2.5 text-right font-bold font-mono text-amber-600">
                            {formatCurrency(c.currentBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* TAB 5: SUPPLIERS & PURCHASES */}
          {activeTab === 'suppliers' && suppliersData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Total Supplier Payables
                  </div>
                  <div className="text-2xl font-bold font-mono text-indigo-600 mt-1">
                    {formatCurrency(suppliersData.summary.totalOutstandingPayables)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {suppliersData.summary.suppliersWithPayables} suppliers pending payment
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Purchases in Period
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {formatCurrency(suppliersData.summary.purchasesInPeriod)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Total wholesale invoices
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Disbursements Paid
                  </div>
                  <div className="text-2xl font-bold font-mono text-emerald-600 mt-1">
                    {formatCurrency(suppliersData.summary.disbursementsInPeriod)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Payments made to dealers
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Registered Suppliers
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
                    {suppliersData.summary.totalSuppliers}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Active vendor directory
                  </div>
                </Card>
              </div>

              {/* Suppliers List Table */}
              <Card className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Supplier Payables & Ledger Summary</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left text-slate-700">
                    <thead className="text-slate-500 border-b border-slate-200 text-[11px] uppercase font-semibold">
                      <tr>
                        <th className="py-2.5">Supplier Name</th>
                        <th className="py-2.5">Contact Person</th>
                        <th className="py-2.5">Mobile Phone</th>
                        <th className="py-2.5">GSTIN</th>
                        <th className="py-2.5 text-right">Purchases</th>
                        <th className="py-2.5 text-right">Outstanding Payable</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {suppliersData.suppliers?.map((s: any) => (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="py-2.5 font-semibold text-slate-900">{s.name}</td>
                          <td className="py-2.5 text-slate-600">{s.contactPerson || '—'}</td>
                          <td className="py-2.5 text-slate-600 font-mono">{s.phone || '—'}</td>
                          <td className="py-2.5 text-slate-500 font-mono text-[10px]">{s.gstNumber || '—'}</td>
                          <td className="py-2.5 text-right text-slate-500">{s.totalPurchasesCount}</td>
                          <td className="py-2.5 text-right font-bold font-mono text-indigo-600">
                            {formatCurrency(s.currentBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* TAB 6: EXPENSES ANALYSIS */}
          {activeTab === 'expenses' && expensesData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Total Period Expenses
                  </div>
                  <div className="text-2xl font-bold font-mono text-rose-600 mt-1">
                    {formatCurrency(expensesData.summary.totalExpenses)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {expensesData.summary.expensesCount} expense records
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Top Expense Category
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">
                    {expensesData.summary.topCategory || 'N/A'}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Highest cost driver
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Operating Cost Impact
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-600 mt-1">
                    100%
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Deducted from gross profit
                  </div>
                </Card>
              </div>

              {/* Category Breakdown Table */}
              <Card className="p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Expense Distribution by Category</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left text-slate-700">
                    <thead className="text-slate-500 border-b border-slate-200 text-[11px] uppercase font-semibold">
                      <tr>
                        <th className="py-2.5">Category</th>
                        <th className="py-2.5 text-right">Transactions</th>
                        <th className="py-2.5 text-right">Total Amount</th>
                        <th className="py-2.5 text-right">% of Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {expensesData.byCategory?.map((cat: any) => (
                        <tr key={cat.category} className="hover:bg-slate-50">
                          <td className="py-2.5 font-semibold text-slate-900">{cat.category}</td>
                          <td className="py-2.5 text-right text-slate-600">{cat.count}</td>
                          <td className="py-2.5 text-right font-bold font-mono text-rose-600">
                            {formatCurrency(cat.amount)}
                          </td>
                          <td className="py-2.5 text-right font-bold text-slate-600">
                            {cat.percentage}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
};
