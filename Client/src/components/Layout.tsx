import React, { useState } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar.js';
import { Sidebar } from './Sidebar.js';
import { MobileBottomNav } from './navigation/MobileBottomNav.js';
import { IncomingOrderAlertModal } from './orders/IncomingOrderAlertModal.js';
import { useAuth } from '../context/AuthContext.js';

export const Layout: React.FC = () => {
  const { user, shops, isLoading } = useAuth();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const location = useLocation();

  // Close mobile drawer when route changes
  React.useEffect(() => {
    setIsMobileNavOpen(false);
  }, [location.pathname]);

  // Lock background document scrolling while mobile sidebar drawer is open
  React.useEffect(() => {
    if (!isMobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isMobileNavOpen]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center space-y-3 p-6 bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="w-10 h-10 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin" />
          <span className="text-sm text-slate-600 dark:text-slate-300 font-medium">Loading DukaanOS...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (shops.length === 0) {
    if (user.accountType === 'CUSTOMER') {
      return <Navigate to="/unauthorized" replace />;
    }
    return <Navigate to="/onboarding" replace />;
  }

  const isPos = location.pathname === '/pos';

  return (
    <div className="min-h-screen app-canvas-bg flex flex-col text-[#1A1F36] dark:text-slate-100 antialiased">
      {/* Top Navigation Bar */}
      <Navbar
        onToggleMobileNav={() => setIsMobileNavOpen((prev) => !prev)}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
      />

      <div className={`flex flex-1 relative ${isPos ? 'overflow-hidden' : 'overflow-x-clip'}`}>
        {/* Responsive Deep Navy Sidebar */}
        <Sidebar
          isMobileOpen={isMobileNavOpen}
          onCloseMobile={() => setIsMobileNavOpen(false)}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        />

        {/* Main Content Area */}
        <main
          className={`flex-1 w-full min-w-0 ${
            isPos
              ? 'overflow-hidden'
              : 'p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8'
          }`}
        >
          <Outlet />
        </main>
      </div>

      {/* Role-based Fixed Mobile Bottom Navigation (hidden on POS so the Billing Cart Bar owns bottom: 0) */}
      {!isPos && <MobileBottomNav role="SHOPKEEPER" />}

      {/* Persistent Swiggy-Style Incoming Order Alert Modal for Shopkeepers */}
      <IncomingOrderAlertModal />
    </div>
  );
};
