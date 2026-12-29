import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  CreditCard,
  Camera,
  PauseCircle,
  HelpCircle,
  Clock,
  CheckCircle2,
  Package,
  Images,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from '../context/ToastContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { apiRequest } from '../services/api.js';
import { resolveMediaUrl } from '../utils/imageUtils.js';
import { ReceiptModal, ReceiptData } from '../components/ReceiptModal.js';
import { Customer, CustomerModal } from '../components/CustomerModal.js';
import { CameraBarcodeModal } from '../components/CameraBarcodeModal.js';
import { HoldBillsModal, HeldBill } from '../components/HoldBillsModal.js';

interface Category {
  id: string;
  name: string;
}

interface PosProductVariant {
  id: string;
  size?: string | null;
  colour?: string | null;
  sku?: string | null;
  priceOverride?: number | null;
  stock: number;
  isAvailable: boolean;
}

interface PosProduct {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  categoryId?: string | null;
  unit: string;
  purchaseCost: number;
  sellingPrice: number;
  mrp?: number | null;
  currentStock: number;
  lowStockThreshold: number;
  imageUrl?: string | null;
  images?: string[];
  variants?: PosProductVariant[];
  category: { id: string; name: string } | null;
}

interface CartItem {
  product: PosProduct;
  quantity: number;
  discount: number; // line discount in INR
  taxRate: number; // line tax percentage (0 by default)
  variantLabel?: string | null;
}

function getProductImageCandidates(
  product?: { imageUrl?: string | null; images?: string[] | null } | null
): string[] {
  if (!product) return [];
  const rawList: string[] = [];
  if (typeof product.imageUrl === 'string' && product.imageUrl.trim()) {
    rawList.push(product.imageUrl.trim());
  }
  if (Array.isArray(product.images)) {
    for (const img of product.images) {
      if (typeof img === 'string' && img.trim()) {
        rawList.push(img.trim());
      }
    }
  }
  const seen = new Set<string>();
  const resolved: string[] = [];
  for (const raw of rawList) {
    const url = resolveMediaUrl(raw, { width: 300 });
    if (url && !seen.has(url)) {
      seen.add(url);
      resolved.push(url);
    }
  }
  return resolved;
}

interface PosProductImageProps {
  product: Pick<PosProduct, 'name' | 'imageUrl' | 'images'>;
  className?: string;
  imgClassName?: string;
  iconClassName?: string;
  showNoPhotoLabel?: boolean;
  lazy?: boolean;
}

const PosProductImage: React.FC<PosProductImageProps> = React.memo(
  ({
    product,
    className = '',
    imgClassName = '',
    iconClassName = 'w-7 h-7',
    showNoPhotoLabel = false,
    lazy = true,
  }) => {
    const imagesSignature = Array.isArray(product.images) ? product.images.join('|') : '';
    const candidates = useMemo(
      () => getProductImageCandidates(product),
      [product.imageUrl, imagesSignature]
    );
    const candidatesKey = candidates.join('|');
    const [candidateIndex, setCandidateIndex] = useState(0);

    useEffect(() => {
      setCandidateIndex(0);
    }, [candidatesKey]);

    const currentSrc = candidateIndex < candidates.length ? candidates[candidateIndex] : null;

    return (
      <div className={`relative flex items-center justify-center overflow-hidden bg-white ${className}`}>
        {currentSrc ? (
          <img
            src={currentSrc}
            alt={product.name}
            width={300}
            height={300}
            loading={lazy ? 'lazy' : 'eager'}
            decoding="async"
            onError={() => setCandidateIndex((prev) => prev + 1)}
            className={`w-full h-full object-contain ${imgClassName}`}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-0.5 text-slate-300 select-none">
            <Package className={iconClassName} strokeWidth={1.6} />
            {showNoPhotoLabel && (
              <span className="text-[10px] font-semibold tracking-wide text-slate-400">
                No Photo
              </span>
            )}
          </div>
        )}
      </div>
    );
  }
);
PosProductImage.displayName = 'PosProductImage';

const roundPaise = (v: number): number => Math.round((v + Number.EPSILON) * 100) / 100;

export const POS: React.FC = () => {
  const { user, activeShop, activeRole } = useAuth();
  const { showToast } = useToast();
  const { t, tPaymentMethod } = useLanguage();

  // Catalog State
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'default' | 'name_asc' | 'price_asc' | 'price_desc' | 'stock_asc'>('default');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [barcodeNotification, setBarcodeNotification] = useState<string | null>(null);

  // Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [billDiscountType, setBillDiscountType] = useState<'FLAT' | 'PERCENTAGE'>('FLAT');
  const [billDiscountValue, setBillDiscountValue] = useState<number>(0);
  const [billTaxRate, setBillTaxRate] = useState<number>(0);

  // Draft / Held Bills State
  const [heldBills, setHeldBills] = useState<HeldBill[]>([]);
  const [isHoldModalOpen, setIsHoldModalOpen] = useState<boolean>(false);

  // Camera Barcode Modal State
  const [isCameraModalOpen, setIsCameraModalOpen] = useState<boolean>(false);

  // Shortcuts Help Modal State
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);

  // Mobile Cart Drawer State
  const [isMobileCartOpen, setIsMobileCartOpen] = useState<boolean>(false);

  // Checkout Modal State
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Customer State
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState<string>('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState<boolean>(false);
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState<boolean>(false);

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'CARD' | 'SPLIT' | 'CREDIT'>('CASH');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [upiRefNumber, setUpiRefNumber] = useState<string>('');
  const [cardLast4, setCardLast4] = useState<string>('');
  const [cardNetwork, setCardNetwork] = useState<string>('Visa');
  const [cardAuthRef, setCardAuthRef] = useState<string>('');
  const [splitCashAmount, setSplitCashAmount] = useState<string>('');
  const [splitUpiAmount, setSplitUpiAmount] = useState<string>('');
  const [creditUpfrontPaid, setCreditUpfrontPaid] = useState<string>('');
  const [creditUpfrontMethod, setCreditUpfrontMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [saleNotes, setSaleNotes] = useState<string>('');

  // Receipt Modal State
  const [completedReceiptData, setCompletedReceiptData] = useState<ReceiptData | null>(null);
  const [completedSaleId, setCompletedSaleId] = useState<string | null>(null);
  const [lastCompletedSale, setLastCompletedSale] = useState<{ id: string; invoiceNumber: string; totalAmount: number } | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState<boolean>(false);

  // Live Clock State
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const submitInFlightRef = useRef<boolean>(false);

  const displayedProducts = useMemo(() => {
    const list = [...products];
    if (sortBy === 'name_asc') list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'price_asc') list.sort((a, b) => a.sellingPrice - b.sellingPrice);
    else if (sortBy === 'price_desc') list.sort((a, b) => b.sellingPrice - a.sellingPrice);
    else if (sortBy === 'stock_asc') list.sort((a, b) => a.currentStock - b.currentStock);
    return list;
  }, [products, sortBy]);

  const hasActiveFilters = selectedCategory !== 'all' || searchQuery.trim().length > 0 || sortBy !== 'default';

  const clearFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    setSortBy('default');
    setIsSearchDropdownOpen(false);
    searchInputRef.current?.focus();
  };

  const totalCartUnits = useMemo(
    () => roundPaise(cart.reduce((sum, item) => sum + item.quantity, 0)),
    [cart]
  );

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setIsSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Live Clock Timer
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Load Held Bills from localStorage on mount & when shop changes
  useEffect(() => {
    if (!activeShop?.id) return;
    try {
      const stored = localStorage.getItem(`dukaanos_held_bills_${activeShop.id}`);
      if (stored) {
        setHeldBills(JSON.parse(stored));
      } else {
        setHeldBills([]);
      }
    } catch {
      setHeldBills([]);
    }
  }, [activeShop?.id]);

  // Persist Held Bills to localStorage
  const saveHeldBillsToStorage = (updatedBills: HeldBill[]) => {
    setHeldBills(updatedBills);
    if (activeShop?.id) {
      localStorage.setItem(`dukaanos_held_bills_${activeShop.id}`, JSON.stringify(updatedBills));
    }
  };

  // Play pleasant audio beep on barcode scan
  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch {
      // AudioContext might be muted or not allowed
    }
  };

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
  }, [activeShop?.id]);

  // Filter on category / search change (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts(selectedCategory, searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [selectedCategory, searchQuery]);

  // Debounced Customer Search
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
      // F1: Help / Shortcuts
      if (e.key === 'F1') {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      }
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
      // F7: Hold active bill
      if (e.key === 'F7') {
        e.preventDefault();
        if (cart.length > 0) {
          handleHoldBill();
        }
      }
      // F8: View held bills
      if (e.key === 'F8') {
        e.preventDefault();
        setIsHoldModalOpen(true);
      }
      // Esc to close open modals
      if (e.key === 'Escape') {
        if (isSearchDropdownOpen) setIsSearchDropdownOpen(false);
        if (isCheckoutOpen) setIsCheckoutOpen(false);
        if (isReceiptOpen) setIsReceiptOpen(false);
        if (isHoldModalOpen) setIsHoldModalOpen(false);
        if (isCameraModalOpen) setIsCameraModalOpen(false);
        if (isShortcutsOpen) setIsShortcutsOpen(false);
        if (isMobileCartOpen) setIsMobileCartOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, isSearchDropdownOpen, isCheckoutOpen, isReceiptOpen, isHoldModalOpen, isCameraModalOpen, isShortcutsOpen, isMobileCartOpen]);

  // Barcode / Fast Add with Remote Fallback
  const handleBarcodeOrSearchSubmit = async (e?: React.FormEvent, directBarcode?: string) => {
    if (e) e.preventDefault();
    const query = (directBarcode || searchQuery).trim();
    if (!query) return;

    // 1. Check in currently loaded products for exact barcode or SKU match
    const localMatch = products.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === query.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase() === query.toLowerCase())
    );

    if (localMatch) {
      addToCart(localMatch);
      playBeep();
      setSearchQuery('');
      setIsSearchDropdownOpen(false);
      setBarcodeNotification(`Added: ${localMatch.name}`);
      setTimeout(() => setBarcodeNotification(null), 3000);
      return;
    }

    // 2. Fallback: Search authoritative backend database for barcode or SKU
    try {
      const results = await apiRequest<PosProduct[]>(`/pos/products?search=${encodeURIComponent(query)}&limit=10`);
      
      const exactMatch = results.find(
        (p) =>
          (p.barcode && p.barcode.toLowerCase() === query.toLowerCase()) ||
          (p.sku && p.sku.toLowerCase() === query.toLowerCase())
      );

      if (exactMatch) {
        addToCart(exactMatch);
        playBeep();
        setSearchQuery('');
        setIsSearchDropdownOpen(false);
        setBarcodeNotification(`Added: ${exactMatch.name}`);
        setTimeout(() => setBarcodeNotification(null), 3000);
        return;
      }

      if (results.length === 1) {
        addToCart(results[0]);
        playBeep();
        setSearchQuery('');
        setIsSearchDropdownOpen(false);
        setBarcodeNotification(`Added: ${results[0].name}`);
        setTimeout(() => setBarcodeNotification(null), 3000);
        return;
      }

      if (results.length > 1) {
        setProducts(results);
        setIsSearchDropdownOpen(true);
        setBarcodeNotification(`Found ${results.length} matching products`);
        setTimeout(() => setBarcodeNotification(null), 3000);
        return;
      }

      // No results found
      setBarcodeNotification(`Product not found for: "${query}"`);
      setTimeout(() => setBarcodeNotification(null), 4000);
    } catch (err: any) {
      setBarcodeNotification(`Search error: ${err.message || 'Product lookup failed'}`);
      setTimeout(() => setBarcodeNotification(null), 4000);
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
      showToast(`"${product.name}" is out of stock / स्टॉक में उपलब्ध नहीं है!`, 'error');
      return;
    }

    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item.product.id === product.id);

      if (existingIndex >= 0) {
        const item = prevCart[existingIndex];
        const newQty = Math.round((item.quantity + qtyToAdd) * 100) / 100;

        if (newQty > product.currentStock) {
          showToast(`Only ${product.currentStock} ${product.unit} available in stock!`, 'error');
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
            showToast(`Cannot exceed available stock of ${item.product.currentStock} ${item.product.unit}!`, 'error');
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
    if (cart.length > 0 && window.confirm('Are you sure you want to clear the entire cart?')) {
      setCart([]);
      setBillDiscountValue(0);
      setBillTaxRate(0);
      setSelectedCustomer(null);
    }
  };

  // Hold Active Bill
  const handleHoldBill = () => {
    if (cart.length === 0) {
      showToast('Cart is empty. Nothing to hold.', 'info');
      return;
    }

    const defaultTag = selectedCustomer
      ? `${selectedCustomer.name} (${cart.length} items)`
      : `Bill #${heldBills.length + 1} (${cart.length} items)`;

    const tag = window.prompt('Enter a label/name for this held bill:', defaultTag);
    if (tag === null) return; // user cancelled

    const newHeldBill: HeldBill = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `held-${Date.now()}`,
      tag: tag.trim() || defaultTag,
      timestamp: new Date().toISOString(),
      cart: [...cart],
      selectedCustomer,
      billDiscountType,
      billDiscountValue,
      billTaxRate,
      saleNotes,
      itemCount: cart.length,
      totalAmount: grandTotal,
    };

    const updated = [newHeldBill, ...heldBills];
    saveHeldBillsToStorage(updated);

    // Reset active cart
    setCart([]);
    setBillDiscountValue(0);
    setBillTaxRate(0);
    setSelectedCustomer(null);
    setSaleNotes('');

    setBarcodeNotification(`Bill "${newHeldBill.tag}" put on hold (F8 to resume)`);
    setTimeout(() => setBarcodeNotification(null), 4000);
  };

  // Resume a Held Bill
  const handleResumeBill = (bill: HeldBill) => {
    if (cart.length > 0) {
      const confirm = window.confirm(
        'You have items in your current cart. Replacing with the held bill will discard the current unsaved cart. Continue?'
      );
      if (!confirm) return;
    }

    setCart(bill.cart);
    setSelectedCustomer(bill.selectedCustomer);
    setBillDiscountType(bill.billDiscountType);
    setBillDiscountValue(bill.billDiscountValue);
    setBillTaxRate(bill.billTaxRate);
    setSaleNotes(bill.saleNotes || '');

    // Remove resumed bill from queue
    const remaining = heldBills.filter((b) => b.id !== bill.id);
    saveHeldBillsToStorage(remaining);
    setIsHoldModalOpen(false);

    setBarcodeNotification(`Resumed bill: "${bill.tag}"`);
    setTimeout(() => setBarcodeNotification(null), 3000);
  };

  const handleDeleteHeldBill = (billId: string) => {
    if (window.confirm('Are you sure you want to discard this held bill?')) {
      const remaining = heldBills.filter((b) => b.id !== billId);
      saveHeldBillsToStorage(remaining);
    }
  };

  const handleClearAllHeldBills = () => {
    if (window.confirm('Discard all held bills in queue?')) {
      saveHeldBillsToStorage([]);
    }
  };

  // Totals Calculation (Paise-accurate arithmetic matching backend sales.service.ts)
  const cartSubtotal = roundPaise(
    cart.reduce((sum, item) => sum + roundPaise(item.quantity * item.product.sellingPrice), 0)
  );

  const cartLineDiscountTotal = roundPaise(
    cart.reduce((sum, item) => sum + roundPaise(item.discount || 0), 0)
  );

  const discountableSubtotal = Math.max(0, roundPaise(cartSubtotal - cartLineDiscountTotal));
  const safeBillDiscountValue =
    billDiscountType === 'PERCENTAGE'
      ? Math.min(100, Math.max(0, billDiscountValue))
      : Math.max(0, billDiscountValue);

  const calculatedBillDiscount =
    billDiscountType === 'PERCENTAGE'
      ? roundPaise((discountableSubtotal * safeBillDiscountValue) / 100)
      : roundPaise(Math.min(safeBillDiscountValue, discountableSubtotal));

  const totalDiscount = roundPaise(cartLineDiscountTotal + Math.max(0, calculatedBillDiscount));

  const taxableAmount = roundPaise(Math.max(0, cartSubtotal - totalDiscount));
  const calculatedTax = roundPaise(taxableAmount * (billTaxRate / 100));

  // CGST & SGST Split (50% each of total GST)
  const cgstAmount = roundPaise(calculatedTax / 2);
  const sgstAmount = roundPaise(calculatedTax - cgstAmount);

  const grandTotal = roundPaise(Math.max(0, taxableAmount + calculatedTax));

  // Checkout Modal Open & Reset
  const openCheckout = () => {
    if (cart.length === 0) return;
    setPaymentMethod('CASH');
    setCashTendered(grandTotal.toFixed(2));
    setUpiRefNumber('');
    setCardLast4('');
    setCardAuthRef('');
    setSplitCashAmount('');
    setSplitUpiAmount('');
    setCreditUpfrontPaid('');
    setCheckoutError(null);
    setIsCheckoutOpen(true);
  };

  // Change Calculation
  const tenderedNum = parseFloat(cashTendered) || 0;
  const changeDue = Math.max(0, roundPaise(tenderedNum - grandTotal));

  // Split calculation validation
  const splitCashNum = parseFloat(splitCashAmount) || 0;
  const splitUpiNum = parseFloat(splitUpiAmount) || 0;
  const splitTotal = roundPaise(splitCashNum + splitUpiNum);
  const splitDifference = roundPaise(grandTotal - splitTotal);

  // Process Checkout
  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitInFlightRef.current) return;
    setCheckoutError(null);

    if (billDiscountType === 'PERCENTAGE' && billDiscountValue > 100) {
      setCheckoutError('Percentage discount cannot exceed 100%.');
      return;
    }

    const upfrontNum = parseFloat(creditUpfrontPaid) || 0;

    if (paymentMethod === 'CASH' && tenderedNum + 0.001 < grandTotal) {
      setCheckoutError(`Tendered cash (₹${tenderedNum.toFixed(2)}) is less than total payable (₹${grandTotal.toFixed(2)})`);
      return;
    }

    if (paymentMethod === 'CARD') {
      if (cardLast4 && !/^\d{4}$/.test(cardLast4.trim())) {
        setCheckoutError('Please enter a valid 4-digit card number ending.');
        return;
      }
    }

    if (paymentMethod === 'SPLIT') {
      if (splitCashNum <= 0 || splitUpiNum <= 0) {
        setCheckoutError('Enter a positive amount for both Cash and UPI in Split payment.');
        return;
      }
      if (Math.abs(splitDifference) > 0.01) {
        setCheckoutError(
          `Split payments must equal ₹${grandTotal.toFixed(2)}. Current sum is ₹${splitTotal.toFixed(2)} (difference: ₹${splitDifference.toFixed(2)})`
        );
        return;
      }
    }

    if (paymentMethod === 'CREDIT') {
      if (!selectedCustomer) {
        setCheckoutError('Please link or add a customer for Credit / Udhaar sale.');
        return;
      }
      if (upfrontNum < 0) {
        setCheckoutError('Upfront payment cannot be negative.');
        return;
      }
      if (upfrontNum >= grandTotal) {
        setCheckoutError('Upfront payment equals total amount. Please select CASH or UPI payment method instead.');
        return;
      }
    }

    submitInFlightRef.current = true;
    try {
      setCheckoutSubmitting(true);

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
      } else if (paymentMethod === 'CARD') {
        payload.payments = [
          {
            amount: grandTotal,
            method: 'CARD',
            referenceNumber: cardAuthRef.trim() || undefined,
            notes: cardLast4 ? `${cardNetwork} •••• ${cardLast4}` : cardNetwork,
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

      const createdSale = res.sale || res;
      const saleId = createdSale.id || createdSale._id?.toString() || createdSale._id;
      const invoiceNumber = createdSale.invoiceNumber || invoiceNumberPreview;

      const parseNum = (v: any, fallback: number): number => {
        if (v == null) return fallback;
        if (typeof v === 'number') return isNaN(v) ? fallback : v;
        if (typeof v === 'object' && v.$numberDecimal) {
          const parsed = parseFloat(v.$numberDecimal);
          return isNaN(parsed) ? fallback : parsed;
        }
        const n = parseFloat(String(v));
        return isNaN(n) ? fallback : n;
      };

      // Build image lookup from active cart so POS preview displays actual product photos
      const cartImageMap = new Map<string, string | null>();
      for (const ci of cart) {
        const primary =
          ci.product.imageUrl || (Array.isArray(ci.product.images) ? ci.product.images[0] : null) || null;
        cartImageMap.set(ci.product.id, primary);
      }

      // Construct immediate fallback receipt data so ReceiptModal can render immediately
      const instantReceipt: ReceiptData = {
        shop: activeShop
          ? {
              id: activeShop.id,
              name: activeShop.name,
              legalName: activeShop.name,
              phone: (activeShop as any).phone || null,
              email: (activeShop as any).email || null,
              address: (activeShop as any).address || null,
              gstNumber: (activeShop as any).gstNumber || null,
              logoUrl: (activeShop as any).logoUrl || null,
              currency: activeShop.currency || 'INR',
            }
          : null,
        sale: {
          id: saleId,
          _id: saleId,
          invoiceNumber: invoiceNumber,
          subtotal: parseNum(createdSale.subtotal, cartSubtotal),
          discountType: createdSale.discountType ?? (billDiscountValue > 0 ? billDiscountType : null),
          discountValue: parseNum(createdSale.discountValue, billDiscountValue),
          discountAmount: parseNum(createdSale.discountAmount, totalDiscount),
          taxRate: parseNum(createdSale.taxRate, billTaxRate),
          taxAmount: parseNum(createdSale.taxAmount, calculatedTax),
          totalAmount: parseNum(createdSale.totalAmount, grandTotal),
          paymentStatus: createdSale.paymentStatus ?? (paymentMethod === 'CREDIT' ? 'PARTIAL' : 'PAID'),
          paymentMethod: createdSale.paymentMethod ?? paymentMethod,
          status: createdSale.status || 'COMPLETED',
          paidAmount: parseNum(createdSale.paidAmount, paymentMethod === 'CREDIT' ? upfrontNum : grandTotal),
          dueAmount: parseNum(createdSale.dueAmount, paymentMethod === 'CREDIT' ? Math.max(0, roundPaise(grandTotal - upfrontNum)) : 0),
          createdAt: createdSale.createdAt || new Date().toISOString(),
          customer: selectedCustomer
            ? {
                id: selectedCustomer.id,
                name: selectedCustomer.name,
                phone: selectedCustomer.phone,
              }
            : null,
          createdByUser: user
            ? {
                id: user.id,
                name: user.name,
              }
            : null,
          items:
            createdSale.items && createdSale.items.length > 0
              ? createdSale.items.map((ci: any) => ({
                  id: ci.productId || ci.id || ci._id,
                  productName: ci.productName,
                  sku: ci.sku,
                  unit: ci.unit || 'PCS',
                  quantity: parseNum(ci.quantity, 1),
                  unitPrice: parseNum(ci.unitPrice, 0),
                  discount: parseNum(ci.discount, 0),
                  taxRate: parseNum(ci.taxRate, 0),
                  taxAmount: parseNum(ci.taxAmount, 0),
                  totalPrice: parseNum(ci.totalPrice, 0),
                  imageUrl: cartImageMap.get(String(ci.productId || ci.id || ci._id)) || null,
                }))
              : cart.map((ci) => ({
                  id: ci.product.id,
                  productName: ci.product.name,
                  sku: ci.product.sku,
                  unit: ci.product.unit || 'PCS',
                  quantity: ci.quantity,
                  unitPrice: ci.product.sellingPrice,
                  discount: ci.discount,
                  taxRate: ci.taxRate,
                  taxAmount: roundPaise(Math.max(0, ci.product.sellingPrice * ci.quantity - ci.discount) * (ci.taxRate / 100)),
                  totalPrice: roundPaise(Math.max(0, ci.product.sellingPrice * ci.quantity - ci.discount) * (1 + ci.taxRate / 100)),
                  imageUrl: cartImageMap.get(ci.product.id) || null,
                })),
          payments: (createdSale.payments || payload.payments || []).map((p: any) => ({
            ...p,
            amount: parseNum(p.amount, 0),
          })),
          notes: createdSale.notes || saleNotes,
        },
      };

      setCompletedSaleId(saleId);
      setCompletedReceiptData(instantReceipt);
      setLastCompletedSale({
        id: saleId,
        invoiceNumber: invoiceNumber,
        totalAmount: createdSale.totalAmount ?? grandTotal,
      });

      // Close checkout & mobile cart drawer, reset active bill
      setIsCheckoutOpen(false);
      setIsMobileCartOpen(false);
      setCart([]);
      setBillDiscountValue(0);
      setBillTaxRate(0);
      setSelectedCustomer(null);
      setSaleNotes('');

      // Open receipt modal
      setIsReceiptOpen(true);

      // Async fetch official full receipt to update any server-populated details (preserving POS item thumbnails)
      if (saleId) {
        apiRequest<ReceiptData>(`/sales/${saleId}/receipt`)
          .then((fullReceipt) => {
            if (fullReceipt && fullReceipt.sale) {
              const enrichedItems = (fullReceipt.sale.items || []).map((it: any) => ({
                ...it,
                imageUrl: it.imageUrl || cartImageMap.get(String(it.productId || it.id || it._id)) || null,
              }));
              setCompletedReceiptData({
                ...fullReceipt,
                sale: { ...fullReceipt.sale, items: enrichedItems },
              });
            }
          })
          .catch(() => {
            // instant receipt is already active and displayed
          });
      }

      // Refresh product stock in background
      fetchProducts(selectedCategory, searchQuery);
    } catch (err: any) {
      setCheckoutError(err.message || 'Checkout failed. Please try again.');
    } finally {
      submitInFlightRef.current = false;
      setCheckoutSubmitting(false);
    }
  };

  const handleStartNewSale = () => {
    setIsReceiptOpen(false);
    setCompletedReceiptData(null);
    setCompletedSaleId(null);
    setCart([]);
    setBillDiscountValue(0);
    setBillTaxRate(0);
    setSelectedCustomer(null);
    setSaleNotes('');
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 100);
  };

  const invoiceNumberPreview = `#${activeShop?.invoicePrefix || 'INV-'}${activeShop?.nextInvoiceNumber || 1}`;

  return (
    <div className="flex flex-col h-[calc(100dvh-4rem)] overflow-hidden bg-slate-100/70 font-sans">
      {/* 1. PROFESSIONAL POS TOP HEADER BAR */}
      <header className="h-12 sm:h-14 bg-slate-900 text-white px-2.5 sm:px-4 flex items-center justify-between gap-2 border-b border-slate-800 flex-shrink-0 z-20 shadow-md">
        {/* Left: Shop Name & Cashier info */}
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
          <div className="flex items-center space-x-2 min-w-0">
            <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399] shrink-0" />
            <h1 className="text-xs sm:text-sm font-bold tracking-wide truncate text-white">
              {activeShop?.name || 'DukaanOS POS'}
            </h1>
          </div>

          <div className="hidden sm:flex items-center space-x-2 pl-3 border-l border-slate-700 text-xs text-slate-300">
            <span className="text-slate-400">{t('pos.cashierLabel')}:</span>
            <span className="font-semibold text-slate-200 truncate">{user?.name || 'Staff'}</span>
            <span className="text-[10px] bg-indigo-500/30 text-indigo-300 font-bold px-1.5 py-0.5 rounded border border-indigo-500/40 uppercase">
              {activeRole || 'CASHIER'}
            </span>
          </div>

          <div className="hidden md:flex items-center space-x-1.5 pl-3 border-l border-slate-700 text-xs">
            <span className="text-slate-400">{t('pos.nextBill')}:</span>
            <span className="font-mono font-bold text-amber-400">{invoiceNumberPreview}</span>
          </div>
        </div>

        {/* Center: Live Clock */}
        <div className="hidden lg:flex items-center space-x-2 text-xs font-mono text-slate-300 bg-slate-800/80 px-3 py-1 rounded-lg border border-slate-700">
          <Clock className="w-3.5 h-3.5 text-indigo-400" />
          <span>
            {currentTime.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} •{' '}
            {currentTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
          {/* Held Bills Badge Button */}
          <button
            type="button"
            onClick={() => setIsHoldModalOpen(true)}
            className="relative min-h-[36px] sm:min-h-0 px-2 sm:px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 flex items-center space-x-1 sm:space-x-1.5 transition-all shadow-sm"
            title="View Held Bills (F8)"
            aria-label="View Held Bills"
          >
            <PauseCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="hidden sm:inline">{t('pos.heldBills')} (F8)</span>
            {heldBills.length > 0 && (
              <span className="flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-amber-500 text-slate-950 font-black rounded-full text-[10px]">
                {heldBills.length}
              </span>
            )}
          </button>

          {/* Hold Current Bill Button */}
          <button
            type="button"
            onClick={handleHoldBill}
            disabled={cart.length === 0}
            className="min-h-[36px] sm:min-h-0 px-2 sm:px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 flex items-center space-x-1 transition-all"
            title="Hold active cart (F7)"
          >
            <span>{t('pos.hold')}</span>
            <span className="hidden sm:inline">(F7)</span>
          </button>

          {/* Shortcuts Help */}
          <button
            type="button"
            onClick={() => setIsShortcutsOpen(true)}
            className="hidden sm:inline-flex p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Keyboard Shortcuts (F1)"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* POS NOTIFICATION TOAST BANNER */}
      {barcodeNotification && (
        <div className="bg-indigo-600 text-white text-xs px-4 py-2 font-semibold text-center flex items-center justify-center space-x-2 animate-in fade-in slide-in-from-top-1 duration-150 shadow-inner">
          <Barcode className="w-4 h-4" />
          <span>{barcodeNotification}</span>
        </div>
      )}

      {/* RECENT COMPLETED SALE BANNER */}
      {lastCompletedSale && !isReceiptOpen && (
        <div className="bg-emerald-600 text-white text-xs px-3 sm:px-4 py-2 font-medium flex flex-wrap items-center justify-between gap-2 shadow-inner animate-in fade-in duration-200 flex-shrink-0">
          <div className="flex items-center space-x-1.5 sm:space-x-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
            <span className="truncate">
              <strong>{lastCompletedSale.invoiceNumber}</strong> {t('pos.saleSavedBanner')} • <strong>₹{Number(lastCompletedSale.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => {
                setCompletedSaleId(lastCompletedSale.id);
                setIsReceiptOpen(true);
              }}
              className="px-2.5 py-0.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-[11px] font-bold transition-colors shadow-sm"
            >
              {t('pos.viewReceipt')}
            </button>
            <button
              type="button"
              onClick={() => setLastCompletedSale(null)}
              className="text-emerald-200 hover:text-white p-0.5"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MAIN TWO-COLUMN WORKSPACE */}
      <div className="flex-1 flex flex-col lg:flex-row min-w-0 overflow-hidden relative">
        {/* LEFT PANEL: Catalog, Filters, Search & Barcode */}
        <div className="flex-1 flex flex-col min-w-0 border-r border-slate-200 bg-slate-50 overflow-hidden">
          {/* Top Search & Barcode Bar */}
          <div className="p-2.5 sm:p-4 bg-white border-b border-slate-200 space-y-2 flex-shrink-0 shadow-sm">
            <div ref={searchContainerRef} className="relative">
              <form onSubmit={(e) => handleBarcodeOrSearchSubmit(e)} className="flex gap-1.5 sm:gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onFocus={() => {
                      if (searchQuery.trim().length > 0) setIsSearchDropdownOpen(true);
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchQuery(val);
                      setIsSearchDropdownOpen(val.trim().length > 0);
                    }}
                    placeholder={t('pos.searchPlaceholder')}
                    className="w-full min-h-[44px] pl-9 pr-[4.5rem] sm:pr-28 py-2 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all font-medium"
                  />
                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center space-x-0.5 sm:space-x-1.5">
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setIsSearchDropdownOpen(false);
                          searchInputRef.current?.focus();
                        }}
                        className="p-1.5 text-slate-400 hover:text-slate-600 rounded-md"
                        title="Clear search"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    <span className="hidden sm:inline-block text-[11px] font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">
                      F2
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsCameraModalOpen(true)}
                      className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                      title="Scan using Device Camera"
                      aria-label="Scan barcode with camera"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                    <Barcode className="hidden sm:block w-4 h-4 text-indigo-600" />
                  </div>
                </div>

                <button
                  type="submit"
                  className="min-h-[44px] px-3 sm:px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all shrink-0"
                >
                  {t('pos.add')}
                </button>

                <button
                  type="button"
                  onClick={() => fetchProducts(selectedCategory, searchQuery)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-white hover:bg-slate-50 text-slate-600 rounded-xl border border-slate-300 transition-colors shadow-sm shrink-0"
                  title="Refresh Catalog"
                  aria-label="Refresh Catalog"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
                </button>
              </form>

              {/* Live Search Results Dropdown with Product Thumbnails */}
              {isSearchDropdownOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-80 overflow-y-auto">
                  <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {loading
                        ? 'Searching catalog...'
                        : `${products.length} matching ${products.length === 1 ? 'product' : 'products'}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsSearchDropdownOpen(false)}
                      className="text-slate-400 hover:text-slate-600 font-medium"
                    >
                      Close (Esc)
                    </button>
                  </div>

                  {loading && products.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-500">
                      Loading matching products...
                    </div>
                  ) : products.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-500">
                      No products matched "{searchQuery.trim()}"
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {products.slice(0, 8).map((product) => {
                        const inCart = cart.find((item) => item.product.id === product.id);
                        const isOutOfStock = product.currentStock <= 0;
                        const isLowStock =
                          !isOutOfStock && product.currentStock <= product.lowStockThreshold;
                        const hasMrpDiscount =
                          typeof product.mrp === 'number' && product.mrp > product.sellingPrice;

                        return (
                          <button
                            key={product.id}
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => {
                              addToCart(product);
                              setIsSearchDropdownOpen(false);
                            }}
                            className={`w-full px-3 py-2 flex items-center gap-3 text-left transition-colors ${
                              isOutOfStock
                                ? 'bg-slate-50/70 opacity-60 cursor-not-allowed'
                                : 'hover:bg-indigo-50/50'
                            }`}
                          >
                            <PosProductImage
                              product={product}
                              className="w-11 h-11 rounded-lg border border-slate-200 flex-shrink-0 p-1"
                              iconClassName="w-5 h-5"
                              lazy={false}
                            />

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-xs font-semibold text-slate-900 truncate">
                                  {product.name}
                                </span>
                                {product.category && (
                                  <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 text-[10px] font-semibold flex-shrink-0">
                                    {product.category.name}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                                <span className="font-bold font-mono text-slate-900">
                                  ₹{product.sellingPrice}
                                  <span className="text-[10px] font-normal text-slate-400">
                                    /{product.unit.toLowerCase()}
                                  </span>
                                </span>
                                {hasMrpDiscount && (
                                  <span className="font-mono text-[10px] text-slate-400 line-through">
                                    ₹{product.mrp}
                                  </span>
                                )}
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    isOutOfStock
                                      ? 'bg-rose-50 text-rose-700'
                                      : isLowStock
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {isOutOfStock
                                    ? 'Out of stock'
                                    : `${product.currentStock} ${product.unit.toLowerCase()}`}
                                </span>
                                {product.sku && (
                                  <span className="hidden md:inline text-[10px] font-mono text-slate-400 truncate">
                                    SKU: {product.sku}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex-shrink-0">
                              {inCart ? (
                                <span className="px-2 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold">
                                  In Cart ({inCart.quantity})
                                </span>
                              ) : isOutOfStock ? (
                                <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-400 text-[11px] font-semibold">
                                  0 Stock
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold inline-flex items-center gap-1">
                                  <Plus className="w-3 h-3" />
                                  Add
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Category Filter Pills & Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
              <div className="flex items-center space-x-1.5 sm:space-x-2 overflow-x-auto pb-0.5 scrollbar-none flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`min-h-[36px] sm:min-h-[32px] px-3 py-1.5 rounded-xl whitespace-nowrap font-medium transition-all shrink-0 ${
                    selectedCategory === 'all'
                      ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                      : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-slate-200'
                  }`}
                >
                  {t('pos.allCount', { count: products.length })}
                </button>
                {categories.map((cat) => (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[36px] sm:min-h-[32px] px-3 py-1.5 rounded-xl whitespace-nowrap font-medium transition-all shrink-0 ${
                      selectedCategory === cat.id
                        ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                        : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-slate-200'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  aria-label="Sort products"
                  className="flex-1 sm:flex-initial min-h-[36px] sm:min-h-[32px] px-2.5 py-1 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:border-indigo-500"
                >
                  <option value="default">{t('pos.sortDefault')}</option>
                  <option value="name_asc">{t('pos.sortNameAsc')}</option>
                  <option value="price_asc">{t('pos.sortPriceAsc')}</option>
                  <option value="price_desc">{t('pos.sortPriceDesc')}</option>
                  <option value="stock_asc">{t('pos.sortStockAsc')}</option>
                </select>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="min-h-[36px] sm:min-h-[32px] px-2.5 py-1 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold whitespace-nowrap hover:bg-rose-100"
                  >
                    {t('common.clear')}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Product Cards Grid */}
          <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-4 bg-slate-50">
            {catalogError ? (
              <div className="py-12 px-4 text-center space-y-3">
                <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
                <p className="text-rose-600 font-medium text-sm">{catalogError}</p>
                <button
                  type="button"
                  onClick={() => fetchProducts(selectedCategory, searchQuery)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                >
                  Retry
                </button>
              </div>
            ) : loading && products.length === 0 ? (
              <div className="py-16 text-center">
                <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-slate-500">{t('pos.loadingCatalog')}</p>
              </div>
            ) : displayedProducts.length === 0 ? (
              <div className="py-14 px-4 text-center text-slate-400 space-y-2.5">
                <ShoppingCart className="w-12 h-12 mx-auto opacity-30 text-slate-400" />
                <p className="text-base font-semibold text-slate-700">{t('pos.noMatchingProducts')}</p>
                <p className="text-xs text-slate-500">
                  {t('pos.noMatchingHint')}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                  >
                    {t('pos.clearFilters')}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2 sm:gap-3.5">
                {displayedProducts.map((product) => {
                  const inCart = cart.find((item) => item.product.id === product.id);
                  const isOutOfStock = product.currentStock <= 0;
                  const isLowStock = !isOutOfStock && product.currentStock <= product.lowStockThreshold;
                  const hasMrpDiscount =
                    typeof product.mrp === 'number' && product.mrp > product.sellingPrice;
                  const discountPct = hasMrpDiscount
                    ? Math.round(((product.mrp! - product.sellingPrice) / product.mrp!) * 100)
                    : 0;
                  const photoCount = getProductImageCandidates(product).length;

                  return (
                    <div
                      key={product.id}
                      role="button"
                      tabIndex={isOutOfStock ? -1 : 0}
                      aria-disabled={isOutOfStock}
                      onClick={() => {
                        if (!isOutOfStock) addToCart(product);
                      }}
                      onKeyDown={(e) => {
                        if (!isOutOfStock && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          addToCart(product);
                        }
                      }}
                      className={`text-left p-2.5 sm:p-3 rounded-2xl border transition-all duration-150 flex flex-col justify-between group relative overflow-hidden select-none ${
                        isOutOfStock
                          ? 'bg-slate-100/70 border-slate-200 opacity-65 cursor-not-allowed'
                          : inCart
                          ? 'bg-gradient-to-br from-[#F4F3FF] to-white border-[#625BF6] ring-2 ring-[#625BF6]/15 shadow-sm cursor-pointer active:scale-[0.99]'
                          : 'bg-white hover:bg-[#FAFBFD] border-[#E6E8F2] hover:border-[#C8C4FE] shadow-[0_1px_3px_rgba(21,27,53,0.03)] hover:shadow-md hover:-translate-y-0.5 cursor-pointer active:scale-[0.99]'
                      }`}
                    >
                      <div>
                        {/* Product Image Container */}
                        <div className="relative mb-2.5">
                          <PosProductImage
                            product={product}
                            className="aspect-[4/3] w-full rounded-xl border border-slate-100 p-2"
                            imgClassName="group-hover:scale-105 transition-transform duration-200"
                            iconClassName="w-8 h-8"
                            showNoPhotoLabel
                            lazy
                          />

                          {hasMrpDiscount && discountPct > 0 && (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold shadow-xs">
                              {discountPct}% OFF
                            </span>
                          )}

                          {inCart && (
                            <span
                              className="absolute top-1.5 right-1.5 flex items-center justify-center min-w-[22px] h-[22px] px-1 bg-indigo-600 text-white rounded-full text-[11px] font-bold shadow-sm"
                              title="Quantity in cart"
                            >
                              {inCart.quantity}
                            </span>
                          )}

                          {photoCount > 1 && (
                            <span
                              className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[10px] font-bold inline-flex items-center gap-0.5"
                              title={`${photoCount} product images`}
                            >
                              <Images className="w-2.5 h-2.5" />
                              {photoCount}
                            </span>
                          )}
                        </div>

                        {product.category && (
                          <span className="text-[10px] font-semibold tracking-wider uppercase text-indigo-600 block truncate">
                            {product.category.name}
                          </span>
                        )}
                        <h3 className="text-xs sm:text-sm font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-2 mt-0.5 leading-snug min-h-[2.4em]">
                          {product.name}
                        </h3>
                        {(product.sku || product.barcode) && (
                          <div className="mt-1 space-y-0.5">
                            {product.sku && (
                              <p className="text-[10px] sm:text-[11px] text-slate-400 font-mono truncate">
                                SKU: {product.sku}
                              </p>
                            )}
                            {product.barcode && (
                              <p className="text-[10px] text-slate-400 font-mono truncate">
                                ||| {product.barcode}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="mt-2 pt-2 border-t border-slate-100 space-y-2">
                        <div className="flex flex-wrap items-end justify-between gap-1">
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-1 flex-wrap">
                              <span className="text-sm sm:text-base font-bold text-slate-900 font-mono">
                                ₹{product.sellingPrice}
                              </span>
                              <span className="text-[10px] sm:text-[11px] text-slate-400 font-normal">
                                /{product.unit.toLowerCase()}
                              </span>
                            </div>
                            {hasMrpDiscount && (
                              <div className="text-[10px] text-slate-400 font-mono line-through leading-tight">
                                MRP ₹{product.mrp}
                              </div>
                            )}
                          </div>

                          {/* Stock badge */}
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md flex-shrink-0 ${
                              isOutOfStock
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : isLowStock
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isOutOfStock ? '0 Stock' : `${product.currentStock} ${product.unit.toLowerCase()}`}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={(e) => {
                            e.stopPropagation();
                            addToCart(product);
                          }}
                          className={`w-full min-h-[44px] sm:min-h-[36px] py-2 sm:py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                            isOutOfStock
                              ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                              : inCart
                              ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                              : 'bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200/80'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{isOutOfStock ? t('pos.outOfStock') : inCart ? t('pos.addMore', { count: inCart.quantity }) : t('pos.addToCart')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* MOBILE CART DRAWER BACKDROP */}
        {isMobileCartOpen && (
          <div
            className="lg:hidden fixed inset-0 z-[55] bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setIsMobileCartOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* RIGHT PANEL: Cart & Fast Checkout (Desktop persistent, Mobile bottom-sheet drawer) */}
        <div
          className={`w-full lg:w-[420px] xl:w-[460px] flex flex-col bg-white lg:border-l border-slate-200 flex-shrink-0 transition-transform ${
            isMobileCartOpen
              ? 'fixed inset-x-0 bottom-0 max-h-[92dvh] rounded-t-3xl lg:rounded-none shadow-2xl lg:shadow-none z-[60] lg:static lg:max-h-none lg:h-full'
              : 'hidden lg:flex lg:h-full'
          }`}
        >
          {/* Mobile Drag Handle */}
          <div className="lg:hidden pt-2 pb-1 flex justify-center bg-slate-50/90 rounded-t-3xl flex-shrink-0">
            <div className="w-10 h-1 rounded-full bg-slate-300" />
          </div>

          {/* Cart Header */}
          <div className="px-3.5 py-2.5 sm:p-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 flex-shrink-0">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
                <ShoppingCart className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 truncate">{t('pos.currentCart')}</h2>
                <p className="text-[11px] text-slate-500">
                  {t('pos.itemsInBasket', { count: cart.length, qty: totalCartUnits })}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-1 shrink-0">
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="min-h-[40px] sm:min-h-0 flex items-center space-x-1 text-xs text-rose-600 hover:text-rose-700 px-2.5 py-1 rounded-lg hover:bg-rose-50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsMobileCartOpen(false)}
                aria-label="Close cart drawer"
                className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* CUSTOMER SELECTION BAR */}
          {selectedCustomer ? (
            <div className="p-3 bg-indigo-50/60 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                  {selectedCustomer.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-xs font-bold text-slate-900 truncate">{selectedCustomer.name}</span>
                    <span className="text-[10px] text-slate-500 font-mono">({selectedCustomer.phone})</span>
                  </div>
                  <div className="flex items-center space-x-2 text-[10px]">
                    <span className="text-slate-600">
                      Udhaar:{' '}
                      <strong className={Number(selectedCustomer.currentBalance) > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                        ₹{Number(selectedCustomer.currentBalance).toFixed(2)}
                      </strong>
                    </span>
                    {Number(selectedCustomer.creditLimit) > 0 && (
                      <span className="text-slate-400">
                        Limit: ₹{Number(selectedCustomer.creditLimit).toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedCustomer(null)}
                className="p-1 text-slate-400 hover:text-slate-600 hover:bg-white rounded transition-colors"
                title="Switch back to Walk-in"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="relative p-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2 text-slate-500">
                <User className="w-4 h-4 text-slate-400" />
                <span className="text-[11px] font-medium">{t('pos.walkInCustomer')}</span>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setCustomerDropdownOpen(!customerDropdownOpen)}
                  className="min-h-[40px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-[11px] font-semibold border border-slate-300 shadow-sm transition-colors"
                >
                  {t('pos.linkCustomer')}
                </button>
                <button
                  type="button"
                  onClick={() => setIsCustomerModalOpen(true)}
                  className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 sm:p-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-medium transition-colors"
                  title="Add New Customer"
                  aria-label="Add New Customer"
                >
                  <UserPlus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>

              {/* Customer Dropdown (Desktop inline; Mobile full-screen sheet) */}
              {customerDropdownOpen && (
                <>
                  <div
                    className="lg:hidden fixed inset-0 z-[72] bg-slate-950/60 backdrop-blur-xs"
                    onClick={() => setCustomerDropdownOpen(false)}
                  />
                  <div className="fixed inset-x-0 bottom-0 z-[75] rounded-t-3xl lg:rounded-t-none lg:rounded-b-xl lg:absolute lg:top-full lg:bottom-auto lg:left-0 lg:right-0 lg:z-40 bg-white border border-slate-300 shadow-2xl p-4 lg:p-3 space-y-2.5 max-h-[75dvh] lg:max-h-none flex flex-col pb-[max(1rem,env(safe-area-inset-bottom))] lg:pb-3">
                    <div className="flex items-center justify-between lg:hidden">
                      <span className="text-sm font-bold text-slate-900">Select Customer</span>
                      <button
                        type="button"
                        onClick={() => setCustomerDropdownOpen(false)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                        aria-label="Close customer picker"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="relative flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-slate-400 absolute left-3 lg:left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          autoFocus
                          value={customerSearchQuery}
                          onChange={(e) => setCustomerSearchQuery(e.target.value)}
                          placeholder="Search name or 10-digit mobile..."
                          className="w-full min-h-[44px] lg:min-h-0 pl-9 lg:pl-8 pr-3 py-2 lg:py-1.5 bg-white border border-slate-300 rounded-xl lg:rounded-lg text-sm lg:text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-600 focus:border-indigo-600"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerDropdownOpen(false);
                          setIsCustomerModalOpen(true);
                        }}
                        className="lg:hidden min-h-[44px] px-3 rounded-xl bg-indigo-600 text-white text-xs font-bold shrink-0"
                      >
                        + New
                      </button>
                    </div>

                    <div className="overflow-y-auto max-h-[50dvh] lg:max-h-48 space-y-1">
                      {customerResults.length === 0 ? (
                        <div className="text-center py-4 text-slate-500 text-xs">
                          No customers found.{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setCustomerDropdownOpen(false);
                              setIsCustomerModalOpen(true);
                            }}
                            className="text-indigo-600 underline font-semibold ml-1"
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
                            className="w-full min-h-[48px] p-2.5 lg:p-2 text-left hover:bg-slate-50 rounded-xl lg:rounded-lg flex items-center justify-between gap-2 text-xs transition-colors border border-transparent hover:border-slate-200"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-800 truncate">{c.name}</div>
                              <div className="text-[11px] lg:text-[10px] text-slate-400 font-mono">{c.phone}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div
                                className={`font-bold ${
                                  Number(c.currentBalance) > 0 ? 'text-amber-700' : 'text-emerald-700'
                                }`}
                              >
                                ₹{Number(c.currentBalance).toFixed(2)}
                              </div>
                              <span className="text-[10px] text-slate-400">Balance</span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Cart Items List */}
          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3 space-y-2.5">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <ShoppingCart className="w-12 h-12 stroke-1 mb-2 opacity-30 text-slate-400" />
                <p className="text-sm font-medium text-slate-600">{t('pos.emptyCartTitle')}</p>
                <p className="text-xs text-slate-400 mt-1 max-w-[220px]">
                  {t('pos.emptyCartHint')}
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
                    className="p-3 bg-white border border-slate-200 rounded-xl space-y-2 hover:border-slate-300 transition-colors shadow-sm"
                  >
                    <div className="flex items-start gap-2.5">
                      <PosProductImage
                        product={item.product}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg border border-slate-200 flex-shrink-0 p-1"
                        iconClassName="w-5 h-5"
                        lazy={false}
                      />

                      <div className="flex-1 min-w-0 pr-1">
                        <h4 className="text-xs font-semibold text-slate-900 leading-tight line-clamp-2">
                          {item.product.name}
                        </h4>
                        {item.variantLabel && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                            {item.variantLabel}
                          </span>
                        )}
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          ₹{item.product.sellingPrice} / {item.product.unit.toLowerCase()}
                          <span className="ml-2 text-slate-400">
                            (Stock: {item.product.currentStock})
                          </span>
                        </p>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <div className="text-sm font-bold text-slate-900 font-mono">
                          ₹{Math.max(0, itemTotal).toFixed(2)}
                        </div>
                        <button
                          onClick={() => removeFromCart(item.product.id)}
                          className="text-slate-400 hover:text-rose-600 text-xs p-0.5 rounded transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Quantity & Discount Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-xs">
                      {/* Qty Controls */}
                      <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl sm:rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.product.id, item.quantity - step)}
                          aria-label="Decrease quantity"
                          className="w-10 h-10 sm:w-7 sm:h-7 flex items-center justify-center text-slate-700 hover:text-slate-900 rounded-lg sm:rounded hover:bg-slate-200/70 transition-colors"
                        >
                          <Minus className="w-4 h-4 sm:w-3 sm:h-3" />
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
                          aria-label="Item quantity"
                          className="w-12 sm:w-14 text-center bg-transparent text-slate-900 font-bold text-sm sm:text-xs focus:outline-none"
                        />

                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.product.id, item.quantity + step)}
                          aria-label="Increase quantity"
                          className="w-10 h-10 sm:w-7 sm:h-7 flex items-center justify-center text-slate-700 hover:text-slate-900 rounded-lg sm:rounded hover:bg-slate-200/70 transition-colors"
                        >
                          <Plus className="w-4 h-4 sm:w-3 sm:h-3" />
                        </button>
                      </div>

                      {/* Line discount */}
                      <div className="flex items-center space-x-1.5">
                        <span className="text-[11px] sm:text-[10px] text-slate-500">Disc ₹:</span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={item.discount || ''}
                          placeholder="0"
                          onChange={(e) =>
                            updateCartLineDiscount(item.product.id, parseFloat(e.target.value) || 0)
                          }
                          aria-label="Item discount"
                          className="w-16 sm:w-14 min-h-[38px] sm:min-h-0 px-2 sm:px-1.5 py-1 sm:py-0.5 bg-white border border-slate-200 rounded-lg sm:rounded text-right text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 font-mono"
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bill Summary & Checkout Action */}
          <div className="p-3 sm:p-4 bg-slate-50 border-t border-slate-200 space-y-2 sm:space-y-2.5 flex-shrink-0">
            {/* Bill-level discounts & Tax */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-500">
                <span>{t('pos.subtotal')}:</span>
                <span className="text-slate-900 font-semibold font-mono">₹{cartSubtotal.toFixed(2)}</span>
              </div>

              {/* Bill Discount Row */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-slate-500">
                <div className="flex items-center space-x-1.5">
                  <span>{t('pos.billDiscount')}:</span>
                  <select
                    value={billDiscountType}
                    onChange={(e) => setBillDiscountType(e.target.value as any)}
                    aria-label="Bill discount type"
                    className="min-h-[36px] sm:min-h-0 bg-white border border-slate-200 rounded-lg sm:rounded px-2 py-1 sm:py-0.5 text-[11px] sm:text-[10px] text-slate-700 focus:outline-none cursor-pointer"
                  >
                    <option value="FLAT">{t('pos.flat')}</option>
                    <option value="PERCENTAGE">{t('pos.percent')}</option>
                  </select>
                </div>

                <div className="flex items-center space-x-1">
                  <input
                    type="number"
                    min="0"
                    max={billDiscountType === 'PERCENTAGE' ? 100 : undefined}
                    step="0.01"
                    value={billDiscountValue || ''}
                    placeholder="0"
                    onChange={(e) => setBillDiscountValue(parseFloat(e.target.value) || 0)}
                    aria-label="Bill discount value"
                    className="w-20 sm:w-16 min-h-[36px] sm:min-h-0 px-2 py-1 sm:py-0.5 bg-white border border-slate-200 rounded-lg sm:rounded text-right text-xs text-emerald-600 font-bold placeholder-slate-400 focus:outline-none focus:border-indigo-600 font-mono"
                  />
                </div>
              </div>

              {totalDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-600 font-medium">
                  <span>{t('pos.totalDiscount')}:</span>
                  <span className="font-mono">-₹{totalDiscount.toFixed(2)}</span>
                </div>
              )}

              {/* Tax / GST Selector */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-slate-500">
                <span>{t('pos.gstTax')}:</span>
                <div className="flex items-center space-x-1.5">
                  <select
                    value={billTaxRate}
                    onChange={(e) => setBillTaxRate(parseFloat(e.target.value) || 0)}
                    aria-label="GST tax rate"
                    className="min-h-[36px] sm:min-h-0 bg-white border border-slate-200 rounded-lg sm:rounded px-2 py-1 sm:py-0.5 text-xs text-slate-700 focus:outline-none cursor-pointer"
                  >
                    <option value="0">{t('pos.exempt')}</option>
                    <option value="5">5% GST</option>
                    <option value="12">12% GST</option>
                    <option value="18">18% GST</option>
                    <option value="28">28% GST</option>
                  </select>
                  {billTaxRate > 0 && (
                    <span className="text-slate-700 text-xs font-medium font-mono">
                      +₹{calculatedTax.toFixed(2)}
                    </span>
                  )}
                </div>
              </div>

              {/* GST Breakdown (CGST + SGST) */}
              {billTaxRate > 0 && (
                <div className="text-[10px] text-slate-400 flex justify-between px-1">
                  <span>CGST ({(billTaxRate / 2).toFixed(1)}%): ₹{cgstAmount.toFixed(2)}</span>
                  <span>SGST ({(billTaxRate / 2).toFixed(1)}%): ₹{sgstAmount.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Grand Total & Checkout Button */}
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 pb-[env(safe-area-inset-bottom)]">
              <div className="min-w-0">
                <span className="text-[11px] text-slate-500 block font-medium">{t('pos.payable')}</span>
                <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight font-mono">
                  ₹{grandTotal.toFixed(2)}
                </span>
              </div>

              <button
                type="button"
                onClick={openCheckout}
                disabled={cart.length === 0}
                className="min-h-[48px] px-4 sm:px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-sm font-bold rounded-xl shadow-md transition-all flex items-center space-x-2 active:scale-95 shrink-0"
              >
                <span>{t('pos.payCheckout')}</span>
                <span className="hidden sm:inline text-[11px] font-mono bg-indigo-700 px-1.5 py-0.5 rounded text-indigo-100">
                  F4
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE FIXED BOTTOM BILLING CART BAR */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-slate-900 text-white px-3 sm:px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] border-t border-slate-800 flex items-center justify-between gap-2 shadow-[0_-8px_24px_rgba(15,23,42,0.28)] z-50">
        <div className="min-w-0">
          <span className="text-[11px] text-slate-300 block font-medium truncate">
            {t('pos.itemsInBasket', { count: cart.length, qty: totalCartUnits })}
          </span>
          <span className="text-lg font-black text-white font-mono leading-tight">₹{grandTotal.toFixed(2)}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsMobileCartOpen(true)}
            className="min-h-[44px] px-3 sm:px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold rounded-xl flex items-center space-x-1.5 transition-all"
          >
            <ShoppingCart className="w-4 h-4 shrink-0" />
            <span>{t('pos.viewCart')}</span>
          </button>
          <button
            type="button"
            onClick={openCheckout}
            disabled={cart.length === 0}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold rounded-xl flex items-center space-x-1 transition-all shadow-md active:scale-95"
          >
            <span>{t('pos.checkout')}</span>
          </button>
        </div>
      </div>

      {/* CHECKOUT PAYMENT MODAL */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/65 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-50 border-b border-slate-200 flex-shrink-0">
              <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
                  <Banknote className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">{t('pos.completeSaleTitle')}</h3>
                  <p className="text-xs text-slate-500 font-mono">{t('pos.payableTotal')}: ₹{grandTotal.toFixed(2)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                aria-label="Close checkout"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCheckoutSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              {checkoutError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                  <span>{checkoutError}</span>
                </div>
              )}

              {/* Payment Mode Selector Tabs */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-2">
                  {t('pos.selectPaymentMethod')}
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CASH')}
                    className={`py-2.5 px-2 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                      paymentMethod === 'CASH'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Banknote className="w-4 h-4" />
                    <span className="font-bold text-[11px]">{tPaymentMethod('CASH')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`py-2.5 px-2 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                      paymentMethod === 'UPI'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                    <span className="font-bold text-[11px]">{tPaymentMethod('UPI')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CARD')}
                    className={`py-2.5 px-2 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                      paymentMethod === 'CARD'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span className="font-bold text-[11px]">{tPaymentMethod('CARD')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('SPLIT');
                      setSplitCashAmount((grandTotal / 2).toFixed(2));
                      setSplitUpiAmount((grandTotal / 2).toFixed(2));
                    }}
                    className={`py-2.5 px-2 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                      paymentMethod === 'SPLIT'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Split className="w-4 h-4" />
                    <span className="font-bold text-[11px]">{tPaymentMethod('SPLIT')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('CREDIT');
                      setCreditUpfrontPaid('');
                    }}
                    className={`py-2.5 px-2 rounded-xl border flex flex-col items-center space-y-1 transition-all ${
                      paymentMethod === 'CREDIT'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                    <span className="font-bold text-[11px]">{t('pos.udhaar')}</span>
                  </button>
                </div>
              </div>

              {/* Mode-specific Fields */}
              {paymentMethod === 'CASH' && (
                <div className="space-y-3 bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                    <label className="text-xs text-slate-700 font-medium">
                      {t('pos.cashReceived')}:
                    </label>
                    <div className="relative w-full sm:w-36">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 pl-7 pr-2.5 py-2 sm:py-1.5 bg-white border border-slate-300 rounded-xl sm:rounded-lg text-sm text-slate-900 font-bold text-right focus:outline-none focus:border-indigo-600 font-mono"
                      />
                    </div>
                  </div>

                  {/* Quick Cash Buttons */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: 'Exact', val: grandTotal },
                      { label: '₹50', val: 50 },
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
                        className="min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 text-xs bg-white hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-200 transition-colors shadow-sm font-medium"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>

                  {/* Change to return */}
                  <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                    <span className="text-xs text-slate-600 font-semibold">
                      {t('pos.changeToReturn')}:
                    </span>
                    <span
                      className={`text-lg font-black font-mono ${
                        tenderedNum >= grandTotal ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    >
                      ₹{changeDue.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === 'UPI' && (
                <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center space-x-2 text-xs text-emerald-700 font-medium">
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>{t('pos.upiScanNote', { amount: grandTotal.toFixed(2) })}</span>
                  </div>
                  <div>
                    <label className="text-xs text-slate-600 block mb-1">
                      {t('pos.upiRefLabel')}:
                    </label>
                    <input
                      type="text"
                      value={upiRefNumber}
                      onChange={(e) => setUpiRefNumber(e.target.value)}
                      placeholder="e.g. 427819283741 or last 4 digits"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600 font-mono"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'CARD' && (
                <div className="space-y-3 bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-600 block mb-1">{t('pos.cardNetwork')}:</label>
                      <select
                        value={cardNetwork}
                        onChange={(e) => setCardNetwork(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
                      >
                        <option value="Visa">Visa</option>
                        <option value="Mastercard">Mastercard</option>
                        <option value="RuPay">RuPay</option>
                        <option value="Amex">Amex</option>
                        <option value="Other">Other / POS Machine</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs text-slate-600 block mb-1">{t('pos.cardLast4')}:</label>
                      <input
                        type="text"
                        maxLength={4}
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                        placeholder="e.g. 4921"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-slate-600 block mb-1">{t('pos.cardAuthRef')}:</label>
                    <input
                      type="text"
                      value={cardAuthRef}
                      onChange={(e) => setCardAuthRef(e.target.value)}
                      placeholder="e.g. TXN-982341"
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'SPLIT' && (
                <div className="space-y-3 bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-600 block mb-1">{t('pos.splitCash')}:</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={splitCashAmount}
                        onChange={(e) => setSplitCashAmount(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 font-bold focus:outline-none focus:border-indigo-600 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-600 block mb-1">{t('pos.splitUpi')}:</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={splitUpiAmount}
                        onChange={(e) => setSplitUpiAmount(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 font-bold focus:outline-none focus:border-indigo-600 font-mono"
                      />
                    </div>
                  </div>
                  <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200 font-mono">
                    <span className="text-slate-500">{t('pos.splitTotal')}: ₹{splitTotal.toFixed(2)}</span>
                    <span className={Math.abs(splitDifference) > 0.01 ? 'text-rose-600 font-bold' : 'text-emerald-600 font-bold'}>
                      {Math.abs(splitDifference) > 0.01 ? t('pos.splitDiff', { amount: splitDifference.toFixed(2) }) : t('pos.splitMatched')}
                    </span>
                  </div>
                </div>
              )}

              {paymentMethod === 'CREDIT' && (
                <div className="space-y-3 bg-amber-50/60 p-3.5 sm:p-4 rounded-xl border border-amber-200 text-xs">
                  {!selectedCustomer ? (
                    <div className="space-y-2.5">
                      <div className="text-rose-700 font-semibold">
                        {t('pos.creditWarning')}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsCheckoutOpen(false);
                            setIsMobileCartOpen(true);
                            setCustomerDropdownOpen(true);
                          }}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-800 font-bold"
                        >
                          {t('pos.linkExistingCustomer')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsCustomerModalOpen(true)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold"
                        >
                          {t('pos.addNewCustomer')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-semibold text-slate-700">Customer:</span>
                        <span className="font-bold text-slate-900 truncate">{selectedCustomer.name}</span>
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-slate-600">Current Balance:</span>
                        <span className="font-bold text-amber-700 font-mono">₹{Number(selectedCustomer.currentBalance).toFixed(2)}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-amber-200">
                        <div>
                          <label className="text-slate-600 block mb-1">{t('pos.upfrontPaid')}:</label>
                          <input
                            type="number"
                            min="0"
                            max={grandTotal - 1}
                            step="0.01"
                            value={creditUpfrontPaid}
                            onChange={(e) => setCreditUpfrontPaid(e.target.value)}
                            placeholder="0.00 (Full Udhaar)"
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 font-bold focus:outline-none focus:border-indigo-600 font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-slate-600 block mb-1">{t('pos.upfrontMethod')}:</label>
                          <select
                            value={creditUpfrontMethod}
                            onChange={(e) => setCreditUpfrontMethod(e.target.value as any)}
                            className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-indigo-600"
                          >
                            <option value="CASH">{tPaymentMethod('CASH')}</option>
                            <option value="UPI">{tPaymentMethod('UPI')}</option>
                          </select>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-amber-200 flex justify-between font-bold text-xs text-amber-800">
                        <span>{t('pos.addedToUdhaar')}:</span>
                        <span className="font-mono">₹{Math.max(0, grandTotal - (parseFloat(creditUpfrontPaid) || 0)).toFixed(2)}</span>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Optional Notes */}
              <div>
                <label className="text-xs text-slate-600 block mb-1">
                  {t('pos.billNotes')}:
                </label>
                <input
                  type="text"
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                  placeholder={t('pos.billNotesPlaceholder')}
                  className="w-full min-h-[42px] sm:min-h-0 px-3 py-2 sm:py-1.5 bg-white border border-slate-300 rounded-xl sm:rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600"
                />
              </div>
              </div>

              {/* Sticky Submit Buttons Footer */}
              <div className="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex space-x-2.5 flex-shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => setIsCheckoutOpen(false)}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 bg-white border border-slate-300 transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={checkoutSubmitting}
                  className="flex-1 min-h-[46px] py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-all flex items-center justify-center space-x-2 shadow-sm active:scale-95"
                >
                  {checkoutSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{t('pos.savingSale')}</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{t('pos.completeSaleBtn', { amount: grandTotal.toFixed(2) })}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* KEYBOARD SHORTCUTS MODAL (F1) */}
      {isShortcutsOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <HelpCircle className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">POS Keyboard Shortcuts</h3>
              </div>
              <button
                onClick={() => setIsShortcutsOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700">
              {[
                { key: 'F1', desc: 'Open / Close Shortcuts Help' },
                { key: 'F2 or /', desc: 'Focus Barcode Scanner / Product Search' },
                { key: 'Enter', desc: 'Scan or Add product directly to cart' },
                { key: 'F4', desc: 'Open Pay & Checkout Modal' },
                { key: 'F7', desc: 'Hold active bill to serve next customer' },
                { key: 'F8', desc: 'Open Held Bills queue to resume parked cart' },
                { key: 'Esc', desc: 'Close open dialogs or dismiss search' },
              ].map((s) => (
                <div key={s.key} className="flex justify-between items-center py-1.5 border-b border-slate-100">
                  <span className="font-medium text-slate-600">{s.desc}</span>
                  <kbd className="px-2 py-1 bg-slate-100 border border-slate-300 rounded font-mono font-bold text-slate-800 text-[11px]">
                    {s.key}
                  </kbd>
                </div>
              ))}
            </div>

            <button
              onClick={() => setIsShortcutsOpen(false)}
              className="w-full py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* CAMERA BARCODE SCANNER MODAL */}
      <CameraBarcodeModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onScan={(barcode) => handleBarcodeOrSearchSubmit(undefined, barcode)}
      />

      {/* DRAFT / HELD BILLS MODAL */}
      <HoldBillsModal
        isOpen={isHoldModalOpen}
        onClose={() => setIsHoldModalOpen(false)}
        heldBills={heldBills}
        onResume={handleResumeBill}
        onDelete={handleDeleteHeldBill}
        onClearAll={handleClearAllHeldBills}
      />

      {/* RECEIPT PREVIEW & PRINT MODAL */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        saleId={completedSaleId || undefined}
        receiptData={completedReceiptData}
        onNewSale={handleStartNewSale}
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
