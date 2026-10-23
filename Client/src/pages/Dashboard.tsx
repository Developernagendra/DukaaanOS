import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Receipt,
  BookOpen,
  AlertTriangle,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Calendar,
  Wallet,
  Truck,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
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
import { apiRequest } from '../services/api.js';

interface DashboardData {
  period: {
    type: string;
    label: string;
    startDate: string;
    endDate: string;
    comparisonLabel: string;
    daysInPeriod: number;
  };
  summary: {
    completedSales: number;
    completedSalesCount: number;
    cancelledSalesCount: number;
    cancelledSalesAmount: number;
    receivedAmount: number;
    totalExpenses: number;
    estimatedCOGS: number;
    netSalesExTax: number;
    estimatedGrossProfit: number;
    estimatedGrossMarginPercent: number;
    estimatedOperatingResult: number;
    customerOutstandingCredit: number;
    supplierOutstandingPayables: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  comparison: {
    salesAmount: number;
    billsCount: number;
    grossProfit: number;
    expenses: number;
    salesGrowthPercent: number | null;
    billsGrowthPercent: number | null;
  };
  salesTrend: Array<{ date: string; sales: number; bills: number }>;
  paymentMethods: Array<{ method: string; amount: number; count: number; percentage: number }>;
  recentSales: Array<{
    id: string;
    invoiceNumber: string;
    customerName: string;
    customerPhone: string | null;
    totalAmount: number;
    paymentMethod: string;
    paymentStatus: string;
    status: string;
    createdAt: string;
  }>;
  recentPurchases: Array<{
    id: string;
    invoiceNumber: string;
    supplierInvoiceNumber: string | null;
    supplierName: string;
    totalAmount: number;
    paidAmount: number;
    dueAmount: number;
    paymentStatus: string;
    status: string;
    purchaseDate: string;
  }>;
  recentExpenses: Array<{
    id: string;
    title: string;
    category: string;
    amount: number;
    paymentMethod: string;
    expenseDate: string;
  }>;
  topDebtors: Array<{ id: string; name: string; phone: string | null; balance: number }>;
  topCreditors: Array<{ id: string; name: string; phone: string | null; balance: number }>;
}

const PAYMENT_COLORS: Record<string, string> = {
  CASH: '#10b981', // emerald-500
  UPI: '#3b82f6', // blue-500
  CREDIT: '#f59e0b', // amber-500
  CARD: '#8b5cf6', // purple-500
  BANK_TRANSFER: '#06b6d4', // cyan-500
  SPLIT: '#ec4899', // pink-500
};

export const Dashboard: React.FC = () => {
  const { activeShop, user, activeRole } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const [period, setPeriod] = useState<string>('today');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [isCustomOpen, setIsCustomOpen] = useState(false);

  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    if (!activeShop) return;
    setIsLoading(true);
    setError(null);
    try {
      let query = `?period=${period}`;
      if (period === 'custom' && customStart && customEnd) {
        query += `&startDate=${customStart}&endDate=${customEnd}`;
      }
      const res = await apiRequest<DashboardData>(`/reports/dashboard${query}`);
      setData(res);
    } catch (err: any) {
      console.error('Failed to load dashboard data', err);
      setError(err.message || 'Failed to load dashboard metrics');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [activeShop, period]);

  const handlePeriodChange = (newPeriod: string) => {
    if (newPeriod === 'custom') {
      setIsCustomOpen(true);
    } else {
      setIsCustomOpen(false);
      setPeriod(newPeriod);
    }
  };

  const applyCustomRange = () => {
    if (customStart && customEnd) {
      setPeriod('custom');
      setIsCustomOpen(false);
      fetchDashboardData();
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Welcome & Top Shop Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900/95 to-blue-950/40 border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-xl">
        <div className="absolute top-0 right-0 w-96 h-full bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {activeShop?.name || 'My Dukaan'}
              </h1>
              <span className="px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-400 text-xs font-bold border border-blue-500/30 flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                <span>Verified Dukaan</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              {activeShop?.address || 'Active Local Kirana'} • {user?.name} ({activeRole})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => navigate('/pos')}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl flex items-center space-x-1.5 shadow-lg shadow-emerald-900/30 transition-all hover:scale-[1.02] active:scale-95"
            >
              <Receipt className="w-4 h-4" />
              <span>{language === 'hi' ? 'नया बिल बनाएं (POS)' : 'New POS Bill'}</span>
            </button>
            <button
              onClick={() => navigate('/purchases')}
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-3.5 py-2.5 rounded-xl flex items-center space-x-1.5 shadow-md shadow-blue-900/30 transition-all hover:scale-[1.02]"
            >
              <Truck className="w-4 h-4" />
              <span>{language === 'hi' ? 'खरीदारी (Stock In)' : 'New Purchase'}</span>
            </button>
            <button
              onClick={() => navigate('/reports')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 flex items-center space-x-1.5 transition-colors"
            >
              <BarChart3 className="w-4 h-4 text-blue-400" />
              <span>{language === 'hi' ? 'विस्तृत रिपोर्ट' : 'Detailed Reports'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Date Range Selector Bar */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex flex-col md:flex-row items-center justify-between gap-3 shadow-md backdrop-blur">
        <div className="flex items-center space-x-2 text-xs text-slate-400 font-medium w-full md:w-auto">
          <Calendar className="w-4 h-4 text-blue-400" />
          <span>{language === 'hi' ? 'समय अवधि चुनें:' : 'Period:'}</span>
          <span className="font-semibold text-slate-200">
            {data?.period?.label || 'Today'}
          </span>
          {data?.period?.comparisonLabel && (
            <span className="text-[11px] text-slate-400 border-l border-slate-700 pl-2">
              (vs {data.period.comparisonLabel})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto justify-start md:justify-end">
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

      {/* Custom Date Range Modal Drawer */}
      {isCustomOpen && (
        <div className="bg-slate-800/90 border border-blue-500/30 rounded-xl p-4 flex flex-wrap items-center gap-4 animate-in fade-in duration-200">
          <div className="flex items-center space-x-2">
            <label className="text-xs text-slate-300">From:</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex items-center space-x-2">
            <label className="text-xs text-slate-300">To:</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            onClick={applyCustomRange}
            disabled={!customStart || !customEnd}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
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

      {isLoading ? (
        <div className="py-24 flex flex-col items-center justify-center space-y-3">
          <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-xs text-slate-400 font-medium">
            {language === 'hi' ? 'खाते व रिपोर्ट गणना हो रही है...' : 'Calculating reports & ledger reconciliation...'}
          </p>
        </div>
      ) : error ? (
        <div className="p-6 bg-rose-950/30 border border-rose-800/40 rounded-xl text-center space-y-2">
          <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
          <p className="text-sm font-semibold text-rose-300">{error}</p>
          <button
            onClick={fetchDashboardData}
            className="text-xs bg-rose-900/60 hover:bg-rose-900 text-rose-200 px-3 py-1.5 rounded-lg transition-colors"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Main Financial KPI Grid (8 Cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Completed Sales */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition-colors relative overflow-hidden group">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">
                  {t('completedSalesLabel')}
                </span>
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                  <IndianRupee className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-white tracking-tight">
                {formatCurrency(data?.summary.completedSales || 0)}
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60 text-xs">
                <span className="text-slate-400">
                  {data?.summary.completedSalesCount || 0} {t('completedBillsLabel')}
                </span>
                {data?.comparison?.salesGrowthPercent !== null && (
                  <span
                    className={`flex items-center font-bold space-x-0.5 ${
                      (data?.comparison?.salesGrowthPercent || 0) >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {(data?.comparison?.salesGrowthPercent || 0) >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {Math.abs(data?.comparison?.salesGrowthPercent || 0)}%
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* 2. Amount Collected / Received */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition-colors">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">
                  {t('amountReceivedLabel')}
                </span>
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-400 tracking-tight">
                {formatCurrency(data?.summary.receivedAmount || 0)}
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60 text-xs text-slate-400">
                <span>Cash & UPI Collections</span>
                <span className="text-emerald-400 font-semibold">Real Inflow</span>
              </div>
            </div>

            {/* 3. Estimated Gross Profit */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition-colors">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">
                  {t('estimatedGrossProfitLabel')}
                </span>
                <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
                  <Sparkles className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-indigo-300 tracking-tight">
                {formatCurrency(data?.summary.estimatedGrossProfit || 0)}
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60 text-xs">
                <span className="text-slate-400">Margin:</span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-bold text-[11px]">
                  {data?.summary.estimatedGrossMarginPercent || 0}%
                </span>
              </div>
            </div>

            {/* 4. Estimated Operating Result (Net) */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition-colors">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">
                  {t('operatingResultLabel')}
                </span>
                <div className="p-2 rounded-xl bg-teal-500/10 text-teal-400">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div
                className={`text-2xl font-black tracking-tight ${
                  (data?.summary.estimatedOperatingResult || 0) >= 0
                    ? 'text-teal-400'
                    : 'text-rose-400'
                }`}
              >
                {formatCurrency(data?.summary.estimatedOperatingResult || 0)}
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60 text-xs text-slate-400">
                <span>Expenses: {formatCurrency(data?.summary.totalExpenses || 0)}</span>
                <span className="text-[11px] text-slate-400">Gross - Expenses</span>
              </div>
            </div>

            {/* 5. Customer Udhaar Outstanding */}
            <div
              onClick={() => navigate('/khata')}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-amber-600/40 cursor-pointer transition-all group"
            >
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider group-hover:text-amber-400 transition-colors">
                  {t('customerCreditLabel')}
                </span>
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 group-hover:scale-110 transition-transform">
                  <BookOpen className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-amber-400 tracking-tight">
                {formatCurrency(data?.summary.customerOutstandingCredit || 0)}
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60 text-xs text-slate-400">
                <span>Udhaar Khata</span>
                <span className="flex items-center text-amber-400 group-hover:translate-x-0.5 transition-transform">
                  <span>View</span>
                  <ArrowRight className="w-3 h-3 ml-0.5" />
                </span>
              </div>
            </div>

            {/* 6. Supplier Payables */}
            <div
              onClick={() => navigate('/suppliers')}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-blue-600/40 cursor-pointer transition-all group"
            >
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider group-hover:text-blue-400 transition-colors">
                  {t('supplierPayablesLabel')}
                </span>
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 group-hover:scale-110 transition-transform">
                  <Truck className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-blue-400 tracking-tight">
                {formatCurrency(data?.summary.supplierOutstandingPayables || 0)}
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60 text-xs text-slate-400">
                <span>Wholesale Dues</span>
                <span className="flex items-center text-blue-400 group-hover:translate-x-0.5 transition-transform">
                  <span>Pay</span>
                  <ArrowRight className="w-3 h-3 ml-0.5" />
                </span>
              </div>
            </div>

            {/* 7. Business Expenses */}
            <div
              onClick={() => navigate('/expenses')}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 cursor-pointer transition-all group"
            >
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider group-hover:text-slate-200 transition-colors">
                  {t('totalExpensesLabel')}
                </span>
                <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 group-hover:scale-110 transition-transform">
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-white tracking-tight">
                {formatCurrency(data?.summary.totalExpenses || 0)}
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60 text-xs text-slate-400">
                <span>Recorded Expenses</span>
                <span className="text-slate-400 group-hover:text-white">View</span>
              </div>
            </div>

            {/* 8. Stock Alerts */}
            <div
              onClick={() => navigate('/inventory')}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-amber-500/40 cursor-pointer transition-all group"
            >
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider group-hover:text-amber-400 transition-colors">
                  {t('lowStockAlertLabel')}
                </span>
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 group-hover:scale-110 transition-transform">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-black text-amber-400 tracking-tight">
                  {data?.summary.lowStockCount || 0}
                </span>
                <span className="text-xs text-slate-400">low</span>
                <span className="text-slate-600">/</span>
                <span className="text-2xl font-black text-rose-400 tracking-tight">
                  {data?.summary.outOfStockCount || 0}
                </span>
                <span className="text-xs text-slate-400">empty</span>
              </div>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60 text-xs text-slate-400">
                <span>Inventory Alert</span>
                <span className="text-amber-400 font-semibold group-hover:translate-x-0.5 transition-transform flex items-center">
                  Restock <ArrowRight className="w-3 h-3 ml-0.5" />
                </span>
              </div>
            </div>
          </div>

          {/* Visual Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Sales & Revenue Trend Chart (2 Columns) */}
            <div className="lg:col-span-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <BarChart3 className="w-4 h-4 text-blue-400" />
                    <span>{t('salesTrendTitle')}</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {language === 'hi' ? 'दैनिक बिक्री व बिलों की संख्या' : 'Daily completed sales revenue & bills'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400">Period Total:</span>
                  <span className="text-sm font-bold text-emerald-400 ml-1.5">
                    {formatCurrency(data?.summary.completedSales || 0)}
                  </span>
                </div>
              </div>

              {data?.salesTrend && data.salesTrend.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.salesTrend}>
                      <defs>
                        <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis
                        dataKey="date"
                        stroke="#64748b"
                        fontSize={11}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="#64748b"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `₹${v}`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '0.75rem',
                          color: '#fff',
                          fontSize: '12px',
                        }}
                        formatter={(val: any) => [`₹${val}`, 'Sales']}
                      />
                      <Area
                        type="monotone"
                        dataKey="sales"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#salesGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-800 rounded-xl">
                  <Receipt className="w-8 h-8 text-slate-600 mb-2" />
                  <p className="text-xs text-slate-400">
                    {language === 'hi' ? 'इस अवधि में कोई बिक्री रिकॉर्ड नहीं है।' : 'No sales recorded in this period.'}
                  </p>
                </div>
              )}
            </div>

            {/* Payment Methods Distribution (1 Column) */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <Wallet className="w-4 h-4 text-emerald-400" />
                  <span>{t('paymentBreakdownTitle')}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {language === 'hi' ? 'कैश, UPI व उधारी का अनुपात' : 'Cash, UPI, and credit split'}
                </p>
              </div>

              {data?.paymentMethods && data.paymentMethods.length > 0 ? (
                <div className="space-y-3.5 my-auto">
                  {data.paymentMethods.map((m) => (
                    <div key={m.method} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-200">
                          {m.method}
                        </span>
                        <div className="space-x-1.5">
                          <span className="text-slate-400">({m.count} bills)</span>
                          <span className="font-bold text-white">
                            {formatCurrency(m.amount)}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(100, m.percentage)}%`,
                            backgroundColor: PAYMENT_COLORS[m.method] || '#3b82f6',
                          }}
                        />
                      </div>
                      <div className="text-right text-[10px] text-slate-400">
                        {m.percentage}% of sales
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-48 flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-800 rounded-xl my-auto">
                  <CreditCard className="w-8 h-8 text-slate-600 mb-2" />
                  <p className="text-xs text-slate-400">
                    {language === 'hi' ? 'कोई भुगतान डेटा नहीं मिला।' : 'No payment data for this period.'}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 text-center">
                {t('costPolicyNotice')}
              </div>
            </div>
          </div>

          {/* Activity Tables & Dues Reconciliations (2 Columns) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Recent Completed Sales & Purchases */}
            <div className="space-y-6">
              {/* Recent Sales */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <Receipt className="w-4 h-4 text-blue-400" />
                    <span>{t('recentSalesTitle')}</span>
                  </h3>
                  <button
                    onClick={() => navigate('/sales')}
                    className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3 h-3 ml-0.5" />
                  </button>
                </div>

                {data?.recentSales && data.recentSales.length > 0 ? (
                  <div className="divide-y divide-slate-800/80">
                    {data.recentSales.map((s) => (
                      <div
                        key={s.id}
                        className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-800/30 px-1 rounded-lg transition-colors"
                      >
                        <div>
                          <div className="font-semibold text-slate-200">
                            {s.invoiceNumber}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
                            <span>{s.customerName}</span>
                            <span>•</span>
                            <span>{formatTime(s.createdAt)}</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="font-bold text-white">
                            {formatCurrency(s.totalAmount)}
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              s.paymentMethod === 'CREDIT'
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-emerald-500/20 text-emerald-400'
                            }`}
                          >
                            {s.paymentMethod}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-6">
                    {language === 'hi' ? 'कोई हालिया बिल उपलब्ध नहीं है।' : 'No recent bills available.'}
                  </p>
                )}
              </div>

              {/* Recent Purchases */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <Truck className="w-4 h-4 text-blue-400" />
                    <span>{t('recentPurchasesTitle')}</span>
                  </h3>
                  <button
                    onClick={() => navigate('/purchases')}
                    className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3 h-3 ml-0.5" />
                  </button>
                </div>

                {data?.recentPurchases && data.recentPurchases.length > 0 ? (
                  <div className="divide-y divide-slate-800/80">
                    {data.recentPurchases.map((p) => (
                      <div
                        key={p.id}
                        className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-800/30 px-1 rounded-lg transition-colors"
                      >
                        <div>
                          <div className="font-semibold text-slate-200">
                            {p.supplierInvoiceNumber || p.invoiceNumber}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
                            <span>{p.supplierName}</span>
                            <span>•</span>
                            <span>{formatDate(p.purchaseDate)}</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="font-bold text-white">
                            {formatCurrency(p.totalAmount)}
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              p.paymentStatus === 'PAID'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-amber-500/20 text-amber-400'
                            }`}
                          >
                            {p.paymentStatus}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-6">
                    {language === 'hi' ? 'कोई हालिया खरीद रिकॉर्ड नहीं है।' : 'No recent purchases recorded.'}
                  </p>
                )}
              </div>
            </div>

            {/* Right: Balances & Expenses (Udhaar Khata & Payables) */}
            <div className="space-y-6">
              {/* Top Customer Udhaar (Debtors) */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <BookOpen className="w-4 h-4 text-amber-400" />
                    <span>{t('topDebtorsTitle')}</span>
                  </h3>
                  <button
                    onClick={() => navigate('/khata')}
                    className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center"
                  >
                    <span>Khata Book</span>
                    <ArrowRight className="w-3 h-3 ml-0.5" />
                  </button>
                </div>

                {data?.topDebtors && data.topDebtors.length > 0 ? (
                  <div className="divide-y divide-slate-800/80">
                    {data.topDebtors.map((c) => (
                      <div
                        key={c.id}
                        className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-800/30 px-1 rounded-lg transition-colors"
                      >
                        <div>
                          <div className="font-semibold text-slate-200">
                            {c.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {c.phone || 'No phone'}
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-bold text-amber-400">
                            {formatCurrency(c.balance)}
                          </span>
                          <div className="text-[10px] text-slate-400">Udhaar Due</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-6">
                    {language === 'hi' ? 'किसी ग्राहक पर कोई उधारी बकाया नहीं है।' : 'Zero customer Udhaar balance.'}
                  </p>
                )}
              </div>

              {/* Top Supplier Payables (Creditors) */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <Truck className="w-4 h-4 text-blue-400" />
                    <span>{t('topCreditorsTitle')}</span>
                  </h3>
                  <button
                    onClick={() => navigate('/suppliers')}
                    className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center"
                  >
                    <span>Suppliers list</span>
                    <ArrowRight className="w-3 h-3 ml-0.5" />
                  </button>
                </div>

                {data?.topCreditors && data.topCreditors.length > 0 ? (
                  <div className="divide-y divide-slate-800/80">
                    {data.topCreditors.map((s) => (
                      <div
                        key={s.id}
                        className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-800/30 px-1 rounded-lg transition-colors"
                      >
                        <div>
                          <div className="font-semibold text-slate-200">
                            {s.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {s.phone || 'No contact'}
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-bold text-blue-400">
                            {formatCurrency(s.balance)}
                          </span>
                          <div className="text-[10px] text-slate-400">Payable Due</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-6">
                    {language === 'hi' ? 'सप्लायरों की कोई बकाया देनदारी नहीं है।' : 'Zero supplier payables.'}
                  </p>
                )}
              </div>

              {/* Recent Business Expenses */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <Wallet className="w-4 h-4 text-rose-400" />
                    <span>{t('recentExpensesTitle')}</span>
                  </h3>
                  <button
                    onClick={() => navigate('/expenses')}
                    className="text-xs text-rose-400 hover:text-rose-300 font-semibold flex items-center"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3 h-3 ml-0.5" />
                  </button>
                </div>

                {data?.recentExpenses && data.recentExpenses.length > 0 ? (
                  <div className="divide-y divide-slate-800/80">
                    {data.recentExpenses.map((e) => (
                      <div
                        key={e.id}
                        className="py-2 flex items-center justify-between text-xs hover:bg-slate-800/30 px-1 rounded-lg transition-colors"
                      >
                        <div>
                          <div className="font-semibold text-slate-200">
                            {e.title}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
                            <span className="px-1.5 py-0.2 rounded bg-slate-800 text-[10px] text-slate-300">
                              {e.category}
                            </span>
                            <span>•</span>
                            <span>{formatDate(e.expenseDate)}</span>
                          </div>
                        </div>

                        <div className="font-bold text-white">
                          {formatCurrency(e.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-6">
                    {language === 'hi' ? 'कोई हालिया खर्च दर्ज नहीं है।' : 'No recent expenses recorded.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
