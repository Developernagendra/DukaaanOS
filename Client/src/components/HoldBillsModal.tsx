import React from 'react';
import { PauseCircle, Play, Trash2, X, Clock, User, ShoppingBag } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.js';

export interface HeldBill {
  id: string;
  tag: string;
  timestamp: string;
  cart: Array<{
    product: any;
    quantity: number;
    discount: number;
    taxRate: number;
  }>;
  selectedCustomer: any | null;
  billDiscountType: 'FLAT' | 'PERCENTAGE';
  billDiscountValue: number;
  billTaxRate: number;
  saleNotes: string;
  itemCount: number;
  totalAmount: number;
}

interface HoldBillsModalProps {
  isOpen: boolean;
  onClose: () => void;
  heldBills: HeldBill[];
  onResume: (bill: HeldBill) => void;
  onDelete: (billId: string) => void;
  onClearAll: () => void;
}

export const HoldBillsModal: React.FC<HoldBillsModalProps> = ({
  isOpen,
  onClose,
  heldBills,
  onResume,
  onDelete,
  onClearAll,
}) => {
  const { t } = useLanguage();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-50 border-b border-slate-200 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <PauseCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{t('pos.heldBillsTitle')}</h3>
              <p className="text-xs text-slate-500">
                {t('pos.billsOnHold', { count: heldBills.length })}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {heldBills.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg border border-transparent hover:border-rose-200 transition-colors"
              >
                Clear All
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* List of Held Bills */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
          {heldBills.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-2">
              <PauseCircle className="w-12 h-12 stroke-1 mx-auto text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">{t('pos.noHeldBills')}</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                When a customer steps away or needs to grab more items, press <strong>Hold Bill (F7)</strong> to park their cart and serve the next customer.
              </p>
            </div>
          ) : (
            heldBills.map((bill) => (
              <div
                key={bill.id}
                className="p-4 bg-slate-50/70 hover:bg-slate-50 border border-slate-200/90 rounded-xl transition-all shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-bold text-slate-900">{bill.tag}</span>
                      <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
                        ON HOLD
                      </span>
                    </div>

                    <div className="flex items-center space-x-3 text-xs text-slate-500">
                      <span className="flex items-center space-x-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{new Date(bill.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </span>

                      {bill.selectedCustomer ? (
                        <span className="flex items-center space-x-1 text-indigo-700 font-medium">
                          <User className="w-3.5 h-3.5" />
                          <span>{bill.selectedCustomer.name}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">Walk-in</span>
                      )}

                      <span className="flex items-center space-x-1">
                        <ShoppingBag className="w-3.5 h-3.5 text-slate-400" />
                        <span>{bill.itemCount} items</span>
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-lg font-black text-slate-900 font-mono">
                      ₹{bill.totalAmount.toFixed(2)}
                    </div>
                    {bill.billDiscountValue > 0 && (
                      <span className="text-[10px] text-emerald-600 font-semibold">
                        Disc applied
                      </span>
                    )}
                  </div>
                </div>

                {/* Items preview preview */}
                <div className="text-xs text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200/80 font-mono text-[11px] truncate">
                  {bill.cart.map((item) => `${item.product.name} (x${item.quantity})`).join(', ')}
                </div>

                {/* Action buttons */}
                <div className="flex justify-end space-x-2 pt-1 border-t border-slate-200/60">
                  <button
                    type="button"
                    onClick={() => onDelete(bill.id)}
                    className="px-3 py-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg border border-slate-200 transition-colors flex items-center space-x-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('pos.discard')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onResume(bill)}
                    className="px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-all flex items-center space-x-1.5 active:scale-95"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{t('pos.resumeBill')} (F8)</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap gap-2 justify-between items-center text-xs text-slate-500 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <span className="hidden sm:inline">Shortcuts: <strong>F7</strong> to Hold, <strong>F8</strong> to view held bills</span>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
