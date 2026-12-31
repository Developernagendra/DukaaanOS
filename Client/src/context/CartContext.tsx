import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.js';
import { apiRequest } from '../services/api.js';

export interface CartItemView {
  productId: string;
  shopId: string;
  shopName: string;
  name: string;
  unit: string;
  imageUrl?: string | null;
  unitPrice: number;
  quantity: number;
  availableStock?: number;
  lineTotal: number;
  variantId?: string | null;
  size?: string | null;
  colour?: string | null;
}

export interface CartShopGroup {
  shop: {
    id: string;
    name: string;
    city?: string | null;
    supportsDelivery: boolean;
    supportsPickup: boolean;
    deliveryFee: number;
    minOrderAmount: number;
    isVerified?: boolean;
  };
  items: CartItemView[];
  subtotal: number;
}

interface CartContextType {
  items: CartItemView[];
  groups: CartShopGroup[];
  itemCount: number;
  grandSubtotal: number;
  loading: boolean;
  refreshCart: () => Promise<void>;
  setItemQuantity: (productId: string, quantity: number, guestMeta?: Partial<CartItemView>) => Promise<void>;
  clearCart: (shopId?: string) => Promise<void>;
}

const GUEST_CART_KEY = 'dukaanos_guest_cart';

const CartContext = createContext<CartContextType | undefined>(undefined);

function readGuestCart(): CartItemView[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartItemView[]) {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage failures
  }
}

function groupGuestItems(items: CartItemView[]): CartShopGroup[] {
  const map = new Map<string, CartShopGroup>();
  for (const item of items) {
    if (!map.has(item.shopId)) {
      map.set(item.shopId, {
        shop: {
          id: item.shopId,
          name: item.shopName,
          supportsDelivery: true,
          supportsPickup: true,
          deliveryFee: 0,
          minOrderAmount: 0,
        },
        items: [],
        subtotal: 0,
      });
    }
    const g = map.get(item.shopId)!;
    g.items.push(item);
    g.subtotal = Math.round((g.subtotal + item.lineTotal) * 100) / 100;
  }
  return Array.from(map.values());
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItemView[]>([]);
  const [groups, setGroups] = useState<CartShopGroup[]>([]);
  const [itemCount, setItemCount] = useState(0);
  const [grandSubtotal, setGrandSubtotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const syncFromGuest = useCallback(() => {
    const guestItems = readGuestCart();
    setItems(guestItems);
    setGroups(groupGuestItems(guestItems));
    setItemCount(guestItems.reduce((sum, i) => sum + i.quantity, 0));
    setGrandSubtotal(Math.round(guestItems.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user) {
      syncFromGuest();
      return;
    }
    const guestItems = readGuestCart();
    if (user.accountType && user.accountType !== 'CUSTOMER' && guestItems.length === 0) {
      return;
    }
    setLoading(true);
    try {
      // Sync any guest cart items in parallel upon login
      if (guestItems.length > 0) {
        await Promise.allSettled(
          guestItems.map((gi) =>
            apiRequest('/marketplace/cart', {
              method: 'PUT',
              body: JSON.stringify({
                productId: gi.productId,
                quantity: gi.quantity,
                variantId: gi.variantId || null,
                size: gi.size || null,
                colour: gi.colour || null,
              }),
            })
          )
        );
        writeGuestCart([]);
      }

      const res = await apiRequest<{
        items: CartItemView[];
        groups: CartShopGroup[];
        itemCount: number;
        grandSubtotal: number;
      }>('/marketplace/cart');

      setItems(res.items || []);
      setGroups(res.groups || []);
      setItemCount(res.itemCount || 0);
      setGrandSubtotal(res.grandSubtotal || 0);
    } catch {
      setItems([]);
      setGroups([]);
      setItemCount(0);
      setGrandSubtotal(0);
    } finally {
      setLoading(false);
    }
  }, [user, syncFromGuest]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const setItemQuantity = async (
    productId: string,
    quantity: number,
    guestMeta?: Partial<CartItemView>
  ) => {
    const variantId = guestMeta?.variantId || null;
    if (!user) {
      const current = readGuestCart();
      const idx = current.findIndex(
        (i) => i.productId === productId && (i.variantId || null) === variantId
      );
      if (quantity <= 0) {
        if (idx >= 0) current.splice(idx, 1);
      } else if (idx >= 0) {
        current[idx].quantity = quantity;
        current[idx].lineTotal = Math.round(current[idx].unitPrice * quantity * 100) / 100;
      } else if (guestMeta) {
        const unitPrice = Number(guestMeta.unitPrice || 0);
        current.push({
          productId,
          shopId: guestMeta.shopId || '',
          shopName: guestMeta.shopName || 'Store',
          name: guestMeta.name || 'Product',
          unit: guestMeta.unit || 'pcs',
          imageUrl: guestMeta.imageUrl || null,
          unitPrice,
          quantity,
          availableStock: guestMeta.availableStock,
          lineTotal: Math.round(unitPrice * quantity * 100) / 100,
          variantId,
          size: guestMeta.size || null,
          colour: guestMeta.colour || null,
        });
      }
      writeGuestCart(current);
      syncFromGuest();
      return;
    }

    const res = await apiRequest<{
      items: CartItemView[];
      groups: CartShopGroup[];
      itemCount: number;
      grandSubtotal: number;
    }>('/marketplace/cart', {
      method: 'PUT',
      body: JSON.stringify({
        productId,
        quantity,
        variantId,
        size: guestMeta?.size || null,
        colour: guestMeta?.colour || null,
      }),
    });
    setItems(res.items || []);
    setGroups(res.groups || []);
    setItemCount(res.itemCount || 0);
    setGrandSubtotal(res.grandSubtotal || 0);
  };

  const clearCart = async (shopId?: string) => {
    if (!user) {
      const next = shopId ? readGuestCart().filter((i) => i.shopId !== shopId) : [];
      writeGuestCart(next);
      syncFromGuest();
      return;
    }
    const qs = shopId ? `?shopId=${encodeURIComponent(shopId)}` : '';
    const res = await apiRequest<{
      items: CartItemView[];
      groups: CartShopGroup[];
      itemCount: number;
      grandSubtotal: number;
    }>(`/marketplace/cart${qs}`, { method: 'DELETE' });
    setItems(res.items || []);
    setGroups(res.groups || []);
    setItemCount(res.itemCount || 0);
    setGrandSubtotal(res.grandSubtotal || 0);
  };

  const cartValue = useMemo(
    () => ({
      items,
      groups,
      itemCount,
      grandSubtotal,
      loading,
      refreshCart,
      setItemQuantity,
      clearCart,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, groups, itemCount, grandSubtotal, loading, refreshCart]
  );

  return (
    <CartContext.Provider value={cartValue}>
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within a CartProvider');
  return ctx;
}
