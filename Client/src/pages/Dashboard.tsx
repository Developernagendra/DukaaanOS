import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Receipt,
  BookOpen,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Calendar,
  Wallet,
  ArrowRight,
  BarChart3,
  RefreshCw,
  Package,
  Plus,
  Users,
  Layers,
  Search,
  Eye,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  CreditCard,
  ShoppingCart,
  ArrowDownLeft,
  Truck,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Legend,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useNotifications } from '../context/NotificationContext.js';
import { apiRequest } from '../services/api.js';
import { Badge, Button, StatCardSkeleton } from '../components/ui/index.js';
import { formatCurrency, formatShortDate } from '../utils/format.js';
import { resolveMediaUrl } from '../utils/imageUtils.js';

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
    todaySales?: number;
    todayOrdersCount?: number;
    monthlySales?: number;
    completedSales: number;
    completedSalesCount: number;
    cancelledSalesCount: number;
    cancelledSalesAmount: number;
    receivedAmount: number;
    totalPurchases?: number;
    purchasesCount?: number;
    totalExpenses: number;
    estimatedCOGS: number;
    netSalesExTax: number;
    estimatedGrossProfit: number;
    estimatedGrossMarginPercent: number;
    estimatedOperatingResult: number;
    totalProductsCount?: number;
    totalCustomersCount?: number;
    activeCustomersCount?: number;
    totalInventoryValue?: number;
    pendingOrdersCount?: number;
    pendingPaymentsAmount?: number;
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
  salesTrend: Array<{ date: string; sales: number; expenses?: number; purchases?: number; bills: number }>;
  orderStatusBreakdown?: Array<{ status: string; count: number }>;
  topCustomers?: Array<{ id: string; name: string; phone: string | null; totalSpent: number; billsCount: number }>;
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

interface LowStockProduct {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
  lowStockThreshold: number;
  imageUrl?: string | null;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
}

interface TopProductMetric {
  id?: string;
  name: string;
  quantitySold?: number;
  revenue?: number;
}

const PAYMENT_COLORS: Record<string, string> = {
  CASH: '#059669',
  UPI: '#0F766E',
  CREDIT: '#D97706',
  CARD: '#0284C7',
  BANK_TRANSFER: '#0D9488',
  SPLIT: '#64748B',
};

export const Dashboard: React.FC = () => {
  const { activeShop, user, activeRole } = useAuth();
  const { language, t } = useLanguage();
  const { notifications, connected } = useNotifications();
  const lastSeenNotifRef = useRef<string | null>(null);
  const navigate = useNavigate();

  const [period, setPeriod] = useState<string>('today');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [isCustomOpen, setIsCustomOpen] = useState(false);

  const [data, setData] = useState<DashboardData | null>(null);
  const [lowStockItems, setLowStockItems] = useState<LowStockProduct[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductMetric[]>([]);
  const [totalCustomers, setTotalCustomers] = useState<number>(0);

  const [txSearch, setTxSearch] = useState('');
  const [txStatusFilter, setTxStatusFilter] = useState<'ALL' | 'PAID' | 'PARTIAL' | 'UNPAID' | 'CANCELLED'>('ALL');

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = async (manualRefresh = false, overridePeriod?: string) => {
    if (!activeShop) return;
    const effectivePeriod = overridePeriod || period;
    if (manualRefresh) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      let query = `?period=${effectivePeriod}`;
      if (effectivePeriod === 'custom' && customStart && customEnd) {
        query += `&startDate=${customStart}&endDate=${customEnd}`;
      }

      const [dashRes, lowStockRes, prodReportRes, custRes] = await Promise.all([
        apiRequest<DashboardData>(`/reports/dashboard${query}`),
        apiRequest<{ items?: LowStockProduct[] }>('/products?status=low_stock&limit=6').catch(() => ({ items: [] })),
        apiRequest<{ topProducts?: TopProductMetric[]; items?: TopProductMetric[] }>(`/reports/products${query}`).catch(() => ({})),
        apiRequest<{ pagination?: { total?: number }; customers?: any[] }>('/customers?limit=1').catch(() => ({})),
      ]);

      setData(dashRes);
      setLowStockItems(Array.isArray(lowStockRes?.items) ? lowStockRes.items : []);
      const bestSellers = Array.isArray((prodReportRes as any)?.topProducts)
        ? (prodReportRes as any).topProducts
        : Array.isArray((prodReportRes as any)?.items)
        ? (prodReportRes as any).items.slice(0, 5)
        : [];
      setTopProducts(bestSellers.slice(0, 5));
      setTotalCustomers(
        typeof (custRes as any)?.pagination?.total === 'number'
          ? (custRes as any).pagination.total
          : Array.isArray((custRes as any)?.customers)
          ? (custRes as any).customers.length
          : 0
      );
    } catch (err: any) {
      setError(err?.message || 'Unable to load shop dashboard metrics. Please check your connection and retry.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (activeRole === 'CASHIER') {
      navigate('/pos', { replace: true });
      return;
    }
    if (period !== 'custom') {
      fetchDashboardData(false, period);
    }
  }, [activeShop?.id, period, activeRole]);

  // Real-time auto-refresh when relevant shop events arrive over Socket.IO
  useEffect(() => {
    const latest = notifications[0];
    if (!latest || latest.id === lastSeenNotifRef.current) return;
    lastSeenNotifRef.current = latest.id;
    if (
      activeRole !== 'CASHIER' &&
      ['ORDER', 'PAYMENT', 'PRODUCT', 'STOCK', 'REVIEW', 'REFUND'].includes(latest.type)
    ) {
      fetchDashboardData(true, period);
    }
  }, [notifications, activeRole, period]);

  // Gentle polling fallback ONLY when Socket.IO is disconnected
  useEffect(() => {
    if (connected || activeRole === 'CASHIER' || period === 'custom' || !activeShop?.id) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchDashboardData(true, period);
    }, 60000);
    return () => window.clearInterval(timer);
  }, [connected, activeRole, period, activeShop?.id]);

  const filteredRecentSales = useMemo(() => {
    const list = data?.recentSales || [];
    const q = txSearch.trim().toLowerCase();
    return list.filter((s) => {
      const matchesStatus =
        txStatusFilter === 'ALL'
          ? true
          : txStatusFilter === 'CANCELLED'
          ? s.status === 'CANCELLED'
          : s.paymentStatus === txStatusFilter;
      const matchesQuery =
        !q ||
        s.invoiceNumber.toLowerCase().includes(q) ||
        (s.customerName || '').toLowerCase().includes(q) ||
        (s.paymentMethod || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [data?.recentSales, txSearch, txStatusFilter]);

  const averageOrderValue =
    data && data.summary.completedSalesCount > 0
      ? data.summary.completedSales / data.summary.completedSalesCount
      : 0;

  const todayDisplayDate = new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const shopkeeperFirstName = (user?.name || 'Shopkeeper').split(' ')[0];

  const handlePeriodClick = (id: string) => {
    if (id === 'custom') {
      setIsCustomOpen((v) => !v);
    } else {
      setIsCustomOpen(false);
      setPeriod(id);
    }
  };

  const applyCustomRange = () => {
    if (!customStart || !customEnd) return;
    setPeriod('custom');
    setIsCustomOpen(false);
    fetchDashboardData(false, 'custom');
  };

  return (
    <div className="space-y-6 pb-10">
      {/* 1. WELCOME HEADER */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#059669] to-[#0F766E] text-white p-5 sm:p-7 shadow-[0_14px_36px_-14px_rgba(6,78,59,0.45)]">
        <div className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#D1FAE5]/15 blur-2xl" />
        <div className="pointer-events-none absolute left-1/3 -bottom-16 w-48 h-48 rounded-full bg-teal-300/15 blur-2xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[#D1FAE5] text-[11px] font-bold">
              <Calendar className="w-3.5 h-3.5" />
              <span>{todayDisplayDate}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t('dashboard.welcome')}, {shopkeeperFirstName} 👋
            </h1>
            <p className="text-sm text-emerald-50/90">
              {t('dashboard.overviewSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/pos')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#064E3B] hover:bg-[#D1FAE5] text-xs sm:text-sm font-extrabold shadow-sm transition-colors"
            >
              <Receipt className="w-4 h-4" />
              <span>{t('dashboard.newBilling')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-bold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{language === 'hi' ? 'नया प्रोडक्ट जोड़ें' : 'Add Product'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. DATE RANGE SELECTOR BAR */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-medium">
          <Calendar className="w-4 h-4 text-[#059669]" />
          <span>{language === 'hi' ? 'अवधि:' : 'Period:'}</span>
          <span className="font-bold text-[#1E293B] dark:text-white">{data?.period?.label || 'Today'}</span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
              connected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            {connected ? 'LIVE' : 'SYNCING'}
          </span>
          {data?.period?.comparisonLabel && (
            <span className="hidden sm:inline text-[11px] text-slate-400">
              • vs {data.period.comparisonLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => fetchDashboardData(true)}
            disabled={isRefreshing}
            title="Refresh dashboard"
            aria-label="Refresh dashboard"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#059669] hover:border-emerald-300 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#059669]' : ''}`} />
          </button>

          {[
            { id: 'today', label: language === 'hi' ? 'आज' : 'Today' },
            { id: 'yesterday', label: language === 'hi' ? 'कल' : 'Yesterday' },
            { id: 'last7days', label: language === 'hi' ? '7 दिन' : 'Weekly' },
            { id: 'thisMonth', label: language === 'hi' ? 'इस महीने' : 'Monthly' },
            { id: 'thisYear', label: language === 'hi' ? 'इस वर्ष' : 'Yearly' },
            { id: 'custom', label: language === 'hi' ? 'कस्टम' : 'Custom' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handlePeriodClick(p.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                period === p.id
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'bg-[#F8FAFC] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-[#D1FAE5]/60 hover:text-[#064E3B]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {isCustomOpen && (
        <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-end gap-3 shadow-sm">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Start Date</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="saas-input text-xs py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">End Date</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="saas-input text-xs py-1.5"
            />
          </div>
          <Button variant="primary" size="sm" onClick={applyCustomRange}>
            Apply Range
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setIsCustomOpen(false)}>
            Cancel
          </Button>
        </div>
      )}

      {/* 3. ERROR STATE */}
      {error && !isLoading && (
        <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-rose-800 dark:text-rose-200">
                Could not load dashboard metrics
              </h3>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => fetchDashboardData(true)}>
            Retry
          </Button>
        </div>
      )}

      {/* 4. LOADING SKELETON */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      ) : data ? (
        <>
          {/* 5. FOUR BUSINESS SUMMARY KPI CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Today's Sales / Aaj Ki Bikri */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:border-emerald-300 transition-colors flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                    {language === 'hi' ? 'आज की बिक्री' : 'Aaj Ki Bikri (Sales)'}
                  </p>
                  <p className="text-2xl font-extrabold text-[#1E293B] dark:text-white font-mono mt-1.5">
                    {formatCurrency(data.summary.completedSales)}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-[#D1FAE5] dark:bg-emerald-950 text-[#059669] flex items-center justify-center shrink-0">
                  <IndianRupee className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                {data.comparison.salesGrowthPercent !== null ? (
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      data.comparison.salesGrowthPercent >= 0 ? 'text-[#059669]' : 'text-rose-600'
                    }`}
                  >
                    {data.comparison.salesGrowthPercent >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    {Math.abs(data.comparison.salesGrowthPercent).toFixed(1)}% vs prev
                  </span>
                ) : (
                  <span className="text-slate-400">
                    {data.summary.receivedAmount > 0
                      ? `Received: ${formatCurrency(data.summary.receivedAmount)}`
                      : 'No prior period data'}
                  </span>
                )}
                <Link to="/sales" className="font-bold text-[#059669] hover:underline">
                  View
                </Link>
              </div>
            </div>

            {/* Total Orders */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:border-teal-300 transition-colors flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                    {language === 'hi' ? 'कुल ऑर्डर / बिल' : 'Total Orders'}
                  </p>
                  <p className="text-2xl font-extrabold text-[#1E293B] dark:text-white font-mono mt-1.5">
                    {data.summary.completedSalesCount}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950 text-[#0F766E] flex items-center justify-center shrink-0">
                  <Receipt className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">
                  {data.summary.completedSalesCount} Done
                  {data.summary.cancelledSalesCount > 0 ? ` • ${data.summary.cancelledSalesCount} Cancelled` : ''}
                </span>
                <Link to="/shop/orders" className="font-bold text-[#0F766E] hover:underline">
                  Orders
                </Link>
              </div>
            </div>

            {/* Total Udhaar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:border-amber-300 transition-colors flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                    {language === 'hi' ? 'कुल उधार (बाकी)' : 'Kul Udhaar (Due)'}
                  </p>
                  <p className="text-2xl font-extrabold text-[#1E293B] dark:text-white font-mono mt-1.5">
                    {formatCurrency(data.summary.customerOutstandingCredit)}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">
                  {data.topDebtors.length} pending customer(s)
                </span>
                <Link to="/khata" className="font-bold text-amber-700 dark:text-amber-400 hover:underline">
                  View Khata
                </Link>
              </div>
            </div>

            {/* Low Stock Products */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:border-rose-300 transition-colors flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                    {language === 'hi' ? 'कम स्टॉक सामान' : 'Kam Stock (Alerts)'}
                  </p>
                  <p className="text-2xl font-extrabold text-[#1E293B] dark:text-white font-mono mt-1.5">
                    {data.summary.lowStockCount}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className={data.summary.outOfStockCount > 0 ? 'text-rose-600 font-semibold' : 'text-slate-500'}>
                  {data.summary.outOfStockCount > 0
                    ? `${data.summary.outOfStockCount} out of stock`
                    : 'All critical items stocked'}
                </span>
                <Link to="/inventory" className="font-bold text-rose-600 hover:underline">
                  Manage Stock
                </Link>
              </div>
            </div>
          </div>

          {/* 5B. REAL BUSINESS OPERATIONS SNAPSHOT (ALL MONGODB VALUES) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              {
                label: language === 'hi' ? 'मासिक बिक्री' : 'Monthly Sales',
                value: formatCurrency(data.summary.monthlySales ?? 0),
                sub: `${language === 'hi' ? 'आज' : 'Today'}: ${formatCurrency(data.summary.todaySales ?? 0)}`,
                to: '/sales',
              },
              {
                label: language === 'hi' ? 'कुल खरीदारी' : 'Total Purchases',
                value: formatCurrency(data.summary.totalPurchases ?? 0),
                sub: `${data.summary.purchasesCount ?? 0} bills`,
                to: '/purchases',
              },
              {
                label: language === 'hi' ? 'कुल खर्चे' : 'Total Expenses',
                value: formatCurrency(data.summary.totalExpenses ?? 0),
                sub: `${language === 'hi' ? 'शुद्ध लाभ' : 'Est. Profit'}: ${formatCurrency(data.summary.estimatedOperatingResult)}`,
                to: '/expenses',
              },
              {
                label: language === 'hi' ? 'लंबित ऑनलाइन ऑर्डर' : 'Pending Orders',
                value: String(data.summary.pendingOrdersCount ?? 0),
                sub: `${language === 'hi' ? 'लंबित भुगतान' : 'Due'}: ${formatCurrency(data.summary.pendingPaymentsAmount ?? 0)}`,
                to: '/shop/orders',
              },
              {
                label: language === 'hi' ? 'स्टॉक मूल्य' : 'Inventory Value',
                value: formatCurrency(data.summary.totalInventoryValue ?? 0),
                sub: `${data.summary.totalProductsCount ?? 0} products • ${data.summary.activeCustomersCount ?? 0}/${data.summary.totalCustomersCount ?? totalCustomers} active`,
                to: '/inventory',
              },
            ].map((tile) => (
              <Link
                key={tile.label}
                to={tile.to}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-[#059669] rounded-2xl p-3.5 transition-colors block"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block truncate">
                  {tile.label}
                </span>
                <span className="text-base font-extrabold font-mono text-[#1E293B] dark:text-white mt-1 block truncate">
                  {tile.value}
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5 block truncate">{tile.sub}</span>
              </Link>
            ))}
          </div>

          {/* 6. QUICK ACTIONS GRID (9 CORE WORKFLOWS) */}
          <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-9 gap-2.5">
            {[
              { label: language === 'hi' ? 'नया बिल' : 'New Sale', to: '/pos', icon: Receipt, color: 'bg-[#D1FAE5] text-[#064E3B]' },
              { label: language === 'hi' ? 'प्रोडक्ट' : 'Add Product', to: '/products', icon: Package, color: 'bg-teal-50 text-[#0F766E]' },
              { label: language === 'hi' ? 'ग्राहक' : 'Add Customer', to: '/customers', icon: Users, color: 'bg-sky-50 text-sky-700' },
              { label: language === 'hi' ? 'वसूली' : 'Receive Pay', to: '/khata', icon: ArrowDownLeft, color: 'bg-emerald-50 text-[#059669]' },
              { label: language === 'hi' ? 'खरीदारी' : 'Add Purchase', to: '/purchases', icon: ShoppingCart, color: 'bg-indigo-50 text-indigo-700' },
              { label: language === 'hi' ? 'खर्च' : 'Add Expense', to: '/expenses', icon: Wallet, color: 'bg-amber-50 text-amber-700' },
              { label: language === 'hi' ? 'स्टॉक' : 'Adjust Stock', to: '/inventory', icon: Layers, color: 'bg-rose-50 text-rose-700' },
              { label: language === 'hi' ? 'ऑर्डर' : 'View Orders', to: '/shop/orders', icon: Truck, color: 'bg-cyan-50 text-cyan-700' },
              { label: language === 'hi' ? 'रिपोर्ट्स' : 'Reports', to: '/reports', icon: BarChart3, color: 'bg-slate-100 text-[#1E293B]' },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.to}
                  to={action.to}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-[#059669] rounded-2xl p-2 sm:p-3 flex flex-col items-center justify-center text-center gap-1 sm:gap-1.5 shadow-2xs hover:shadow-sm transition-all group min-h-[76px]"
                >
                  <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${action.color} flex items-center justify-center group-hover:scale-105 transition-transform`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-bold text-[#1E293B] dark:text-slate-100 leading-tight">{action.label}</span>
                </Link>
              );
            })}
          </div>

          {/* 7. SALES ANALYTICS CHART & PAYMENT BREAKDOWN */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#1E293B] dark:text-white flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#059669]" />
                    <span>{language === 'hi' ? 'बिक्री विश्लेषण (Sales Analytics)' : 'Sales Analytics'}</span>
                  </h2>
                  <p className="text-xs text-slate-500">Revenue trend for {data.period.label}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="px-3 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-500">Avg Order: </span>
                    <span className="font-mono font-bold text-[#064E3B] dark:text-emerald-300">
                      {formatCurrency(averageOrderValue)}
                    </span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-[#D1FAE5]/60 dark:bg-emerald-950/60">
                    <span className="text-[#064E3B] dark:text-emerald-200 font-bold">
                      {data.summary.completedSalesCount} Bills
                    </span>
                  </div>
                </div>
              </div>

              {data.salesTrend.length === 0 || data.salesTrend.every((d) => d.sales === 0) ? (
                <div className="h-64 flex flex-col items-center justify-center text-center bg-[#F8FAFC] dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-6">
                  <BarChart3 className="w-9 h-9 text-slate-300 mb-2" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No sales recorded in this period</p>
                  <p className="text-xs text-slate-500 mt-1 mb-3">Create your first POS bill to see live sales charts.</p>
                  <Button variant="primary" size="sm" onClick={() => navigate('/pos')}>
                    Naya Bill Banayein
                  </Button>
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.salesTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="dukaanEmeraldGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#059669" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                      <Tooltip
                        formatter={(value: any) => [formatCurrency(Number(value || 0)), 'Sales']}
                        contentStyle={{ borderRadius: '12px', border: '1px solid #D1FAE5', fontSize: '12px' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="sales"
                        stroke="#059669"
                        strokeWidth={2.5}
                        fill="url(#dukaanEmeraldGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Payment Breakdown + Business Insights Summary */}
            <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#1E293B] dark:text-white flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#0F766E]" />
                  <span>Payment Methods</span>
                </h2>
              </div>

              {data.paymentMethods.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No payment records for this period yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.paymentMethods.map((pm) => (
                    <div key={pm.method} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1E293B] dark:text-slate-200">
                          {pm.method} <span className="text-slate-400 font-normal">({pm.count})</span>
                        </span>
                        <span className="font-mono font-bold text-[#1E293B] dark:text-white">
                          {formatCurrency(pm.amount)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.max(2, pm.percentage))}%`,
                            backgroundColor: PAYMENT_COLORS[pm.method] || '#059669',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Period Expenses</span>
                  <span className="font-mono font-bold text-rose-600">{formatCurrency(data.summary.totalExpenses)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Supplier Payables</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {formatCurrency(data.summary.supplierOutstandingPayables)}
                  </span>
                </div>
                {data.summary.estimatedCOGS > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Est. Gross Profit</span>
                    <span className="font-mono font-bold text-[#059669]">
                      {formatCurrency(data.summary.estimatedGrossProfit)} ({data.summary.estimatedGrossMarginPercent.toFixed(1)}%)
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 7B. REVENUE VS EXPENSES & PURCHASES + ORDER STATUS & TOP CUSTOMERS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-[#1E293B] dark:text-white">
                    {language === 'hi' ? 'आय बनाम खर्च और खरीद' : 'Revenue vs Expenses & Purchases'}
                  </h2>
                  <p className="text-[11px] text-slate-500">Period cash &amp; accrual comparison from MongoDB</p>
                </div>
                <Link to="/reports" className="text-xs font-bold text-[#059669] hover:underline">
                  P&amp;L Details
                </Link>
              </div>
              {data.salesTrend.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                  No sales, purchases, or expenses recorded in this period.
                </div>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.salesTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                      <Tooltip formatter={(value: any) => formatCurrency(Number(value || 0))} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="sales" name="Sales" fill="#059669" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="purchases" name="Purchases" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#E11D48" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    Online Order Status
                  </h3>
                  <Link to="/shop/orders" className="text-[11px] font-bold text-[#059669] hover:underline">
                    Manage
                  </Link>
                </div>
                {!data.orderStatusBreakdown?.length ? (
                  <p className="text-xs text-slate-400 py-2">No online marketplace orders yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {data.orderStatusBreakdown.map((o) => (
                      <div
                        key={o.status}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center gap-1.5"
                      >
                        <span className="font-semibold text-slate-600">{o.status}</span>
                        <span className="font-mono font-extrabold text-slate-900">{o.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    Top Customers
                  </h3>
                  <Link to="/customers" className="text-[11px] font-bold text-[#059669] hover:underline">
                    Directory
                  </Link>
                </div>
                {!data.topCustomers?.length ? (
                  <p className="text-xs text-slate-400 py-2">Link customers on POS bills to see rankings.</p>
                ) : (
                  <div className="space-y-1.5 text-xs">
                    {data.topCustomers.slice(0, 4).map((tc, i) => (
                      <div key={tc.id} className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-slate-700">
                          {i + 1}. {tc.name} <span className="text-slate-400 font-normal">({tc.billsCount})</span>
                        </span>
                        <span className="font-mono font-bold text-[#059669] shrink-0">
                          {formatCurrency(tc.totalSpent)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 8. HAAL KI BIKRI (RECENT TRANSACTIONS) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#1E293B] dark:text-white">
                  {language === 'hi' ? 'हाल की बिक्री (Recent Transactions)' : 'Haal Ki Bikri (Recent Transactions)'}
                </h2>
                <p className="text-xs text-slate-500">Latest real invoices from your shop counter</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="Search invoice / customer..."
                    className="bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#059669]"
                  />
                </div>
                <select
                  value={txStatusFilter}
                  onChange={(e) => setTxStatusFilter(e.target.value as any)}
                  className="bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#059669]"
                >
                  <option value="ALL">All Status</option>
                  <option value="PAID">Paid</option>
                  <option value="PARTIAL">Partial</option>
                  <option value="UNPAID">Unpaid</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <Link to="/sales" className="text-xs font-bold text-[#059669] hover:underline whitespace-nowrap">
                  View all
                </Link>
              </div>
            </div>

            {filteredRecentSales.length === 0 ? (
              <div className="py-10 text-center bg-[#F8FAFC] dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No matching transactions</p>
                <p className="text-xs text-slate-500 mt-0.5">Bills generated at POS will appear here automatically.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] dark:bg-slate-800 text-slate-500 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-2.5 px-3 rounded-l-xl">Invoice</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Payment</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 px-3 text-right rounded-r-xl">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRecentSales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50">
                        <td className="py-3 px-3 font-mono font-bold text-[#1E293B] dark:text-white">
                          {sale.invoiceNumber}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-200">
                          {sale.customerName || 'Walk-in Customer'}
                        </td>
                        <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                          {formatShortDate(sale.createdAt)}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-600 dark:text-slate-300">
                          {sale.paymentMethod}
                        </td>
                        <td className="py-3 px-3">
                          <Badge
                            variant={
                              sale.status === 'CANCELLED'
                                ? 'danger'
                                : sale.paymentStatus === 'PAID'
                                ? 'success'
                                : 'warning'
                            }
                            size="sm"
                          >
                            {sale.status === 'CANCELLED' ? 'CANCELLED' : sale.paymentStatus}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-[#1E293B] dark:text-white">
                          {formatCurrency(sale.totalAmount)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <Link
                            to={`/pos/receipt/${sale.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D1FAE5]/70 hover:bg-[#D1FAE5] text-[#064E3B] font-bold"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 9. LOW STOCK ALERTS, KHATA OVERVIEW & BUSINESS INSIGHTS */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Low Stock Alerts */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#1E293B] dark:text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>{language === 'hi' ? 'कम स्टॉक अलर्ट' : 'Low Stock Alerts'}</span>
                </h2>
                <Link to="/inventory" className="text-xs font-bold text-[#059669] hover:underline">
                  Restock All
                </Link>
              </div>

              {lowStockItems.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  <CheckCircle2 className="w-8 h-8 text-[#059669] mx-auto mb-1.5" />
                  All products are above their minimum stock levels.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {lowStockItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                          {item.imageUrl ? (
                            <img
                              src={resolveMediaUrl(item.imageUrl, { width: 96 }) || ''}
                              alt={item.name}
                              loading="lazy"
                              className="w-full h-full object-contain p-0.5"
                            />
                          ) : (
                            <Package className="w-4 h-4 text-slate-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E293B] dark:text-white truncate">{item.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {item.currentStock} {item.unit} left • Min {item.lowStockThreshold}
                          </p>
                        </div>
                      </div>
                      <Link
                        to="/inventory"
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold shrink-0"
                      >
                        Restock
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Customer & Khata Overview */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#1E293B] dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-600" />
                  <span>Customer &amp; Khata</span>
                </h2>
                <Link to="/customers" className="text-xs font-bold text-[#059669] hover:underline">
                  View All ({totalCustomers})
                </Link>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900 flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-900 dark:text-amber-200">
                  {language === 'hi' ? 'बाकी पैसा (Outstanding)' : 'Baaki Paisa'}
                </span>
                <span className="font-mono font-extrabold text-amber-900 dark:text-amber-200">
                  {formatCurrency(data.summary.customerOutstandingCredit)}
                </span>
              </div>

              {data.topDebtors.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No pending customer Udhaar balances right now.
                </div>
              ) : (
                <div className="space-y-2">
                  {data.topDebtors.slice(0, 5).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#1E293B] dark:text-white truncate">{d.name}</p>
                        <p className="text-[11px] text-slate-500">{d.phone || 'No mobile'}</p>
                      </div>
                      <span className="font-mono font-bold text-amber-700 dark:text-amber-400 shrink-0">
                        {formatCurrency(d.balance)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Business Insights & Top Sellers */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#1E293B] dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#059669]" />
                  <span>Business Insights</span>
                </h2>
                <Link to="/reports" className="text-xs font-bold text-[#059669] hover:underline flex items-center gap-1">
                  Reports <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#D1FAE5]/50 dark:bg-emerald-950/40">
                  <span className="text-[11px] text-[#064E3B] dark:text-emerald-200 block">Operating Result</span>
                  <span className="font-mono font-extrabold text-sm text-[#064E3B] dark:text-emerald-300">
                    {formatCurrency(data.summary.estimatedOperatingResult)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                  <span className="text-[11px] text-slate-500 block">Expenses</span>
                  <span className="font-mono font-extrabold text-sm text-[#1E293B] dark:text-white">
                    {formatCurrency(data.summary.totalExpenses)}
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Best-Selling Products
                </p>
                {topProducts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Sell products through POS to see best-seller rankings.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {topProducts.map((tp, idx) => (
                      <div key={tp.id || tp.name + idx} className="flex items-center justify-between text-xs gap-2">
                        <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                          {idx + 1}. {tp.name}
                        </span>
                        <span className="font-mono font-bold text-[#059669] shrink-0">
                          {typeof tp.revenue === 'number'
                            ? formatCurrency(tp.revenue)
                            : `${tp.quantitySold || 0} sold`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

export default Dashboard;
