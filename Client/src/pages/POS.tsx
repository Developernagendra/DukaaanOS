import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Barcode,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  Check,
  AlertTriangle,
  QrCode,
  Banknote,
  Split,
  X,
  RefreshCw,
  User,
  UserPlus,
  BookOpen,
} from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { ReceiptModal, ReceiptData } from '../components/ReceiptModal.js';
import { Customer, CustomerModal } from '../components/CustomerModal.js';

interface Category {
  id: string;
  name: string;
}

interface PosProduct {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  unit: string;
  purchaseCost: number;
  sellingPrice: number;
  currentStock: number;
  lowStockThreshold: number;
  category: { id: string; name: string } | null;
}

interface CartItem {
  product: PosProduct;
  quantity: number;
  discount: number; // line discount in INR
  taxRate: number; // line tax percentage (0 by default)
}

export const POS: React.FC = () => {
  // Catalog State
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [billDiscountType, setBillDiscountType] = useState<'FLAT' | 'PERCENTAGE'>('FLAT');
  const [billDiscountValue, setBillDiscountValue] = useState<number>(0);
  const [billTaxRate, setBillTaxRate] = useState<number>(0);

  // Checkout Modal State
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Customer State (Phase 4)
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState<string>('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState<boolean>(false);
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState<boolean>(false);

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'SPLIT' | 'CREDIT'>('CASH');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [upiRefNumber, setUpiRefNumber] = useState<string>('');
  const [splitCashAmount, setSplitCashAmount] = useState<string>('');
  const [splitUpiAmount, setSplitUpiAmount] = useState<string>('');
  const [creditUpfrontPaid, setCreditUpfrontPaid] = useState<string>('');
  const [creditUpfrontMethod, setCreditUpfrontMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [saleNotes, setSaleNotes] = useState<string>('');

  // Receipt Modal State
  const [completedReceiptData, setCompletedReceiptData] = useState<ReceiptData | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Fetch Categories & Products
  const fetchProducts = async (catId?: string, query?: string) => {
    try {
      setLoading(true);
      setCatalogError(null);
      const params = new URLSearchParams();
      if (catId && catId !== 'all') params.append('categoryId', catId);
      if (query && query.trim()) params.append('search', query.trim());
      params.append('limit', '80');

      const data = await apiRequest<PosProduct[]>(`/pos/products?${params.toString()}`);
      setProducts(data);
    } catch (err: any) {
      setCatalogError(err.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await apiRequest<Category[]>('/categories');
      setCategories(data);
    } catch (err) {
      console.error('Failed to load categories', err);
    }
  };

  useEffect(() => {
    fetchCategories();
    fetchProducts();
  }, []);

  // Filter on category / search change (with debounce on search)
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts(selectedCategory, searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [selectedCategory, searchQuery]);

  // Debounced Customer Search for linking customers to cart
  useEffect(() => {
    if (!customerDropdownOpen) return;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (customerSearchQuery.trim()) params.append('search', customerSearchQuery.trim());
        params.append('limit', '8');
        const res = await apiRequest<{ items?: Customer[]; customers?: Customer[] }>(
          `/customers?${params.toString()}`
        );
        setCustomerResults(res.items || res.customers || []);
      } catch (err) {
        console.error('Customer search error', err);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [customerSearchQuery, customerDropdownOpen]);

  // Global Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // F2 or '/' to focus search
      if (e.key === 'F2' || (e.key === '/' && document.activeElement?.tagName !== 'INPUT')) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
      // F4 to open checkout
      if (e.key === 'F4') {
        e.preventDefault();
        if (cart.length > 0) {
          openCheckout();
        }
      }
      // Esc to close modal
      if (e.key === 'Escape') {
        if (isCheckoutOpen) setIsCheckoutOpen(false);
        if (isReceiptOpen) setIsReceiptOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, isCheckoutOpen, isReceiptOpen]);

  // Barcode / Fast Add
  const handleBarcodeOrSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    // Check exact barcode or SKU match first
    const exactMatch = products.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === searchQuery.trim().toLowerCase()) ||
        (p.sku && p.sku.toLowerCase() === searchQuery.trim().toLowerCase())
    );

    if (exactMatch) {
      addToCart(exactMatch);
      setSearchQuery('');
      return;
    }

    // If only one product in current search results, add it directly
    if (products.length === 1) {
      addToCart(products[0]);
      setSearchQuery('');
    }
  };

  // Cart operations
  const isDecimalUnit = (unit: string) => {
    const u = unit.toUpperCase();
    return ['KG', 'GRAM', 'GM', 'LITRE', 'LTR', 'ML', 'METER', 'MTR'].includes(u);
  };

  const getStep = (unit: string) => {
    const u = unit.toUpperCase();
    if (['KG', 'LITRE', 'LTR', 'METER'].includes(u)) return 0.25;
    if (['GRAM', 'GM', 'ML'].includes(u)) return 50;
    return 1;
  };

  const addToCart = (product: PosProduct, qtyToAdd = 1) => {
    if (product.currentStock <= 0) {
      alert(`"${product.name}" is out of stock / स्टॉक में नहीं है!`);
      return;
    }

    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item.product.id === product.id);

      if (existingIndex >= 0) {
        const item = prevCart[existingIndex];
        const newQty = Math.round((item.quantity + qtyToAdd) * 100) / 100;

        if (newQty > product.currentStock) {
          alert(`Only ${product.currentStock} ${product.unit} available in stock!`);
          return prevCart;
        }

        const updated = [...prevCart];
        updated[existingIndex] = {
          ...item,
          quantity: newQty,
        };
        return updated;
      } else {
        const initialQty = isDecimalUnit(product.unit) ? Math.min(1, product.currentStock) : 1;
        return [
          ...prevCart,
          {
            product,
            quantity: initialQty,
            discount: 0,
            taxRate: 0,
          },
        ];
      }
    });
  };

  const updateCartQuantity = (productId: string, newQty: number) => {
    const num = Math.round(newQty * 100) / 100;
    if (num <= 0) {
      removeFromCart(productId);
      return;
    }

    setCart((prevCart) =>
      prevCart.map((item) => {
        if (item.product.id === productId) {
          if (num > item.product.currentStock) {
            alert(`Cannot exceed available stock of ${item.product.currentStock} ${item.product.unit}!`);
            return item;
          }
          return { ...item, quantity: num };
        }
        return item;
      })
    );
  };

  const updateCartLineDiscount = (productId: string, discount: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, discount: Math.max(0, discount) } : item
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    if (cart.length > 0 && window.confirm('Are you sure you want to clear the cart?')) {
      setCart([]);
      setBillDiscountValue(0);
      setBillTaxRate(0);
    }
  };

  // Totals Calculation (Mirroring server paise arithmetic)
  const cartSubtotal = cart.reduce((sum, item) => {
    return sum + item.quantity * item.product.sellingPrice;
  }, 0);

  const cartLineDiscountTotal = cart.reduce((sum, item) => sum + (item.discount || 0), 0);

  const calculatedBillDiscount =
    billDiscountType === 'PERCENTAGE'
      ? Math.round(((cartSubtotal - cartLineDiscountTotal) * billDiscountValue) / 100)
      : Math.min(billDiscountValue, cartSubtotal - cartLineDiscountTotal);

  const totalDiscount = Math.round((cartLineDiscountTotal + Math.max(0, calculatedBillDiscount)) * 100) / 100;

  const taxableAmount = Math.max(0, cartSubtotal - totalDiscount);
  const calculatedTax = Math.round((taxableAmount * (billTaxRate / 100)) * 100) / 100;
  const grandTotal = Math.max(0, Math.round((taxableAmount + calculatedTax) * 100) / 100);

  // Checkout Modal Open & Reset
  const openCheckout = () => {
    if (cart.length === 0) return;
    setPaymentMethod('CASH');
    setCashTendered(grandTotal.toString());
    setUpiRefNumber('');
    setSplitCashAmount('');
    setSplitUpiAmount('');
    setCheckoutError(null);
    setIsCheckoutOpen(true);
  };

  // Change Calculation
  const tenderedNum = parseFloat(cashTendered) || 0;
  const changeDue = Math.max(0, Math.round((tenderedNum - grandTotal) * 100) / 100);

  // Split calculation validation
  const splitCashNum = parseFloat(splitCashAmount) || 0;
  const splitUpiNum = parseFloat(splitUpiAmount) || 0;
  const splitTotal = Math.round((splitCashNum + splitUpiNum) * 100) / 100;
  const splitDifference = Math.round((grandTotal - splitTotal) * 100) / 100;

  // Process Checkout
  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);

    // Validation
    const upfrontNum = parseFloat(creditUpfrontPaid) || 0;

    if (paymentMethod === 'CASH' && tenderedNum < grandTotal) {
      setCheckoutError(`Tendered cash (₹${tenderedNum}) is less than grand total (₹${grandTotal})`);
      return;
    }

    if (paymentMethod === 'SPLIT' && Math.abs(splitDifference) > 0.01) {
      setCheckoutError(
        `Split payments must equal ₹${grandTotal}. Current sum is ₹${splitTotal} (difference: ₹${splitDifference})`
      );
      return;
    }

    if (paymentMethod === 'CREDIT') {
      if (!selectedCustomer) {
        setCheckoutError('Please link or add a customer for Credit / Udhaar sale.');
        return;
      }
      if (upfrontNum >= grandTotal) {
        setCheckoutError('Upfront payment equals total amount. Please select CASH or UPI payment method instead.');
        return;
      }
    }

    try {
      setCheckoutSubmitting(true);

      // Build payload matching backend checkoutSchema
      const payload: any = {
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          discount: item.discount > 0 ? item.discount : undefined,
          taxRate: item.taxRate > 0 ? item.taxRate : undefined,
        })),
        discountType: billDiscountValue > 0 ? billDiscountType : undefined,
        discountValue: billDiscountValue > 0 ? billDiscountValue : undefined,
        taxRate: billTaxRate > 0 ? billTaxRate : undefined,
        paymentMethod,
        notes: saleNotes.trim() || undefined,
      };

      if (selectedCustomer) {
        payload.customerId = selectedCustomer.id;
      }

      if (paymentMethod === 'CASH') {
        payload.payments = [
          {
            amount: grandTotal,
            method: 'CASH',
            notes: tenderedNum > grandTotal ? `Tendered: ₹${tenderedNum}, Change: ₹${changeDue}` : undefined,
          },
        ];
      } else if (paymentMethod === 'UPI') {
        payload.payments = [
          {
            amount: grandTotal,
            method: 'UPI',
            referenceNumber: upiRefNumber.trim() || undefined,
          },
        ];
      } else if (paymentMethod === 'SPLIT') {
        payload.payments = [
          {
            amount: splitCashNum,
            method: 'CASH',
          },
          {
            amount: splitUpiNum,
            method: 'UPI',
            referenceNumber: upiRefNumber.trim() || undefined,
          },
        ];
      } else if (paymentMethod === 'CREDIT') {
        payload.payments =
          upfrontNum > 0
            ? [
                {
                  amount: upfrontNum,
                  method: creditUpfrontMethod,
                  referenceNumber: upiRefNumber.trim() || undefined,
                },
              ]
            : [];
      }

      // Generate a unique idempotency key for this sale submission
      const idempotencyKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `sale-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      const res = await apiRequest<{ sale: any }>('/sales', {
        method: 'POST',
        headers: {
          'x-idempotency-key': idempotencyKey,
        },
        body: JSON.stringify(payload),
      });

      // Sale succeeded! Fetch receipt or load returned sale
      const createdSale = res.sale || res;

      // Close checkout modal & reset cart
      setIsCheckoutOpen(false);
      setCart([]);
      setBillDiscountValue(0);
      setBillTaxRate(0);

      // Load receipt data
      try {
        const receipt = await apiRequest<ReceiptData>(`/sales/${createdSale.id}/receipt`);
        setCompletedReceiptData(receipt);
      } catch {
        // Fallback: receipt modal can fetch by saleId
        setCompletedReceiptData(null);
      }

      setIsReceiptOpen(true);

      // Refresh product stock in background
      fetchProducts(selectedCategory, searchQuery);
    } catch (err: any) {
      setCheckoutError(err.message || 'Checkout failed. Please try again.');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-4rem)] overflow-hidden bg-slate-950">
      {/* LEFT SECTION: Catalog & Search */}
      <div className="flex-1 flex flex-col min-w-0 border-r border-slate-800 overflow-hidden">
        {/* Top Search & Barcode Bar */}
        <div className="p-4 bg-slate-900 border-b border-slate-800 space-y-3 flex-shrink-0">
          <form onSubmit={handleBarcodeOrSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Scan barcode or search product name / SKU (Press F2 or /)..."
                className="w-full pl-10 pr-24 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
              />
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center space-x-1">
                <span className="hidden sm:inline-block text-[11px] font-mono bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded border border-slate-700">
                  F2 /
                </span>
                <Barcode className="w-5 h-5 text-emerald-400" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => fetchProducts(selectedCategory, searchQuery)}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition-colors"
              title="Refresh Catalog"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </form>

          {/* Category Filter Pills */}
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none text-xs">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap font-medium transition-all ${
                selectedCategory === 'all'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700/60'
              }`}
            >
              All Items ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap font-medium transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700/60'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Product Cards Grid */}
        <div className="flex-1 overflow-y-auto p-4 bg-slate-950">
          {catalogError ? (
            <div className="py-12 text-center">
              <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-2" />
              <p className="text-red-400 font-medium">{catalogError}</p>
            </div>
          ) : loading && products.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-slate-400">Loading shop inventory...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-base font-semibold text-slate-400">No matching products found</p>
              <p className="text-xs text-slate-600 mt-1">
                Try searching with a different keyword, barcode, or category
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {products.map((product) => {
                const inCart = cart.find((item) => item.product.id === product.id);
                const isOutOfStock = product.currentStock <= 0;
                const isLowStock = !isOutOfStock && product.currentStock <= product.lowStockThreshold;

                return (
                  <button
                    key={product.id}
                    onClick={() => addToCart(product)}
                    disabled={isOutOfStock}
                    className={`text-left p-3.5 rounded-2xl border transition-all flex flex-col justify-between group relative overflow-hidden ${
                      isOutOfStock
                        ? 'bg-slate-900/40 border-slate-800/60 opacity-60 cursor-not-allowed'
                        : inCart
                        ? 'bg-emerald-950/20 border-emerald-500/50 shadow-md shadow-emerald-950/40'
                        : 'bg-slate-900 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700 shadow-sm'
                    }`}
                  >
                    {inCart && (
                      <span className="absolute top-2 right-2 flex items-center justify-center w-6 h-6 bg-emerald-600 text-white rounded-full text-xs font-bold shadow">
                        {inCart.quantity}
                      </span>
                    )}

                    <div>
                      {product.category && (
                        <span className="text-[10px] font-semibold tracking-wider uppercase text-emerald-400/90 block truncate">
                          {product.category.name}
                        </span>
                      )}
                      <h3 className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors line-clamp-2 mt-0.5 leading-snug">
                        {product.name}
                      </h3>
                      {product.sku && (
                        <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                          SKU: {product.sku}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-end justify-between">
                      <div>
                        <div className="text-base font-bold text-white flex items-center">
                          ₹{product.sellingPrice}
                          <span className="text-[11px] text-slate-400 font-normal ml-1">
                            /{product.unit.toLowerCase()}
                          </span>
                        </div>
                      </div>

                      {/* Stock badge */}
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          isOutOfStock
                            ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                            : isLowStock
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isOutOfStock ? '0 Stock' : `${product.currentStock} ${product.unit.toLowerCase()}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT SECTION: Cart Panel & Fast Checkout */}
      <div className="w-full lg:w-[420px] xl:w-[460px] flex flex-col bg-slate-900 border-l border-slate-800 h-full flex-shrink-0">
        {/* Cart Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Current Cart (बिलिंग)</h2>
              <p className="text-[11px] text-slate-400">
                {cart.length} {cart.length === 1 ? 'item' : 'items'} in basket
              </p>
            </div>
          </div>

          {cart.length > 0 && (
            <button
              onClick={clearCart}
              className="flex items-center space-x-1 text-xs text-red-400 hover:text-red-300 px-2.5 py-1 rounded-lg hover:bg-red-950/30 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* CUSTOMER SELECTION BAR (PHASE 4) */}
        {selectedCustomer ? (
          <div className="p-3 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold text-xs flex-shrink-0">
                {selectedCustomer.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="text-xs font-bold text-white truncate">{selectedCustomer.name}</span>
                  <span className="text-[10px] text-slate-400 font-mono">({selectedCustomer.phone})</span>
                </div>
                <div className="flex items-center space-x-2 text-[10px]">
                  <span className="text-slate-400">
                    Udhaar:{' '}
                    <strong className={Number(selectedCustomer.currentBalance) > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                      ₹{Number(selectedCustomer.currentBalance).toFixed(2)}
                    </strong>
                  </span>
                  {Number(selectedCustomer.creditLimit) > 0 && (
                    <span className="text-slate-500">
                      Limit: ₹{Number(selectedCustomer.creditLimit).toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={() => setSelectedCustomer(null)}
              className="p-1 text-slate-500 hover:text-white hover:bg-slate-800 rounded transition-colors"
              title="Switch to Walk-in"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="relative p-2.5 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between text-xs">
            <div className="flex items-center space-x-2 text-slate-400">
              <User className="w-4 h-4 text-slate-500" />
              <span className="text-[11px]">Walk-in Customer (नकदी)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={() => setCustomerDropdownOpen(!customerDropdownOpen)}
                className="px-2 py-1 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-lg text-[11px] font-medium border border-slate-700 transition-colors"
              >
                Link Customer
              </button>
              <button
                type="button"
                onClick={() => setIsCustomerModalOpen(true)}
                className="p-1 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 rounded-lg text-[11px] font-medium transition-colors"
                title="Add New Customer"
              >
                <UserPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Inline Customer Search Dropdown */}
            {customerDropdownOpen && (
              <div className="absolute top-full left-0 right-0 z-30 bg-slate-900 border border-slate-700 rounded-b-xl shadow-2xl p-3 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    value={customerSearchQuery}
                    onChange={(e) => setCustomerSearchQuery(e.target.value)}
                    placeholder="Search name or 10-digit mobile..."
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-750 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto space-y-1">
                  {customerResults.length === 0 ? (
                    <div className="text-center py-3 text-slate-500 text-[11px]">
                      No customers found.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerDropdownOpen(false);
                          setIsCustomerModalOpen(true);
                        }}
                        className="text-emerald-400 underline font-semibold ml-1"
                      >
                        + Create New
                      </button>
                    </div>
                  ) : (
                    customerResults.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedCustomer(c);
                          setCustomerDropdownOpen(false);
                          setCustomerSearchQuery('');
                        }}
                        className="w-full p-2 text-left hover:bg-slate-800 rounded-lg flex items-center justify-between text-xs transition-colors"
                      >
                        <div>
                          <div className="font-semibold text-white">{c.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{c.phone}</div>
                        </div>
                        <div className="text-right">
                          <div
                            className={`font-bold ${
                              Number(c.currentBalance) > 0 ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            ₹{Number(c.currentBalance).toFixed(2)}
                          </div>
                          <span className="text-[10px] text-slate-500">Balance</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
              <ShoppingCart className="w-12 h-12 stroke-1 mb-2 opacity-30" />
              <p className="text-sm font-medium text-slate-400">Your cart is empty</p>
              <p className="text-xs text-slate-600 mt-1 max-w-[220px]">
                Tap any product card or scan barcodes to begin creating an invoice
              </p>
            </div>
          ) : (
            cart.map((item) => {
              const itemTotal =
                Math.round(
                  (item.quantity * item.product.sellingPrice - (item.discount || 0)) * 100
                ) / 100;

              const step = getStep(item.product.unit);
              const decimal = isDecimalUnit(item.product.unit);

              return (
                <div
                  key={item.product.id}
                  className="p-3 bg-slate-950 border border-slate-800/80 rounded-xl space-y-2 hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 pr-2">
                      <h4 className="text-xs font-semibold text-white leading-tight">
                        {item.product.name}
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        ₹{item.product.sellingPrice} / {item.product.unit.toLowerCase()}
                        <span className="ml-2 text-slate-500">
                          (Stock: {item.product.currentStock})
                        </span>
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="text-sm font-bold text-emerald-400">
                        ₹{Math.max(0, itemTotal)}
                      </div>
                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-slate-500 hover:text-red-400 text-xs p-0.5 rounded transition-colors"
                        title="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Quantity & Discount Controls */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-850 text-xs">
                    {/* Qty Controls */}
                    <div className="flex items-center bg-slate-900 border border-slate-750 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.product.id, item.quantity - step)}
                        className="w-6 h-6 flex items-center justify-center text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>

                      <input
                        type="number"
                        step={decimal ? '0.01' : '1'}
                        min={decimal ? '0.01' : '1'}
                        max={item.product.currentStock}
                        value={item.quantity}
                        onChange={(e) =>
                          updateCartQuantity(item.product.id, parseFloat(e.target.value) || 0)
                        }
                        className="w-14 text-center bg-transparent text-white font-semibold text-xs focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.product.id, item.quantity + step)}
                        className="w-6 h-6 flex items-center justify-center text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Line discount */}
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[10px] text-slate-500">Disc ₹:</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={item.discount || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updateCartLineDiscount(item.product.id, parseFloat(e.target.value) || 0)
                        }
                        className="w-14 px-1.5 py-0.5 bg-slate-900 border border-slate-800 rounded text-right text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bill Summary & Checkout Action */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 space-y-3 flex-shrink-0">
          {/* Bill-level discounts & Tax dropdown */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Subtotal (सामान मूल्य):</span>
              <span className="text-white font-medium">₹{cartSubtotal.toFixed(2)}</span>
            </div>

            {/* Bill Discount Row */}
            <div className="flex items-center justify-between text-slate-400">
              <div className="flex items-center space-x-1">
                <span>Bill Discount:</span>
                <select
                  value={billDiscountType}
                  onChange={(e) => setBillDiscountType(e.target.value as any)}
                  className="bg-slate-900 border border-slate-800 rounded px-1 py-0.5 text-[10px] text-slate-300 focus:outline-none"
                >
                  <option value="FLAT">₹ Flat</option>
                  <option value="PERCENTAGE">% Pct</option>
                </select>
              </div>

              <div className="flex items-center space-x-1">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={billDiscountValue || ''}
                  placeholder="0"
                  onChange={(e) => setBillDiscountValue(parseFloat(e.target.value) || 0)}
                  className="w-16 px-1.5 py-0.5 bg-slate-900 border border-slate-800 rounded text-right text-xs text-emerald-400 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {totalDiscount > 0 && (
              <div className="flex items-center justify-between text-emerald-400 font-medium">
                <span>Total Discount (छूट):</span>
                <span>-₹{totalDiscount.toFixed(2)}</span>
              </div>
            )}

            {/* Tax / GST Selector */}
            <div className="flex items-center justify-between text-slate-400">
              <span>GST / Tax:</span>
              <div className="flex items-center space-x-1">
                <select
                  value={billTaxRate}
                  onChange={(e) => setBillTaxRate(parseFloat(e.target.value) || 0)}
                  className="bg-slate-900 border border-slate-800 rounded px-2 py-0.5 text-xs text-slate-300 focus:outline-none"
                >
                  <option value="0">0% (Exempt)</option>
                  <option value="5">5% GST</option>
                  <option value="12">12% GST</option>
                  <option value="18">18% GST</option>
                  <option value="28">28% GST</option>
                </select>
                {billTaxRate > 0 && (
                  <span className="text-slate-300 text-xs font-medium">
                    +₹{calculatedTax.toFixed(2)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Grand Total */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 block">Payable Total (कुल राशि)</span>
              <span className="text-2xl font-black text-white">₹{grandTotal.toFixed(2)}</span>
            </div>

            <button
              onClick={openCheckout}
              disabled={cart.length === 0}
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-900/40 transition-all flex items-center space-x-2"
            >
              <span>Pay & Checkout</span>
              <span className="text-[11px] font-mono bg-emerald-700/60 px-1.5 py-0.5 rounded text-emerald-200">
                F4
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* CHECKOUT PAYMENT MODAL */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-950/60 border-b border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Banknote className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Complete Sale / भुगतान लें</h3>
                  <p className="text-xs text-slate-400">Total: ₹{grandTotal.toFixed(2)}</p>
                </div>
              </div>
              <button
                onClick={() => setIsCheckoutOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCheckoutSubmit} className="p-6 space-y-5">
              {checkoutError && (
                <div className="p-3 bg-red-950/50 border border-red-800/80 rounded-xl text-xs text-red-300 flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{checkoutError}</span>
                </div>
              )}

              {/* Payment Mode Selector Tabs */}
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-2">
                  Select Payment Method / भुगतान का माध्यम
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CASH')}
                    className={`py-3 px-2 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                      paymentMethod === 'CASH'
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-900/30'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Banknote className="w-5 h-5" />
                    <span className="text-xs font-bold">CASH (नकद)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`py-3 px-2 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                      paymentMethod === 'UPI'
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-900/30'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <QrCode className="w-5 h-5" />
                    <span className="text-xs font-bold">UPI (QR कोड)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('SPLIT');
                      setSplitCashAmount((grandTotal / 2).toFixed(2));
                      setSplitUpiAmount((grandTotal / 2).toFixed(2));
                    }}
                    className={`py-3 px-2 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                      paymentMethod === 'SPLIT'
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-900/30'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Split className="w-5 h-5" />
                    <span className="text-xs font-bold">SPLIT (दोनों)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('CREDIT');
                      setCreditUpfrontPaid('');
                    }}
                    className={`py-3 px-2 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                      paymentMethod === 'CREDIT'
                        ? 'bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-900/30'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <BookOpen className="w-5 h-5" />
                    <span className="text-xs font-bold">UDHAAR (उधार)</span>
                  </button>
                </div>
              </div>

              {/* Mode-specific Fields */}
              {paymentMethod === 'CASH' && (
                <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <div className="flex justify-between items-center">
                    <label className="text-xs text-slate-300 font-medium">
                      Cash Received (ग्राहक से मिले रुपये):
                    </label>
                    <div className="relative w-36">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                        className="w-full pl-6 pr-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white font-bold text-right focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* Quick Cash Buttons */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: 'Exact', val: grandTotal },
                      { label: '₹100', val: 100 },
                      { label: '₹200', val: 200 },
                      { label: '₹500', val: 500 },
                      { label: '₹1000', val: 1000 },
                      { label: '₹2000', val: 2000 },
                    ].map((btn) => (
                      <button
                        key={btn.label}
                        type="button"
                        onClick={() => setCashTendered(btn.val.toString())}
                        className="px-2.5 py-1 text-xs bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg border border-slate-700/80 transition-colors"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>

                  {/* Change to return */}
                  <div className="pt-2 border-t border-slate-850 flex justify-between items-center">
                    <span className="text-xs text-slate-400 font-semibold">
                      Change to Return (वापसी):
                    </span>
                    <span
                      className={`text-lg font-black ${
                        tenderedNum >= grandTotal ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      ₹{changeDue.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === 'UPI' && (
                <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <div className="flex items-center space-x-2 text-xs text-emerald-400">
                    <Check className="w-4 h-4" />
                    <span>Customer scans Shop UPI QR for ₹{grandTotal.toFixed(2)}</span>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">
                      UPI Ref # / UTR Number (Optional):
                    </label>
                    <input
                      type="text"
                      value={upiRefNumber}
                      onChange={(e) => setUpiRefNumber(e.target.value)}
                      placeholder="e.g. 427819283741 or last 4 digits"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'SPLIT' && (
                <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">Cash Amount (₹):</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={splitCashAmount}
                        onChange={(e) => setSplitCashAmount(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-bold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1">UPI Amount (₹):</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={splitUpiAmount}
                        onChange={(e) => setSplitUpiAmount(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-bold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-slate-400 block mb-1">
                      UPI Ref # (Optional):
                    </label>
                    <input
                      type="text"
                      value={upiRefNumber}
                      onChange={(e) => setUpiRefNumber(e.target.value)}
                      placeholder="UTR Number"
                      className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-850 flex justify-between text-xs">
                    <span className="text-slate-400">Difference from Total:</span>
                    <span
                      className={`font-bold ${
                        Math.abs(splitDifference) < 0.01 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {Math.abs(splitDifference) < 0.01
                        ? 'Balanced (₹0.00)'
                        : `₹${splitDifference.toFixed(2)} remaining`}
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === 'CREDIT' && (
                <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
                  {!selectedCustomer ? (
                    <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start space-x-2 text-amber-300 text-xs">
                      <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-400" />
                      <div>
                        <span className="font-bold">No Customer Linked! (ग्राहक नहीं चुना)</span>
                        <p className="mt-0.5 text-slate-400">
                          Please close this dialog and link or add a customer in the cart first to record an Udhaar / credit sale.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Customer summary */}
                      <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-xs">
                        <div>
                          <span className="text-slate-400">Customer: </span>
                          <span className="font-bold text-white">{selectedCustomer.name}</span>
                          <span className="text-slate-500 font-mono ml-1">({selectedCustomer.phone})</span>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-400">Current Udhaar: </span>
                          <span className="font-bold text-rose-400">
                            ₹{Number(selectedCustomer.currentBalance).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Credit limit warning if exceeded */}
                      {Number(selectedCustomer.creditLimit) > 0 &&
                        Number(selectedCustomer.currentBalance) +
                          (grandTotal - (parseFloat(creditUpfrontPaid) || 0)) >
                          Number(selectedCustomer.creditLimit) && (
                          <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-300 text-xs flex items-center space-x-2">
                            <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                            <span>
                              Warning: Customer credit limit of ₹
                              {Number(selectedCustomer.creditLimit).toFixed(2)} will be exceeded!
                            </span>
                          </div>
                        )}

                      {/* Optional upfront payment */}
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">
                            Upfront Paid Now (जमा रकम):
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                              ₹
                            </span>
                            <input
                              type="number"
                              min="0"
                              max={grandTotal - 1}
                              step="0.01"
                              value={creditUpfrontPaid}
                              onChange={(e) => setCreditUpfrontPaid(e.target.value)}
                              placeholder="0.00 (Full Udhaar)"
                              className="w-full pl-6 pr-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-bold focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Upfront Method:</label>
                          <select
                            value={creditUpfrontMethod}
                            onChange={(e) => setCreditUpfrontMethod(e.target.value as any)}
                            className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                          >
                            <option value="CASH">CASH (नकद)</option>
                            <option value="UPI">UPI (QR)</option>
                          </select>
                        </div>
                      </div>

                      {creditUpfrontMethod === 'UPI' && parseFloat(creditUpfrontPaid) > 0 && (
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">UPI Ref / UTR:</label>
                          <input
                            type="text"
                            value={upiRefNumber}
                            onChange={(e) => setUpiRefNumber(e.target.value)}
                            placeholder="UTR Number"
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      )}

                      {/* Calculation Summary */}
                      <div className="pt-2 border-t border-slate-800 space-y-1 text-xs">
                        <div className="flex justify-between text-slate-400">
                          <span>Total Bill:</span>
                          <span className="text-white">₹{grandTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Upfront Paid:</span>
                          <span className="text-emerald-400">
                            ₹{(parseFloat(creditUpfrontPaid) || 0).toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between font-bold text-sm pt-1 border-t border-dashed border-slate-800">
                          <span className="text-rose-400">Added to Udhaar Khata:</span>
                          <span className="text-rose-400">
                            ₹{Math.max(0, grandTotal - (parseFloat(creditUpfrontPaid) || 0)).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Optional Notes */}
              <div>
                <label className="text-xs text-slate-400 block mb-1">
                  Bill Notes (Optional):
                </label>
                <input
                  type="text"
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                  placeholder="e.g. Regular customer / parcel packaging"
                  className="w-full px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex space-x-3">
                <button
                  type="button"
                  onClick={() => setIsCheckoutOpen(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-750 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={checkoutSubmitting}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 transition-all flex items-center justify-center space-x-2 shadow-lg shadow-emerald-900/40"
                >
                  {checkoutSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving Sale...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Complete Sale & Print</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECEIPT PREVIEW & PRINT MODAL */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        receiptData={completedReceiptData}
      />

      {/* QUICK ADD CUSTOMER MODAL */}
      <CustomerModal
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        onSuccess={(newCust) => {
          setSelectedCustomer(newCust);
          setIsCustomerModalOpen(false);
        }}
      />
    </div>
  );
};
