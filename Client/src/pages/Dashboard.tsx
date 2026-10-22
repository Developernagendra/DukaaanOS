import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Receipt,
  Package,
  BookOpen,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';

interface DashboardStats {
  todaySales: number;
  todayBills: number;
  totalProducts: number;
  lowStockCount: number;
  totalCustomerCredit: number;
  recentSales: any[];
}

export const Dashboard: React.FC = () => {
  const { activeShop, user, activeRole } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);


  useEffect(() => {
    if (!activeShop) return;

    const fetchStats = async () => {
      try {
        const data = await apiRequest<DashboardStats>(`/shops/${activeShop.id}/stats`);
        setStats(data);
      } catch (err) {
        console.error('Failed to load dashboard stats', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, [activeShop]);

  if (isLoading) {
    return (
      <div className="py-20 flex justify-center">
        <div className="w-8 h-8 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Welcome & Shop Profile Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900/90 to-emerald-950/40 border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-lg">
        <div className="absolute top-0 right-0 w-80 h-full bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-2xl font-black text-white tracking-tight">
                {activeShop?.name || 'My Dukaan'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold border border-emerald-500/30">
                14-Day Free Trial
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {activeShop?.address ? activeShop.address : 'Dukaan setup active'} • {user?.name} ({activeRole})
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => navigate('/pos')}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-4 py-2.5 rounded-xl flex items-center space-x-1.5 shadow-md shadow-emerald-900/40 transition-all"
            >
              <Receipt className="w-4 h-4" />
              <span>{language === 'hi' ? 'नया बिल बनाएं (POS)' : 'New POS Bill'}</span>
            </button>
            <button
              onClick={() => navigate('/settings')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 transition-colors"
            >
              {language === 'hi' ? 'सेटिंग्स' : 'Settings'}
            </button>
          </div>
        </div>
      </div>

      {/* Real PostgreSQL Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Sales */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              {language === 'hi' ? 'आज की कुल बिक्री' : "Today's Sales"}
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-white">
              ₹{Number(stats?.todaySales || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 flex items-center space-x-1">
              <span>{stats?.todayBills || 0}</span>
              <span>{language === 'hi' ? 'पर्चे / बिल आज काटे गए' : 'bills created today'}</span>
            </p>
          </div>
        </div>

        {/* Customer Udhaar Balance */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              {language === 'hi' ? 'कुल बाज़ार का उधार' : 'Total Udhaar (Credit)'}
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-amber-400">
              ₹{Number(stats?.totalCustomerCredit || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {language === 'hi' ? 'ग्राहकों पर बकाया रकम' : 'Pending customer payments'}
            </p>
          </div>
        </div>

        {/* Total Active Products */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              {language === 'hi' ? 'दुकान का सामान (Items)' : 'Total Products'}
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-white">
              {stats?.totalProducts || 0}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {language === 'hi' ? 'रजिस्टर में दर्ज सामान' : 'Items registered in catalog'}
            </p>
          </div>
        </div>

        {/* Low Stock Warning */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-sm hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">
              {language === 'hi' ? 'कम स्टॉक चेतावनी' : 'Low Stock Alerts'}
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-rose-400">
              {stats?.lowStockCount || 0}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {language === 'hi' ? 'सामान जो खत्म होने वाला है' : 'Items needing re-order'}
            </p>
          </div>
        </div>
      </div>

      {/* Kirana Onboarding & Roadmap Progress for Real Shopkeepers */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>{language === 'hi' ? 'दुकान सेटअप चेकलिस्ट' : 'Dukaan Setup & Operations Roadmap'}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {language === 'hi'
                ? 'अपनी दुकान को पूरी तरह डिजिटल बनाने के लिए ये कदम उठाएं'
                : 'Follow these steps to operate your shop seamlessly on DukaanOS'}
            </p>
          </div>
          <span className="text-xs font-bold text-emerald-400 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
            Phase 1 Complete
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-4">
          {/* Step 1: Shop & Account Setup */}
          <div className="bg-slate-950/70 border border-emerald-500/40 rounded-xl p-4 relative overflow-hidden">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-2">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-slate-200">
              1. {language === 'hi' ? 'खाता व दुकान सेटअप' : 'Shop Setup'}
            </h4>
            <p className="text-[11px] text-slate-400 mt-1">
              {language === 'hi' ? 'दुकान का नाम, पता, भाषा और सुरक्षा पूरी तरह सक्रिय है।' : 'Shop profile, multi-tenancy & auth active.'}
            </p>
            <span className="inline-block mt-3 text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
              ✓ {language === 'hi' ? 'सक्रिय' : 'Active'}
            </span>
          </div>

          {/* Step 2: Inventory & Products */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-colors">
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center mb-2">
              <Package className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-slate-200">
              2. {language === 'hi' ? 'सामान / स्टॉक जोड़ें' : 'Add Products'}
            </h4>
            <p className="text-[11px] text-slate-400 mt-1">
              {language === 'hi' ? 'खरीद रेट, बिक्री रेट और बारकोड के साथ सामान दर्ज करें।' : 'Add Kirana catalog, prices & barcode.'}
            </p>
            <span className="inline-block mt-3 text-[10px] font-bold text-blue-400 uppercase tracking-wider">
              Phase 2 Ready
            </span>
          </div>

          {/* Step 3: Fast POS Billing */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-colors">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-2">
              <Receipt className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-slate-200">
              3. {language === 'hi' ? 'तेज़ POS बिलिंग' : 'Fast POS Billing'}
            </h4>
            <p className="text-[11px] text-slate-400 mt-1">
              {language === 'hi' ? 'नकद और UPI बिल बनाएं और थर्मल प्रिंटर से पर्ची निकालें।' : 'Speed billing, thermal receipts & UPI.'}
            </p>
            <span className="inline-block mt-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Phase 3 Ready
            </span>
          </div>

          {/* Step 4: Digital Khata */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-colors">
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center mb-2">
              <BookOpen className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-slate-200">
              4. {language === 'hi' ? 'उधार खाता (Khata)' : 'Udhaar Khata'}
            </h4>
            <p className="text-[11px] text-slate-400 mt-1">
              {language === 'hi' ? 'ग्राहकों का पूरा लेन-देन और बकाया हिसाब बिना झंझट रखें।' : 'Customer credit ledger & partial payments.'}
            </p>
            <span className="inline-block mt-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Phase 4 Ready
            </span>
          </div>
        </div>
      </div>

      {/* Empty State for Recent Transactions */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6">
        <h3 className="text-sm font-bold text-white mb-4">
          {language === 'hi' ? 'हाल के लेन-देन (Recent Bills)' : 'Recent Transactions'}
        </h3>

        {(!stats?.recentSales || stats.recentSales.length === 0) ? (
          <div className="text-center py-10 border border-dashed border-slate-800 rounded-xl">
            <Receipt className="w-10 h-10 text-slate-400 mx-auto mb-2" />
            <p className="text-xs text-slate-300 font-semibold">
              {language === 'hi' ? 'अभी तक कोई बिल नहीं बना है' : 'No sales recorded yet'}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {language === 'hi'
                ? 'दुकान का पहला बिल बनाने के लिए POS काउंटर खोलें।'
                : 'Create your first sale bill on the POS counter.'}
            </p>
            <button
              onClick={() => navigate('/pos')}
              className="mt-4 inline-flex items-center space-x-1.5 text-xs font-semibold px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-all"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'पहला बिल बनाएं' : 'Create First Bill'}</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {stats.recentSales.map((sale: any) => (
              <div key={sale.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-200">{sale.invoiceNumber}</span>
                  <span className="text-slate-400 ml-2">
                    {sale.customer ? sale.customer.name : 'Walk-in Customer'}
                  </span>
                </div>
                <div className="font-black text-emerald-400">
                  ₹{Number(sale.totalAmount).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
