import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext.js';
import { FounderAuthProvider } from './context/FounderAuthContext.js';
import { LanguageProvider } from './context/LanguageContext.js';
import { ThemeProvider } from './context/ThemeContext.js';
import { ToastProvider } from './context/ToastContext.js';
import { CartProvider } from './context/CartContext.js';
import { NotificationProvider } from './context/NotificationContext.js';
import { Layout } from './components/Layout.js';
import { CustomerProtectedRoute } from './components/marketplace/CustomerProtectedRoute.js';
import { MarketplaceLayout } from './components/marketplace/MarketplaceLayout.js';
import { FounderProtectedRoute } from './components/founder/FounderProtectedRoute.js';
import { FounderLayout } from './components/founder/FounderLayout.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';

const lazyNamed = <T extends Record<string, React.ComponentType<any>>>(
  loader: () => Promise<T>,
  exportName: keyof T
) => lazy(() => loader().then((m) => ({ default: m[exportName] })));

// Public Landing, Auth & Status Pages
const LandingPage = lazyNamed(() => import('./pages/LandingPage.js'), 'LandingPage');
const Login = lazyNamed(() => import('./pages/Login.js'), 'Login');
const Register = lazyNamed(() => import('./pages/Register.js'), 'Register');
const Onboarding = lazyNamed(() => import('./pages/Onboarding.js'), 'Onboarding');
const NotFound = lazyNamed(() => import('./pages/NotFound.js'), 'NotFound');
const Unauthorized = lazyNamed(() => import('./pages/Unauthorized.js'), 'Unauthorized');

// Shopkeeper Console Pages
const Dashboard = lazyNamed(() => import('./pages/Dashboard.js'), 'Dashboard');
const Settings = lazyNamed(() => import('./pages/Settings.js'), 'Settings');
const POS = lazyNamed(() => import('./pages/POS.js'), 'POS');
const PosReceipt = lazyNamed(() => import('./pages/PosReceipt.js'), 'PosReceipt');
const ShopOrders = lazyNamed(() => import('./pages/ShopOrders.js'), 'ShopOrders');
const Sales = lazyNamed(() => import('./pages/Sales.js'), 'Sales');
const Products = lazyNamed(() => import('./pages/Products.js'), 'Products');
const ProductDetail = lazyNamed(() => import('./pages/ProductDetail.js'), 'ProductDetail');
const Inventory = lazyNamed(() => import('./pages/Inventory.js'), 'Inventory');
const Customers = lazyNamed(() => import('./pages/Customers.js'), 'Customers');
const Khata = lazyNamed(() => import('./pages/Khata.js'), 'Khata');
const Purchases = lazyNamed(() => import('./pages/Purchases.js'), 'Purchases');
const Suppliers = lazyNamed(() => import('./pages/Suppliers.js'), 'Suppliers');
const Expenses = lazyNamed(() => import('./pages/Expenses.js'), 'Expenses');
const Payments = lazyNamed(() => import('./pages/Payments.js'), 'Payments');
const Offers = lazyNamed(() => import('./pages/Offers.js'), 'Offers');
const Subscription = lazyNamed(() => import('./pages/Subscription.js'), 'Subscription');
const Reports = lazyNamed(() => import('./pages/Reports.js'), 'Reports');
const AiAssistant = lazyNamed(() => import('./pages/AiAssistant.js'), 'AiAssistant');
const Staff = lazyNamed(() => import('./pages/Staff.js'), 'Staff');

// Marketplace Storefront Pages
const MarketplaceHome = lazyNamed(() => import('./pages/marketplace/MarketplaceHome.js'), 'MarketplaceHome');
const MarketplaceShops = lazyNamed(() => import('./pages/marketplace/MarketplaceShops.js'), 'MarketplaceShops');
const MarketplaceShopDetail = lazyNamed(() => import('./pages/marketplace/MarketplaceShopDetail.js'), 'MarketplaceShopDetail');
const MarketplaceProducts = lazyNamed(() => import('./pages/marketplace/MarketplaceProducts.js'), 'MarketplaceProducts');
const MarketplaceProductDetail = lazyNamed(() => import('./pages/marketplace/MarketplaceProductDetail.js'), 'MarketplaceProductDetail');
const MarketplaceCart = lazyNamed(() => import('./pages/marketplace/MarketplaceCart.js'), 'MarketplaceCart');
const MarketplaceCheckout = lazyNamed(() => import('./pages/marketplace/MarketplaceCheckout.js'), 'MarketplaceCheckout');
const MarketplaceOrders = lazyNamed(() => import('./pages/marketplace/MarketplaceOrders.js'), 'MarketplaceOrders');
const MarketplaceOrderDetail = lazyNamed(() => import('./pages/marketplace/MarketplaceOrderDetail.js'), 'MarketplaceOrderDetail');
const MarketplaceAccount = lazyNamed(() => import('./pages/marketplace/MarketplaceAccount.js'), 'MarketplaceAccount');
const ContactSupport = lazyNamed(() => import('./pages/marketplace/ContactSupport.js'), 'ContactSupport');

// Founder Super Admin Pages
const FounderLogin = lazyNamed(() => import('./pages/founder/FounderLogin.js'), 'FounderLogin');
const FounderDashboard = lazyNamed(() => import('./pages/founder/FounderDashboard.js'), 'FounderDashboard');
const FounderShops = lazyNamed(() => import('./pages/founder/FounderShops.js'), 'FounderShops');
const FounderFeaturedShops = lazyNamed(() => import('./pages/founder/FounderFeaturedShops.js'), 'FounderFeaturedShops');
const FounderSubscriptions = lazyNamed(() => import('./pages/founder/FounderSubscriptions.js'), 'FounderSubscriptions');
const FounderRevenue = lazyNamed(() => import('./pages/founder/FounderRevenue.js'), 'FounderRevenue');
const FounderAnalytics = lazyNamed(() => import('./pages/founder/FounderAnalytics.js'), 'FounderAnalytics');
const FounderSupport = lazyNamed(() => import('./pages/founder/FounderSupport.js'), 'FounderSupport');
const FounderSecurity = lazyNamed(() => import('./pages/founder/FounderSecurity.js'), 'FounderSecurity');
const FounderSettings = lazyNamed(() => import('./pages/founder/FounderSettings.js'), 'FounderSettings');
const FounderOwners = lazyNamed(() => import('./pages/founder/FounderOwners.js'), 'FounderOwners');
const FounderActivity = lazyNamed(() => import('./pages/founder/FounderActivity.js'), 'FounderActivity');
const FounderModeration = lazyNamed(() => import('./pages/founder/FounderModeration.js'), 'FounderModeration');
const FounderOrders = lazyNamed(() => import('./pages/founder/FounderOrders.js'), 'FounderOrders');
const Notifications = lazyNamed(() => import('./pages/Notifications.js'), 'Notifications');

const RouteFallback: React.FC = () => (
  <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
    <div className="w-10 h-10 border-4 border-indigo-600/20 border-t-indigo-600 rounded-full animate-spin" />
  </div>
);

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <LanguageProvider>
            <AuthProvider>
              <CartProvider>
                <FounderAuthProvider>
                  <NotificationProvider>
                    <ErrorBoundary fallbackTitle="An application error occurred">
                    <Suspense fallback={<RouteFallback />}>
                      <Routes>
                      {/* Public SaaS Homepage */}
                      <Route path="/" element={<LandingPage />} />
                      <Route path="/features" element={<Navigate to="/#features" replace />} />
                      <Route path="/how-it-works" element={<Navigate to="/#how-it-works" replace />} />
                      <Route path="/pricing" element={<Navigate to="/#pricing" replace />} />
                      <Route path="/faq" element={<Navigate to="/#faq" replace />} />
                      <Route path="/contact" element={<Navigate to="/marketplace/support" replace />} />

                      {/* Public Auth & Status Pages */}
                      <Route path="/login" element={<Login />} />
                      <Route path="/customer/login" element={<Navigate to="/login?role=customer" replace />} />
                      <Route path="/register" element={<Register />} />
                      <Route path="/signup" element={<Navigate to="/register" replace />} />
                      <Route path="/get-started" element={<Navigate to="/register" replace />} />
                      <Route path="/auth" element={<Navigate to="/register" replace />} />
                      <Route path="/auth/register" element={<Navigate to="/register" replace />} />
                      <Route path="/auth/login" element={<Navigate to="/login" replace />} />
                      <Route path="/onboarding" element={<Onboarding />} />
                      <Route path="/unauthorized" element={<Unauthorized />} />

                      {/* Public Alias for Direct Shop Storefront URLs */}
                      <Route path="/shop/:shopId" element={<MarketplaceLayout />}>
                        <Route index element={<MarketplaceShopDetail />} />
                      </Route>

                      {/* Public & Customer Local Marketplace */}
                      <Route path="/marketplace" element={<MarketplaceLayout />}>
                        <Route index element={<MarketplaceHome />} />
                        <Route path="shops" element={<MarketplaceShops />} />
                        <Route path="shops/:shopId" element={<MarketplaceShopDetail />} />
                        <Route path="products" element={<MarketplaceProducts />} />
                        <Route path="products/:productId" element={<MarketplaceProductDetail />} />
                        <Route path="cart" element={<MarketplaceCart />} />
                        <Route path="support" element={<ContactSupport />} />

                        {/* Protected Customer Routes */}
                        <Route element={<CustomerProtectedRoute />}>
                          <Route path="checkout" element={<MarketplaceCheckout />} />
                          <Route path="orders" element={<MarketplaceOrders />} />
                          <Route path="orders/:orderId" element={<MarketplaceOrderDetail />} />
                          <Route path="account" element={<MarketplaceAccount />} />
                          <Route path="notifications" element={<Notifications />} />
                        </Route>
                      </Route>

                      {/* Private Non-Promoted Admin Authentication */}
                      <Route path="/secure-admin-panel" element={<FounderLogin />} />

                      {/* Protected Admin Dashboard Entry */}
                      <Route path="/admin" element={<FounderProtectedRoute />}>
                        <Route element={<FounderLayout />}>
                          <Route index element={<Navigate to="/admin/dashboard" replace />} />
                          <Route path="dashboard" element={<FounderDashboard />} />
                        </Route>
                      </Route>

                      {/* Founder Super Admin Protected Portal */}
                      <Route path="/founder" element={<FounderProtectedRoute />}>
                        <Route element={<FounderLayout />}>
                          <Route index element={<Navigate to="/admin/dashboard" replace />} />
                          <Route path="dashboard" element={<FounderDashboard />} />
                          <Route path="owners" element={<FounderOwners />} />
                          <Route path="shops" element={<FounderShops />} />
                          <Route path="featured-shops" element={<FounderFeaturedShops />} />
                          <Route path="moderation" element={<FounderModeration />} />
                          <Route path="orders" element={<FounderOrders />} />
                          <Route path="activity" element={<FounderActivity />} />
                          <Route path="subscriptions" element={<FounderSubscriptions />} />
                          <Route path="revenue" element={<FounderRevenue />} />
                          <Route path="analytics" element={<FounderAnalytics />} />
                          <Route path="support" element={<FounderSupport />} />
                          <Route path="security" element={<FounderSecurity />} />
                          <Route path="settings" element={<FounderSettings />} />
                          <Route path="notifications" element={<Notifications />} />
                        </Route>
                      </Route>

                      {/* Authenticated Shopkeeper Console Routes */}
                      <Route element={<Layout />}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/dashboard/ai-assistant" element={<AiAssistant />} />
                        <Route path="/settings" element={<Settings />} />

                        {/* POS, Sales & Online Orders */}
                        <Route path="/pos" element={<POS />} />
                        <Route path="/pos/receipt/:id" element={<PosReceipt />} />
                        <Route path="/shop/orders" element={<ShopOrders />} />
                        <Route path="/sales" element={<Sales />} />

                        <Route path="/products" element={<Products />} />
                        <Route path="/products/:id" element={<ProductDetail />} />
                        <Route path="/inventory" element={<Inventory />} />

                        {/* Customers & Khata Modules */}
                        <Route path="/customers" element={<Customers />} />
                        <Route path="/khata" element={<Khata />} />

                        {/* Purchases, Suppliers, Expenses & Staff */}
                        <Route path="/purchases" element={<Purchases />} />
                        <Route path="/suppliers" element={<Suppliers />} />
                        <Route path="/expenses" element={<Expenses />} />
                        <Route path="/payments" element={<Payments />} />
                        <Route path="/offers" element={<Offers />} />
                        <Route path="/subscription" element={<Subscription />} />
                        <Route path="/reports" element={<Reports />} />
                        <Route path="/staff" element={<Staff />} />
                        <Route path="/notifications" element={<Notifications />} />
                      </Route>

                      {/* 404 Fallback */}
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                    </Suspense>
                  </ErrorBoundary>
                  </NotificationProvider>
                </FounderAuthProvider>
              </CartProvider>
            </AuthProvider>
          </LanguageProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
    </MotionConfig>
  );
};
export default App;
