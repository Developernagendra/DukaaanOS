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
import { apiRequest, downloadReportCsv } from '../services/api.js';

type TabType = 'sales' | 'profit' | 'inventory' | 'customers' | 'suppliers' | 'expenses';

export const Reports: React.FC = () => {
  const { activeShop } = useAuth();
  const { t, language } = useLanguage();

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
    } catch (err) {
      alert('Failed to download CSV export');
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center space-x-2.5">
            <BarChart3 className="w-7 h-7 text-blue-500" />
            <span>{t('reportsTitle')}</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {t('reportsSubtitle')}
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs px-3.5 py-2.5 rounded-xl flex items-center space-x-2 transition-all hover:scale-[1.02] shadow-sm"
        >
          <Download className="w-4 h-4 text-emerald-400" />
          <span>{t('exportCsvLabel')}</span>
        </button>
      </div>

      {/* Date Range Selector Bar (except inventory tab which uses live stock) */}
      {activeTab !== 'inventory' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex flex-col md:flex-row items-center justify-between gap-3 shadow-md">
          <div className="flex items-center space-x-2 text-xs text-slate-400 font-medium">
            <Calendar className="w-4 h-4 text-blue-400" />
            <span>{language === 'hi' ? 'रिपोर्ट अवधि:' : 'Report Period:'}</span>
            <span className="font-semibold text-slate-200">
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
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  period === item.id
                    ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-900/40'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Custom Range Drawer */}
      {isCustomOpen && activeTab !== 'inventory' && (
        <div className="bg-slate-800/90 border border-blue-500/30 rounded-xl p-4 flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2">
            <label className="text-xs text-slate-300">From:</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
            />
          </div>
          <div className="flex items-center space-x-2">
            <label className="text-xs text-slate-300">To:</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
            />
          </div>
          <button
            onClick={applyCustomRange}
            disabled={!customStart || !customEnd}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg"
          >
            {language === 'hi' ? 'लागू करें' : 'Apply Range'}
          </button>
          <button
            onClick={() => setIsCustomOpen(false)}
            className="text-xs text-slate-400 hover:text-white ml-auto"
          >
            {language === 'hi' ? 'रद्द करें' : 'Cancel'}
          </button>
        </div>
      )}

      {/* Main Tab Bar */}
      <div className="flex overflow-x-auto space-x-2 border-b border-slate-800 pb-2 scrollbar-none">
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
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/40'
                  : 'bg-slate-900/60 text-slate-400 hover:text-white hover:bg-slate-800/80 border border-slate-800'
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
          <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-xs text-slate-400">
            {language === 'hi' ? 'डेटा संकलित किया जा रहा है...' : 'Compiling reports...'}
          </p>
        </div>
      ) : error ? (
        <div className="p-6 bg-rose-950/30 border border-rose-800/40 rounded-xl text-center space-y-2">
          <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
          <p className="text-sm font-semibold text-rose-300">{error}</p>
        </div>
      ) : (
        <>
          {/* TAB 1: SALES & REVENUE */}
          {activeTab === 'sales' && salesData && (
            <div className="space-y-6">
              {/* Sales KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Completed Sales
                  </div>
                  <div className="text-2xl font-black text-white mt-1">
                    {formatCurrency(salesData.summary.completedSalesAmount)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {salesData.summary.completedSalesCount} bills issued
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Average Bill Value
                  </div>
                  <div className="text-2xl font-black text-blue-400 mt-1">
                    {formatCurrency(salesData.summary.averageBillValue)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Per bill average basket
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Discounts Given
                  </div>
                  <div className="text-2xl font-black text-amber-400 mt-1">
                    {formatCurrency(salesData.summary.totalDiscount)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Item & bill discounts
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Taxes Collected
                  </div>
                  <div className="text-2xl font-black text-teal-400 mt-1">
                    {formatCurrency(salesData.summary.totalTax)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Pass-through tax amount
                  </div>
                </div>
              </div>

              {/* Sales Trend Chart */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <TrendingUp className="w-4 h-4 text-blue-400" />
                    <span>Sales Revenue Over Time</span>
                  </h3>
                </div>
                {salesData.salesOverTime && salesData.salesOverTime.length > 0 ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={salesData.salesOverTime}>
                        <defs>
                          <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} />
                        <YAxis stroke="#64748b" fontSize={11} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: '0.75rem',
                            color: '#fff',
                            fontSize: '12px',
                          }}
                          formatter={(v: any) => [`₹${v}`, 'Sales']}
                        />
                        <Area type="monotone" dataKey="sales" stroke="#3b82f6" strokeWidth={2} fill="url(#salesGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-12">No sales trend data.</p>
                )}
              </div>

              {/* Payment Methods & Top Products Tables */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Payment Methods */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Payment Method Distribution</h3>
                  <div className="space-y-3">
                    {salesData.byPaymentMethod?.map((m: any) => (
                      <div key={m.method} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-slate-200">{m.method}</span>
                          <span className="font-bold text-white">{formatCurrency(m.amount)}</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-blue-500 rounded-full" style={{ width: `${m.percentage}%` }} />
                        </div>
                        <div className="text-right text-[10px] text-slate-400">{m.percentage}% ({m.count} bills)</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top Selling Products */}
                <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Top 10 Selling Products</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                        <tr>
                          <th className="py-2">Product</th>
                          <th className="py-2 text-right">Units</th>
                          <th className="py-2 text-right">Revenue</th>
                          <th className="py-2 text-right">COGS</th>
                          <th className="py-2 text-right">Profit</th>
                          <th className="py-2 text-right">Margin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {salesData.topProducts?.map((p: any) => (
                          <tr key={p.name} className="hover:bg-slate-800/40">
                            <td className="py-2.5 font-semibold text-white">
                              {p.name}
                              {p.sku && <div className="text-[10px] text-slate-400">{p.sku}</div>}
                            </td>
                            <td className="py-2.5 text-right font-medium text-slate-300">{p.quantity}</td>
                            <td className="py-2.5 text-right font-bold text-white">{formatCurrency(p.revenue)}</td>
                            <td className="py-2.5 text-right text-slate-400">{formatCurrency(p.cogs)}</td>
                            <td className="py-2.5 text-right font-bold text-emerald-400">{formatCurrency(p.grossProfit)}</td>
                            <td className="py-2.5 text-right font-bold text-indigo-400">{p.marginPercent}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PROFIT & LOSS (P&L) */}
          {activeTab === 'profit' && salesData && (
            <div className="space-y-6">
              {/* P&L Statement Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
                <div>
                  <h3 className="text-lg font-black text-white tracking-tight">
                    Estimated Profit & Loss Statement (Income Statement)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    For period: {salesData.period?.label} • Accounting Basis: Invoiced Revenue (Accrual Method)
                  </p>
                </div>

                <div className="space-y-3 divide-y divide-slate-800 text-sm">
                  {/* Revenue Section */}
                  <div className="pt-2 flex justify-between items-center">
                    <div>
                      <span className="font-semibold text-white">Total Completed Sales (Invoiced)</span>
                      <p className="text-xs text-slate-400">Total gross billed revenue</p>
                    </div>
                    <span className="font-bold text-white text-base">
                      {formatCurrency(salesData.summary.completedSalesAmount)}
                    </span>
                  </div>

                  <div className="pt-3 flex justify-between items-center text-slate-400">
                    <div>
                      <span>Less: Applicable Pass-Through Taxes</span>
                      <p className="text-xs text-slate-400">Taxes collected for government remittances</p>
                    </div>
                    <span className="text-rose-400">
                      - {formatCurrency(salesData.summary.totalTax)}
                    </span>
                  </div>

                  <div className="pt-3 flex justify-between items-center bg-slate-800/40 px-3 py-2 rounded-xl">
                    <span className="font-bold text-slate-200">Net Sales Revenue (Excluding Tax)</span>
                    <span className="font-bold text-white text-base">
                      {formatCurrency(salesData.summary.netSalesExTax)}
                    </span>
                  </div>

                  {/* COGS Section */}
                  <div className="pt-3 flex justify-between items-center text-slate-400">
                    <div>
                      <span>Less: Cost of Goods Sold (COGS)</span>
                      <p className="text-xs text-slate-400">
                        Calculated from historical product cost snapshots at time of sale
                      </p>
                    </div>
                    <span className="text-rose-400">
                      - {formatCurrency(salesData.summary.estimatedCOGS)}
                    </span>
                  </div>

                  {/* Gross Profit */}
                  <div className="pt-3 flex justify-between items-center bg-indigo-950/30 border border-indigo-900/40 px-4 py-3 rounded-xl">
                    <div>
                      <span className="font-black text-indigo-300 text-base">
                        Estimated Gross Profit
                      </span>
                      <p className="text-xs text-indigo-400/80">
                        Net Sales Revenue minus Cost of Goods Sold
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-black text-indigo-300 text-xl">
                        {formatCurrency(salesData.summary.estimatedGrossProfit)}
                      </span>
                      <div className="text-xs font-bold text-indigo-400">
                        {salesData.summary.grossMarginPercent}% Margin
                      </div>
                    </div>
                  </div>

                  {/* Operating Expenses */}
                  <div className="pt-3 flex justify-between items-center text-slate-400">
                    <div>
                      <span>Less: Recorded Business Operating Expenses</span>
                      <p className="text-xs text-slate-400">
                        Rent, electricity, staff salary, transport, packaging, repairs, etc.
                      </p>
                    </div>
                    <span className="text-rose-400">
                      - {formatCurrency(expensesData?.summary?.totalExpenses || 0)}
                    </span>
                  </div>

                  {/* Net Operating Result */}
                  <div className="pt-3 flex justify-between items-center bg-teal-950/30 border border-teal-900/40 px-4 py-3 rounded-xl">
                    <div>
                      <span className="font-black text-teal-300 text-base">
                        Estimated Operating Result (Net Profit Before Income Tax)
                      </span>
                      <p className="text-xs text-teal-400/80">
                        Gross Profit minus Recorded Operating Expenses
                      </p>
                    </div>
                    <span className="font-black text-teal-300 text-xl">
                      {formatCurrency(
                        salesData.summary.estimatedGrossProfit -
                          (expensesData?.summary?.totalExpenses || 0)
                      )}
                    </span>
                  </div>
                </div>

                {/* Methodology Notice */}
                <div className="p-4 bg-slate-800/60 rounded-xl border border-slate-700/60 text-xs text-slate-300 space-y-1.5">
                  <div className="flex items-center space-x-2 font-bold text-slate-200">
                    <HelpCircle className="w-4 h-4 text-blue-400" />
                    <span>DukaanOS Transparent Financial Costing Policy</span>
                  </div>
                  <p className="text-slate-400">
                    • <strong>Historical Item Snapshots:</strong> Every POS sale line item snapshots the exact purchase replacement cost at the moment of sale.
                  </p>
                  <p className="text-slate-400">
                    • <strong>Credit Collections:</strong> Customer credit payments increase cash collections but are NOT counted as new revenue (preventing double counting).
                  </p>
                  <p className="text-slate-400">
                    • <strong>Supplier Disbursements:</strong> Supplier payments satisfy existing trade payables and are NOT double-counted as operating expenses.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INVENTORY VALUATION */}
          {activeTab === 'inventory' && inventoryData && (
            <div className="space-y-6">
              {/* Valuation Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Valuation at Purchase Cost
                  </div>
                  <div className="text-2xl font-black text-blue-400 mt-1">
                    {formatCurrency(inventoryData.valuation.totalPurchaseCostValuation)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {inventoryData.valuation.totalStockUnits} total stock units
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Valuation at Retail Price
                  </div>
                  <div className="text-2xl font-black text-white mt-1">
                    {formatCurrency(inventoryData.valuation.totalRetailValuation)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Estimated gross sales potential
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Potential Gross Margin
                  </div>
                  <div className="text-2xl font-black text-emerald-400 mt-1">
                    {formatCurrency(inventoryData.valuation.potentialGrossProfit)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {inventoryData.valuation.potentialGrossMarginPercent}% potential markup
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Dead Stock (&gt;30d Inactive)
                  </div>
                  <div className="text-2xl font-black text-amber-400 mt-1">
                    {inventoryData.valuation.deadStockCount} items
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Positive stock, zero sales in 30 days
                  </div>
                </div>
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      inventoryStatus === btn.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              {/* Inventory Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase text-[11px]">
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
                    <tbody className="divide-y divide-slate-800/80">
                      {inventoryData.products?.map((p: any) => (
                        <tr key={p.id} className="hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-semibold text-white">
                            {p.name}
                            {p.sku && <span className="text-[10px] text-slate-400 ml-1.5 font-normal">({p.sku})</span>}
                          </td>
                          <td className="py-3 px-4 text-slate-300">{p.categoryName}</td>
                          <td className="py-3 px-4 text-right font-bold text-white">
                            {p.currentStock} {p.unit}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-400">{formatCurrency(p.purchaseCost)}</td>
                          <td className="py-3 px-4 text-right text-slate-200">{formatCurrency(p.sellingPrice)}</td>
                          <td className="py-3 px-4 text-right font-medium text-blue-400">{formatCurrency(p.costValuation)}</td>
                          <td className="py-3 px-4 text-right font-bold text-white">{formatCurrency(p.retailValuation)}</td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                p.stockStatus === 'OUT_OF_STOCK'
                                  ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                  : p.stockStatus === 'LOW_STOCK'
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              }`}
                            >
                              {p.stockStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CUSTOMERS & UDHAAR */}
          {activeTab === 'customers' && customersData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Total Customer Udhaar
                  </div>
                  <div className="text-2xl font-black text-amber-400 mt-1">
                    {formatCurrency(customersData.summary.totalOutstandingCredit)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {customersData.summary.customersWithDues} debtors with pending dues
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Credit Sales in Period
                  </div>
                  <div className="text-2xl font-black text-white mt-1">
                    {formatCurrency(customersData.summary.creditSalesInPeriod)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    New Udhaar extended
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Collections in Period
                  </div>
                  <div className="text-2xl font-black text-emerald-400 mt-1">
                    {formatCurrency(customersData.summary.collectionsInPeriod)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Cash & UPI repayments recovered
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Total Registered Customers
                  </div>
                  <div className="text-2xl font-black text-blue-400 mt-1">
                    {customersData.summary.totalCustomers}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Active Khata directory
                  </div>
                </div>
              </div>

              {/* Debtors List Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Customer Balances & Credit Register</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                      <tr>
                        <th className="py-2.5">Customer Name</th>
                        <th className="py-2.5">Mobile Phone</th>
                        <th className="py-2.5 text-right">Bills Count</th>
                        <th className="py-2.5 text-right">Credit Limit</th>
                        <th className="py-2.5 text-right">Outstanding Udhaar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {customersData.customers?.map((c: any) => (
                        <tr key={c.id} className="hover:bg-slate-800/40">
                          <td className="py-2.5 font-semibold text-white">{c.name}</td>
                          <td className="py-2.5 text-slate-300">{c.phone || '—'}</td>
                          <td className="py-2.5 text-right text-slate-400">{c.totalSalesCount}</td>
                          <td className="py-2.5 text-right text-slate-400">
                            {c.creditLimit ? formatCurrency(c.creditLimit) : 'Unlimited'}
                          </td>
                          <td className="py-2.5 text-right font-black text-amber-400">
                            {formatCurrency(c.currentBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: SUPPLIERS & PURCHASES */}
          {activeTab === 'suppliers' && suppliersData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Total Supplier Payables
                  </div>
                  <div className="text-2xl font-black text-blue-400 mt-1">
                    {formatCurrency(suppliersData.summary.totalOutstandingPayables)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {suppliersData.summary.suppliersWithPayables} suppliers pending payment
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Purchases in Period
                  </div>
                  <div className="text-2xl font-black text-white mt-1">
                    {formatCurrency(suppliersData.summary.purchasesInPeriod)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Total wholesale invoices
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Disbursements Paid
                  </div>
                  <div className="text-2xl font-black text-emerald-400 mt-1">
                    {formatCurrency(suppliersData.summary.disbursementsInPeriod)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Payments made to dealers
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Registered Suppliers
                  </div>
                  <div className="text-2xl font-black text-slate-200 mt-1">
                    {suppliersData.summary.totalSuppliers}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Active vendor directory
                  </div>
                </div>
              </div>

              {/* Suppliers List Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Supplier Payables & Ledger Summary</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                      <tr>
                        <th className="py-2.5">Supplier Name</th>
                        <th className="py-2.5">Contact Person</th>
                        <th className="py-2.5">Mobile Phone</th>
                        <th className="py-2.5">GSTIN</th>
                        <th className="py-2.5 text-right">Purchases</th>
                        <th className="py-2.5 text-right">Outstanding Payable</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {suppliersData.suppliers?.map((s: any) => (
                        <tr key={s.id} className="hover:bg-slate-800/40">
                          <td className="py-2.5 font-semibold text-white">{s.name}</td>
                          <td className="py-2.5 text-slate-300">{s.contactPerson || '—'}</td>
                          <td className="py-2.5 text-slate-300">{s.phone || '—'}</td>
                          <td className="py-2.5 text-slate-400 font-mono text-[10px]">{s.gstNumber || '—'}</td>
                          <td className="py-2.5 text-right text-slate-400">{s.totalPurchasesCount}</td>
                          <td className="py-2.5 text-right font-black text-blue-400">
                            {formatCurrency(s.currentBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: EXPENSES ANALYSIS */}
          {activeTab === 'expenses' && expensesData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Total Period Expenses
                  </div>
                  <div className="text-2xl font-black text-rose-400 mt-1">
                    {formatCurrency(expensesData.summary.totalExpenses)}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    {expensesData.summary.expensesCount} expense records
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Top Expense Category
                  </div>
                  <div className="text-2xl font-black text-white mt-1">
                    {expensesData.summary.topCategory || 'N/A'}
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Highest cost driver
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                  <div className="text-xs font-semibold text-slate-400 uppercase">
                    Operating Cost Impact
                  </div>
                  <div className="text-2xl font-black text-amber-400 mt-1">
                    100%
                  </div>
                  <div className="text-xs text-slate-400 mt-2">
                    Deducted from gross profit
                  </div>
                </div>
              </div>

              {/* Category Breakdown Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Expense Distribution by Category</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                      <tr>
                        <th className="py-2.5">Category</th>
                        <th className="py-2.5 text-right">Transactions</th>
                        <th className="py-2.5 text-right">Total Amount</th>
                        <th className="py-2.5 text-right">% of Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {expensesData.byCategory?.map((cat: any) => (
                        <tr key={cat.category} className="hover:bg-slate-800/40">
                          <td className="py-2.5 font-semibold text-white">{cat.category}</td>
                          <td className="py-2.5 text-right text-slate-300">{cat.count}</td>
                          <td className="py-2.5 text-right font-black text-rose-400">
                            {formatCurrency(cat.amount)}
                          </td>
                          <td className="py-2.5 text-right font-bold text-slate-300">
                            {cat.percentage}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
