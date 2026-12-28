import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useFounderAuth } from '../../context/FounderAuthContext.js';

export const FounderProtectedRoute: React.FC = () => {
  const { founderUser, isLoading } = useFounderAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#022C22] flex flex-col items-center justify-center text-emerald-100">
        <div className="w-12 h-12 border-4 border-emerald-400/30 border-t-[#D1FAE5] rounded-full animate-spin mb-4" />
        <p className="text-sm font-medium tracking-wide text-emerald-200/80">Verifying Administrator Authorization...</p>
      </div>
    );
  }

  if (!founderUser || !founderUser.isSuperAdmin) {
    return <Navigate to="/secure-admin-panel" replace />;
  }

  return <Outlet />;
};
export default FounderProtectedRoute;
