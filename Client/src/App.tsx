import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.js';
import { LanguageProvider } from './context/LanguageContext.js';
import { Layout } from './components/Layout.js';
import { Login } from './pages/Login.js';
import { Register } from './pages/Register.js';
import { Onboarding } from './pages/Onboarding.js';
import { Dashboard } from './pages/Dashboard.js';
import { Settings } from './pages/Settings.js';
import { ModulePlaceholder } from './pages/ModulePlaceholder.js';
import {
  Receipt,
  Package,
  Layers,
  Users,
  BookOpen,
  ShoppingCart,
  Truck,
  Wallet,
  BarChart3,
} from 'lucide-react';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/onboarding" element={<Onboarding />} />

            {/* Authenticated Shop Routes */}
            <Route path="/" element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="settings" element={<Settings />} />

              {/* Module Placeholders mapped to upcoming phases */}
              <Route
                path="pos"
                element={
                  <ModulePlaceholder
                    title="POS Billing Counter"
                    hindiTitle="बिलिंग काउंटर"
                    phase="Phase 3"
                    description="High-speed barcode scanner billing, cart management, instant cash/UPI split payments, and thermal printer invoice generation."
                    icon={Receipt}
                  />
                }
              />
              <Route
                path="products"
                element={
                  <ModulePlaceholder
                    title="Products Catalog"
                    hindiTitle="सामान रजिस्टर"
                    phase="Phase 2"
                    description="Item catalog, barcodes, categories, purchase rates, selling rates, and batch expiry tracking."
                    icon={Package}
                  />
                }
              />
              <Route
                path="inventory"
                element={
                  <ModulePlaceholder
                    title="Inventory & Stock Movement"
                    hindiTitle="स्टॉक रजिस्टर"
                    phase="Phase 2"
                    description="Opening stock, low stock thresholds, stock-in/stock-out audit logs, and adjustments."
                    icon={Layers}
                  />
                }
              />
              <Route
                path="customers"
                element={
                  <ModulePlaceholder
                    title="Customers Directory"
                    hindiTitle="ग्राहक सूची"
                    phase="Phase 4"
                    description="Customer contact details, purchase frequency, credit limits, and purchase history."
                    icon={Users}
                  />
                }
              />
              <Route
                path="khata"
                element={
                  <ModulePlaceholder
                    title="Udhaar Khata Ledger"
                    hindiTitle="उधार खाता"
                    phase="Phase 4"
                    description="Double-entry customer credit ledger, partial debt settlements, payment receipts, and payment reminders."
                    icon={BookOpen}
                  />
                }
              />
              <Route
                path="purchases"
                element={
                  <ModulePlaceholder
                    title="Purchases & Stock In"
                    hindiTitle="खरीदारी"
                    phase="Phase 5"
                    description="Supplier purchase invoices, received quantities, cost tracking, and stock replenishment."
                    icon={ShoppingCart}
                  />
                }
              />
              <Route
                path="suppliers"
                element={
                  <ModulePlaceholder
                    title="Suppliers & Dealers"
                    hindiTitle="सप्लायर / डीलर"
                    phase="Phase 5"
                    description="Supplier profiles, outstanding balances, and purchase history."
                    icon={Truck}
                  />
                }
              />
              <Route
                path="expenses"
                element={
                  <ModulePlaceholder
                    title="Shop Expenses"
                    hindiTitle="दुकान के खर्चे"
                    phase="Phase 5"
                    description="Rent, electricity, tea/snacks, transport, and daily shop running overhead tracking."
                    icon={Wallet}
                  />
                }
              />
              <Route
                path="reports"
                element={
                  <ModulePlaceholder
                    title="Profit & Business Reports"
                    hindiTitle="मुनाफा व रिपोर्ट"
                    phase="Phase 6"
                    description="Net/gross profit analysis, stock valuation, GST summaries, and top-selling item analytics."
                    icon={BarChart3}
                  />
                }
              />
              <Route path="staff" element={<Settings />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
};
export default App;
