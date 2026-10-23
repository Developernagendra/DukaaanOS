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
import { Products } from './pages/Products.js';
import { Inventory } from './pages/Inventory.js';
import { POS } from './pages/POS.js';
import { Sales } from './pages/Sales.js';
import { Customers } from './pages/Customers.js';
import { Khata } from './pages/Khata.js';
import { Purchases } from './pages/Purchases.js';
import { Suppliers } from './pages/Suppliers.js';
import { Expenses } from './pages/Expenses.js';
import { ModulePlaceholder } from './pages/ModulePlaceholder.js';

import {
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

              {/* POS & Sales Module (Phase 3) */}
              <Route path="pos" element={<POS />} />
              <Route path="sales" element={<Sales />} />

              <Route path="products" element={<Products />} />
              <Route path="inventory" element={<Inventory />} />

              {/* Customers & Khata Modules (Phase 4) */}
              <Route path="customers" element={<Customers />} />
              <Route path="khata" element={<Khata />} />

              {/* Suppliers, Purchases & Expenses (Phase 5) */}
              <Route path="purchases" element={<Purchases />} />
              <Route path="suppliers" element={<Suppliers />} />
              <Route path="expenses" element={<Expenses />} />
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
