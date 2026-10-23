import React, { createContext, useContext, useState } from 'react';


export type Language = 'en' | 'hi';

interface Translations {
  [key: string]: {
    en: string;
    hi: string;
  };
}

export const translations: Translations = {
  // Brand & General
  appName: { en: 'DukaanOS', hi: 'दुकानOS' },
  tagline: { en: 'Har Dukaan Ka Apna Digital System', hi: 'हर दुकान का अपना डिजिटल सिस्टम' },
  loading: { en: 'Loading...', hi: 'लोड हो रहा है...' },
  save: { en: 'Save Changes', hi: 'बदलाव सुरक्षित करें' },
  cancel: { en: 'Cancel', hi: 'रद्द करें' },
  next: { en: 'Next', hi: 'आगे बढ़ें' },
  back: { en: 'Back', hi: 'पीछे जाएं' },
  logout: { en: 'Logout', hi: 'लॉगआउट' },

  // Navigation
  navDashboard: { en: 'Dashboard', hi: 'डैशबोर्ड' },
  navPOS: { en: 'POS Billing', hi: 'बिलिंग काउंटर (POS)' },
  navProducts: { en: 'Products', hi: 'सामान (Products)' },
  navInventory: { en: 'Inventory & Stock', hi: 'स्टॉक रजिस्टर' },
  navCustomers: { en: 'Customers', hi: 'ग्राहक (Customers)' },
  navKhata: { en: 'Udhaar Khata', hi: 'उधार खाता' },
  navPurchases: { en: 'Purchases', hi: 'खरीदारी (Stock In)' },
  navSuppliers: { en: 'Suppliers', hi: 'सप्लायर / डीलर' },
  navExpenses: { en: 'Expenses', hi: 'दुकान के खर्चे' },
  navReports: { en: 'Reports', hi: 'मुनाफा व रिपोर्ट' },
  navStaff: { en: 'Staff & Roles', hi: 'स्टाफ व कर्मचारी' },
  navSales: { en: 'Sales History', hi: 'बिक्री का इतिहास' },
  navSettings: { en: 'Shop Settings', hi: 'दुकान सेटिंग्स' },

  // Auth & Onboarding
  loginTitle: { en: 'Sign in to your Dukaan', hi: 'अपनी दुकान में लॉगिन करें' },
  loginSubtitle: { en: 'Enter your registered phone or email', hi: 'अपना रजिस्टर्ड मोबाइल नंबर या ईमेल दर्ज करें' },
  phoneOrEmail: { en: 'Phone number or Email', hi: 'मोबाइल नंबर या ईमेल' },
  password: { en: 'Password', hi: 'पासवर्ड' },
  signInButton: { en: 'Sign In to DukaanOS', hi: 'लॉगिन करें' },
  noAccount: { en: "Don't have an account?", hi: 'नया खाता बनाना चाहते हैं?' },
  registerHere: { en: 'Register your shop free', hi: 'अपनी दुकान फ्री में जोड़ें' },
  alreadyAccount: { en: 'Already have an account?', hi: 'पहले से खाता है?' },
  loginHere: { en: 'Sign in here', hi: 'यहाँ लॉगिन करें' },

  registerTitle: { en: 'Register Your Shop', hi: 'नई दुकान रजिस्टर करें' },
  registerSubtitle: { en: 'Start managing your retail operations in 2 minutes', hi: '2 मिनट में अपनी दुकान का डिजिटल हिसाब शुरू करें' },
  ownerName: { en: 'Shop Owner Name', hi: 'दुकानदार का नाम' },
  phoneNumber: { en: '10-digit Mobile Number', hi: '10 अंकों का मोबाइल नंबर' },
  emailAddress: { en: 'Email Address (Optional)', hi: 'ईमेल पता (वैकल्पिक)' },
  shopName: { en: 'Dukaan / Store Name', hi: 'दुकान का नाम' },
  preferredLanguage: { en: 'Preferred Language', hi: 'पसंदीदा भाषा' },
  registerButton: { en: 'Create Shop & Continue', hi: 'दुकान बनाएं और शुरू करें' },

  // Onboarding Wizard
  onboardingTitle: { en: 'Welcome to DukaanOS!', hi: 'दुकानOS में आपका स्वागत है!' },
  onboardingSubtitle: { en: "Let's complete your shop setup in 3 easy steps", hi: 'आइए 3 आसान चरणों में अपनी दुकान की सेटिंग्स पूरी करें' },
  step1: { en: 'Shop Details', hi: 'दुकान की जानकारी' },
  step2: { en: 'Preferences & GST', hi: 'भाषा व बिल सेटिंग्स' },
  step3: { en: 'Ready to Roll', hi: 'शुरू करने के लिए तैयार' },
  legalName: { en: 'Legal Business Name (Optional)', hi: 'व्यापारिक नाम (वैकल्पिक)' },
  shopAddress: { en: 'Shop Address / Market Location', hi: 'दुकान का पता / बाज़ार' },
  gstOptional: { en: 'GSTIN (Optional)', hi: 'GST नंबर (यदि हो तो)' },
  invoicePrefix: { en: 'Bill / Invoice Prefix', hi: 'बिल नंबर प्रीफिक्स (जैसे: INV-)' },
  finishSetup: { en: 'Go to Dashboard', hi: 'डैशबोर्ड पर जाएं' },

  // Products & Inventory Module
  productsTitle: { en: 'Products Catalog', hi: 'दुकान का सामान (Products)' },
  productsSubtitle: { en: 'Manage inventory items, rates, barcodes and categories', hi: 'सामान की लिस्ट, खरीद-बिक्री रेट, बारकोड और कैटेगरी संभालें' },
  addProduct: { en: 'Add Product', hi: '+ नया सामान जोड़ें' },
  manageCategories: { en: 'Categories', hi: 'कैटेगरी प्रबंधित करें' },
  searchPlaceholder: { en: 'Search by name, SKU or barcode...', hi: 'नाम, SKU या बारकोड से खोजें...' },
  allCategories: { en: 'All Categories', hi: 'सभी कैटेगरी' },
  allStatus: { en: 'All Status', hi: 'सभी स्टेटस' },
  inStock: { en: 'In Stock', hi: 'स्टॉक में है' },
  lowStock: { en: 'Low Stock', hi: 'कम स्टॉक (Low)' },
  outOfStock: { en: 'Out of Stock', hi: 'स्टॉक खत्म (Empty)' },
  archived: { en: 'Archived', hi: 'हटाया गया (Archived)' },

  productName: { en: 'Product Name', hi: 'सामान का नाम' },
  sku: { en: 'SKU Code', hi: 'SKU कोड' },
  barcode: { en: 'Barcode', hi: 'बारकोड' },
  category: { en: 'Category', hi: 'कैटेगरी' },
  unit: { en: 'Unit', hi: 'इकाई (Unit)' },
  purchasePrice: { en: 'Purchase Price (₹)', hi: 'खरीद रेट (₹)' },
  sellingPrice: { en: 'Selling Price (₹)', hi: 'बिक्री रेट (₹)' },
  currentStock: { en: 'Current Stock', hi: 'मौजूदा स्टॉक' },
  openingStock: { en: 'Opening Stock', hi: 'शुरुआती स्टॉक' },
  lowStockAlert: { en: 'Low Stock Alert Qty', hi: 'कम स्टॉक अलर्ट सीमा' },
  valuation: { en: 'Stock Valuation (₹)', hi: 'कुल स्टॉक मूल्य (₹)' },
  actions: { en: 'Actions', hi: 'कार्रवाई' },

  inventoryTitle: { en: 'Inventory & Stock Management', hi: 'स्टॉक रजिस्टर व इन्वेंटरी' },
  inventorySubtitle: { en: 'Track stock valuation, adjustments and ledger movement history', hi: 'स्टॉक का कुल मूल्य, माल की घट-बढ़ और पूरा हिसाब देखें' },
  adjustStock: { en: 'Adjust Stock', hi: 'स्टॉक एडजस्ट करें' },
  stockRegister: { en: 'Stock Register', hi: 'स्टॉक रजिस्टर' },
  movementHistory: { en: 'Movement History', hi: 'स्टॉक हलचल का इतिहास' },
  totalValuation: { en: 'Total Stock Valuation', hi: 'दुकान के माल का कुल मूल्य' },
  totalItems: { en: 'Total Active Items', hi: 'कुल सक्रिय सामान' },
  reason: { en: 'Reason for Adjustment', hi: 'स्टॉक बदलने का कारण' },
  adjustmentType: { en: 'Adjustment Type', hi: 'एडजस्टमेंट का प्रकार' },

  // Phase 3: POS Billing & Sales
  posTitle: { en: 'POS Billing Counter', hi: 'बिलिंग काउंटर (POS)' },
  posSubtitle: { en: 'Fast checkout, barcode scan & thermal invoice printing', hi: 'तेज़ बिलिंग, बारकोड स्कैनिंग और रसीद प्रिंटिंग' },
  cart: { en: 'Current Cart', hi: 'ग्राहक की टोकरी (Cart)' },
  emptyCart: { en: 'Cart is empty. Scan barcode or tap items to add.', hi: 'टोकरी खाली है। बारकोड स्कैन करें या सामान पर क्लिक करें।' },
  clearCart: { en: 'Clear Cart', hi: 'टोकरी खाली करें' },
  subtotal: { en: 'Subtotal', hi: 'कुल सामान मूल्य' },
  discount: { en: 'Discount', hi: 'छूट (Discount)' },
  tax: { en: 'Tax / GST', hi: 'टैक्स / GST' },
  grandTotal: { en: 'Grand Total', hi: 'कुल देय राशि' },
  checkoutButton: { en: 'Checkout & Pay', hi: 'बिल बनाएं व भुगतान लें' },
  paymentMethod: { en: 'Payment Method', hi: 'भुगतान का माध्यम' },
  cash: { en: 'Cash', hi: 'नकद (Cash)' },
  upi: { en: 'UPI (QR Code)', hi: 'UPI (QR कोड)' },
  split: { en: 'Split Payment', hi: 'अलग-अलग (Split)' },
  card: { en: 'Card', hi: 'कार्ड (Card)' },
  tenderedCash: { en: 'Cash Tendered', hi: 'ग्राहक से मिले रुपये' },
  changeDue: { en: 'Change to Return', hi: 'वापस देने वाले रुपये' },
  printReceipt: { en: 'Print Receipt', hi: 'पर्ची निकालें (Print)' },
  salesTitle: { en: 'Sales & Invoices History', hi: 'बिक्री व बिलों का इतिहास' },
  salesSubtitle: { en: 'Review completed bills, print duplicate receipts or cancel sales', hi: 'काटे गए बिल देखें, दोबारा रसीद निकालें या बिल रद्द करें' },
  invoiceNumber: { en: 'Invoice #', hi: 'बिल नंबर' },
  cashier: { en: 'Cashier / Staff', hi: 'बिल काटने वाला' },
  cancelSale: { en: 'Cancel Sale', hi: 'बिल रद्द करें' },

  // Phase 4: Customers & Udhaar Khata
  customersTitle: { en: 'Customers Directory', hi: 'ग्राहक सूची (Customers)' },
  customersSubtitle: { en: 'Manage customer profiles, credit limits and outstanding balances', hi: 'ग्राहकों के खाते, मोबाइल नंबर, उधारी सीमा और खरीदारी का इतिहास' },
  addCustomer: { en: 'Add Customer', hi: 'नया ग्राहक जोड़ें' },
  editCustomer: { en: 'Edit Customer', hi: 'ग्राहक जानकारी बदलें' },
  khataTitle: { en: 'Udhaar Khata Ledger', hi: 'उधार खाता (Digital Khata)' },
  khataSubtitle: { en: 'Track total market credit, collect payments and inspect append-only ledger audit trail', hi: 'बाज़ार की कुल उधारी, वसूली का हिसाब और ग्राहक का पक्का खाता' },
  recordPayment: { en: 'Record Payment', hi: 'जमा करें / वसूली लें' },
  currentBalance: { en: 'Outstanding Balance', hi: 'बकाया उधारी (₹)' },
  creditLimit: { en: 'Credit Limit', hi: 'उधारी सीमा (₹)' },
  openingBalance: { en: 'Opening Udhaar Balance', hi: 'पुरानी उधारी (Opening Balance)' },
  paymentHistory: { en: 'Payment History', hi: 'भुगतान का इतिहास' },
  ledgerHistory: { en: 'Ledger Transactions', hi: 'खाते का विवरण' },
  creditSale: { en: 'Credit Sale (Udhaar)', hi: 'उधार सामान दिया' },
  paymentReceived: { en: 'Payment Received', hi: 'रुपये जमा हुए' },
  balanceDue: { en: 'Balance Due', hi: 'बाकी रकम' },
  settled: { en: 'No Due / Settled', hi: 'कोई बकाया नहीं' },

  // Phase 5: Suppliers, Purchases & Expenses
  suppliersTitle: { en: 'Suppliers & Vendors', hi: 'सप्लायर / डीलर (Suppliers)' },
  suppliersSubtitle: { en: 'Manage wholesale vendors, purchase history and payable accounts', hi: 'थोक व्यापारी, डीलरों के खाते, उधारी और भुगतान का पूरा हिसाब' },
  addSupplier: { en: 'Add Supplier', hi: '+ नया सप्लायर जोड़ें' },
  editSupplier: { en: 'Edit Supplier', hi: 'सप्लायर जानकारी बदलें' },
  supplierName: { en: 'Supplier / Business Name', hi: 'सप्लायर / फर्म का नाम' },
  contactPerson: { en: 'Contact Person', hi: 'संपर्क व्यक्ति' },
  gstNumber: { en: 'GSTIN Number', hi: 'GSTIN नंबर' },
  payableBalance: { en: 'Payable Balance (देय)', hi: 'देय बकाया (Payable Balance)' },
  totalPurchases: { en: 'Total Purchases', hi: 'कुल खरीदारी' },
  totalPaymentsMade: { en: 'Total Payments Made', hi: 'कुल किया गया भुगतान' },
  recordSupplierPayment: { en: 'Pay Supplier', hi: 'सप्लायर को भुगतान दें' },
  supplierLedger: { en: 'Payable Ledger', hi: 'सप्लायर खाता विवरण' },
  bankTransfer: { en: 'Bank Transfer / NEFT', hi: 'बैंक ट्रांसफर / NEFT' },
  dealerInvoiceNumber: { en: 'Vendor Invoice #', hi: 'सप्लायर बिल नंबर' },

  purchasesTitle: { en: 'Purchases & Stock In', hi: 'खरीदारी रजिस्टर (Purchases)' },
  purchasesSubtitle: { en: 'Record stock purchases, update unit costs and track vendor payables', hi: 'नया माल स्टॉक में जोड़ें, खरीद रेट अपडेट करें और सप्लायर बिल संभालें' },
  newPurchase: { en: '+ New Purchase Bill', hi: '+ नई खरीदारी दर्ज करें' },
  purchaseDetails: { en: 'Purchase Bill Details', hi: 'खरीद बिल का विवरण' },
  purchaseDate: { en: 'Purchase Date', hi: 'खरीद की तारीख' },
  supplierInvoice: { en: 'Supplier Invoice #', hi: 'सप्लायर का बिल नंबर' },
  itemsList: { en: 'Purchased Products', hi: 'खरीदा गया सामान' },
  unitCost: { en: 'Unit Purchase Cost (₹)', hi: 'खरीद रेट प्रति इकाई (₹)' },
  purchaseTotal: { en: 'Bill Total', hi: 'बिल का कुल मूल्य' },
  paidAmount: { en: 'Paid Amount', hi: 'दिया गया भुगतान' },
  dueAmount: { en: 'Due / Credit Amount', hi: 'बाकी उधारी (Payable)' },
  statusCompleted: { en: 'Stock Received', hi: 'माल प्राप्त (Received)' },
  statusCancelled: { en: 'Cancelled / Returned', hi: 'रद्द / माल वापसी' },
  cancelPurchase: { en: 'Cancel Purchase', hi: 'खरीद बिल रद्द करें' },
  cancelReason: { en: 'Reason for Cancellation', hi: 'रद्द करने का कारण' },

  expensesTitle: { en: 'Shop Expenses Tracker', hi: 'दुकान के खर्चे (Expenses)' },
  expensesSubtitle: { en: 'Track daily running costs, utilities, rent, salaries and transport overheads', hi: 'दुकान का किराया, बिजली, कर्मचारियों का वेतन, माल भाड़ा व दैनिक खर्चे' },
  addExpense: { en: '+ Add Expense', hi: '+ नया खर्चा दर्ज करें' },
  editExpense: { en: 'Edit Expense', hi: 'खर्चा बदलें' },
  expenseTitle: { en: 'Expense Title / Description', hi: 'खर्चे का विवरण' },
  expenseCategory: { en: 'Category', hi: 'कैटेगरी' },
  expenseAmount: { en: 'Amount (₹)', hi: 'रकम (₹)' },
  expenseDate: { en: 'Expense Date', hi: 'खर्चे की तारीख' },
  payeeName: { en: 'Paid To / Payee', hi: 'किसे भुगतान दिया' },
  referenceNumber: { en: 'Reference / Bill #', hi: 'रसीद / संदर्भ नंबर' },
  expenseSummary: { en: 'Expense Summary', hi: 'खर्चों का सारांश' },
  todayExpenses: { en: "Today's Expenses", hi: 'आज का कुल खर्च' },
  thisMonthExpenses: { en: 'This Month Expenses', hi: 'इस महीने का कुल खर्च' },
  allTimeExpenses: { en: 'All-time Expenses', hi: 'कुल खर्च' },

  // Phase 6: Dashboard & Reports Translations
  reportsTitle: { en: 'Reports & Business Analytics', hi: 'रिपोर्ट्स व व्यापार विश्लेषण' },
  reportsSubtitle: { en: 'Track sales, profitability, stock valuation and financial reconciliations', hi: 'बिक्री, कुल मुनाफा, स्टॉक मूल्यांकन और खातों का सटीक विश्लेषण' },
  periodToday: { en: 'Today', hi: 'आज' },
  periodYesterday: { en: 'Yesterday', hi: 'कल (Yesterday)' },
  periodLast7Days: { en: 'Last 7 Days', hi: 'पिछले 7 दिन' },
  periodLast30Days: { en: 'Last 30 Days', hi: 'पिछले 30 दिन' },
  periodThisMonth: { en: 'This Month', hi: 'इस महीने' },
  periodLastMonth: { en: 'Last Month', hi: 'पिछले महीने' },
  periodCustom: { en: 'Custom Range', hi: 'कस्टम तारीख' },
  completedSalesLabel: { en: 'Completed Sales', hi: 'कुल बिक्री (Sales)' },
  completedBillsLabel: { en: 'Completed Bills', hi: 'कुल बिल' },
  amountReceivedLabel: { en: 'Amount Collected', hi: 'कुल प्राप्त रकम (Collections)' },
  totalExpensesLabel: { en: 'Business Expenses', hi: 'दुकान के खर्चे' },
  estimatedGrossProfitLabel: { en: 'Estimated Gross Profit', hi: 'अनुमानित सकल मुनाफा (Gross Profit)' },
  grossMarginLabel: { en: 'Gross Margin', hi: 'मुनाफा दर' },
  operatingResultLabel: { en: 'Operating Result (Net)', hi: 'शुद्ध बचत (Operating Result)' },
  customerCreditLabel: { en: 'Customer Udhaar Balance', hi: 'ग्राहकों पर उधार (Udhaar)' },
  supplierPayablesLabel: { en: 'Supplier Payables', hi: 'सप्लायर देनदारी (Payables)' },
  lowStockAlertLabel: { en: 'Stock Alerts', hi: 'स्टॉक अलर्ट्स' },
  salesTrendTitle: { en: 'Sales & Revenue Trend', hi: 'बिक्री व आमदनी का ट्रेंड' },
  paymentBreakdownTitle: { en: 'Payment Methods Breakdown', hi: 'भुगतान के तरीकों का ब्यौरा' },
  recentSalesTitle: { en: 'Recent Completed Bills', hi: 'हाल के बिल' },
  recentPurchasesTitle: { en: 'Recent Purchases', hi: 'हाल की खरीदारी' },
  recentExpensesTitle: { en: 'Recent Expenses', hi: 'हाल के खर्चे' },
  topDebtorsTitle: { en: 'Top Customer Credit Due', hi: 'सबसे अधिक उधार वाले ग्राहक' },
  topCreditorsTitle: { en: 'Top Supplier Payables', hi: 'सप्लायरों की देनदारी' },
  exportCsvLabel: { en: 'Export CSV', hi: 'CSV डाउनलोड' },
  costPolicyNotice: { en: 'Profit is calculated using item cost snapshots captured at time of sale.', hi: 'मुनाफे की गणना बिक्री के समय दर्ज खरीद लागत के आधार पर की गई है।' },
  stockValuationCostLabel: { en: 'Valuation at Purchase Cost', hi: 'खरीद मूल्य पर स्टॉक' },
  stockValuationRetailLabel: { en: 'Valuation at Retail Price', hi: 'बिक्री मूल्य पर स्टॉक' },
  potentialProfitLabel: { en: 'Potential Gross Margin', hi: 'स्टॉक पर संभावित मुनाफा' },
  deadStockLabel: { en: 'Dead Stock (>30d inactive)', hi: 'निष्क्रिय स्टॉक (>30 दिन)' },
  tabSales: { en: 'Sales & Revenue', hi: 'बिक्री व आमदनी' },
  tabProfit: { en: 'Profit & Loss (P&L)', hi: 'मुनाफा व नुकसान (P&L)' },
  tabInventory: { en: 'Inventory Valuation', hi: 'स्टॉक व मूल्यांकन' },
  tabCustomers: { en: 'Udhaar & Collections', hi: 'उधार व वसूली' },
  tabSuppliers: { en: 'Suppliers & Payables', hi: 'सप्लायर व खरीदारी' },
  tabExpenses: { en: 'Expenses Breakdown', hi: 'खर्चों का विश्लेषण' },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('dukaanos_lang') as Language) || 'hi';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('dukaanos_lang', lang);
  };

  const t = (key: string): string => {
    if (translations[key]) {
      return translations[key][language] || translations[key].en;
    }
    return key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
