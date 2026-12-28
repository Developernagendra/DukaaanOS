import React, { useState, useEffect, useCallback } from 'react';
import {
  Users, UserPlus, Shield, Crown, Eye, Package, Receipt, BarChart3,
  AlertCircle, CheckCircle2, MoreVertical, X, ChevronDown,
  UserMinus, Pause, Play, Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';
import { Badge, Button, Card } from '../components/ui/index.js';

interface StaffMember {
  id: string;
  userId: string;
  role: string;
  status: string;
  permissions: string[] | null;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  };
  roleInfo: {
    label: string;
    labelHi: string;
    description: string;
    descriptionHi: string;
  };
}

const ROLE_OPTIONS = [
  { value: 'MANAGER', label: 'Manager', labelHi: 'मैनेजर', icon: Shield, badgeVariant: 'info' as const },
  { value: 'CASHIER', label: 'Cashier', labelHi: 'कैशियर', icon: Receipt, badgeVariant: 'warning' as const },
  { value: 'STAFF', label: 'Staff', labelHi: 'स्टाफ', icon: Users, badgeVariant: 'neutral' as const },
  { value: 'INVENTORY_STAFF', label: 'Inventory Staff', labelHi: 'स्टॉक कर्मचारी', icon: Package, badgeVariant: 'neutral' as const },
  { value: 'REPORTS_VIEWER', label: 'Reports Viewer', labelHi: 'रिपोर्ट दर्शक', icon: BarChart3, badgeVariant: 'neutral' as const },
];

function getRoleBadge(role: string) {
  if (role === 'OWNER') return { badgeVariant: 'success' as const, icon: Crown, label: 'Owner', labelHi: 'मालिक' };
  return ROLE_OPTIONS.find(r => r.value === role) || ROLE_OPTIONS[2];
}

export const Staff: React.FC = () => {
  const { activeShop, activeRole } = useAuth();
  const { language, t } = useLanguage();

  const [members, setMembers] = useState<StaffMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add form
  const [showAddForm, setShowAddForm] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState('CASHIER');
  const [staffPassword, setStaffPassword] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  // Action menus
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [roleChangeTarget, setRoleChangeTarget] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const isOwner = activeRole === 'OWNER';

  const fetchStaff = useCallback(async () => {
    if (!activeShop) return;
    try {
      setIsLoading(true);
      const data = await apiRequest(`/staff`);
      setMembers(data);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to load staff' });
    } finally {
      setIsLoading(false);
    }
  }, [activeShop]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop) return;
    setIsAdding(true);
    setStatusMsg(null);
    try {
      await apiRequest('/staff', {
        method: 'POST',
        body: JSON.stringify({
          name: staffName,
          phone: staffPhone,
          email: staffEmail || undefined,
          role: staffRole,
          password: staffPassword,
        }),
      });
      setStaffName('');
      setStaffPhone('');
      setStaffEmail('');
      setStaffPassword('');
      setStaffRole('CASHIER');
      setShowAddForm(false);
      setStatusMsg({
        type: 'success',
        text: language === 'hi' ? 'स्टाफ सदस्य सफलतापूर्वक जोड़ा गया!' : 'Staff member added successfully!',
      });
      fetchStaff();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to add staff' });
    } finally {
      setIsAdding(false);
    }
  };

  const handleChangeRole = async (memberId: string, newRole: string) => {
    setActionLoading(memberId);
    setStatusMsg(null);
    try {
      await apiRequest(`/staff/${memberId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: newRole }),
      });
      setRoleChangeTarget(null);
      setStatusMsg({
        type: 'success',
        text: language === 'hi' ? 'भूमिका सफलतापूर्वक बदली गई!' : 'Role updated successfully!',
      });
      fetchStaff();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleStatus = async (memberId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const confirmMsg = newStatus === 'SUSPENDED' ? t('confirmSuspend') : undefined;
    if (confirmMsg && !window.confirm(confirmMsg)) return;

    setActionLoading(memberId);
    setStatusMsg(null);
    try {
      await apiRequest(`/staff/${memberId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      setStatusMsg({
        type: 'success',
        text: newStatus === 'ACTIVE'
          ? (language === 'hi' ? 'स्टाफ सक्रिय किया गया' : 'Staff member activated')
          : (language === 'hi' ? 'स्टाफ निलंबित किया गया' : 'Staff member suspended'),
      });
      fetchStaff();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setActionLoading(null);
      setActiveMenu(null);
    }
  };

  const handleRemoveStaff = async (memberId: string) => {
    if (!window.confirm(t('confirmRemove'))) return;

    setActionLoading(memberId);
    setStatusMsg(null);
    try {
      await apiRequest(`/staff/${memberId}`, { method: 'DELETE' });
      setStatusMsg({
        type: 'success',
        text: language === 'hi' ? 'स्टाफ को दुकान से हटा दिया गया' : 'Staff member removed from shop',
      });
      fetchStaff();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setActionLoading(null);
      setActiveMenu(null);
    }
  };

  const safePhoneInput = (val: string) => val.replace(/\D/g, '').slice(0, 10);

  const activeCount = members.filter(m => m.status === 'ACTIVE').length;
  const suspendedCount = members.filter(m => m.status === 'SUSPENDED').length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{t('staffTitle')}</h1>
            <Badge variant="neutral">
              {members.length} Members
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">{t('staffSubtitle')}</p>
        </div>
        {isOwner && (
          <Button
            variant="primary"
            onClick={() => setShowAddForm(!showAddForm)}
          >
            <UserPlus className="w-4 h-4 mr-1.5" />
            <span>{t('addStaff')}</span>
          </Button>
        )}
      </div>

      {/* Status Message */}
      {statusMsg && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center space-x-2 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
          )}
          <span className="font-medium">{statusMsg.text}</span>
          <button onClick={() => setStatusMsg(null)} className="ml-auto text-slate-400 hover:text-slate-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">{t('totalStaff')}</p>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-1">{members.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">{t('staffActive')}</p>
          <p className="text-2xl font-bold font-mono text-emerald-600 mt-1">{activeCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">{t('staffSuspended')}</p>
          <p className="text-2xl font-bold font-mono text-rose-600 mt-1">{suspendedCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">{t('staffLimit')}</p>
          <p className="text-2xl font-bold font-mono text-indigo-600 mt-1">{activeCount} / 3</p>
        </Card>
      </div>

      {/* Add Staff Form (Slide Down) */}
      {showAddForm && isOwner && (
        <Card className="p-6 border-indigo-200 shadow-md">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <UserPlus className="w-4 h-4 text-indigo-600" />
              <span>{language === 'hi' ? 'नया स्टाफ सदस्य जोड़ें' : 'Add New Staff Member'}</span>
            </h2>
            <button onClick={() => setShowAddForm(false)} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleAddStaff} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('staffName')} *</label>
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder={language === 'hi' ? 'जैसे: राजेश कुमार' : 'e.g., Rajesh Kumar'}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('staffPhone')} *</label>
                <input
                  type="tel"
                  required
                  value={staffPhone}
                  onChange={(e) => setStaffPhone(safePhoneInput(e.target.value))}
                  placeholder="9876543210"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 font-mono focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('staffEmail')}</label>
                <input
                  type="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="staff@example.com"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('staffPassword')} *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  placeholder={language === 'hi' ? 'कम से कम 6 अक्षर' : 'Min 6 characters'}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
                />
              </div>
            </div>

            {/* Role Selector Grid */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">{t('staffRole')} *</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {ROLE_OPTIONS.map((r) => {
                  const RIcon = r.icon;
                  const isSelected = staffRole === r.value;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setStaffRole(r.value)}
                      className={`flex flex-col items-center p-3 rounded-xl border text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-indigo-50 border-indigo-600 text-indigo-700 shadow-sm'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <RIcon className={`w-4 h-4 mb-1.5 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                      <span>{language === 'hi' ? r.labelHi : r.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowAddForm(false)}
              >
                {t('cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isAdding}
              >
                <span>{isAdding ? t('loading') : t('addStaff')}</span>
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Staff List */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/50 flex items-center space-x-2">
          <Users className="w-4 h-4 text-indigo-600" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
            {language === 'hi' ? 'टीम के सदस्य' : 'Team Members'}
          </span>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : members.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-500">{t('noStaffYet')}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {members.map((member) => {
              const badge = getRoleBadge(member.role);
              const BadgeIcon = badge.icon;
              const isMenuOpen = activeMenu === member.id;
              const isChangingRole = roleChangeTarget === member.id;
              const isActionLoading = actionLoading === member.id;

              return (
                <div
                  key={member.id}
                  className={`px-5 py-4 flex items-center justify-between gap-4 transition-colors hover:bg-slate-50/70 ${
                    member.status === 'SUSPENDED' ? 'opacity-60' : ''
                  }`}
                >
                  {/* Left: Avatar + Info */}
                  <div className="flex items-center space-x-4 flex-1 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 font-bold text-sm ${
                      member.role === 'OWNER'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}>
                      {member.user.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {member.user.name}
                        </span>
                        {member.status === 'SUSPENDED' && (
                          <Badge variant="danger" size="sm">
                            {t('staffSuspended')}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-mono truncate">
                        {member.user.phone || member.user.email || '—'}
                      </p>
                    </div>
                  </div>

                  {/* Center: Role Badge */}
                  <div className="flex-shrink-0">
                    {isChangingRole ? (
                      <div className="flex items-center space-x-1.5">
                        <select
                          defaultValue={member.role}
                          onChange={(e) => handleChangeRole(member.id, e.target.value)}
                          disabled={isActionLoading}
                          className="bg-white border border-slate-300 rounded-lg text-xs text-slate-800 px-2 py-1.5 focus:outline-none focus:border-indigo-600"
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {language === 'hi' ? r.labelHi : r.label}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => setRoleChangeTarget(null)}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center space-x-1.5">
                        <Badge variant={badge.badgeVariant} size="sm">
                          <BadgeIcon className="w-3 h-3 mr-1" />
                          <span>{language === 'hi' ? badge.labelHi : badge.label}</span>
                        </Badge>
                      </span>
                    )}
                  </div>

                  {/* Right: Joined date + actions */}
                  <div className="flex items-center space-x-3 flex-shrink-0">
                    <span className="text-[11px] text-slate-400 hidden lg:block">
                      {t('staffJoinedDate')} {new Date(member.joinedAt).toLocaleDateString('en-IN')}
                    </span>

                    {/* Action Menu (Owner only, not for self) */}
                    {isOwner && member.role !== 'OWNER' && (
                      <div className="relative">
                        <button
                          onClick={() => setActiveMenu(isMenuOpen ? null : member.id)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                        >
                          {isActionLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                          ) : (
                            <MoreVertical className="w-4 h-4" />
                          )}
                        </button>

                        {isMenuOpen && !isActionLoading && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                            <div className="absolute right-0 top-full mt-1 z-20 w-48 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden py-1">
                              <button
                                onClick={() => { setRoleChangeTarget(member.id); setActiveMenu(null); }}
                                className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                              >
                                <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                                <span>{t('changeRole')}</span>
                              </button>

                              {member.status === 'ACTIVE' ? (
                                <button
                                  onClick={() => handleToggleStatus(member.id, member.status)}
                                  className="w-full text-left px-4 py-2 text-xs text-amber-700 hover:bg-amber-50 flex items-center space-x-2"
                                >
                                  <Pause className="w-3.5 h-3.5 text-amber-600" />
                                  <span>{t('suspendStaff')}</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleToggleStatus(member.id, member.status)}
                                  className="w-full text-left px-4 py-2 text-xs text-emerald-700 hover:bg-emerald-50 flex items-center space-x-2"
                                >
                                  <Play className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>{t('activateStaff')}</span>
                                </button>
                              )}

                              <div className="border-t border-slate-100 my-1" />
                              <button
                                onClick={() => handleRemoveStaff(member.id)}
                                className="w-full text-left px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center space-x-2"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                                <span>{t('removeStaff')}</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Role Permission Reference Card */}
      <Card className="p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center space-x-2">
          <Eye className="w-4 h-4 text-indigo-600" />
          <span>{language === 'hi' ? 'भूमिका व अनुमति संदर्भ' : 'Role & Permission Reference'}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { role: 'OWNER', label: t('roleOwner'), desc: language === 'hi' ? 'सभी सुविधाओं पर पूर्ण अधिकार' : 'Full access to all features', icon: Crown, border: 'border-emerald-200 bg-emerald-50/50 text-emerald-800' },
            { role: 'MANAGER', label: t('roleManager'), desc: language === 'hi' ? 'स्टाफ व सेटिंग्स को छोड़कर सभी कार्य' : 'Everything except staff & settings', icon: Shield, border: 'border-indigo-200 bg-indigo-50/50 text-indigo-800' },
            { role: 'CASHIER', label: t('roleCashier'), desc: language === 'hi' ? 'POS बिलिंग, ग्राहक, भुगतान' : 'POS billing, customers, payments', icon: Receipt, border: 'border-amber-200 bg-amber-50/50 text-amber-800' },
            { role: 'STAFF', label: t('roleStaff'), desc: language === 'hi' ? 'POS, सामान, स्टॉक, ग्राहक' : 'POS, products, stock, customers', icon: Users, border: 'border-slate-200 bg-slate-50 text-slate-800' },
            { role: 'INVENTORY_STAFF', label: t('roleInventoryStaff'), desc: language === 'hi' ? 'सामान, स्टॉक, खरीदारी' : 'Products, stock, purchases', icon: Package, border: 'border-purple-200 bg-purple-50/50 text-purple-800' },
            { role: 'REPORTS_VIEWER', label: t('roleReportsViewer'), desc: language === 'hi' ? 'केवल रिपोर्ट देखना' : 'View-only reports & analytics', icon: BarChart3, border: 'border-teal-200 bg-teal-50/50 text-teal-800' },
          ].map((r) => {
            const RIcon = r.icon;
            return (
              <div key={r.role} className={`p-3.5 rounded-xl border ${r.border}`}>
                <div className="flex items-center space-x-2 mb-1">
                  <RIcon className="w-4 h-4" />
                  <span className="text-xs font-bold">{r.label}</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{r.desc}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Non-owner info */}
      {!isOwner && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start space-x-3">
          <Shield className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-amber-800">{t('ownerOnlyAction')}</p>
            <p className="text-xs text-amber-700 mt-0.5">
              {language === 'hi'
                ? 'स्टाफ जोड़ने, हटाने या भूमिका बदलने के लिए दुकान मालिक से संपर्क करें।'
                : 'Contact the shop owner to add, remove, or change staff roles.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
