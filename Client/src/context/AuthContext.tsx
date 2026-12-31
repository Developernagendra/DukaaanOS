import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { apiRequest } from '../services/api.js';

export interface User {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  isPhoneVerified?: boolean;
  hasSecurityPin?: boolean;
  authScope?: 'VERIFIED' | 'MOBILE_GUEST';
  isSuperAdmin: boolean;
  accountType?: 'MERCHANT' | 'CUSTOMER' | 'ADMIN';
  savedAddresses?: any[];
}

export interface Shop {
  id: string;
  name: string;
  legalName?: string | null;
  phone: string;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  category?: string | null;
  description?: string | null;
  bannerUrl?: string | null;
  logoUrl?: string | null;
  gstNumber?: string | null;
  currency: string;
  language: string;
  invoicePrefix: string;
  nextInvoiceNumber?: number;
  lowStockAlertDefault: string | number;
  isSuspended: boolean;
  isVerified?: boolean;
  verificationStatus?: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  supportsDelivery?: boolean;
  supportsPickup?: boolean;
  deliveryFee?: string | number;
  minOrderAmount?: string | number;
  isOpen?: boolean;
}

export interface ShopMembership {
  membershipId: string;
  role: 'OWNER' | 'STAFF' | 'CASHIER' | 'MANAGER' | 'INVENTORY_STAFF' | 'REPORTS_VIEWER';
  shop: Shop;
}

interface AuthContextType {
  user: User | null;
  shops: ShopMembership[];
  activeShop: Shop | null;
  activeRole: string | null;
  isLoading: boolean;
  login: (credentials: { identifier: string; password: string }) => Promise<{
    user: User;
    token: string;
    shops: ShopMembership[];
  }>;
  register: (data: {
    name: string;
    phone?: string;
    email?: string;
    password: string;
    shopName?: string;
    shopCategory?: string;
    shopAddress?: string;
    city?: string;
    state?: string;
    pincode?: string;
    shopDescription?: string;
    language?: 'en' | 'hi';
    accountType?: 'MERCHANT' | 'CUSTOMER';
    otpVerificationToken?: string;
  }) => Promise<{ user: User; token: string; shop: Shop | null }>;
  logout: () => void;
  setActiveShopId: (shopId: string) => void;
  setAuthSession: (data: { user: User; token: string; shops?: ShopMembership[] }) => void;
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
    const hasSession = localStorage.getItem('dukaanos_has_session') === '1';
    if (!token && !hasSession) {
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: User; shops: ShopMembership[] }>('/auth/me');
      setUser(data.user);
      setShops(data.shops);
      localStorage.setItem('dukaanos_has_session', '1');

      const savedShopId = localStorage.getItem('dukaanos_active_shop_id');
      const foundShop = data.shops.find((s) => s.shop.id === savedShopId) || data.shops[0];
      if (foundShop) {
        setActiveShop(foundShop.shop);
        localStorage.setItem('dukaanos_active_shop_id', foundShop.shop.id);
      }
    } catch {
      localStorage.removeItem('dukaanos_token');
      localStorage.removeItem('dukaanos_active_shop_id');
      localStorage.removeItem('dukaanos_has_session');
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

  // Keep shop availability synced in real time across tabs/components
  useEffect(() => {
    const onShopStatus = (ev: Event) => {
      const detail = (ev as CustomEvent<{ shopId: string; isOpen: boolean }>).detail;
      if (!detail?.shopId || typeof detail.isOpen !== 'boolean') return;
      setShops((prev) =>
        prev.map((m) =>
          m.shop.id === detail.shopId ? { ...m, shop: { ...m.shop, isOpen: detail.isOpen } } : m
        )
      );
      setActiveShop((prev) =>
        prev && prev.id === detail.shopId ? { ...prev, isOpen: detail.isOpen } : prev
      );
    };
    window.addEventListener('dukaanos:shop-status-changed', onShopStatus);
    return () => window.removeEventListener('dukaanos:shop-status-changed', onShopStatus);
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
    localStorage.setItem('dukaanos_has_session', '1');
    setUser(data.user);
    setShops(data.shops);

    if (data.shops.length > 0) {
      const firstShop = data.shops[0].shop;
      setActiveShop(firstShop);
      localStorage.setItem('dukaanos_active_shop_id', firstShop.id);
    } else {
      setActiveShop(null);
      localStorage.removeItem('dukaanos_active_shop_id');
    }

    return data;
  };

  const register = async (inputData: {
    name: string;
    phone?: string;
    email?: string;
    password: string;
    shopName?: string;
    shopCategory?: string;
    shopAddress?: string;
    city?: string;
    state?: string;
    pincode?: string;
    shopDescription?: string;
    language?: 'en' | 'hi';
    accountType?: 'MERCHANT' | 'CUSTOMER';
    otpVerificationToken?: string;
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
    localStorage.setItem('dukaanos_has_session', '1');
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
    } else {
      setShops([]);
      setActiveShop(null);
      localStorage.removeItem('dukaanos_active_shop_id');
    }

    return data;
  };

  const logout = () => {
    const isCustomer = user?.accountType === 'CUSTOMER';
    const logoutEndpoint = isCustomer ? '/customer-auth/logout' : '/auth/logout';
    // Clear server-side HttpOnly cookie best-effort
    apiRequest(logoutEndpoint, { method: 'POST' }).catch(() => {});

    // Clear all local session tokens & private customer cart before resetting state
    // (triggers immediate Socket.IO disconnect in NotificationContext)
    localStorage.removeItem('dukaanos_token');
    localStorage.removeItem('dukaanos_active_shop_id');
    localStorage.removeItem('dukaanos_has_session');
    localStorage.removeItem('dukaanos_guest_cart');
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

  const setAuthSession = (data: { user: User; token: string; shops?: ShopMembership[] }) => {
    localStorage.setItem('dukaanos_token', data.token);
    localStorage.setItem('dukaanos_has_session', '1');
    setUser(data.user);
    const nextShops = data.shops || [];
    setShops(nextShops);
    if (nextShops.length > 0) {
      setActiveShop(nextShops[0].shop);
      localStorage.setItem('dukaanos_active_shop_id', nextShops[0].shop.id);
    } else {
      setActiveShop(null);
      localStorage.removeItem('dukaanos_active_shop_id');
    }
  };

  const currentMembership = shops.find((s) => s.shop.id === activeShop?.id);
  const activeRole = currentMembership ? currentMembership.role : null;

  const authValue = useMemo(
    () => ({
      user,
      shops,
      activeShop,
      activeRole,
      isLoading,
      login,
      register,
      logout,
      setActiveShopId,
      setAuthSession,
      refreshUser: fetchCurrentUser,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, shops, activeShop, activeRole, isLoading]
  );

  return (
    <AuthContext.Provider value={authValue}>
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
