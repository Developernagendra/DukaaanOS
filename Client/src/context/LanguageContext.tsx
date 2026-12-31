import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import enTranslations from '../locales/en/translation.json';
import enCommon from '../locales/en/common.json';
import enMarketplace from '../locales/en/marketplace.json';
import enCustomer from '../locales/en/customer.json';
import enShopkeeper from '../locales/en/shopkeeper.json';
import enPos from '../locales/en/pos.json';
import enAdmin from '../locales/en/admin.json';
import enValidation from '../locales/en/validation.json';
import { SUPPORT_CONFIG } from '../config/support.js';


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
  loginTitle: { en: 'Welcome back!', hi: 'वापस स्वागत है!' },
  loginSubtitle: { en: 'Apne DukaanOS account mein login karein.', hi: 'अपने DukaanOS खाते में लॉगिन करें।' },
  brandingHeadline: { en: 'Apni Dukaan, Ab Smart Dukaan.', hi: 'अपनी दुकान, अब स्मार्ट दुकान।' },
  brandingSubtext: { en: 'Billing, stock, udhaar aur business reports — sab kuch ek hi jagah.', hi: 'बिलिंग, स्टॉक, उधार और बिज़नेस रिपोर्ट्स — सब कुछ एक ही जगह।' },
  featureBillingTitle: { en: 'Smart Billing', hi: 'स्मार्ट बिलिंग' },
  featureBillingDesc: { en: 'Fast thermal bills & instant WhatsApp receipts', hi: 'तेज़ थर्मल प्रिंट और WhatsApp इनवॉइस' },
  featureStockTitle: { en: 'Stock Management', hi: 'स्टॉक मैनेजमेंट' },
  featureStockDesc: { en: 'Real-time inventory and automated low-stock alerts', hi: 'रियल-टाइम इन्वेंटरी व कम स्टॉक अलर्ट' },
  featureUdhaarTitle: { en: 'Udhaar Khata', hi: 'उधार खाता' },
  featureUdhaarDesc: { en: 'Clear customer ledger with zero confusion', hi: 'सटीक बहीखाता और बिना उलझन हिसाब' },
  phoneOrEmail: { en: 'Email or Mobile Number', hi: 'मोबाइल नंबर या ईमेल' },
  phoneOrEmailPlaceholder: { en: '10-digit mobile or email@domain.com', hi: '10 अंकों का मोबाइल या ईमेल पता' },
  password: { en: 'Password', hi: 'पासवर्ड' },
  passwordPlaceholder: { en: 'Enter your password', hi: 'अपना पासवर्ड दर्ज करें' },
  rememberMe: { en: 'Remember my number / email', hi: 'मेरा नंबर / ईमेल याद रखें' },
  forgotPassword: { en: 'Forgot password?', hi: 'पासवर्ड भूल गए?' },
  signInButton: { en: 'Login Karein', hi: 'लॉगिन करें' },
  signInLoading: { en: 'Signing in...', hi: 'लॉगिन हो रहा है...' },
  noAccount: { en: "Don't have an account?", hi: 'नया खाता बनाना चाहते हैं?' },
  registerHere: { en: 'Register your shop free', hi: 'अपनी दुकान फ्री में रजिस्टर करें' },
  tabLogin: { en: 'Login Karein', hi: 'लॉगिन करें' },
  tabRegister: { en: 'Naya Account Banayein', hi: 'नया खाता बनाएं' },
  confirmPassword: { en: 'Confirm Password', hi: 'पासवर्ड की पुष्टि करें' },
  confirmPasswordPlaceholder: { en: 'Re-enter your password', hi: 'पासवर्ड दोबारा दर्ज करें' },
  passwordMismatch: { en: 'Passwords do not match', hi: 'पासवर्ड मेल नहीं खा रहे हैं' },
  termsAgreement: { en: 'I agree to DukaanOS Merchant Terms & Privacy Policy', hi: 'मैं DukaanOS मर्चेंट नियम व गोपनीयता नीति स्वीकार करता हूँ' },
  termsRequiredError: { en: 'Please accept Merchant Terms to continue', hi: 'कृपया आगे बढ़ने के लिए नियम स्वीकार करें' },
  createAccountBtn: { en: 'Create My Free Account', hi: 'Create My Free Account (निःशुल्क खाता बनाएं)' },
  createAccountLoading: { en: 'Creating your free account...', hi: 'आपका खाता बनाया जा रहा है...' },
  alreadyAccount: { en: 'Already have an account?', hi: 'क्या आपका पहले से खाता है?' },
  loginHere: { en: 'Login', hi: 'लॉगिन करें' },
  forgotPasswordModalTitle: { en: 'Reset DukaanOS Password', hi: 'पासवर्ड रीसेट सहायता' },
  forgotPasswordStaffInfo: { en: 'Staff Account? Your shop owner or manager can reset your password immediately in Settings > Staff & Roles.', hi: 'स्टाफ अकाउंट? दुकान मालिक या मैनेजर Settings > Staff & Roles से आपका पासवर्ड तुरंत बदल सकते हैं।' },
  forgotPasswordOwnerInfo: { en: 'Shop Owner? Contact the dedicated DukaanOS Merchant Helpline for instant verification and access recovery.', hi: 'दुकान मालिक? त्वरित वेरिफिकेशन और पासवर्ड रीसेट के लिए DukaanOS मर्चेंट हेल्पलाइन से संपर्क करें।' },
  closeBtn: { en: 'Close', hi: 'बंद करें' },
  supportEmail: { en: SUPPORT_CONFIG.email, hi: SUPPORT_CONFIG.email },
  supportPhone: { en: SUPPORT_CONFIG.whatsappDisplayNumber, hi: SUPPORT_CONFIG.whatsappDisplayNumber },

  registerTitle: { en: 'Apni Dukaan Ko Digital Banayein!', hi: 'Apni Dukaan Ko Digital Banayein!' },
  registerSubtitle: { en: 'Start managing your shop smarter. Join DukaanOS for free.', hi: 'अपनी दुकान का हिसाब-किताब आसान बनाएं। DukaanOS से फ्री जुड़ें।' },
  ownerName: { en: 'Full Name', hi: 'पूरा नाम (Full Name)' },
  phoneNumber: { en: 'Mobile Number', hi: 'मोबाइल नंबर (Mobile Number)' },
  emailAddress: { en: 'Email Address (optional)', hi: 'ईमेल पता (वैकल्पिक / Optional)' },
  shopName: { en: 'Shop Name', hi: 'दुकान का नाम (Shop Name)' },
  shopCategory: { en: 'Shop Category', hi: 'दुकान की श्रेणी (Shop Category)' },
  preferredLanguage: { en: 'Preferred Language', hi: 'पसंदीदा भाषा' },
  registerButton: { en: 'Create My Free Account', hi: 'Create My Free Account' },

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

  // Phase 7: Staff, RBAC, Settings
  staffTitle: { en: 'Staff & Team Management', hi: 'स्टाफ व टीम प्रबंधन' },
  staffSubtitle: { en: 'Manage team members, assign roles and control access permissions', hi: 'टीम के सदस्यों, भूमिकाओं और अनुमतियों का प्रबंधन करें' },
  addStaff: { en: 'Add Staff Member', hi: '+ नया स्टाफ जोड़ें' },
  staffName: { en: 'Staff Name', hi: 'स्टाफ का नाम' },
  staffPhone: { en: 'Mobile Number', hi: 'मोबाइल नंबर' },
  staffRole: { en: 'Role', hi: 'भूमिका (Role)' },
  staffPassword: { en: 'Temporary Password', hi: 'अस्थायी पासवर्ड' },
  staffEmail: { en: 'Email (Optional)', hi: 'ईमेल (वैकल्पिक)' },
  staffStatus: { en: 'Status', hi: 'स्थिति' },
  staffActive: { en: 'Active', hi: 'सक्रिय' },
  staffSuspended: { en: 'Suspended', hi: 'निलंबित' },
  staffJoinedDate: { en: 'Joined', hi: 'शामिल हुए' },
  changeRole: { en: 'Change Role', hi: 'भूमिका बदलें' },
  suspendStaff: { en: 'Suspend', hi: 'निलंबित करें' },
  activateStaff: { en: 'Activate', hi: 'सक्रिय करें' },
  removeStaff: { en: 'Remove from Shop', hi: 'दुकान से हटाएं' },
  confirmRemove: { en: 'Are you sure you want to remove this staff member?', hi: 'क्या आप वाकई इस स्टाफ को हटाना चाहते हैं?' },
  confirmSuspend: { en: 'Are you sure you want to suspend this staff member?', hi: 'क्या आप वाकई इस स्टाफ को निलंबित करना चाहते हैं?' },
  roleOwner: { en: 'Owner (Full Access)', hi: 'मालिक (पूर्ण अधिकार)' },
  roleManager: { en: 'Manager', hi: 'मैनेजर' },
  roleCashier: { en: 'Cashier (POS Only)', hi: 'कैशियर (केवल POS)' },
  roleStaff: { en: 'Staff (Operations)', hi: 'स्टाफ (सामान्य कार्य)' },
  roleInventoryStaff: { en: 'Inventory Staff', hi: 'स्टॉक कर्मचारी' },
  roleReportsViewer: { en: 'Reports Viewer', hi: 'रिपोर्ट दर्शक' },
  totalStaff: { en: 'Total Staff Members', hi: 'कुल स्टाफ सदस्य' },
  staffLimit: { en: 'Staff Limit', hi: 'स्टाफ सीमा' },
  permissions: { en: 'Permissions', hi: 'अनुमतियां' },
  noStaffYet: { en: 'No staff members added yet. Add your first team member to get started.', hi: 'अभी तक कोई स्टाफ नहीं जोड़ा गया। शुरू करने के लिए अपना पहला टीम सदस्य जोड़ें।' },
  ownerOnlyAction: { en: 'Only shop owners can perform this action', hi: 'केवल दुकान मालिक ही यह कार्य कर सकते हैं' },
  lastOwnerWarning: { en: 'Cannot remove or suspend the last shop owner', hi: 'आखिरी दुकान मालिक को हटाना या निलंबित करना संभव नहीं' },
  shopProfile: { en: 'Shop Profile', hi: 'दुकान की जानकारी' },
  billingSettings: { en: 'Invoice & Billing Settings', hi: 'बिल व इनवॉइस सेटिंग्स' },
  accessDenied: { en: 'Access Denied', hi: 'पहुँच अस्वीकृत' },
  noPermission: { en: 'You do not have permission to access this section', hi: 'आपको इस अनुभाग तक पहुँचने की अनुमति नहीं है' },
};

function mergeNamespaces(
  legacy: Record<string, unknown>,
  namespaces: Record<string, Record<string, unknown>>
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...legacy };
  for (const [ns, data] of Object.entries(namespaces)) {
    const existing = merged[ns];
    if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
      merged[ns] = { ...(existing as Record<string, unknown>), ...data };
    } else {
      merged[ns] = data;
    }
  }
  return merged;
}

const enCatalog: Record<string, unknown> = mergeNamespaces(enTranslations as Record<string, unknown>, {
  common: enCommon as Record<string, unknown>,
  marketplace: enMarketplace as Record<string, unknown>,
  customer: enCustomer as Record<string, unknown>,
  shopkeeper: enShopkeeper as Record<string, unknown>,
  pos: enPos as Record<string, unknown>,
  admin: enAdmin as Record<string, unknown>,
  validation: enValidation as Record<string, unknown>,
});

let cachedHiCatalog: Record<string, unknown> | null = null;
let hiLoadPromise: Promise<Record<string, unknown>> | null = null;

function loadHindiCatalog(): Promise<Record<string, unknown>> {
  if (cachedHiCatalog) return Promise.resolve(cachedHiCatalog);
  if (hiLoadPromise) return hiLoadPromise;

  hiLoadPromise = Promise.all([
    import('../locales/hi/translation.json'),
    import('../locales/hi/common.json'),
    import('../locales/hi/marketplace.json'),
    import('../locales/hi/customer.json'),
    import('../locales/hi/shopkeeper.json'),
    import('../locales/hi/pos.json'),
    import('../locales/hi/admin.json'),
    import('../locales/hi/validation.json'),
  ])
    .then(([hiTr, hiCo, hiMa, hiCu, hiSh, hiPo, hiAd, hiVa]) => {
      cachedHiCatalog = mergeNamespaces((hiTr.default || hiTr) as Record<string, unknown>, {
        common: (hiCo.default || hiCo) as Record<string, unknown>,
        marketplace: (hiMa.default || hiMa) as Record<string, unknown>,
        customer: (hiCu.default || hiCu) as Record<string, unknown>,
        shopkeeper: (hiSh.default || hiSh) as Record<string, unknown>,
        pos: (hiPo.default || hiPo) as Record<string, unknown>,
        admin: (hiAd.default || hiAd) as Record<string, unknown>,
        validation: (hiVa.default || hiVa) as Record<string, unknown>,
      });
      return cachedHiCatalog;
    })
    .finally(() => {
      hiLoadPromise = null;
    });

  return hiLoadPromise;
}

function ensureDevanagariFontLoaded(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('dukaanos-devanagari-font')) return;
  const link = document.createElement('link');
  link.id = 'dukaanos-devanagari-font';
  link.rel = 'stylesheet';
  link.href =
    'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap';
  document.head.appendChild(link);
}

const warnedMissingKeys = new Set<string>();

function warnMissingKey(lang: Language, key: string): void {
  if (!import.meta.env?.DEV) return;
  const tag = `${lang}:${key}`;
  if (warnedMissingKeys.has(tag)) return;
  warnedMissingKeys.add(tag);
  // eslint-disable-next-line no-console
  console.warn(`[i18n] Missing "${lang}" translation key: "${key}"`);
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
  );
}

function getNestedValue(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

interface LanguageContextType {
  language: Language;
  locale: 'hi-IN' | 'en-IN';
  setLanguage: (lang: Language) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  tStatus: (code?: string | null) => string;
  tPaymentMethod: (method?: string | null) => string;
  formatCurrency: (amount: number, maximumFractionDigits?: number) => string;
  formatNumber: (value: number) => string;
  formatDate: (value: string | number | Date, options?: Intl.DateTimeFormatOptions) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('dukaanos_lang');
      if (saved === 'en' || saved === 'hi') return saved;
    } catch {
      // ignore storage errors
    }
    return 'hi';
  });
  const [hiCatalog, setHiCatalog] = useState<Record<string, unknown> | null>(cachedHiCatalog);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
      document.documentElement.dataset.lang = language;
    }
    if (language === 'hi') {
      ensureDevanagariFontLoaded();
      if (!hiCatalog) {
        loadHindiCatalog()
          .then((loaded) => setHiCatalog(loaded))
          .catch(() => {});
      }
    }
  }, [language, hiCatalog]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('dukaanos_lang', lang);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dataset.lang = lang;
    }
    if (lang === 'hi') {
      ensureDevanagariFontLoaded();
      if (!cachedHiCatalog) {
        loadHindiCatalog()
          .then((loaded) => setHiCatalog(loaded))
          .catch(() => {});
      }
    }
  }, []);

  const locale: 'hi-IN' | 'en-IN' = language === 'hi' ? 'hi-IN' : 'en-IN';
  const activeCatalog = language === 'hi' && hiCatalog ? hiCatalog : enCatalog;

  const t = useCallback((key: string, vars?: Record<string, string | number>): string => {
    const activeNested = getNestedValue(activeCatalog, key);
    if (activeNested !== undefined) return interpolate(activeNested, vars);

    if (translations[key]?.[language]) {
      return interpolate(translations[key][language], vars);
    }

    warnMissingKey(language, key);

    const fallbackNested = getNestedValue(enCatalog, key);
    if (fallbackNested !== undefined) return interpolate(fallbackNested, vars);

    if (translations[key]?.en) {
      return interpolate(translations[key].en, vars);
    }
    return key;
  }, [activeCatalog, language]);

  const tStatus = useCallback((code?: string | null): string => {
    if (!code) return '';
    const normalized = String(code).trim().toUpperCase().replace(/\s+/g, '_');
    const resolved = getNestedValue(activeCatalog, `common.statuses.${normalized}`);
    if (resolved !== undefined) return resolved;
    return String(code).replace(/_/g, ' ');
  }, [activeCatalog]);

  const tPaymentMethod = useCallback((method?: string | null): string => {
    if (!method) return '';
    const normalized = String(method).trim().toUpperCase().replace(/\s+/g, '_');
    const resolved = getNestedValue(activeCatalog, `common.paymentMethods.${normalized}`);
    if (resolved !== undefined) return resolved;
    return String(method).replace(/_/g, ' ');
  }, [activeCatalog]);

  const formatters = useMemo(() => {
    const formatCurrency = (amount: number, maximumFractionDigits = 2): string => {
      const safe = Number.isFinite(amount) ? amount : 0;
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits,
      }).format(safe);
    };

    const formatNumber = (value: number): string => {
      const safe = Number.isFinite(value) ? value : 0;
      return new Intl.NumberFormat(locale).format(safe);
    };

    const formatDate = (
      value: string | number | Date,
      options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }
    ): string => {
      const d = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(d.getTime())) return '';
      return new Intl.DateTimeFormat(locale, options).format(d);
    };

    return { formatCurrency, formatNumber, formatDate };
  }, [locale]);

  const contextValue = useMemo(
    () => ({
      language,
      locale,
      setLanguage,
      t,
      tStatus,
      tPaymentMethod,
      formatCurrency: formatters.formatCurrency,
      formatNumber: formatters.formatNumber,
      formatDate: formatters.formatDate,
    }),
    [language, locale, setLanguage, t, tStatus, tPaymentMethod, formatters]
  );

  return (
    <LanguageContext.Provider value={contextValue}>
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
