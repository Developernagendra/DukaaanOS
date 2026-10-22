import React, { useState, useEffect } from 'react';
import { Store, UserPlus, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';

export const Settings: React.FC = () => {
  const { activeShop, activeRole, refreshUser } = useAuth();
  const { language, t } = useLanguage();


  const [name, setName] = useState(activeShop?.name || '');
  const [legalName, setLegalName] = useState(activeShop?.legalName || '');
  const [phone, setPhone] = useState(activeShop?.phone || '');
  const [email, setEmail] = useState(activeShop?.email || '');
  const [address, setAddress] = useState(activeShop?.address || '');
  const [gstNumber, setGstNumber] = useState(activeShop?.gstNumber || '');
  const [invoicePrefix, setInvoicePrefix] = useState(activeShop?.invoicePrefix || 'INV-');
  const [lowStockAlert, setLowStockAlert] = useState<number>(
    Number(activeShop?.lowStockAlertDefault || 5)
  );

  const [members, setMembers] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New staff form state
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffRole, setStaffRole] = useState<'STAFF' | 'CASHIER' | 'MANAGER'>('CASHIER');
  const [staffPassword, setStaffPassword] = useState('');
  const [isAddingStaff, setIsAddingStaff] = useState(false);

  useEffect(() => {
    if (!activeShop) return;
    setName(activeShop.name);
    setLegalName(activeShop.legalName || '');
    setPhone(activeShop.phone);
    setEmail(activeShop.email || '');
    setAddress(activeShop.address || '');
    setGstNumber(activeShop.gstNumber || '');
    setInvoicePrefix(activeShop.invoicePrefix);
    setLowStockAlert(Number(activeShop.lowStockAlertDefault || 5));

    // Fetch members
    const fetchMembers = async () => {
      try {
        const data = await apiRequest(`/shops/${activeShop.id}/members`);
        setMembers(data);
      } catch (err) {
        console.error('Failed to load members', err);
      }
    };
    fetchMembers();
  }, [activeShop]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop) return;
    setIsSaving(true);
    setStatusMsg(null);

    try {
      await apiRequest(`/shops/${activeShop.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          legalName: legalName || null,
          phone,
          email: email || null,
          address: address || null,
          gstNumber: gstNumber || null,
          invoicePrefix,
          lowStockAlertDefault: Number(lowStockAlert),
          language,
        }),
      });
      await refreshUser();
      setStatusMsg({ type: 'success', text: 'Shop settings saved successfully!' });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to update shop profile' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop) return;
    setIsAddingStaff(true);
    setStatusMsg(null);

    try {
      const newMember = await apiRequest(`/shops/${activeShop.id}/members`, {
        method: 'POST',
        body: JSON.stringify({
          name: staffName,
          phone: staffPhone,
          role: staffRole,
          password: staffPassword,
        }),
      });
      setMembers([...members, newMember]);
      setStaffName('');
      setStaffPhone('');
      setStaffPassword('');
      setStatusMsg({ type: 'success', text: 'Staff member added successfully!' });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to add staff member' });
    } finally {
      setIsAddingStaff(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">
          {language === 'hi' ? 'दुकान की सेटिंग्स व स्टाफ' : 'Shop Settings & Staff'}
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          {language === 'hi'
            ? 'अपनी दुकान की जानकारी, बिलिंग प्रीफिक्स और स्टाफ अनुमतियां प्रबंधित करें।'
            : 'Manage shop profile, invoice settings, and staff permissions.'}
        </p>
      </div>

      {statusMsg && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center space-x-2 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Profile Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm">
        <h2 className="text-sm font-bold text-white mb-4 flex items-center space-x-2">
          <Store className="w-4 h-4 text-emerald-400" />
          <span>{language === 'hi' ? 'दुकान की सामान्य जानकारी' : 'General Shop Information'}</span>
        </h2>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {t('shopName')} *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {t('legalName')}
              </label>
              <input
                type="text"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {t('phoneNumber')} *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {t('emailAddress')}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              {t('shopAddress')}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {t('gstOptional')}
              </label>
              <input
                type="text"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {t('invoicePrefix')}
              </label>
              <input
                type="text"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Low Stock Alert (Threshold)
              </label>
              <input
                type="number"
                min={0}
                value={lowStockAlert}
                onChange={(e) => setLowStockAlert(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {activeRole === 'OWNER' && (
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-5 py-2.5 rounded-xl shadow-md transition-all"
              >
                {isSaving ? t('loading') : t('save')}
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Staff Management Section */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm">
        <h2 className="text-sm font-bold text-white mb-4 flex items-center space-x-2">
          <Shield className="w-4 h-4 text-emerald-400" />
          <span>{language === 'hi' ? 'स्टाफ सदस्य व अनुमतियां' : 'Staff Members & Roles'}</span>
        </h2>

        {/* Existing Members Table */}
        <div className="divide-y divide-slate-800 mb-6">
          {members.map((m) => (
            <div key={m.id} className="py-3 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-200">{m.user?.name}</span>
                <span className="text-slate-400 ml-2">{m.user?.phone || m.user?.email}</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded font-bold uppercase text-[10px] bg-slate-800 text-emerald-400 border border-slate-700">
                  {m.role}
                </span>
                <span className="text-[10px] text-slate-400">
                  Joined {new Date(m.joinedAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Add Staff Member Form (OWNER only) */}
        {activeRole === 'OWNER' && (
          <div className="border-t border-slate-800 pt-4">
            <h3 className="text-xs font-bold text-slate-300 mb-3 flex items-center space-x-1.5">
              <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
              <span>{language === 'hi' ? 'नया स्टाफ जोड़ें' : 'Add New Staff Member'}</span>
            </h3>

            <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Staff Name"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <input
                type="tel"
                required
                placeholder="10-digit Phone"
                value={staffPhone}
                onChange={(e) => setPhoneInputSafe(e.target.value, setStaffPhone)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as any)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="CASHIER">CASHIER (POS Only)</option>
                <option value="STAFF">STAFF (Operations)</option>
                <option value="MANAGER">MANAGER (All except Owner)</option>
              </select>
              <input
                type="password"
                required
                placeholder="Temp Password"
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <div className="sm:col-span-4 flex justify-end">
                <button
                  type="submit"
                  disabled={isAddingStaff}
                  className="bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-slate-700 text-xs font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  {isAddingStaff ? t('loading') : '+ Add Staff Member'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

function setPhoneInputSafe(val: string, setter: (s: string) => void) {
  const digits = val.replace(/\D/g, '').slice(0, 10);
  setter(digits);
}
