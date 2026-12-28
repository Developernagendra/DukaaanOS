import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Store,
  CheckCircle2,
  Clock,
  AlertTriangle,
  IndianRupee,
  ShieldAlert,
  ArrowUpRight,
  TrendingUp,
  RefreshCw,
  AlertOctagon,
  LifeBuoy,
  CreditCard,
  Building2,
  Activity,
  Calendar,
  Layers,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import {
  getDashboardOverview,
  DashboardOverview,
  KPICard,
} from '../../services/founderApi.js';
import { useFounderAuth } from '../../context/FounderAuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { useNotifications } from '../../context/NotificationContext.js';
import { MetricCard } from '../../components/founder/MetricCard.js';
import { StatusBadge } from '../../components/founder/StatusBadge.js';

const PIE_COLORS = ['#059669', '#0F766E', '#064E3B', '#10B981', '#D97706', '#64748B'];

export const FounderDashboard: React.FC = () => {
  const { founderUser } = useFounderAuth();
  const { t } = useLanguage();
  const { notifications, connected } = useNotifications();
  const lastSeenNotifRef = useRef<string | null>(null);
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await getDashboardOverview();
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load platform dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  // Auto-refresh platform overview on real-time notifications
  useEffect(() => {
    const latest = notifications[0];
    if (!latest || latest.id === lastSeenNotifRef.current) return;
    lastSeenNotifRef.current = latest.id;
    fetchOverview();
  }, [notifications]);

  // Fallback polling only if Socket.IO disconnects
  useEffect(() => {
    if (connected) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchOverview();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [connected]);

  const kpis: KPICard[] = data?.kpiCards || [];
  const getCard = (id: string) => kpis.find((c) => c.id === id);

  const totalOwnersCard = getCard('total_shop_owners');
  const totalShopsCard = getCard('total_shops');
  const activeShopsCard = getCard('active_shops');
  const payingShopsCard = getCard('paying_shops');
  const mrrCard = getCard('mrr');
  const newShopsMonthCard = getCard('new_shops_this_month');
  const failedPaymentsCard = getCard('failed_payments');
  const supportTicketsCard = getCard('pending_support_tickets');

  const newShopsTodayCard = getCard('new_shops_today');
  const trialShopsCard = getCard('trial_shops');
  const inactiveShopsCard = getCard('inactive_shops');
  const suspendedShopsCard = getCard('suspended_shops');
  const expiredSubsCard = getCard('expired_subscriptions');
  const totalPaymentsCard = getCard('total_payments_received');

  const subscriptionChartData = (data?.subscriptionDistribution || []).map((s) => ({
    name: s._id || 'Unknown',
    count: s.count,
  }));

  const adminFirstName = (founderUser?.name || 'Admin').split(' ')[0];

  if (error && !data) {
    return (
      <div className="p-8 bg-white border border-rose-200 rounded-2xl shadow-sm text-center max-w-lg mx-auto my-12">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-[#1E293B] mb-1">Failed to Load Admin Dashboard</h2>
        <p className="text-xs text-[#64748B] mb-5">{error}</p>
        <button
          type="button"
          onClick={fetchOverview}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#059669] hover:bg-[#047857] text-white rounded-xl text-xs font-bold shadow-sm transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Connection</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#059669] to-[#0F766E] text-white p-6 sm:p-7 shadow-[0_14px_36px_-14px_rgba(6,78,59,0.45)]">
        <div className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#D1FAE5]/15 blur-2xl" />
        <div className="pointer-events-none absolute left-1/3 -bottom-16 w-48 h-48 rounded-full bg-teal-300/15 blur-2xl" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[#D1FAE5] text-[11px] font-bold mb-2.5">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-[#4ADE80] animate-pulse' : 'bg-amber-300'}`} />
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{connected ? 'LIVE Platform Telemetry' : 'Reconnecting Telemetry...'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome Back, {adminFirstName} 👋
            </h1>
            <p className="text-sm text-emerald-50/90 mt-1">
              {t('admin.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <Link
              to="/founder/moderation"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t('admin.approvalsQueue')}</span>
            </Link>
            <button
              type="button"
              onClick={fetchOverview}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-[#064E3B] hover:bg-[#D1FAE5] disabled:opacity-60 text-xs font-extrabold shadow-sm transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{t('common.refresh')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Primary Business Summary Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-[#64748B] uppercase tracking-wider flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#059669]" />
            <span>Core Platform Metrics</span>
          </h2>
          <span className="text-[11px] text-[#64748B]">Verified MongoDB records</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title={totalShopsCard?.title || 'Total Registered Shops'}
            value={totalShopsCard?.value ?? 0}
            icon={Store}
            iconColor="text-[#059669]"
            iconBg="bg-[#D1FAE5]"
            filterPath={totalShopsCard?.filterPath}
            definition={totalShopsCard?.definition}
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={totalOwnersCard?.title || 'Total Shopkeepers'}
            value={totalOwnersCard?.value ?? 0}
            icon={Users}
            iconColor="text-[#0F766E]"
            iconBg="bg-teal-50"
            filterPath={totalOwnersCard?.filterPath}
            definition={totalOwnersCard?.definition}
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={mrrCard?.title || 'Platform Revenue (MRR)'}
            value={mrrCard?.value ?? 0}
            icon={IndianRupee}
            iconColor="text-[#064E3B]"
            iconBg="bg-[#D1FAE5]"
            filterPath={mrrCard?.filterPath}
            definition={mrrCard?.definition}
            isCurrency={true}
            trend={
              mrrCard?.change !== null && mrrCard?.change !== undefined
                ? { value: mrrCard.change, label: 'vs last month' }
                : undefined
            }
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={payingShopsCard?.title || 'Active Subscriptions'}
            value={payingShopsCard?.value ?? 0}
            icon={CreditCard}
            iconColor="text-[#059669]"
            iconBg="bg-emerald-50"
            filterPath={payingShopsCard?.filterPath}
            definition={payingShopsCard?.definition}
            isLoading={isLoading && !data}
          />

          <MetricCard
            title={activeShopsCard?.title || 'Active Shops'}
            value={activeShopsCard?.value ?? 0}
            icon={CheckCircle2}
            iconColor="text-[#059669]"
            iconBg="bg-emerald-50"
            filterPath={activeShopsCard?.filterPath}
            definition={activeShopsCard?.definition}
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={newShopsMonthCard?.title || 'New Shops This Month'}
            value={newShopsMonthCard?.value ?? 0}
            icon={TrendingUp}
            iconColor="text-[#0F766E]"
            iconBg="bg-teal-50"
            filterPath={newShopsMonthCard?.filterPath}
            definition={newShopsMonthCard?.definition}
            trend={
              newShopsMonthCard?.change !== null && newShopsMonthCard?.change !== undefined
                ? { value: newShopsMonthCard.change, label: 'vs prev month' }
                : undefined
            }
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={failedPaymentsCard?.title || 'Failed Payments'}
            value={failedPaymentsCard?.value ?? 0}
            icon={AlertOctagon}
            iconColor="text-rose-600"
            iconBg="bg-rose-50"
            filterPath={failedPaymentsCard?.filterPath}
            definition={failedPaymentsCard?.definition}
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={supportTicketsCard?.title || 'Open Support Tickets'}
            value={supportTicketsCard?.value ?? 0}
            icon={LifeBuoy}
            iconColor="text-amber-600"
            iconBg="bg-amber-50"
            filterPath={supportTicketsCard?.filterPath}
            definition={supportTicketsCard?.definition}
            isLoading={isLoading && !data}
          />
        </div>
      </section>

      {/* Secondary Lifecycle Metrics */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-[#64748B] uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#0F766E]" />
            <span>Tenant Lifecycle &amp; Collections</span>
          </h2>
          <span className="text-[11px] text-[#64748B]">Live breakdown</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <MetricCard
            title={newShopsTodayCard?.title || 'New Today'}
            value={newShopsTodayCard?.value ?? 0}
            icon={Calendar}
            iconColor="text-[#059669]"
            iconBg="bg-[#D1FAE5]"
            filterPath={newShopsTodayCard?.filterPath}
            definition={newShopsTodayCard?.definition}
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={trialShopsCard?.title || 'Trial Shops'}
            value={trialShopsCard?.value ?? 0}
            icon={Clock}
            iconColor="text-amber-600"
            iconBg="bg-amber-50"
            filterPath={trialShopsCard?.filterPath}
            definition={trialShopsCard?.definition}
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={inactiveShopsCard?.title || 'Inactive'}
            value={inactiveShopsCard?.value ?? 0}
            icon={Clock}
            iconColor="text-slate-500"
            iconBg="bg-slate-100"
            filterPath={inactiveShopsCard?.filterPath}
            definition={inactiveShopsCard?.definition}
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={suspendedShopsCard?.title || 'Suspended'}
            value={suspendedShopsCard?.value ?? 0}
            icon={AlertTriangle}
            iconColor="text-rose-600"
            iconBg="bg-rose-50"
            filterPath={suspendedShopsCard?.filterPath}
            definition={suspendedShopsCard?.definition}
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={expiredSubsCard?.title || 'Expired Plans'}
            value={expiredSubsCard?.value ?? 0}
            icon={AlertOctagon}
            iconColor="text-rose-600"
            iconBg="bg-rose-50"
            filterPath={expiredSubsCard?.filterPath}
            definition={expiredSubsCard?.definition}
            isLoading={isLoading && !data}
          />
          <MetricCard
            title={totalPaymentsCard?.title || 'Platform Collections'}
            value={totalPaymentsCard?.value ?? 0}
            icon={IndianRupee}
            iconColor="text-[#064E3B]"
            iconBg="bg-[#D1FAE5]"
            filterPath={totalPaymentsCard?.filterPath}
            definition={totalPaymentsCard?.definition}
            isCurrency={true}
            isLoading={isLoading && !data}
          />
        </div>
      </section>

      {/* Subscription Distribution Chart & Admin Operations Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-bold text-[#1E293B]">Subscription Plans</h3>
              <Link to="/founder/subscriptions" className="text-xs font-bold text-[#059669] hover:underline">
                Manage
              </Link>
            </div>
            <p className="text-xs text-[#64748B] mb-4">Active plan distribution across shops</p>

            {subscriptionChartData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-slate-400">
                No active subscription tiers recorded yet.
              </div>
            ) : (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={subscriptionChartData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {subscriptionChartData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#064E3B',
                        border: 'none',
                        borderRadius: '10px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
            {subscriptionChartData.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  <span className="font-semibold text-slate-700 uppercase tracking-wider">{item.name}</span>
                </div>
                <span className="font-bold text-[#1E293B]">{item.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Admin Operations Center */}
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-bold text-[#1E293B]">Admin Operations Center</h3>
              <span className="text-[11px] text-[#64748B] font-medium">Quick Navigation</span>
            </div>
            <p className="text-xs text-[#64748B] mb-4">Direct access to DukaanOS control modules</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { to: '/founder/owners', title: 'Shopkeepers', desc: 'Manage owner accounts', icon: Users, bg: 'bg-[#D1FAE5] text-[#064E3B]' },
                { to: '/founder/shops', title: 'All Shops', desc: 'Storefronts & status', icon: Store, bg: 'bg-teal-50 text-[#0F766E]' },
                { to: '/founder/orders', title: 'Orders & Refunds', desc: 'Marketplace oversight', icon: ShoppingBag, bg: 'bg-emerald-50 text-[#059669]' },
                { to: '/founder/moderation', title: 'Approval Center', desc: 'Verify shops & catalog', icon: ShieldCheck, bg: 'bg-[#D1FAE5] text-[#059669]' },
                { to: '/founder/revenue', title: 'Revenue Ledger', desc: 'Platform collections', icon: IndianRupee, bg: 'bg-teal-50 text-[#0F766E]' },
                { to: '/founder/security', title: 'Security & Logs', desc: 'Audit trail & risk', icon: ShieldAlert, bg: 'bg-rose-50 text-rose-600' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="p-3.5 rounded-2xl border border-slate-200/80 hover:border-[#059669] hover:bg-emerald-50/30 transition-all group"
                  >
                    <div className={`w-9 h-9 rounded-xl ${item.bg} flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="font-bold text-xs text-[#1E293B] group-hover:text-[#059669] transition-colors">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">{item.desc}</div>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#059669]" />
              <span>Real-time MongoDB backing</span>
            </span>
            <Link to="/founder/analytics" className="font-bold text-[#059669] hover:underline flex items-center gap-1">
              <span>View Analytics</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recently Registered Shops */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#1E293B]">Recently Registered Shops</h3>
            <p className="text-xs text-[#64748B]">Latest retail stores registered on DukaanOS</p>
          </div>
          <Link
            to="/founder/shops"
            className="text-xs font-bold text-[#059669] hover:underline flex items-center gap-1"
          >
            <span>View All Shops</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {!data?.recentShops || data.recentShops.length === 0 ? (
          <div className="py-12 text-center text-[#64748B] text-xs">
            No retail shops registered yet in this database.
          </div>
        ) : (
          <div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[#64748B] bg-[#F8FAFC]">
                    <th className="py-2.5 px-4 font-bold rounded-l-xl">Shop Name</th>
                    <th className="py-2.5 px-4 font-bold">Contact Phone</th>
                    <th className="py-2.5 px-4 font-bold">Plan</th>
                    <th className="py-2.5 px-4 font-bold">Status</th>
                    <th className="py-2.5 px-4 font-bold rounded-r-xl">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentShops.map((shop) => (
                    <tr key={shop.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3.5 px-4 font-bold text-[#1E293B]">
                        <Link to={`/founder/shops?id=${shop.id}`} className="hover:text-[#059669] transition-colors">
                          {shop.name}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 text-[#64748B] font-mono text-[11px]">{shop.phone}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#D1FAE5]/70 text-[#064E3B]">
                          {shop.subscription?.planId?.name || 'FREE TRIAL'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={shop.isSuspended ? 'SUSPENDED' : 'ACTIVE'} />
                      </td>
                      <td className="py-3.5 px-4 text-[#64748B]">
                        {new Date(shop.createdAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-100 -mx-5 px-5">
              {data.recentShops.map((shop) => (
                <div key={shop.id} className="py-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#1E293B]">{shop.name}</span>
                    <StatusBadge status={shop.isSuspended ? 'SUSPENDED' : 'ACTIVE'} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span className="font-mono text-[11px]">{shop.phone}</span>
                    <span className="text-[10px] uppercase font-bold text-[#064E3B] bg-[#D1FAE5] px-2 py-0.5 rounded-full">
                      {shop.subscription?.planId?.name || 'FREE TRIAL'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Registered on {new Date(shop.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FounderDashboard;
