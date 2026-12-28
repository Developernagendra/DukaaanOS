import React, { useState, useEffect } from 'react';
import { X, User, Phone, MapPin, CreditCard, FileText, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Button } from './ui/index.js';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string | null;
  notes?: string | null;
  currentBalance: number;
  pendingOrderAmount?: number;
  outstandingTotal?: number;
  totalPurchases?: number;
  onlineOrdersCount?: number;
  isPhoneVerified?: boolean;
  creditLimit: number;
  isActive: boolean;
  totalSalesCount?: number;
  lastPurchaseDate?: string | null;
  createdAt?: string;
  onlineOrders?: Array<{
    id: string;
    orderNumber: string;
    totalAmount: number;
    paymentMethod: string;
    paymentStatus: string;
    status: string;
    fulfillmentType: string;
    itemsCount: number;
    createdAt: string;
  }>;
}

interface CustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer?: Customer | null;
  onSuccess: (savedCustomer: Customer) => void;
}

export const CustomerModal: React.FC<CustomerModalProps> = ({
  isOpen,
  onClose,
  customer,
  onSuccess,
}) => {
  const { language } = useLanguage();
  const isEdit = Boolean(customer);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (customer) {
      setName(customer.name || '');
      setPhone(customer.phone || '');
      setAddress(customer.address || '');
      setNotes(customer.notes || '');
      setCreditLimit(customer.creditLimit ? String(customer.creditLimit) : '');
      setOpeningBalance('');
    } else {
      setName('');
      setPhone('');
      setAddress('');
      setNotes('');
      setCreditLimit('');
      setOpeningBalance('');
    }
    setError(null);
  }, [customer, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const rawPhone = phone.trim().replace(/[\s\-()]/g, '');
    const normalizedPhone = rawPhone.startsWith('+91')
      ? rawPhone.slice(3)
      : rawPhone.startsWith('91') && rawPhone.length === 12
      ? rawPhone.slice(2)
      : rawPhone.startsWith('0') && rawPhone.length === 11
      ? rawPhone.slice(1)
      : rawPhone.replace(/\D/g, '');

    if (name.trim().length < 2) {
      setError(
        language === 'hi'
          ? 'ग्राहक का नाम कम से कम 2 अक्षरों का होना चाहिए'
          : 'Customer name must be at least 2 characters'
      );
      return;
    }

    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      setError(
        language === 'hi'
          ? 'कृपया वैध 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें (6-9 से शुरू)'
          : 'Please enter a valid 10-digit Indian mobile number (starts with 6-9)'
      );
      return;
    }

    const parsedLimit = creditLimit ? parseFloat(creditLimit) : 0;
    if (isNaN(parsedLimit) || parsedLimit < 0) {
      setError(language === 'hi' ? 'उधारी सीमा ऋणात्मक नहीं हो सकती' : 'Credit limit cannot be negative');
      return;
    }

    const parsedOpening = openingBalance ? parseFloat(openingBalance) : 0;
    if (!isEdit && (isNaN(parsedOpening) || parsedOpening < 0)) {
      setError(language === 'hi' ? 'शुरुआती बकाया ऋणात्मक नहीं हो सकता' : 'Opening balance cannot be negative');
      return;
    }

    try {
      setLoading(true);

      const payload: any = {
        name: name.trim(),
        phone: normalizedPhone,
        address: address.trim() || undefined,
        notes: notes.trim() || undefined,
        creditLimit: parsedLimit,
      };

      if (!isEdit && parsedOpening > 0) {
        payload.openingBalance = parsedOpening;
      }

      let res: Customer;
      if (isEdit && customer) {
        res = await apiRequest<Customer>(`/customers/${customer.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        res = await apiRequest<Customer>('/customers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      onSuccess(res);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save customer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-lg shadow-xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isEdit ? (language === 'hi' ? 'ग्राहक जानकारी बदलें' : 'Edit Customer') : (language === 'hi' ? 'नया ग्राहक जोड़ें' : 'Add New Customer')}
              </h3>
              <p className="text-xs text-slate-500">
                {language === 'hi' ? 'नाम, मोबाइल नंबर और उधारी सीमा दर्ज करें' : 'Enter profile details, mobile and credit limit'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start space-x-2 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
              <span>{language === 'hi' ? 'ग्राहक का नाम' : 'Customer Name'} *</span>
              <span className="text-[10px] text-slate-400 font-normal">{language === 'hi' ? 'अनिवार्य' : 'Required'}</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={language === 'hi' ? 'जैसे: राजेश कुमार' : 'e.g. Rajesh Kumar'}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
              <span>{language === 'hi' ? '10-अंकों का मोबाइल नंबर' : '10-Digit Mobile Number'} *</span>
              <span className="text-[10px] text-slate-400 font-normal">{language === 'hi' ? 'बिना +91 के' : 'Without +91'}</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="9876543210"
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {language === 'hi' ? 'उधारी सीमा (₹)' : 'Credit Limit (₹)'}
              </label>
              <div className="relative">
                <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  placeholder="5000"
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 font-mono transition-colors"
                />
              </div>
            </div>

            {!isEdit && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  {language === 'hi' ? 'शुरुआती उधारी (₹)' : 'Opening Balance (₹)'}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">₹</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    placeholder="0"
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 font-mono transition-colors"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              {language === 'hi' ? 'पता / मोहल्ला' : 'Address / Locality'}
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={language === 'hi' ? 'मकान नं, गली या लैंडमार्क...' : 'House no, street, locality...'}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              {language === 'hi' ? 'टिप्पणी (वैकल्पिक)' : 'Notes (Optional)'}
            </label>
            <div className="relative">
              <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={language === 'hi' ? 'दुकानदार की निजी टिप्पणी...' : 'e.g. Regular milk customer...'}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
              />
            </div>
          </div>

          <div className="pt-2 flex space-x-3">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={onClose}
            >
              {language === 'hi' ? 'रद्द करें' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="flex-1"
              isLoading={loading}
            >
              {isEdit
                ? language === 'hi'
                  ? 'सुरक्षित करें'
                  : 'Save Changes'
                : language === 'hi'
                ? 'ग्राहक जोड़ें'
                : 'Add Customer'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
