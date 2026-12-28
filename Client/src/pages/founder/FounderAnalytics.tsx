import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  Users,
  CreditCard,
  RefreshCw,
  AlertTriangle,
  Activity,
  Download,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';
import {
  founderApiRequest,
  GrowthAnalytics,
} from '../../services/founderApi.js';
import { MetricCard } from '../../components/founder/MetricCard.js';
import { formatCurrency } from '../../utils/format.js';
import { useLanguage } from '../../context/LanguageContext.js';

export const FounderAnalytics: React.FC = () => {
  const { t } = useLanguage();
  const [data, setData] = useState<GrowthAnalytics | null>(null);
  const [timeframe, setTimeframe] = useState<string>('30d');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await founderApiRequest<GrowthAnalytics>(`/analytics?timeframe=${timeframe}`);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch analytics');
    } finally {
      setIsLoading(false);
    }
  }, [timeframe]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const registrationChartData = data?.monthlyRegistrations?.map((r) => ({
    period: r._id,
    registrations: r.count,
  })) || [];

  const revenueChartData = data?.revenueTrends?.map((r) => ({
    period: r._id,
    revenue: r.gross,
    invoices: r.count,
  })) || [];

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      ['Section', 'Period', 'Metric', 'Value'],
      ['Summary', timeframe, 'Active Tenants', String(data.activeShopsCount || 0)],
      ['Summary', timeframe, 'Paying Tenants', String(data.payingShopsCount || 0)],
      ['Summary', timeframe, 'Conversion Rate %', String(data.conversionRatePercent || 0)],
      ['Summary', timeframe, 'Churn Rate %', String(data.churnRatePercent || 0)],
      ...registrationChartData.map((r) => ['Registrations', r.period, 'Shops', String(r.registrations)]),
      ...revenueChartData.map((r) => ['Revenue', r.period, 'Gross INR', String(r.revenue)]),
    ];
    const csv = rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dukaanos-platform-analytics-${timeframe}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('admin.analyticsTitle')}</h1>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              Aggregated Telemetry
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real data-driven tenant onboarding velocity, subscription conversion metrics, and cash flow trends.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex p-1 bg-white border border-slate-200 rounded-lg shadow-xs text-xs">
            {['30d', '90d', '1y'].map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-3 py-1.5 rounded-md uppercase text-[10px] font-bold transition-colors cursor-pointer ${
                  timeframe === tf
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <button
            onClick={handleExportCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs cursor-pointer disabled:opacity-50"
            title="Export Analytics CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            onClick={fetchAnalytics}
            disabled={isLoading}
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs cursor-pointer transition-colors"
            title="Refresh Analytics"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Cohort KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <MetricCard
          title="Active Tenants"
          value={data?.activeShopsCount || 0}
          subtitle="Store accounts active"
          icon={Users}
          iconColor="text-indigo-600"
          iconBg="bg-indigo-50"
          isLoading={isLoading && !data}
        />
        <MetricCard
          title="Paying Tenants"
          value={data?.payingShopsCount || 0}
          subtitle="Paid subscription accounts"
          icon={CreditCard}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-50"
          isLoading={isLoading && !data}
        />
        <MetricCard
          title="Conversion Rate"
          value={`${data?.conversionRatePercent || 0}%`}
          subtitle="Paid vs total tenants"
          icon={TrendingUp}
          iconColor="text-blue-600"
          iconBg="bg-blue-50"
          isLoading={isLoading && !data}
        />
        <MetricCard
          title="Subscription Churn"
          value={`${data?.churnRatePercent || 0}%`}
          subtitle="Cancelled / Expired ratio"
          icon={Activity}
          iconColor="text-rose-600"
          iconBg="bg-rose-50"
          isLoading={isLoading && !data}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Registration Velocity */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-bold text-slate-900">Onboarding Growth Velocity</h2>
            <span className="text-[11px] text-slate-400 font-medium">New registrations</span>
          </div>
          <p className="text-xs text-slate-400 mb-6">Retail shop onboarding velocity per period</p>

          <div className="h-64 w-full">
            {registrationChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={registrationChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="period" stroke="#94A3B8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                      color: '#0F172A',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="registrations" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No registration history in selected timeframe.
              </div>
            )}
          </div>
        </div>

        {/* Subscription Revenue Trends */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-bold text-slate-900">Subscription Revenue Trend</h2>
            <span className="text-[11px] text-slate-400 font-medium">Cash Collections</span>
          </div>
          <p className="text-xs text-slate-400 mb-6">Gross collections realized from verified invoices</p>

          <div className="h-64 w-full">
            {revenueChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenueChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="period" stroke="#94A3B8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    formatter={(val: any) => [formatCurrency(Number(val)), 'Gross Collections']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                      color: '#0F172A',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#10B981', strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Zero revenue recorded in this timeframe. Record an invoice to populate trends.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
export default FounderAnalytics;
