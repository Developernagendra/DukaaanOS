import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IndianRupee,
  ShoppingBag,
  Package,
  AlertTriangle,
  TrendingUp,
  Receipt,
  Boxes,
  BookOpen,
  BarChart3,
  MessageCircle,
  Search,
  Printer,
  CheckCircle2,
  ArrowUpRight,
  Download,
  QrCode,
  Banknote,
  Store,
} from 'lucide-react';

export type PreviewTabKey = 'analytics' | 'billing' | 'inventory' | 'khata' | 'reports';

const SAMPLE_WEEK_BARS = [
  { day: 'Mon', pct: 48, label: '₹12.4k' },
  { day: 'Tue', pct: 64, label: '₹16.2k' },
  { day: 'Wed', pct: 56, label: '₹14.1k' },
  { day: 'Thu', pct: 78, label: '₹19.8k' },
  { day: 'Fri', pct: 70, label: '₹17.5k' },
  { day: 'Sat', pct: 94, label: '₹24.6k' },
  { day: 'Sun', pct: 84, label: '₹21.2k' },
];

export const HeroDashboardMockup: React.FC = () => {
  return (
    <div className="relative mx-auto w-full max-w-[580px]">
      {/* Soft emerald aura */}
      <div className="pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-tr from-emerald-200/45 via-emerald-100/20 to-white/60 blur-2xl" />

      {/* Main Dashboard Preview Window */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="relative rounded-2xl border border-emerald-200/90 bg-white shadow-[0_24px_60px_-15px_rgba(6,95,70,0.18)] overflow-hidden"
      >
        {/* Browser Chrome Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200/80">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>DukaanOS Dashboard • Sample Store View</span>
          </div>
          <Store className="w-3.5 h-3.5 text-slate-400" />
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* 4 Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-50/90 to-white p-3">
              <div className="flex items-center justify-between text-[10px] font-semibold text-emerald-700 uppercase tracking-wide">
                <span>Today&apos;s Sales</span>
                <IndianRupee className="w-3.5 h-3.5" />
              </div>
              <p className="mt-1.5 text-base sm:text-lg font-extrabold text-slate-900 font-mono">
                ₹24,680
              </p>
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 mt-0.5">
                <TrendingUp className="w-3 h-3" /> Cash + UPI
              </span>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-3">
              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                <span>Total Orders</span>
                <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <p className="mt-1.5 text-base sm:text-lg font-extrabold text-slate-900 font-mono">
                84 Bills
              </p>
              <span className="text-[10px] text-slate-500">POS + Online</span>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white p-3">
              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                <span>Products</span>
                <Package className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <p className="mt-1.5 text-base sm:text-lg font-extrabold text-slate-900 font-mono">
                642 SKUs
              </p>
              <span className="text-[10px] text-emerald-600 font-medium">In Catalog</span>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="flex items-center justify-between text-[10px] font-semibold text-amber-800 uppercase tracking-wide">
                <span>Low Stock</span>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <p className="mt-1.5 text-base sm:text-lg font-extrabold text-amber-900 font-mono">
                7 Items
              </p>
              <span className="text-[10px] text-amber-700 font-medium">Reorder Alert</span>
            </div>
          </div>

          {/* Sales Overview Chart + Low Stock Alerts */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            {/* Sales Overview Chart */}
            <div className="sm:col-span-7 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs font-bold text-slate-800">Sales Overview</p>
                  <p className="text-[10px] text-slate-500">7-Day Billing Trend (Sample)</p>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  Weekly View
                </span>
              </div>

              <div className="flex items-end justify-between gap-1.5 h-24 pt-2">
                {SAMPLE_WEEK_BARS.map((bar, idx) => (
                  <div key={bar.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${bar.pct}%` }}
                      transition={{ duration: 0.55, delay: 0.15 + idx * 0.05, ease: 'easeOut' }}
                      title={`${bar.day}: ${bar.label}`}
                      className={`w-full max-w-[26px] rounded-t-md ${
                        idx === 5
                          ? 'bg-gradient-to-t from-emerald-700 to-emerald-400 shadow-sm shadow-emerald-500/30'
                          : 'bg-gradient-to-t from-emerald-600/80 to-emerald-300/90'
                      }`}
                    />
                    <span className="text-[9px] font-semibold text-slate-500">{bar.day}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Low Stock Alerts */}
            <div className="sm:col-span-5 rounded-xl border border-slate-200/80 bg-white p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold text-slate-800">Low Stock Alerts</p>
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                  Attention
                </span>
              </div>
              <div className="space-y-2">
                {[
                  { name: 'Aashirvaad Atta 5kg', qty: '3 packs left', level: 'bg-rose-500' },
                  { name: 'Tata Tea Gold 500g', qty: '4 packs left', level: 'bg-amber-500' },
                  { name: 'Fortune Soyabean Oil', qty: '5 ltr left', level: 'bg-amber-500' },
                ].map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${item.level}`} />
                      <span className="text-[11px] font-medium text-slate-700 truncate">
                        {item.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-amber-700 shrink-0">
                      {item.qty}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-slate-800">Recent Transactions</p>
              <span className="text-[10px] font-semibold text-emerald-700 flex items-center gap-1">
                Live POS Feed <ArrowUpRight className="w-3 h-3" />
              </span>
            </div>
            <div className="divide-y divide-slate-100 text-[11px]">
              {[
                { inv: '#INV-1042', customer: 'Walk-in Customer', mode: 'UPI', amt: '₹640', tone: 'bg-emerald-100 text-emerald-800' },
                { inv: '#INV-1041', customer: 'Sunil Verma', mode: 'Udhaar', amt: '₹1,280', tone: 'bg-amber-100 text-amber-800' },
                { inv: '#INV-1040', customer: 'Ramesh Kirana', mode: 'Cash', amt: '₹495', tone: 'bg-slate-100 text-slate-700' },
              ].map((tx) => (
                <div key={tx.inv} className="py-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold text-slate-700">{tx.inv}</span>
                    <span className="text-slate-500 truncate">{tx.customer}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${tx.tone}`}>
                      {tx.mode}
                    </span>
                    <span className="font-mono font-bold text-slate-900">{tx.amt}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Floating Subtle Accent Badges */}
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden sm:flex items-center gap-2.5 absolute -left-6 bottom-12 bg-white border border-emerald-200 rounded-xl px-3.5 py-2.5 shadow-lg shadow-emerald-900/10"
      >
        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
          <MessageCircle className="w-4 h-4" />
        </div>
        <div>
          <p className="text-[11px] font-bold text-slate-900">WhatsApp Udhaar Alert</p>
          <p className="text-[10px] text-emerald-700 font-medium">1-click payment reminder</p>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
        className="hidden sm:flex items-center gap-2 absolute -right-4 -top-4 bg-emerald-700 text-white rounded-xl px-3.5 py-2 shadow-lg shadow-emerald-900/20"
      >
        <CheckCircle2 className="w-4 h-4 text-emerald-200" />
        <span className="text-[11px] font-bold">Fast GST &amp; Thermal Receipts</span>
      </motion.div>
    </div>
  );
};

interface InteractiveShowcaseProps {
  activeTab: PreviewTabKey;
  onSelectTab: (tab: PreviewTabKey) => void;
}

const PREVIEW_TABS: Array<{ key: PreviewTabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'analytics', label: 'Sales Analytics', icon: TrendingUp },
  { key: 'billing', label: 'Billing Interface', icon: Receipt },
  { key: 'inventory', label: 'Inventory', icon: Boxes },
  { key: 'khata', label: 'Customer Khata', icon: BookOpen },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
];

export const InteractiveDashboardShowcase: React.FC<InteractiveShowcaseProps> = ({
  activeTab,
  onSelectTab,
}) => {
  return (
    <div className="rounded-3xl border border-emerald-200/80 bg-white shadow-[0_24px_70px_-20px_rgba(6,95,70,0.16)] overflow-hidden">
      {/* Showcase Header & Tabs */}
      <div className="bg-gradient-to-r from-emerald-50 via-white to-emerald-50/70 border-b border-emerald-100 px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Store className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">DukaanOS Workspace Preview</p>
            <p className="text-[11px] text-slate-500">
              Interactive UI layout using sample kirana store entries
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {PREVIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSelectTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300 hover:text-emerald-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Showcase Body */}
      <div className="p-4 sm:p-7 bg-slate-50/40 min-h-[380px]">
        <AnimatePresence mode="wait">
          {activeTab === 'analytics' && (
            <motion.div
              key="analytics"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  { title: 'Today Cash + UPI Sales', value: '₹24,680', note: 'Sample daily counter total' },
                  { title: 'Credit (Udhaar) Sales', value: '₹3,420', note: 'Linked to Khata accounts' },
                  { title: 'Net Estimated Margin', value: '₹4,910', note: 'Revenue minus purchase cost' },
                  { title: 'Monthly Expenses', value: '₹8,500', note: 'Rent, electricity & transport' },
                ].map((kpi) => (
                  <div key={kpi.title} className="rounded-2xl bg-white border border-slate-200/80 p-4">
                    <p className="text-xs font-semibold text-slate-500">{kpi.title}</p>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900 font-mono">{kpi.value}</p>
                    <p className="mt-1 text-[11px] text-emerald-700 font-medium">{kpi.note}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200/80 p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">Daily Revenue Trend</h4>
                      <p className="text-xs text-slate-500">Clean date-range filtering by Today, 7 Days, or Custom Dates</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                      Sample Graph
                    </span>
                  </div>
                  <div className="flex items-end gap-3 h-40 pt-4 border-b border-slate-100 pb-2">
                    {SAMPLE_WEEK_BARS.map((bar) => (
                      <div key={bar.day} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                        <span className="text-[10px] font-mono font-semibold text-slate-500">{bar.label}</span>
                        <div
                          style={{ height: `${bar.pct}%` }}
                          className="w-full max-w-[42px] rounded-t-lg bg-gradient-to-t from-emerald-600 to-emerald-400"
                        />
                        <span className="text-xs font-semibold text-slate-600">{bar.day}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3">
                  <h4 className="text-sm font-bold text-slate-900">Payment Mode Split</h4>
                  {[
                    { mode: 'UPI / QR Payments', pct: '54%', amt: '₹13,327', color: 'bg-emerald-600' },
                    { mode: 'Cash Counter', pct: '32%', amt: '₹7,898', color: 'bg-emerald-400' },
                    { mode: 'Customer Udhaar', pct: '14%', amt: '₹3,455', color: 'bg-amber-400' },
                  ].map((m) => (
                    <div key={m.mode} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-700">{m.mode}</span>
                        <span className="font-mono text-slate-900">{m.amt}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full ${m.color}`} style={{ width: m.pct }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'billing' && (
            <motion.div
              key="billing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4"
            >
              <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/80 p-4 space-y-4">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <Search className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs text-slate-500">Scan barcode or search &quot;Atta&quot;, &quot;Tea&quot;, &quot;Oil&quot;...</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    { name: 'Aashirvaad Atta 5kg', price: '₹255', stock: '24 PACK' },
                    { name: 'Tata Salt 1kg', price: '₹28', stock: '85 PACK' },
                    { name: 'Amul Butter 500g', price: '₹275', stock: '18 PACK' },
                    { name: 'Fortune Mustard Oil 1L', price: '₹165', stock: '30 LTR' },
                    { name: 'Maggi Noodles Pack', price: '₹14', stock: '120 PCS' },
                    { name: 'Surf Excel 1kg', price: '₹142', stock: '19 PACK' },
                  ].map((p) => (
                    <div
                      key={p.name}
                      className="rounded-xl border border-slate-200/90 p-3 hover:border-emerald-400 transition-colors bg-white"
                    >
                      <p className="text-xs font-bold text-slate-800 line-clamp-1">{p.name}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-sm font-extrabold text-emerald-700 font-mono">{p.price}</span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                          {p.stock}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/80 p-4 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <span className="text-sm font-bold text-slate-900">Active Counter Bill</span>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      3 Items
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs mt-2">
                    {[
                      { item: 'Aashirvaad Atta 5kg', qty: '1 × ₹255', total: '₹255.00' },
                      { item: 'Tata Salt 1kg', qty: '2 × ₹28', total: '₹56.00' },
                      { item: 'Fortune Mustard Oil 1L', qty: '1 × ₹165', total: '₹165.00' },
                    ].map((line) => (
                      <div key={line.item} className="py-2.5 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-800">{line.item}</p>
                          <p className="text-[11px] text-slate-500">{line.qty}</p>
                        </div>
                        <span className="font-mono font-bold text-slate-900">{line.total}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Grand Total</span>
                    <span className="text-xl font-extrabold text-emerald-700 font-mono">₹476.00</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] font-bold">
                    <div className="flex items-center justify-center gap-1 py-2 rounded-lg bg-emerald-600 text-white">
                      <QrCode className="w-3.5 h-3.5" /> UPI
                    </div>
                    <div className="flex items-center justify-center gap-1 py-2 rounded-lg border border-slate-200 text-slate-700">
                      <Banknote className="w-3.5 h-3.5" /> Cash
                    </div>
                    <div className="flex items-center justify-center gap-1 py-2 rounded-lg border border-amber-200 bg-amber-50 text-amber-800">
                      <BookOpen className="w-3.5 h-3.5" /> Khata
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">
                    <Printer className="w-3.5 h-3.5" /> Complete Sale &amp; Print Receipt
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'inventory' && (
            <motion.div
              key="inventory"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900">Real-Time Stock &amp; Movement Tracking</h4>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  Auto-updates on every sale &amp; purchase
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">SKU / Barcode</th>
                      <th className="px-4 py-3">Stock On Hand</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      { name: 'Basmati Rice Premium 10kg', sku: 'RICE-10KG • 890101', stock: '42 BAG', status: 'Healthy', badge: 'bg-emerald-100 text-emerald-800' },
                      { name: 'Tata Tea Gold 500g', sku: 'TEA-500G • 890103', stock: '4 PACK', status: 'Low Stock', badge: 'bg-amber-100 text-amber-800' },
                      { name: 'Amul Taaza Milk 1L', sku: 'MLK-1L • 890105', stock: '0 PACK', status: 'Out of Stock', badge: 'bg-rose-100 text-rose-800' },
                      { name: 'Parle-G Family Pack', sku: 'BSC-PRL • 890108', stock: '68 PACK', status: 'Healthy', badge: 'bg-emerald-100 text-emerald-800' },
                    ].map((row) => (
                      <tr key={row.sku}>
                        <td className="px-4 py-3 font-semibold text-slate-800">{row.name}</td>
                        <td className="px-4 py-3 font-mono text-slate-500">{row.sku}</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">{row.stock}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${row.badge}`}>
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'khata' && (
            <motion.div
              key="khata"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              {[
                { name: 'Ramesh Gupta', phone: '+91 98XXX XX210', balance: '₹2,450', status: 'Due 4 days' },
                { name: 'Sunil Verma', phone: '+91 97XXX XX488', balance: '₹1,280', status: 'Active Khata' },
                { name: 'Anita Devi', phone: '+91 99XXX XX901', balance: '₹640', status: 'Online Order Due' },
              ].map((cust) => (
                <div key={cust.name} className="rounded-2xl bg-white border border-slate-200/80 p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{cust.name}</p>
                      <p className="text-xs text-slate-500 font-mono">{cust.phone}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {cust.status}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 flex items-center justify-between">
                    <span className="text-xs text-slate-500">Outstanding</span>
                    <span className="text-lg font-extrabold text-rose-600 font-mono">{cust.balance}</span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                    <MessageCircle className="w-3.5 h-3.5" /> Send WhatsApp Reminder
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          {activeTab === 'reports' && (
            <motion.div
              key="reports"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Monthly Profit, Sales &amp; Tax Summary</h4>
                  <p className="text-xs text-slate-500">Export clean CSV sheets for your accountant with 1 click</p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                  <Download className="w-3.5 h-3.5" /> Export CSV Report
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Gross Sales Revenue', val: '₹3,48,200', sub: 'Completed POS & Storefront bills' },
                  { label: 'Purchase & Stock Cost', val: '₹2,69,400', sub: 'Supplier invoices & COGS' },
                  { label: 'Estimated Net Profit', val: '₹70,300', sub: 'After recorded shop expenses' },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl bg-emerald-50/60 border border-emerald-100 p-4">
                    <p className="text-xs font-semibold text-emerald-800">{stat.label}</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono">{stat.val}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{stat.sub}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export const HowItWorksIllustration: React.FC<{ step: 1 | 2 | 3 }> = ({ step }) => {
  if (step === 1) {
    return (
      <svg viewBox="0 0 180 120" className="w-full h-28" aria-hidden="true">
        <rect x="18" y="14" width="144" height="92" rx="14" fill="#ECFDF5" stroke="#A7F3D0" strokeWidth="2" />
        <rect x="34" y="28" width="60" height="10" rx="5" fill="#16A879" />
        <rect x="34" y="48" width="112" height="14" rx="6" fill="#FFFFFF" stroke="#D1FAE5" strokeWidth="1.5" />
        <rect x="34" y="68" width="112" height="14" rx="6" fill="#FFFFFF" stroke="#D1FAE5" strokeWidth="1.5" />
        <rect x="34" y="88" width="68" height="10" rx="5" fill="#0F8D64" />
        <circle cx="136" cy="33" r="10" fill="#16A879" />
        <path d="M132 33l3 3 5-6" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (step === 2) {
    return (
      <svg viewBox="0 0 180 120" className="w-full h-28" aria-hidden="true">
        <rect x="18" y="14" width="144" height="92" rx="14" fill="#ECFDF5" stroke="#A7F3D0" strokeWidth="2" />
        <rect x="32" y="28" width="50" height="36" rx="8" fill="#FFFFFF" stroke="#6EE7B7" strokeWidth="1.5" />
        <rect x="92" y="28" width="56" height="36" rx="8" fill="#FFFFFF" stroke="#6EE7B7" strokeWidth="1.5" />
        <rect x="40" y="37" width="34" height="6" rx="3" fill="#16A879" />
        <rect x="40" y="49" width="22" height="6" rx="3" fill="#A7F3D0" />
        <rect x="100" y="37" width="40" height="6" rx="3" fill="#0F8D64" />
        <rect x="100" y="49" width="26" height="6" rx="3" fill="#A7F3D0" />
        <rect x="32" y="74" width="116" height="18" rx="6" fill="#16A879" />
        <rect x="46" y="80" width="56" height="6" rx="3" fill="#ECFDF5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 180 120" className="w-full h-28" aria-hidden="true">
      <rect x="18" y="14" width="144" height="92" rx="14" fill="#ECFDF5" stroke="#A7F3D0" strokeWidth="2" />
      <rect x="34" y="68" width="18" height="24" rx="4" fill="#6EE7B7" />
      <rect x="60" y="54" width="18" height="38" rx="4" fill="#34D399" />
      <rect x="86" y="40" width="18" height="52" rx="4" fill="#16A879" />
      <rect x="112" y="28" width="34" height="64" rx="6" fill="#FFFFFF" stroke="#16A879" strokeWidth="1.5" />
      <circle cx="129" cy="46" r="9" fill="#16A879" />
      <path d="M125 46l3 3 5-5" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="120" y="64" width="18" height="5" rx="2.5" fill="#A7F3D0" />
      <rect x="120" y="74" width="14" height="5" rx="2.5" fill="#D1FAE5" />
    </svg>
  );
};
