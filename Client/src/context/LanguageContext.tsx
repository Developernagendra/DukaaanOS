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
