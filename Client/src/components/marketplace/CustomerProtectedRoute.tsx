import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.js';

export const CustomerProtectedRoute: React.FC = () => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-[#625BF6]/20 border-t-[#625BF6] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login?role=customer" state={{ from: location }} replace />;
  }

  return <Outlet />;
};
