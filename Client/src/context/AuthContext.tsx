import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';

export interface User {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  isSuperAdmin: boolean;
}

export interface Shop {
  id: string;
  name: string;
  legalName?: string | null;
  phone: string;
  email?: string | null;
  address?: string | null;
  gstNumber?: string | null;
  currency: string;
  language: string;
  invoicePrefix: string;
  lowStockAlertDefault: string | number;
  isSuspended: boolean;
}

export interface ShopMembership {
  membershipId: string;
  role: 'OWNER' | 'STAFF' | 'CASHIER' | 'MANAGER';
  shop: Shop;
}

interface AuthContextType {
  user: User | null;
  shops: ShopMembership[];
  activeShop: Shop | null;
  activeRole: string | null;
  isLoading: boolean;
  login: (credentials: { identifier: string; password: string }) => Promise<void>;
  register: (data: {
    name: string;
    phone?: string;
    email?: string;
    password: string;
    shopName?: string;
    language?: 'en' | 'hi';
  }) => Promise<void>;
  logout: () => void;
  setActiveShopId: (shopId: string) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [shops, setShops] = useState<ShopMembership[]>([]);
  const [activeShop, setActiveShop] = useState<Shop | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchCurrentUser = async () => {
    const token = localStorage.getItem('dukaanos_token');
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: User; shops: ShopMembership[] }>('/auth/me');
      setUser(data.user);
      setShops(data.shops);

      const savedShopId = localStorage.getItem('dukaanos_active_shop_id');
      const foundShop = data.shops.find((s) => s.shop.id === savedShopId) || data.shops[0];
      if (foundShop) {
        setActiveShop(foundShop.shop);
        localStorage.setItem('dukaanos_active_shop_id', foundShop.shop.id);
      }
    } catch (err) {
      localStorage.removeItem('dukaanos_token');
      localStorage.removeItem('dukaanos_active_shop_id');
      setUser(null);
      setShops([]);
      setActiveShop(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const login = async (credentials: { identifier: string; password: string }) => {
    const data = await apiRequest<{
      user: User;
      token: string;
      shops: ShopMembership[];
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    localStorage.setItem('dukaanos_token', data.token);
    setUser(data.user);
    setShops(data.shops);

    if (data.shops.length > 0) {
      const firstShop = data.shops[0].shop;
      setActiveShop(firstShop);
      localStorage.setItem('dukaanos_active_shop_id', firstShop.id);
    }
  };

  const register = async (inputData: {
    name: string;
    phone?: string;
    email?: string;
    password: string;
    shopName?: string;
    language?: 'en' | 'hi';
  }) => {
    const data = await apiRequest<{
      user: User;
      token: string;
      shop: Shop | null;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(inputData),
    });

    localStorage.setItem('dukaanos_token', data.token);
    setUser(data.user);

    if (data.shop) {
      const newMembership: ShopMembership = {
        membershipId: 'new',
        role: 'OWNER',
        shop: data.shop,
      };
      setShops([newMembership]);
      setActiveShop(data.shop);
      localStorage.setItem('dukaanos_active_shop_id', data.shop.id);
    }
  };

  const logout = () => {
    localStorage.removeItem('dukaanos_token');
    localStorage.removeItem('dukaanos_active_shop_id');
    setUser(null);
    setShops([]);
    setActiveShop(null);
  };

  const setActiveShopId = (shopId: string) => {
    const memberItem = shops.find((s) => s.shop.id === shopId);
    if (memberItem) {
      setActiveShop(memberItem.shop);
      localStorage.setItem('dukaanos_active_shop_id', shopId);
    }
  };

  const currentMembership = shops.find((s) => s.shop.id === activeShop?.id);
  const activeRole = currentMembership ? currentMembership.role : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        shops,
        activeShop,
        activeRole,
        isLoading,
        login,
        register,
        logout,
        setActiveShopId,
        refreshUser: fetchCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
