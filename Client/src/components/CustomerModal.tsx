import React, { useState, useEffect } from 'react';
import { X, User, Phone, MapPin, CreditCard, FileText, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useLanguage } from '../context/LanguageContext.js';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string | null;
  notes?: string | null;
  currentBalance: number;
  creditLimit: number;
  isActive: boolean;
  totalSalesCount?: number;
  lastPurchaseDate?: string | null;
  createdAt?: string;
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

    const cleanPhone = phone.trim().replace(/\D/g, '');
    if (!name.trim()) {
      setError(language === 'hi' ? 'कृपया ग्राहक का नाम दर्ज करें' : 'Customer name is required');
      return;
    }

    if (cleanPhone.length !== 10) {
      setError(
        language === 'hi'
          ? 'कृपया वैध 10 अंकों का मोबाइल नंबर दर्ज करें'
          : 'Please enter a valid 10-digit mobile number'
      );
      return;
    }

    try {
      setLoading(true);

      const payload: any = {
        name: name.trim(),
        phone: cleanPhone,
        address: address.trim() || undefined,
        notes: notes.trim() || undefined,
        creditLimit: creditLimit ? parseFloat(creditLimit) : 0,
      };

      if (!isEdit && openingBalance && parseFloat(openingBalance) > 0) {
        payload.openingBalance = parseFloat(openingBalance);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                {isEdit ? (language === 'hi' ? 'ग्राहक जानकारी बदलें' : 'Edit Customer') : (language === 'hi' ? 'नया ग्राहक जोड़ें' : 'Add New Customer')}
              </h3>
              <p className="text-xs text-slate-400">
                {language === 'hi' ? 'नाम, मोबाइल नंबर और उधारी सीमा दर्ज करें' : 'Enter profile details, mobile and credit limit'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-start space-x-2 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>{language === 'hi' ? 'ग्राहक का नाम' : 'Customer Name'} *</span>
              <span className="text-[10px] text-slate-500">{language === 'hi' ? 'अनिवार्य' : 'Required'}</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={language === 'hi' ? 'जैसे: राजेश कुमार' : 'e.g. Rajesh Kumar'}
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>{language === 'hi' ? '10-अंकों का मोबाइल नंबर' : '10-Digit Mobile Number'} *</span>
              <span className="text-[10px] text-slate-500">{language === 'hi' ? 'बिना +91 के' : 'Without +91'}</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="9876543210"
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                {language === 'hi' ? 'उधारी सीमा (₹)' : 'Credit Limit (₹)'}
              </label>
              <div className="relative">
                <CreditCard className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  placeholder={language === 'hi' ? '0 = कोई सीमा नहीं' : '0 = Unlimited'}
                  className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {!isEdit && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">
                  {language === 'hi' ? 'पुरानी उधारी (₹)' : 'Opening Balance (₹)'}
                </label>
                <div className="relative">
                  <span className="text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold">₹</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    placeholder="0"
                    className="w-full pl-8 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {language === 'hi' ? 'पता / गली मोहल्ला (वैकल्पिक)' : 'Address / Locality (Optional)'}
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={language === 'hi' ? 'गली नं. 4, निकट शिव मंदिर...' : 'Near temple, House #12...'}
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">
              {language === 'hi' ? 'टिप्पणी / नोट्स (वैकल्पिक)' : 'Notes / Remarks (Optional)'}
            </label>
            <div className="relative">
              <FileText className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={language === 'hi' ? 'कोई विशेष पहचान या याद रखने योग्य बात...' : 'Any personal notes or identification...'}
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-sm font-medium transition-colors"
            >
              {language === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-medium transition-colors shadow-lg shadow-emerald-950/50 flex items-center space-x-2 disabled:opacity-50"
            >
              {loading ? (
                <span>{language === 'hi' ? 'सहेज रहे हैं...' : 'Saving...'}</span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isEdit ? (language === 'hi' ? 'अपडेट करें' : 'Update') : (language === 'hi' ? 'ग्राहक जोड़ें' : 'Save Customer')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
