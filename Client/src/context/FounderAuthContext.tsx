import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  founderApiRequest,
  FounderUser,
  FOUNDER_TOKEN_KEY,
  FounderApiError,
} from '../services/founderApi.js';

interface FounderAuthContextType {
  founderUser: FounderUser | null;
  isLoading: boolean;
  error: string | null;
  login: (credentials: { identifier: string; password: string }) => Promise<FounderUser>;
  setupInitialFounder: (data: {
    name: string;
    phone: string;
    password: string;
    email?: string;
  }) => Promise<FounderUser>;
  logout: () => Promise<void>;
  refreshFounder: () => Promise<void>;
}

const FounderAuthContext = createContext<FounderAuthContextType | undefined>(undefined);

export const FounderAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [founderUser, setFounderUser] = useState<FounderUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshFounder = useCallback(async () => {
    const token = localStorage.getItem(FOUNDER_TOKEN_KEY);
    if (!token) {
      setFounderUser(null);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const res = await founderApiRequest<{ user: FounderUser }>('/auth/me');
      if (res && res.user && res.user.isSuperAdmin) {
        setFounderUser(res.user);
      } else {
        localStorage.removeItem(FOUNDER_TOKEN_KEY);
        setFounderUser(null);
      }
    } catch {
      localStorage.removeItem(FOUNDER_TOKEN_KEY);
      setFounderUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshFounder();
  }, [refreshFounder]);

  const login = async (credentials: { identifier: string; password: string }): Promise<FounderUser> => {
    setError(null);
    try {
      const res = await founderApiRequest<{ user: FounderUser; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      });

      if (!res.user.isSuperAdmin) {
        throw new Error('Access denied. This account does not possess SaaS Founder Super Admin rights.');
      }

      localStorage.setItem(FOUNDER_TOKEN_KEY, res.token);
      setFounderUser(res.user);
      return res.user;
    } catch (err: any) {
      const msg = err instanceof FounderApiError ? err.message : err.message || 'Founder login failed';
      setError(msg);
      throw err;
    }
  };

  const setupInitialFounder = async (data: {
    name: string;
    phone: string;
    password: string;
    email?: string;
  }): Promise<FounderUser> => {
    setError(null);
    try {
      const res = await founderApiRequest<{ user: FounderUser; token: string }>('/setup-initial', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      localStorage.setItem(FOUNDER_TOKEN_KEY, res.token);
      setFounderUser(res.user);
      return res.user;
    } catch (err: any) {
      const msg = err instanceof FounderApiError ? err.message : err.message || 'Setup initial founder failed';
      setError(msg);
      throw err;
    }
  };

  const logout = async () => {
    try {
      await founderApiRequest('/auth/logout', { method: 'POST' }).catch(() => {});
    } finally {
      localStorage.removeItem(FOUNDER_TOKEN_KEY);
      setFounderUser(null);
    }
  };

  return (
    <FounderAuthContext.Provider
      value={{
        founderUser,
        isLoading,
        error,
        login,
        setupInitialFounder,
        logout,
        refreshFounder,
      }}
    >
      {children}
    </FounderAuthContext.Provider>
  );
};

export const useFounderAuth = (): FounderAuthContextType => {
  const context = useContext(FounderAuthContext);
  if (!context) {
    throw new Error('useFounderAuth must be used within a FounderAuthProvider');
  }
  return context;
};
