import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  UserPlus,
  Shield,
  CheckCircle2,
  AlertCircle,
  Receipt,
  Building2,
  Phone,
  Mail,
  MapPin,
  Sliders,
  ArrowRight,
  Save,
  Lock,
  Upload,
  Trash2,
  Image as ImageIcon,
  Loader2,
  HelpCircle,
  MessageCircle,
} from 'lucide-react';
import { SUPPORT_CONFIG } from '../config/support.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useToast } from '../context/ToastContext.js';
import { apiRequest } from '../services/api.js';
import { SHOP_CATEGORIES } from '../constants/shopCategories.js';
import { deleteMediaAsset, resolveMediaUrl, uploadMediaAsset } from '../utils/imageUtils.js';
import { Button, Badge, Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/index.js';

export const Settings: React.FC = () => {
  const { activeShop, activeRole, refreshUser } = useAuth();
  const { language, t } = useLanguage();
  const { showToast } = useToast();

  const [name, setName] = useState(activeShop?.name || '');
  const [legalName, setLegalName] = useState(activeShop?.legalName || '');
  const [phone, setPhone] = useState(activeShop?.phone || '');
  const [email, setEmail] = useState(activeShop?.email || '');
  const [address, setAddress] = useState(activeShop?.address || '');
  const [city, setCity] = useState(activeShop?.city || '');
  const [stateName, setStateName] = useState(activeShop?.state || '');
  const [pincode, setPincode] = useState(activeShop?.pincode || '');
  const [category, setCategory] = useState(activeShop?.category || 'Kirana & Grocery');
  const [description, setDescription] = useState(activeShop?.description || '');
  const [logoUrl, setLogoUrl] = useState<string>(activeShop?.logoUrl || '');
  const [bannerUrl, setBannerUrl] = useState<string>(activeShop?.bannerUrl || '');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);
  const [coverBroken, setCoverBroken] = useState(false);
  const [supportsDelivery, setSupportsDelivery] = useState(activeShop?.supportsDelivery !== false);
  const [supportsPickup, setSupportsPickup] = useState(activeShop?.supportsPickup !== false);
  const toSafeNumber = (val: unknown, fallback = 0): number => {
    if (val == null || val === '') return fallback;
    if (typeof val === 'object' && val !== null && '$numberDecimal' in (val as Record<string, unknown>)) {
      const parsed = parseFloat(String((val as { $numberDecimal: string }).$numberDecimal));
      return Number.isFinite(parsed) ? parsed : fallback;
    }
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const [deliveryFee, setDeliveryFee] = useState<number>(toSafeNumber(activeShop?.deliveryFee, 0));
  const [minOrderAmount, setMinOrderAmount] = useState<number>(toSafeNumber(activeShop?.minOrderAmount, 0));
  const [isOpen, setIsOpen] = useState(activeShop?.isOpen !== false);
  const [gstNumber, setGstNumber] = useState(activeShop?.gstNumber || '');
  const [invoicePrefix, setInvoicePrefix] = useState(activeShop?.invoicePrefix || 'INV-');
  const [lowStockAlert, setLowStockAlert] = useState<number>(
    toSafeNumber(activeShop?.lowStockAlertDefault, 5)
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
    setName(activeShop.name || '');
    setLegalName(activeShop.legalName || '');
    setPhone(activeShop.phone || '');
    setEmail(activeShop.email || '');
    setAddress(activeShop.address || '');
    setCity(activeShop.city || '');
    setStateName(activeShop.state || '');
    setPincode(activeShop.pincode || '');
    setCategory(activeShop.category || 'General Store');
    setDescription(activeShop.description || '');
    setLogoUrl(activeShop.logoUrl || '');
    setBannerUrl(activeShop.bannerUrl || '');
    setLogoBroken(false);
    setCoverBroken(false);
    setSupportsDelivery(activeShop.supportsDelivery !== false);
    setSupportsPickup(activeShop.supportsPickup !== false);
    setDeliveryFee(toSafeNumber(activeShop.deliveryFee, 0));
    setMinOrderAmount(toSafeNumber(activeShop.minOrderAmount, 0));
    setIsOpen(activeShop.isOpen !== false);
    setGstNumber(activeShop.gstNumber || '');
    setInvoicePrefix(activeShop.invoicePrefix || 'INV-');
    setLowStockAlert(toSafeNumber(activeShop.lowStockAlertDefault, 5));

    const fetchMembers = async () => {
      try {
        const data = await apiRequest(`/shops/${activeShop.id}/members`);
        setMembers(data || []);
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
          city: city || null,
          state: stateName || null,
          pincode: pincode || null,
          category: category || null,
          description: description || null,
          supportsDelivery,
          supportsPickup,
          deliveryFee: Number(deliveryFee),
          minOrderAmount: Number(minOrderAmount),
          isOpen,
          gstNumber: gstNumber || null,
          invoicePrefix,
          lowStockAlertDefault: Number(lowStockAlert),
          language,
        }),
      });
      await refreshUser();
      setStatusMsg({
        type: 'success',
        text: language === 'hi' ? 'दुकान की सेटिंग्स सफलतापूर्वक सहेजी गईं!' : 'Shop settings saved successfully!',
      });
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err.message || (language === 'hi' ? 'दुकान की जानकारी अपडेट करने में विफल' : 'Failed to update shop profile'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleShopMediaUpload = async (
    kind: 'logo' | 'cover',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeShop || activeRole !== 'OWNER') return;

    const setBusy = kind === 'logo' ? setUploadingLogo : setUploadingCover;
    const prevUrl = kind === 'logo' ? logoUrl : bannerUrl;
    const folder = kind === 'logo' ? 'shop-logos' : 'shop-covers';

    setBusy(true);
    setStatusMsg(null);
    try {
      const uploaded = await uploadMediaAsset(file, folder);
      const patchPayload = kind === 'logo' ? { logoUrl: uploaded.url } : { bannerUrl: uploaded.url };
      await apiRequest(`/shops/${activeShop.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patchPayload),
      });

      if (prevUrl && prevUrl !== uploaded.url) {
        await deleteMediaAsset(prevUrl);
      }

      if (kind === 'logo') {
        setLogoUrl(uploaded.url);
        setLogoBroken(false);
      } else {
        setBannerUrl(uploaded.url);
        setCoverBroken(false);
      }
      await refreshUser();
      showToast(
        kind === 'logo' ? 'Shop logo uploaded & saved!' : 'Shop cover photo uploaded & saved!',
        'success'
      );
    } catch (err: any) {
      const msg = err?.message || `Failed to upload shop ${kind}`;
      showToast(msg, 'error');
      setStatusMsg({ type: 'error', text: msg });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveShopMedia = async (kind: 'logo' | 'cover') => {
    if (!activeShop || activeRole !== 'OWNER') return;
    const prevUrl = kind === 'logo' ? logoUrl : bannerUrl;
    if (!prevUrl) return;

    const setBusy = kind === 'logo' ? setUploadingLogo : setUploadingCover;
    setBusy(true);
    try {
      await apiRequest(`/shops/${activeShop.id}`, {
        method: 'PATCH',
        body: JSON.stringify(kind === 'logo' ? { logoUrl: null } : { bannerUrl: null }),
      });
      await deleteMediaAsset(prevUrl);
      if (kind === 'logo') setLogoUrl('');
      else setBannerUrl('');
      await refreshUser();
      showToast(kind === 'logo' ? 'Shop logo removed' : 'Shop cover photo removed', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Could not remove image', 'error');
    } finally {
      setBusy(false);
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
      setMembers((prev) => [...prev, newMember]);
      setStaffName('');
      setStaffPhone('');
      setStaffPassword('');
      setStatusMsg({
        type: 'success',
        text: language === 'hi' ? 'नया स्टाफ सदस्य सफलतापूर्वक जोड़ा गया!' : 'Staff member added successfully!',
      });
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err.message || (language === 'hi' ? 'स्टाफ सदस्य जोड़ने में विफल' : 'Failed to add staff member'),
      });
    } finally {
      setIsAddingStaff(false);
    }
  };

  const isOwner = activeRole === 'OWNER';

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Store className="w-6 h-6 text-indigo-600" />
            <span>{language === 'hi' ? 'दुकान की सेटिंग्स व प्राथमिकताएं' : 'Shop Settings & Preferences'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {language === 'hi'
              ? 'दुकान का विवरण, बिलिंग प्रीफिक्स, इन्वेंट्री थ्रेशोल्ड और टीम अनुमतियां कॉन्फ़िगर करें।'
              : 'Configure your shop profile, billing series, inventory alerts, and team credentials.'}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Badge variant={isOwner ? 'indigo' : 'neutral'} size="md">
            <Shield className="w-3.5 h-3.5 mr-1" />
            {activeRole || 'STAFF'}
          </Badge>
        </div>
      </div>

      {/* Alert Feedback Banner */}
      {statusMsg && (
        <div
          className={`p-4 rounded-xl text-xs sm:text-sm flex items-center space-x-3 transition-all ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          )}
          <span className="font-medium">{statusMsg.text}</span>
        </div>
      )}

      {/* Shop Profile & Billing Form */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        {/* Section 1: General Business Identity */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle>{language === 'hi' ? 'दुकान का परिचय व विवरण' : 'Shop Identity & Contact'}</CardTitle>
                  <CardDescription>
                    {language === 'hi'
                      ? 'ग्राहकों और रसीदों पर दिखाई देने वाली आपकी दुकान की आधिकारिक जानकारी।'
                      : 'Official shop details shown on receipts, estimates, and customer SMS.'}
                  </CardDescription>
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t('shopName')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    disabled={!isOwner}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sharma Kirana Store"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t('legalName')} <span className="text-xs text-slate-400 font-normal">({language === 'hi' ? 'वैकल्पिक' : 'Optional'})</span>
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    placeholder="e.g. Sharma Enterprises Pvt Ltd"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t('phoneNumber')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    disabled={!isOwner}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t('emailAddress')} <span className="text-xs text-slate-400 font-normal">({language === 'hi' ? 'वैकल्पिक' : 'Optional'})</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    disabled={!isOwner}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="support@dukaan.com"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t('shopAddress')}
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                <textarea
                  rows={2}
                  disabled={!isOwner}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Shop No., Market Street, City, State, PIN code"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition disabled:bg-slate-100 disabled:text-slate-500 resize-none"
                />
              </div>
            </div>

            {/* Marketplace Storefront Configuration */}
            <div className="pt-4 border-t border-slate-100 space-y-5">
              {/* Shop Logo & Cover Photo Uploader */}
              <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/50 via-white to-slate-50 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-emerald-600" />
                      <span>Shop Logo &amp; Cover Photo (Storefront Photography)</span>
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Upload authentic photos of your shopfront and brand logo. Images are automatically compressed for fast loading.
                    </p>
                  </div>
                </div>

                {/* Live Storefront Card Preview */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                  <div className="relative h-36 sm:h-44 bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#0F766E] flex items-center justify-center overflow-hidden">
                    {bannerUrl && !coverBroken ? (
                      <img
                        src={resolveMediaUrl(bannerUrl) || ''}
                        alt={`${name || 'Shop'} Cover`}
                        onError={() => setCoverBroken(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center text-emerald-100/85 px-4">
                        <ImageIcon className="w-8 h-8 mx-auto mb-1 opacity-75" />
                        <p className="text-xs font-semibold">No Cover Photo Uploaded Yet</p>
                        <p className="text-[11px] opacity-75">Recommended wide landscape photo (16:9)</p>
                      </div>
                    )}

                    {/* Cover Controls Overlay */}
                    {isOwner && (
                      <div className="absolute top-3 right-3 flex items-center gap-2">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-slate-800 text-xs font-bold shadow-md transition-all">
                          {uploadingCover ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                          ) : (
                            <Upload className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                          <span>{uploadingCover ? 'Uploading...' : bannerUrl ? 'Replace Cover' : 'Upload Cover'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            disabled={uploadingCover}
                            onChange={(e) => handleShopMediaUpload('cover', e)}
                            className="hidden"
                          />
                        </label>
                        {bannerUrl && (
                          <button
                            type="button"
                            disabled={uploadingCover}
                            onClick={() => handleRemoveShopMedia('cover')}
                            className="p-1.5 rounded-xl bg-rose-600/95 hover:bg-rose-700 text-white shadow-md transition-colors"
                            title="Remove cover photo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Overlapping Logo Preview + Controls */}
                  <div className="px-4 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div className="flex items-end gap-3.5 -mt-8 relative z-10">
                      <div className="w-20 h-20 rounded-2xl bg-white border-4 border-white shadow-lg flex items-center justify-center overflow-hidden shrink-0">
                        {logoUrl && !logoBroken ? (
                          <img
                            src={resolveMediaUrl(logoUrl) || ''}
                            alt={`${name || 'Shop'} Logo`}
                            onError={() => setLogoBroken(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-extrabold text-xl">
                            {(name || 'D').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="pb-1 min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{name || 'Your Shop Name'}</p>
                        <p className="text-[11px] text-slate-500">
                          {logoUrl ? 'Shop logo active' : 'Square logo (1:1) recommended'}
                        </p>
                      </div>
                    </div>

                    {isOwner && (
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all">
                          {uploadingLogo ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>{uploadingLogo ? 'Uploading...' : logoUrl ? 'Replace Logo' : 'Upload Logo'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            disabled={uploadingLogo}
                            onChange={(e) => handleShopMediaUpload('logo', e)}
                            className="hidden"
                          />
                        </label>
                        {logoUrl && (
                          <button
                            type="button"
                            disabled={uploadingLogo}
                            onClick={() => handleRemoveShopMedia('logo')}
                            className="px-2.5 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-colors"
                          >
                            Remove Logo
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Marketplace Storefront & Verification</h3>
                  <p className="text-xs text-slate-500">
                    Status:{' '}
                    <span className="font-bold text-indigo-600">
                      {activeShop?.isVerified ? 'VERIFIED' : (activeShop?.verificationStatus || 'UNVERIFIED')}
                    </span>
                  </p>
                </div>
                {isOwner && !activeShop?.isVerified && activeShop?.verificationStatus !== 'PENDING' && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={async () => {
                      if (!activeShop) return;
                      await apiRequest(`/shops/${activeShop.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ requestVerification: true }),
                      });
                      await refreshUser();
                      setStatusMsg({ type: 'success', text: 'Verification request submitted for platform review.' });
                    }}
                  >
                    Request Store Verification
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Jaipur"
                    className="saas-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g. Rajasthan"
                    className="saas-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="e.g. 302001"
                    className="saas-input w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Store Category</label>
                  <select
                    disabled={!isOwner}
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="saas-input w-full cursor-pointer"
                  >
                    {!SHOP_CATEGORIES.some((c) => c.value === category) && category && (
                      <option value={category}>{category}</option>
                    )}
                    {SHOP_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Fee (₹)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={!isOwner}
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(Number(e.target.value))}
                    className="saas-input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Minimum Order (₹)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={!isOwner}
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                    className="saas-input w-full"
                  />
                </div>
              </div>

              <input
                type="text"
                disabled={!isOwner}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short marketplace storefront tagline (e.g. Fresh groceries delivered in 30 mins)"
                className="saas-input w-full"
              />

              <div className="flex flex-wrap gap-5 text-xs font-semibold text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" disabled={!isOwner} checked={isOpen} onChange={(e) => setIsOpen(e.target.checked)} />
                  Store Open for Online Orders
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" disabled={!isOwner} checked={supportsDelivery} onChange={(e) => setSupportsDelivery(e.target.checked)} />
                  Offers Local Delivery
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" disabled={!isOwner} checked={supportsPickup} onChange={(e) => setSupportsPickup(e.target.checked)} />
                  Offers Store Pickup
                </label>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Section 2: Invoice & Inventory Configuration */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <CardTitle>{language === 'hi' ? 'बिलिंग व स्टॉक सेटिंग्स' : 'Billing & Inventory Defaults'}</CardTitle>
                <CardDescription>
                  {language === 'hi'
                    ? 'जीएसटी नंबर, रसीद सीरियल प्रीफिक्स और स्टॉक अलर्ट सीमा निर्धारित करें।'
                    : 'Set GSTIN for tax invoices, bill series prefix, and minimum stock threshold.'}
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t('gstOptional')}
                </label>
                <input
                  type="text"
                  disabled={!isOwner}
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                  placeholder="22AAAAA0000A1Z5"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition disabled:bg-slate-100 disabled:text-slate-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  {language === 'hi' ? '15 अक्षरों का जीएसटी पहचान संख्या।' : '15-character Goods & Services Tax PIN.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5 text-slate-400" />
                  <span>{t('invoicePrefix')}</span>
                </label>
                <input
                  type="text"
                  disabled={!isOwner}
                  value={invoicePrefix}
                  onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                  placeholder="INV-"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition disabled:bg-slate-100 disabled:text-slate-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  {language === 'hi' ? 'उदाहरण: INV-2026-0001' : 'Prefix for generated order numbers.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {language === 'hi' ? 'कम स्टॉक चेतावनी थ्रेशोल्ड' : 'Low Stock Warning Threshold'}
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!isOwner}
                  value={lowStockAlert}
                  onChange={(e) => setLowStockAlert(Number(e.target.value))}
                  placeholder="5"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none transition disabled:bg-slate-100 disabled:text-slate-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  {language === 'hi' ? 'इस संख्या से कम स्टॉक होने पर अलर्ट मिलेगा।' : 'Items under this quantity trigger low stock badges.'}
                </p>
              </div>
            </div>

            {isOwner && (
              <div className="pt-3 flex justify-end">
                <Button
                  type="submit"
                  disabled={isSaving}
                  isLoading={isSaving}
                  variant="primary"
                  size="md"
                >
                  <Save className="w-4 h-4 mr-1.5" />
                  {isSaving ? t('loading') : (language === 'hi' ? 'सेटिंग्स सुरक्षित करें' : 'Save Changes')}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </form>

      {/* Section 3: Staff Members & Roles Overview */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <CardTitle>{language === 'hi' ? 'स्टाफ सदस्य व अनुमतियां' : 'Staff Members & Credentials'}</CardTitle>
                <CardDescription>
                  {language === 'hi'
                    ? 'आपकी दुकान पर काम करने वाले सभी सहायकों और कैशियरों की सूची।'
                    : 'Manage active operators, roles, and terminal access credentials.'}
                </CardDescription>
              </div>
            </div>
            <Link
              to="/staff"
              className="inline-flex items-center text-xs font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100/80 px-3 py-1.5 rounded-lg transition"
            >
              <span>{language === 'hi' ? 'संपूर्ण स्टाफ पेज खोलें' : 'Manage Full Staff Directory'}</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-2">
          {/* Members List */}
          <div className="border border-slate-200/80 rounded-xl overflow-hidden divide-y divide-slate-100">
            {members.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {language === 'hi' ? 'कोई अन्य स्टाफ सदस्य दर्ज नहीं है।' : 'No other staff members found.'}
              </div>
            ) : (
              members.map((m) => (
                <div key={m.id} className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white hover:bg-slate-50/60 transition">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 text-sm">{m.user?.name || 'Staff User'}</span>
                      <Badge
                        variant={
                          m.role === 'OWNER'
                            ? 'indigo'
                            : m.role === 'MANAGER'
                            ? 'emerald'
                            : m.role === 'CASHIER'
                            ? 'amber'
                            : 'neutral'
                        }
                        size="sm"
                      >
                        {m.role}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      {m.user?.phone || m.user?.email || 'No phone recorded'}
                    </p>
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-2">
                    <span>{language === 'hi' ? 'शामिल हुए' : 'Joined'}: {new Date(m.joinedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Quick Add Staff Form for Owner */}
          {isOwner && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 sm:p-5">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-indigo-600" />
                <span>{language === 'hi' ? 'त्वरित नया स्टाफ जोड़ें' : 'Quick Add Staff Member'}</span>
              </h3>

              <form onSubmit={handleAddStaff} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {language === 'hi' ? 'नाम' : 'Staff Name'} *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ramesh Kumar"
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {language === 'hi' ? '10-अंक का मोबाइल नंबर' : '10-digit Phone'} *
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        placeholder="9876543210"
                        value={staffPhone}
                        onChange={(e) => setPhoneInputSafe(e.target.value, setStaffPhone)}
                        className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {language === 'hi' ? 'भूमिका (Role)' : 'Assigned Role'}
                    </label>
                    <select
                      value={staffRole}
                      onChange={(e) => setStaffRole(e.target.value as any)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none"
                    >
                      <option value="CASHIER">CASHIER (POS Only)</option>
                      <option value="STAFF">STAFF (Operations)</option>
                      <option value="MANAGER">MANAGER (All except Owner)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {language === 'hi' ? 'अस्थायी पासवर्ड' : 'Temp Password'} *
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        placeholder="••••••••"
                        value={staffPassword}
                        onChange={(e) => setStaffPassword(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <Button
                    type="submit"
                    disabled={isAddingStaff}
                    isLoading={isAddingStaff}
                    variant="secondary"
                    size="sm"
                  >
                    <UserPlus className="w-3.5 h-3.5 mr-1" />
                    {isAddingStaff ? t('loading') : (language === 'hi' ? 'स्टाफ जोड़ें' : 'Create Staff Member')}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </CardContent>
      </Card>

      {/* DukaanOS Help & Support Card */}
      <Card>
        <CardContent className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">
                {language === 'hi' ? 'DukaanOS मदद व सपोर्ट' : 'DukaanOS Help & Support'}
              </h3>
              <p className="text-xs text-slate-600">
                {language === 'hi'
                  ? 'बिलिंग, स्टॉक, खाता या सेटिंग्स में किसी भी मदद के लिए संपर्क करें।'
                  : 'Need assistance with billing, inventory, Khata, or shop settings? Contact our support team.'}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-700 pt-0.5">
                <a
                  href={SUPPORT_CONFIG.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#128C7E] hover:text-[#25D366] hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>{SUPPORT_CONFIG.whatsappDisplayNumber}</span>
                </a>
                <a
                  href={SUPPORT_CONFIG.mailtoUrl}
                  className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                >
                  <Mail className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{SUPPORT_CONFIG.email}</span>
                </a>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={SUPPORT_CONFIG.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Chat with DukaanOS Support on WhatsApp at ${SUPPORT_CONFIG.whatsappDisplayNumber}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold shadow-xs transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
            <a
              href={SUPPORT_CONFIG.mailtoUrl}
              aria-label={`Email DukaanOS Support at ${SUPPORT_CONFIG.email}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-bold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email</span>
            </a>
            <Link
              to="/marketplace/support"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold transition-colors"
            >
              <span>{language === 'hi' ? 'हेल्प सेंटर' : 'Help Center'}</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

function setPhoneInputSafe(val: string, setter: (s: string) => void) {
  const digits = val.replace(/\D/g, '').slice(0, 10);
  setter(digits);
}
