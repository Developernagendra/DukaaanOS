import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Printer,
  ShoppingCart,
  AlertCircle,
  RotateCcw,
  CreditCard,
  PackageCheck,
  FileText,
  Download,
  Eye,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from '../context/ToastContext.js';
import { SupplierPaymentModal } from './SupplierPaymentModal.js';
import { SupplierPaymentSlipModal } from './SupplierPaymentSlipModal.js';
import {
  fetchDisbursementVoucher,
  printDisbursementVoucher,
  downloadDisbursementVoucherPdf,
  formatVoucherCurrency,
  getPaymentMethodLabel,
} from '../utils/printVoucher.js';
import { ReceiveGoodsModal } from './ReceiveGoodsModal.js';
import { ReturnGoodsModal } from './ReturnGoodsModal.js';
import { Button, Badge } from './ui/index.js';

interface PurchaseDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchaseId: string | null;
  onRefreshList?: () => void;
}

export const PurchaseDetailModal: React.FC<PurchaseDetailModalProps> = ({
  isOpen,
  onClose,
  purchaseId,
  onRefreshList,
}) => {
  const { activeShop } = useAuth();
  const { showToast } = useToast();
  const printRef = useRef<HTMLDivElement>(null);

  const [purchase, setPurchase] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ITEMS' | 'RECEIPTS' | 'RETURNS' | 'VOUCHERS'>('ITEMS');

  // Voucher preview / direct print / PDF state
  const [selectedVoucherPaymentId, setSelectedVoucherPaymentId] = useState<string | null>(null);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [voucherBusyId, setVoucherBusyId] = useState<string | null>(null);

  // Cancellation state
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);

  // Modals state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);

  const fetchPurchaseDetails = async () => {
    if (!purchaseId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await apiRequest<any>(`/purchases/${purchaseId}`);
      setPurchase(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load purchase details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && purchaseId) {
      fetchPurchaseDetails();
      setActiveTab('ITEMS');
    }
  }, [isOpen, purchaseId]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleCancelPurchase = async () => {
    if (!cancelReason.trim()) {
      showToast('Please provide a valid cancellation reason.', 'error');
      return;
    }

    try {
      setCancelLoading(true);
      await apiRequest(`/purchases/${purchaseId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      setIsCancelConfirmOpen(false);
      fetchPurchaseDetails();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      showToast(err.message || 'Failed to cancel purchase', 'error');
    } finally {
      setCancelLoading(false);
    }
  };

  const isCancelled = purchase?.status === 'CANCELLED';
  const hasDue = purchase && Number(purchase.dueAmount) > 0;

  // Determine eligible actions
  const canReceiveGoods =
    !isCancelled &&
    ['DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED'].includes(purchase?.status || '');

  const totalReceivedUnits = (purchase?.items || []).reduce(
    (acc: number, it: any) => acc + (Number(it.receivedQuantity) || 0),
    0
  );
  const canReturnGoods = !isCancelled && totalReceivedUnits > 0;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return <Badge variant="neutral" size="sm">Draft PO</Badge>;
      case 'ORDERED':
        return <Badge variant="warning" size="sm">Order Placed</Badge>;
      case 'PARTIALLY_RECEIVED':
        return <Badge variant="indigo" size="sm">Partially Received</Badge>;
      case 'RECEIVED':
      case 'COMPLETED':
        return <Badge variant="success" size="sm">Fully Received</Badge>;
      case 'CANCELLED':
        return <Badge variant="danger" size="sm">Cancelled / Void</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{status}</Badge>;
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-4xl bg-white border border-slate-200/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between print:hidden">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    Purchase Order #{purchase?.invoiceNumber || '...'}
                  </h2>
                  {purchase && getStatusBadge(purchase.status)}
                </div>
                <p className="text-xs text-slate-500">
                  {purchase?.supplier?.name ? `Vendor: ${purchase.supplier.name}` : 'Direct Cash Vendor'}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
              >
                <Printer className="w-3.5 h-3.5 mr-1.5" />
                <span>Print</span>
              </Button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick Action Ribbon */}
          {!loading && purchase && !isCancelled && (
            <div className="px-6 py-2.5 bg-slate-50/50 border-b border-slate-200/60 flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex items-center space-x-2">
                {canReceiveGoods && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setIsReceiveModalOpen(true)}
                  >
                    <PackageCheck className="w-3.5 h-3.5 mr-1.5" />
                    <span>Receive Goods (GRN)</span>
                  </Button>
                )}
                {canReturnGoods && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsReturnModalOpen(true)}
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                    <span>Return Items (PR)</span>
                  </Button>
                )}
                {hasDue && purchase.supplierId && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsPaymentModalOpen(true)}
                  >
                    <CreditCard className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                    <span>Record Payment</span>
                  </Button>
                )}
              </div>

              {/* Sub-tabs */}
              <div className="flex items-center space-x-1 bg-slate-200/50 p-1 rounded-xl text-xs font-semibold">
                <button
                  onClick={() => setActiveTab('ITEMS')}
                  className={`px-3 py-1 rounded-lg transition-colors ${
                    activeTab === 'ITEMS'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Line Items ({purchase.items?.length || 0})
                </button>
                <button
                  onClick={() => setActiveTab('RECEIPTS')}
                  className={`px-3 py-1 rounded-lg transition-colors ${
                    activeTab === 'RECEIPTS'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Goods Receipts ({purchase.receipts?.length || 0})
                </button>
                <button
                  onClick={() => setActiveTab('RETURNS')}
                  className={`px-3 py-1 rounded-lg transition-colors ${
                    activeTab === 'RETURNS'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Returns ({purchase.returns?.length || 0})
                </button>
                <button
                  onClick={() => setActiveTab('VOUCHERS')}
                  className={`px-3 py-1 rounded-lg transition-colors ${
                    activeTab === 'VOUCHERS'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Vouchers ({purchase.payments?.length || 0})
                </button>
              </div>
            </div>
          )}

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {loading ? (
              <div className="text-center py-12 text-slate-400 text-xs">Loading purchase details...</div>
            ) : error ? (
              <div className="p-4 text-center text-rose-600 text-xs bg-rose-50 rounded-xl">{error}</div>
            ) : purchase ? (
              <div ref={printRef} className="space-y-6">
                {/* Cancellation Alert Banner */}
                {isCancelled && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                    <div>
                      <span className="font-bold">Order Cancelled: </span>
                      <span>{purchase.cancellationReason || 'No reason provided'}</span>
                      <span className="block text-[11px] text-rose-600/80 mt-0.5">
                        Cancelled on {new Date(purchase.cancelledAt).toLocaleString('en-IN')}. Stock and ledger payables reversed.
                      </span>
                    </div>
                  </div>
                )}

                {/* Bill Header Info Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                      Store & Vendor Information
                    </span>
                    <p className="font-bold text-sm text-slate-900">{activeShop?.name || 'DukaanOS Store'}</p>
                    <div className="mt-2 text-slate-700 space-y-0.5">
                      <p>
                        <span className="text-slate-400">Supplier: </span>
                        <span className="font-semibold text-indigo-600">
                          {purchase.supplier?.name || 'Cash Counter Dealer (No Account)'}
                        </span>
                      </p>
                      {purchase.supplier?.contactPerson && (
                        <p><span className="text-slate-400">Contact: </span>{purchase.supplier.contactPerson}</p>
                      )}
                      {purchase.supplier?.phone && (
                        <p><span className="text-slate-400">Mobile: </span>{purchase.supplier.phone}</p>
                      )}
                      {purchase.supplier?.gstNumber && (
                        <p><span className="text-slate-400">GSTIN: </span>{purchase.supplier.gstNumber}</p>
                      )}
                    </div>
                  </div>

                  <div className="sm:text-right space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                      Purchase Order Metadata
                    </span>
                    <p><span className="text-slate-400">Order/Bill Number: </span><span className="font-mono font-bold text-slate-900">#{purchase.invoiceNumber}</span></p>
                    {purchase.supplierInvoiceNumber && (
                      <p><span className="text-slate-400">Vendor Ref #: </span><span className="font-mono font-bold text-slate-900">{purchase.supplierInvoiceNumber}</span></p>
                    )}
                    <p><span className="text-slate-400">Date: </span><span className="font-mono text-slate-700">{new Date(purchase.purchaseDate).toLocaleDateString('en-IN')}</span></p>
                    <p><span className="text-slate-400">Payment Mode: </span><span className="font-semibold text-slate-700">{purchase.paymentMethod}</span></p>
                    {purchase.createdByUser?.name && (
                      <p><span className="text-slate-400">Created By: </span><span>{purchase.createdByUser.name}</span></p>
                    )}
                  </div>
                </div>

                {/* Tab: Line Items */}
                {activeTab === 'ITEMS' && (
                  <div className="border border-slate-200/80 rounded-xl overflow-x-auto bg-white">
                    <table className="w-full min-w-[600px] text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider border-b border-slate-200 font-semibold">
                        <tr>
                          <th className="py-2.5 px-3">Item Description</th>
                          <th className="py-2.5 px-3 text-right">Ordered Qty</th>
                          <th className="py-2.5 px-3 text-right">Received Qty</th>
                          <th className="py-2.5 px-3 text-right">Unit Rate (₹)</th>
                          <th className="py-2.5 px-3 text-right">Discount (₹)</th>
                          <th className="py-2.5 px-3 text-right">GST %</th>
                          <th className="py-2.5 px-3 text-right">Total (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {purchase.items?.map((it: any) => {
                          const ordered = Number(it.quantity) || 0;
                          const received = Number(it.receivedQuantity) || 0;
                          const isFullyRecv = received >= ordered;

                          return (
                            <tr key={it.id || it.productId} className="hover:bg-slate-50/50">
                              <td className="py-2.5 px-3 font-sans">
                                <span className="font-semibold text-slate-900 block">{it.productName}</span>
                                <span className="text-[10px] text-slate-400">SKU: {it.sku || 'N/A'}</span>
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-700">
                                {ordered.toFixed(2)} {it.unit}
                              </td>
                              <td className={`py-2.5 px-3 text-right font-semibold ${isFullyRecv ? 'text-emerald-600' : 'text-amber-600'}`}>
                                {received.toFixed(2)} {it.unit}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-700">₹{Number(it.unitCost).toFixed(2)}</td>
                              <td className="py-2.5 px-3 text-right text-slate-500">₹{Number(it.discount || 0).toFixed(2)}</td>
                              <td className="py-2.5 px-3 text-right text-slate-500">{Number(it.taxRate || 0)}%</td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                ₹{Number(it.totalCost).toFixed(2)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Tab: Goods Receipts (GRN) */}
                {activeTab === 'RECEIPTS' && (
                  <div className="space-y-3">
                    {(!purchase.receipts || purchase.receipts.length === 0) ? (
                      <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
                        <PackageCheck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <p className="font-semibold text-slate-700">No Goods Receipt Notes (GRN) recorded yet</p>
                        <p className="text-slate-400 mt-0.5">When physical inventory arrives, click "Receive Goods" above to log quantities and update stock.</p>
                      </div>
                    ) : (
                      purchase.receipts.map((rc: any) => (
                        <div key={rc.id || rc.receiptNumber} className="border border-slate-200 rounded-xl p-4 bg-white space-y-2 text-xs">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <div className="flex items-center space-x-2">
                              <span className="font-mono font-bold text-emerald-600">#{rc.receiptNumber}</span>
                              <Badge variant="success" size="sm">Delivered & Verified</Badge>
                            </div>
                            <span className="text-slate-400 font-mono">
                              {new Date(rc.receiptDate).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                          {rc.notes && (
                            <p className="text-slate-600 italic text-[11px]">Note: {rc.notes}</p>
                          )}
                          <div className="pt-1">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Delivered Items</span>
                            <div className="space-y-1">
                              {rc.items?.map((it: any, idx: number) => (
                                <div key={idx} className="flex justify-between items-center text-slate-700 font-mono text-[11px] bg-slate-50 px-2 py-1 rounded-lg">
                                  <span className="font-sans font-medium">{it.productName}</span>
                                  <span>
                                    Recv: <strong className="text-emerald-600">{it.quantityReceived}</strong>
                                    {it.quantityRejected > 0 && (
                                      <span className="text-rose-600 ml-2">(Rejected: {it.quantityRejected})</span>
                                    )}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Tab: Returns (PR) */}
                {activeTab === 'RETURNS' && (
                  <div className="space-y-3">
                    {(!purchase.returns || purchase.returns.length === 0) ? (
                      <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
                        <RotateCcw className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <p className="font-semibold text-slate-700">No Purchase Returns (PR) issued</p>
                        <p className="text-slate-400 mt-0.5">Damaged, defective, or incorrect items can be returned using the "Return Items" button.</p>
                      </div>
                    ) : (
                      purchase.returns.map((ret: any) => (
                        <div key={ret.id || ret.returnNumber} className="border border-rose-200 rounded-xl p-4 bg-rose-50/30 space-y-2 text-xs">
                          <div className="flex items-center justify-between border-b border-rose-100 pb-2">
                            <div className="flex items-center space-x-2">
                              <span className="font-mono font-bold text-rose-600">#{ret.returnNumber}</span>
                              <Badge variant="danger" size="sm">Debit Note Issued</Badge>
                            </div>
                            <span className="text-slate-400 font-mono">
                              {new Date(ret.returnDate).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                          <p className="text-rose-900 font-medium">Reason: {ret.reason}</p>
                          <div className="pt-1">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Returned Items</span>
                            <div className="space-y-1">
                              {ret.items?.map((it: any, idx: number) => (
                                <div key={idx} className="flex justify-between items-center text-slate-700 font-mono text-[11px] bg-white px-2 py-1 rounded-lg border border-slate-200">
                                  <span className="font-sans font-medium">{it.productName}</span>
                                  <span>
                                    Qty: <strong className="text-rose-600">{it.quantity}</strong> @ ₹{it.unitCost} = <strong>₹{it.totalAmount}</strong>
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="pt-1 text-right font-mono font-bold text-rose-600">
                            Total Credited: ₹{Number(ret.totalReturnAmount).toFixed(2)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Tab: Disbursement Vouchers */}
                {activeTab === 'VOUCHERS' && (
                  <div className="space-y-3">
                    {(!purchase.payments || purchase.payments.length === 0) ? (
                      <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500">
                        <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <p className="font-semibold text-slate-700">No Disbursement Vouchers recorded yet</p>
                        <p className="text-slate-400 mt-0.5">
                          Record a payment against this purchase to generate a printable Disbursement Voucher and PDF.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {purchase.payments.map((pm: any) => {
                          const voucherNo = `DV-${String(pm.id || pm._id || '').slice(0, 8).toUpperCase()}`;
                          const isBusy = voucherBusyId === pm.id;
                          return (
                            <div
                              key={pm.id}
                              className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono font-bold text-emerald-700">{voucherNo}</span>
                                  <Badge variant="success" size="sm">
                                    {getPaymentMethodLabel(pm.method)}
                                  </Badge>
                                  <span className="font-mono font-extrabold text-slate-900">
                                    {formatVoucherCurrency(Number(pm.amount || 0))}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                                  <span className="font-mono">
                                    {new Date(pm.createdAt).toLocaleString('en-IN', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                  {pm.referenceNumber && (
                                    <span className="font-mono text-slate-700">Ref: {pm.referenceNumber}</span>
                                  )}
                                  {pm.recordedByUser?.name && <span>By: {pm.recordedByUser.name}</span>}
                                </div>
                                {pm.notes && (
                                  <p className="text-[11px] text-slate-600 italic truncate">{pm.notes}</p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedVoucherPaymentId(pm.id);
                                    setIsVoucherModalOpen(true);
                                  }}
                                >
                                  <Eye className="w-3.5 h-3.5 mr-1" />
                                  <span>View</span>
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={async () => {
                                    try {
                                      setVoucherBusyId(pm.id);
                                      const v = await fetchDisbursementVoucher(pm.id);
                                      await printDisbursementVoucher(v);
                                    } catch (err: any) {
                                      showToast(err?.message || 'Could not print voucher', 'error');
                                    } finally {
                                      setVoucherBusyId(null);
                                    }
                                  }}
                                >
                                  <Printer className="w-3.5 h-3.5 mr-1" />
                                  <span>Print</span>
                                </Button>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={isBusy}
                                  isLoading={isBusy}
                                  onClick={async () => {
                                    try {
                                      setVoucherBusyId(pm.id);
                                      const fname = await downloadDisbursementVoucherPdf(pm.id, voucherNo);
                                      showToast(`Downloaded ${fname}`, 'success');
                                    } catch (err: any) {
                                      showToast(err?.message || 'PDF download failed', 'error');
                                    } finally {
                                      setVoucherBusyId(null);
                                    }
                                  }}
                                >
                                  <Download className="w-3.5 h-3.5 mr-1" />
                                  <span>PDF</span>
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Financial Summary & Outstanding Split */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Payment Breakdown Card */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                    <span className="font-bold text-slate-900 uppercase tracking-wider block mb-2">
                      Settlement & Payment Status
                    </span>
                    <div className="flex justify-between text-slate-600">
                      <span>Total Invoice Amount:</span>
                      <span className="font-mono font-semibold text-slate-900">₹{Number(purchase.totalAmount).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Amount Settled / Paid:</span>
                      <span className="font-mono font-semibold text-emerald-600">₹{Number(purchase.paidAmount).toFixed(2)}</span>
                    </div>
                    <div className="border-t border-slate-200 pt-2 flex justify-between items-center text-sm font-bold">
                      <span className="text-slate-900">Outstanding Balance:</span>
                      <span className={`font-mono text-base ${hasDue ? 'text-amber-600' : 'text-emerald-600'}`}>
                        ₹{Number(purchase.dueAmount).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Operational Notes / Vouchers */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs flex flex-col justify-between">
                    <div>
                      <span className="font-bold text-slate-900 uppercase tracking-wider block mb-1">
                        Recorded Remarks
                      </span>
                      <p className="text-slate-600 italic">
                        {purchase.notes || 'No remarks recorded for this purchase.'}
                      </p>
                    </div>

                    {hasDue && purchase.supplierId && !isCancelled && (
                      <div className="pt-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setIsPaymentModalOpen(true)}
                          className="w-full justify-center"
                        >
                          <CreditCard className="w-3.5 h-3.5 mr-1.5" />
                          <span>Record Payment to {purchase.supplier?.name}</span>
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Cancel Purchase Action (Stock reversal) */}
                {!isCancelled && (
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between print:hidden">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Void / Cancel Purchase Order</h4>
                      <p className="text-[11px] text-slate-500">
                        Cancelling this purchase will safely reverse any received stock and reconcile supplier ledger accounts.
                      </p>
                    </div>

                    {!isCancelConfirmOpen ? (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setIsCancelConfirmOpen(true)}
                      >
                        <RotateCcw className="w-3.5 h-3.5 mr-1" />
                        <span>Cancel Purchase</span>
                      </Button>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          required
                          placeholder="Reason for cancellation..."
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          className="px-3 py-1.5 bg-white border border-rose-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-rose-500"
                        />
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={cancelLoading}
                          isLoading={cancelLoading}
                          onClick={handleCancelPurchase}
                        >
                          Confirm Void
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setIsCancelConfirmOpen(false)}
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Receive Goods (GRN) Modal */}
      {purchase && isReceiveModalOpen && (
        <ReceiveGoodsModal
          isOpen={isReceiveModalOpen}
          onClose={() => setIsReceiveModalOpen(false)}
          purchase={purchase}
          onSuccess={() => {
            fetchPurchaseDetails();
            if (onRefreshList) onRefreshList();
          }}
        />
      )}

      {/* Return Goods (PR) Modal */}
      {purchase && isReturnModalOpen && (
        <ReturnGoodsModal
          isOpen={isReturnModalOpen}
          onClose={() => setIsReturnModalOpen(false)}
          purchase={purchase}
          onSuccess={() => {
            fetchPurchaseDetails();
            if (onRefreshList) onRefreshList();
          }}
        />
      )}

      {/* Supplier Payment Modal (linked to this purchase!) */}
      {purchase?.supplier && (
        <SupplierPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          supplier={purchase.supplier}
          purchaseId={purchase.id}
          purchaseInvoiceNumber={purchase.invoiceNumber}
          maxAmount={Number(purchase.dueAmount)}
          onSuccess={() => {
            fetchPurchaseDetails();
            if (onRefreshList) onRefreshList();
          }}
        />
      )}

      {/* Read-Only Disbursement Voucher Preview / Print / PDF Modal */}
      <SupplierPaymentSlipModal
        isOpen={isVoucherModalOpen}
        onClose={() => {
          setIsVoucherModalOpen(false);
          setSelectedVoucherPaymentId(null);
        }}
        paymentId={selectedVoucherPaymentId}
      />
    </>
  );
};

