import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Socket } from 'socket.io-client';
import { Bell, ShoppingBag, Store, X, ArrowRight, Volume2 } from 'lucide-react';
import { apiRequest } from '../services/api.js';
import { useAuth } from './AuthContext.js';
import { useFounderAuth } from './FounderAuthContext.js';
import {
  NotificationSoundPrefs,
  SoundCategory,
  isAudioUnlocked,
  loadSoundPrefs,
  playNotificationSound,
  saveSoundPrefs,
  testNotificationSound,
  unlockAudio,
} from '../utils/notificationSound.js';

export interface NotificationMetadata {
  orderId?: string;
  orderNumber?: string;
  shopId?: string;
  shopName?: string;
  ownerName?: string;
  customerName?: string;
  category?: string;
  fulfillmentType?: string;
  itemCount?: number;
  itemsSummary?: string;
  totalAmount?: number;
  paymentMethod?: string;
  paymentStatus?: string;
}

export interface IncomingOrderItem {
  productId: string;
  productName: string;
  unit?: string;
  imageUrl?: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  variantId?: string | null;
  size?: string | null;
  colour?: string | null;
}

export interface IncomingOrderAlert {
  eventId?: string;
  orderId: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  fulfillmentType: string;
  deliveryAddress?: {
    recipientName?: string;
    phone?: string;
    line1?: string;
    line2?: string | null;
    locality?: string | null;
    city?: string;
    state?: string | null;
    pincode?: string;
  } | null;
  items: IncomingOrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  deliveryFee: number;
  platformFee?: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  customerNotes?: string | null;
  cancellationReason?: string | null;
  createdAt: string;
  updatedAt?: string;
  receivedAtClientMs?: number;
}

export interface AppNotification {
  id: string;
  userId?: string | null;
  shopId?: string | null;
  recipientRole?: string;
  title: string;
  message: string;
  type: string;
  soundCategory?: SoundCategory;
  priority?: 'LOW' | 'NORMAL' | 'HIGH';
  link?: string | null;
  metadata?: NotificationMetadata | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  pendingOrderCount: number;
  incomingOrderAlerts: IncomingOrderAlert[];
  connected: boolean;
  loading: boolean;
  soundPrefs: NotificationSoundPrefs;
  audioReady: boolean;
  pushPermission: NotificationPermission | 'unsupported';
  refresh: (opts?: { type?: string; unreadOnly?: boolean; page?: number }) => Promise<void>;
  refreshPendingOrders: (opts?: { detectNew?: boolean }) => Promise<void>;
  dismissOrderAlert: (orderId: string, acknowledge?: boolean) => Promise<void>;
  removeOrderAlertLocal: (orderId: string) => void;
  markRead: (id: string) => Promise<void>;
  markUnread: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  updateSoundPrefs: (patch: Partial<NotificationSoundPrefs>) => void;
  enableSound: () => Promise<boolean>;
  testSound: (category?: SoundCategory) => Promise<boolean>;
  requestPushPermission: () => Promise<NotificationPermission | 'unsupported'>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

function getActiveToken(): string | null {
  try {
    return (
      window.localStorage.getItem('dukaanos_founder_token') ||
      window.localStorage.getItem('dukaanos_token') ||
      window.localStorage.getItem('token') ||
      null
    );
  } catch {
    return null;
  }
}

function getSocketBaseUrl(): string {
  const apiUrl = import.meta.env.VITE_API_URL ? String(import.meta.env.VITE_API_URL).trim() : '';
  if (apiUrl && apiUrl.startsWith('http')) {
    try {
      return new URL(apiUrl).origin;
    } catch {
      return window.location.origin;
    }
  }
  return window.location.origin;
}

function resolveSoundCategory(incoming: AppNotification): SoundCategory {
  if (incoming.soundCategory) return incoming.soundCategory;
  if (incoming.type === 'SHOP' || incoming.type === 'VERIFICATION') return 'SHOP_REGISTRATION';
  if (incoming.type === 'ORDER' || incoming.type === 'PAYMENT' || incoming.type === 'REFUND') {
    return incoming.recipientRole === 'ADMIN' ? 'ADMIN_ORDER' : 'ORDER';
  }
  if (incoming.type === 'SUPPORT') return 'SUPPORT';
  return 'GENERAL';
}

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const { user, activeShop } = useAuth();
  const { founderUser } = useFounderAuth();

  const activeUserKey = useMemo(() => {
    if (founderUser?.id) return `founder:${founderUser.id}`;
    if (user?.id) return `user:${user.id}`;
    return 'default';
  }, [founderUser?.id, user?.id]);

  const activeShopId = activeShop?.id || null;
  const activeToken = getActiveToken();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingOrderCount, setPendingOrderCount] = useState(0);
  const [incomingOrderAlerts, setIncomingOrderAlerts] = useState<IncomingOrderAlert[]>([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [soundPrefs, setSoundPrefs] = useState<NotificationSoundPrefs>(() =>
    loadSoundPrefs(activeUserKey)
  );
  const [audioReady, setAudioReady] = useState<boolean>(() => isAudioUnlocked());
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [alertToasts, setAlertToasts] = useState<AppNotification[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const prefsRef = useRef(soundPrefs);
  prefsRef.current = soundPrefs;
  const userKeyRef = useRef(activeUserKey);
  userKeyRef.current = activeUserKey;
  const activeShopIdRef = useRef<string | null>(activeShopId);
  activeShopIdRef.current = activeShopId;

  // Deduplication: tracks all notification IDs & order event IDs already loaded or alerted
  const seenIdsRef = useRef<Set<string>>(new Set());
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const seenOrderEventIdsRef = useRef<Set<string>>(new Set());
  const hasInitialLoadedRef = useRef(false);
  const hasInitialOrdersLoadedRef = useRef(false);

  // Reload per-user sound preferences when authenticated user changes
  useEffect(() => {
    setSoundPrefs(loadSoundPrefs(activeUserKey));
  }, [activeUserKey]);

  const dismissAlertToast = useCallback((id: string) => {
    setAlertToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const triggerLiveAlert = useCallback((incoming: AppNotification) => {
    if (!incoming?.id) return;
    if (seenIdsRef.current.has(incoming.id)) return;
    seenIdsRef.current.add(incoming.id);
    if (seenIdsRef.current.size > 1000) {
      const first = seenIdsRef.current.values().next().value;
      if (first) seenIdsRef.current.delete(first);
    }

    const soundCategory = resolveSoundCategory(incoming);
    playNotificationSound(incoming.id, soundCategory, prefsRef.current);

    // Show floating popup toast for non-order events (orders use dedicated Swiggy-style modal for shopkeepers, and toast for customer/admin)
    const isShopkeeperOrderAlert =
      Boolean(activeShopIdRef.current) &&
      incoming.type === 'ORDER' &&
      incoming.recipientRole === 'SHOPKEEPER';

    if (
      !isShopkeeperOrderAlert &&
      (incoming.priority === 'HIGH' ||
        incoming.type === 'ORDER' ||
        incoming.type === 'SHOP' ||
        incoming.type === 'VERIFICATION')
    ) {
      setAlertToasts((prev) => {
        if (prev.some((t) => t.id === incoming.id)) return prev;
        return [incoming, ...prev].slice(0, 4);
      });
      window.setTimeout(() => {
        setAlertToasts((prev) => prev.filter((t) => t.id !== incoming.id));
      }, 9500);
    }

    // Optional browser notification when user granted permission
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      document.hidden
    ) {
      try {
        const notif = new Notification(incoming.title, {
          body: incoming.message,
          tag: incoming.id,
        });
        notif.onclick = () => {
          window.focus();
          if (incoming.link) navigate(incoming.link);
          notif.close();
        };
      } catch {
        // Ignore browser notification failure
      }
    }
  }, [navigate]);

  const refresh = useCallback(
    async (opts?: { type?: string; unreadOnly?: boolean; page?: number; detectNew?: boolean }) => {
      const token = getActiveToken();
      if (!token) {
        setNotifications([]);
        setUnreadCount(0);
        hasInitialLoadedRef.current = false;
        seenIdsRef.current.clear();
        return;
      }
      setLoading(true);
      try {
        const q = new URLSearchParams({
          page: String(opts?.page || 1),
          limit: '30',
          ...(opts?.unreadOnly ? { unreadOnly: 'true' } : {}),
          ...(opts?.type && opts.type !== 'ALL' ? { type: opts.type } : {}),
        });
        const res = await apiRequest<{ items: AppNotification[]; unreadCount: number }>(
          `/notifications?${q.toString()}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const items = res.items || [];

        if (!hasInitialLoadedRef.current) {
          // Seed existing IDs WITHOUT playing sounds for old notifications
          for (const item of items) {
            if (item?.id) seenIdsRef.current.add(item.id);
          }
          hasInitialLoadedRef.current = true;
        } else if (opts?.detectNew) {
          // Polling/reconnect fallback: alert only genuinely new unread items
          const newlyArrived = items
            .filter((item) => item?.id && !item.isRead && !seenIdsRef.current.has(item.id))
            .reverse();
          for (const item of newlyArrived) {
            triggerLiveAlert(item);
          }
        } else {
          for (const item of items) {
            if (item?.id) seenIdsRef.current.add(item.id);
          }
        }

        setNotifications(items);
        setUnreadCount(typeof res.unreadCount === 'number' ? res.unreadCount : 0);
      } catch {
        // Silent fallback if guest or unauthenticated route
      } finally {
        setLoading(false);
      }
    },
    [triggerLiveAlert]
  );

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const onGesture = async () => {
      if (isAudioUnlocked()) return;
      const ok = await unlockAudio();
      if (ok) {
        setAudioReady(true);
        window.removeEventListener('pointerdown', onGesture);
        window.removeEventListener('keydown', onGesture);
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }, []);

  const removeOrderAlertLocal = useCallback((orderId: string) => {
    setIncomingOrderAlerts((prev) => prev.filter((a) => a.orderId !== orderId));
  }, []);

  const dismissOrderAlert = useCallback(
    async (orderId: string, acknowledge = true) => {
      setIncomingOrderAlerts((prev) => prev.filter((a) => a.orderId !== orderId));
      const shopId = activeShopIdRef.current;
      if (acknowledge && shopId) {
        await apiRequest(`/shops/${shopId}/orders/${orderId}/acknowledge`, {
          method: 'POST',
        }).catch(() => {});
      }
    },
    []
  );

  const enqueueIncomingOrderAlert = useCallback(
    (payload: IncomingOrderAlert, playAlertAudio: boolean) => {
      if (!payload?.orderId) return;
      const currentShopId = activeShopIdRef.current;
      if (!currentShopId || payload.shopId !== currentShopId) return;

      const eventKey = payload.eventId || `order:created:${payload.orderId}`;
      if (seenOrderEventIdsRef.current.has(eventKey)) return;
      seenOrderEventIdsRef.current.add(eventKey);
      if (seenOrderEventIdsRef.current.size > 1000) {
        const first = seenOrderEventIdsRef.current.values().next().value;
        if (first) seenOrderEventIdsRef.current.delete(first);
      }

      const isBrandNewOrder = !seenOrderIdsRef.current.has(payload.orderId);
      seenOrderIdsRef.current.add(payload.orderId);

      setIncomingOrderAlerts((prev) => {
        if (prev.some((a) => a.orderId === payload.orderId)) return prev;
        return [
          { ...payload, receivedAtClientMs: payload.receivedAtClientMs || Date.now() },
          ...prev,
        ].slice(0, 20);
      });

      if (playAlertAudio && isBrandNewOrder) {
        playNotificationSound(`order_created:${payload.orderId}`, 'ORDER', prefsRef.current);

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            const notif = new Notification(`New Order #${payload.orderNumber}`, {
              body: `${payload.customerName} • ₹${Number(payload.totalAmount || 0).toFixed(2)} (${payload.fulfillmentType})`,
              tag: `order:${payload.orderId}`,
            });
            notif.onclick = () => {
              window.focus();
              navigate(`/shop/orders?orderId=${encodeURIComponent(payload.orderId)}`);
              notif.close();
            };
          } catch {
            // Ignore browser notification errors
          }
        }
      }
    },
    [navigate]
  );

  const refreshPendingOrders = useCallback(
    async (opts?: { detectNew?: boolean }) => {
      const shopId = activeShopIdRef.current;
      const merchantToken = (() => {
        try {
          return window.localStorage.getItem('dukaanos_token') || window.localStorage.getItem('token');
        } catch {
          return null;
        }
      })();
      if (!shopId || !merchantToken) {
        setPendingOrderCount(0);
        setIncomingOrderAlerts([]);
        hasInitialOrdersLoadedRef.current = false;
        seenOrderIdsRef.current.clear();
        return;
      }
      try {
        const res = await apiRequest<{
          items: any[];
          countsByStatus?: Record<string, number>;
        }>(`/shops/${shopId}/orders?status=NEW,PENDING&limit=20`);
        const items = res.items || [];
        const counts = res.countsByStatus || {};
        const pendingTotal =
          typeof counts.NEW_COMBINED === 'number'
            ? counts.NEW_COMBINED
            : (counts.PENDING || 0) + (counts.NEW || 0);
        setPendingOrderCount(pendingTotal);

        if (!hasInitialOrdersLoadedRef.current) {
          // Seed existing pending order IDs WITHOUT replaying alert sound on login/refresh
          for (const item of items) {
            if (item?.id) seenOrderIdsRef.current.add(item.id);
          }
          hasInitialOrdersLoadedRef.current = true;
        } else if (opts?.detectNew) {
          // Polling/reconnect recovery: alert ONLY genuinely new unacknowledged pending orders
          const fresh = items
            .filter((item) => item?.id && !seenOrderIdsRef.current.has(item.id))
            .reverse();
          for (const ord of fresh) {
            enqueueIncomingOrderAlert(
              {
                eventId: `order:created:${ord.id}`,
                orderId: ord.id,
                orderNumber: ord.orderNumber,
                shopId: ord.shopId,
                shopName: ord.shopName,
                customerId: ord.customerId,
                customerName: ord.customerName,
                customerPhone: ord.customerPhone,
                fulfillmentType: ord.fulfillmentType,
                deliveryAddress: ord.deliveryAddress,
                items: ord.items || [],
                subtotal: ord.subtotal || 0,
                discountAmount: ord.discountAmount || 0,
                couponCode: ord.couponCode || null,
                deliveryFee: ord.deliveryFee || 0,
                platformFee: ord.platformFee || 0,
                totalAmount: ord.totalAmount || 0,
                paymentMethod: ord.paymentMethod,
                paymentStatus: ord.paymentStatus,
                status: ord.status,
                customerNotes: ord.customerNotes || null,
                createdAt: ord.createdAt,
                updatedAt: ord.updatedAt,
              },
              true
            );
            window.dispatchEvent(new CustomEvent('dukaanos:order-created', { detail: { orderId: ord.id, shopId: ord.shopId, orderNumber: ord.orderNumber } }));
          }
        }
      } catch {
        // Silent fallback when user lacks orders:view permission or offline
      }
    },
    [enqueueIncomingOrderAlert]
  );

  // Sync pending orders badge when active shop changes
  useEffect(() => {
    hasInitialOrdersLoadedRef.current = false;
    seenOrderIdsRef.current.clear();
    setIncomingOrderAlerts([]);
    refreshPendingOrders();
  }, [activeShopId, refreshPendingOrders]);

  // Connect authenticated Socket.IO client (reacts to login/logout)
  useEffect(() => {
    const token = getActiveToken();
    if (!token) {
      setConnected(false);
      setNotifications([]);
      setUnreadCount(0);
      setPendingOrderCount(0);
      setIncomingOrderAlerts([]);
      hasInitialLoadedRef.current = false;
      hasInitialOrdersLoadedRef.current = false;
      seenIdsRef.current.clear();
      seenOrderIdsRef.current.clear();
      seenOrderEventIdsRef.current.clear();
      return;
    }

    hasInitialLoadedRef.current = false;
    seenIdsRef.current.clear();
    refresh();

    let cancelled = false;
    let activeSocket: Socket | null = null;

    const onShopStatusChanged = (payload: { shopId: string; isOpen: boolean; updatedAt?: string }) => {
      if (!payload?.shopId || typeof payload.isOpen !== 'boolean') return;
      window.dispatchEvent(new CustomEvent('dukaanos:shop-status-changed', { detail: payload }));
    };
    const onFeaturedUpdated = (payload: any) => {
      window.dispatchEvent(new CustomEvent('dukaanos:featured-shops-updated', { detail: payload }));
    };
    const onVerificationUpdated = (payload: any) => {
      window.dispatchEvent(new CustomEvent('dukaanos:shop-verification-updated', { detail: payload }));
    };

    import('socket.io-client')
      .then(({ io }) => {
        if (cancelled) return;
        const socket = io(getSocketBaseUrl(), {
          path: '/socket.io',
          auth: { token },
          withCredentials: true,
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1500,
          reconnectionDelayMax: 15000,
          transports: ['websocket', 'polling'],
        });

        socket.on('connect', () => {
          setConnected(true);
          // Recover any missed notifications & pending orders after reconnect
          if (hasInitialLoadedRef.current) {
            refresh({ detectNew: true });
          }
          if (hasInitialOrdersLoadedRef.current) {
            refreshPendingOrders({ detectNew: true });
          }
        });

        socket.on('disconnect', () => {
          setConnected(false);
        });

        socket.on('connect_error', () => {
          setConnected(false);
        });

        socket.on('order:created', (payload: IncomingOrderAlert) => {
          if (!payload?.orderId) return;
          enqueueIncomingOrderAlert(payload, true);
          window.dispatchEvent(new CustomEvent('dukaanos:order-created', { detail: payload }));
          if (activeShopIdRef.current && payload.shopId === activeShopIdRef.current) {
            refreshPendingOrders({ detectNew: false });
          }
        });

        socket.on('order:updated', (payload: IncomingOrderAlert) => {
          if (!payload?.orderId) return;
          if (!['PENDING', 'NEW', 'PAYMENT_PENDING'].includes(String(payload.status || '').toUpperCase())) {
            setIncomingOrderAlerts((prev) => prev.filter((a) => a.orderId !== payload.orderId));
          }
          window.dispatchEvent(new CustomEvent('dukaanos:order-updated', { detail: payload }));
          if (activeShopIdRef.current && payload.shopId === activeShopIdRef.current) {
            refreshPendingOrders({ detectNew: false });
          }
        });

        socket.on('customer:order-updated', (payload: any) => {
          if (!payload?.orderId) return;
          window.dispatchEvent(new CustomEvent('dukaanos:customer-order-updated', { detail: payload }));
        });

        socket.on('notification:new', (incoming: AppNotification) => {
          if (!incoming?.id) return;
          if (seenIdsRef.current.has(incoming.id)) return;

          setNotifications((prev) => {
            if (prev.some((n) => n.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 100);
          });
          setUnreadCount((c) => c + (incoming.isRead ? 0 : 1));
          triggerLiveAlert(incoming);
        });

        socket.on('shop:status_changed', onShopStatusChanged);
        socket.on('marketplace:shop_status_changed', onShopStatusChanged);
        socket.on('featured_shops:updated', onFeaturedUpdated);
        socket.on('marketplace:featured_shops_updated', onFeaturedUpdated);
        socket.on('shop:verification_updated', onVerificationUpdated);

        activeSocket = socket;
        socketRef.current = socket;
      })
      .catch(() => {
        setConnected(false);
      });

    return () => {
      cancelled = true;
      if (activeSocket) {
        activeSocket.removeAllListeners();
        activeSocket.disconnect();
        activeSocket = null;
      }
      socketRef.current = null;
      setConnected(false);
    };
  }, [activeUserKey, activeToken, refresh, refreshPendingOrders, enqueueIncomingOrderAlert, triggerLiveAlert]);

  // Polling fallback when Socket.IO is disconnected (paused while tab is hidden)
  useEffect(() => {
    if (connected) return;
    if (!getActiveToken()) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      if (getActiveToken()) {
        refresh({ detectNew: true });
        refreshPendingOrders({ detectNew: true });
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [connected, activeUserKey, refresh, refreshPendingOrders]);

  const markRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }).catch(() => refresh());
    },
    [refresh]
  );

  const markUnread = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: false } : n)));
      setUnreadCount((c) => c + 1);
      await apiRequest(`/notifications/${id}/unread`, { method: 'PATCH' }).catch(() => refresh());
    },
    [refresh]
  );

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await apiRequest('/notifications/read-all', { method: 'PATCH' }).catch(() => refresh());
  }, [refresh]);

  const deleteNotification = useCallback(
    async (id: string) => {
      setNotifications((prev) => {
        const target = prev.find((n) => n.id === id);
        if (target && !target.isRead) setUnreadCount((c) => Math.max(0, c - 1));
        return prev.filter((n) => n.id !== id);
      });
      await apiRequest(`/notifications/${id}`, { method: 'DELETE' }).catch(() => refresh());
    },
    [refresh]
  );

  const updateSoundPrefs = useCallback((patch: Partial<NotificationSoundPrefs>) => {
    setSoundPrefs((prev) => {
      const next: NotificationSoundPrefs = {
        ...prev,
        ...patch,
        categories: patch.categories ? { ...prev.categories, ...patch.categories } : prev.categories,
      };
      saveSoundPrefs(next, userKeyRef.current);
      return next;
    });
  }, []);

  const enableSound = useCallback(async () => {
    const ok = await unlockAudio();
    setAudioReady(ok);
    if (ok) {
      updateSoundPrefs({ enabled: true });
    }
    return ok;
  }, [updateSoundPrefs]);

  const testSound = useCallback(async (category: SoundCategory = 'ORDER') => {
    const ok = await testNotificationSound(category, prefsRef.current.volume);
    setAudioReady(ok);
    return ok;
  }, []);

  const requestPushPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    const perm = await Notification.requestPermission();
    setPushPermission(perm);
    return perm;
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        pendingOrderCount,
        incomingOrderAlerts,
        connected,
        loading,
        soundPrefs,
        audioReady,
        pushPermission,
        refresh,
        refreshPendingOrders,
        dismissOrderAlert,
        removeOrderAlertLocal,
        markRead,
        markUnread,
        markAllRead,
        deleteNotification,
        updateSoundPrefs,
        enableSound,
        testSound,
        requestPushPermission,
      }}
    >
      {children}

      {/* Swiggy-Style Live Real-Time Order & Registration Alert Stack */}
      {alertToasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-4 right-4 z-[9999] flex flex-col gap-3 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
        >
          {alertToasts.map((alert) => {
            const isOrder = alert.type === 'ORDER';
            const isShop = alert.type === 'SHOP' || alert.type === 'VERIFICATION';
            const meta = alert.metadata;

            return (
              <div
                key={alert.id}
                role="alert"
                onClick={() => {
                  if (!alert.isRead) markRead(alert.id).catch(() => {});
                  dismissAlertToast(alert.id);
                  if (alert.link) navigate(alert.link);
                }}
                className={`pointer-events-auto cursor-pointer rounded-2xl shadow-2xl border p-4 transition-all duration-300 bg-white dark:bg-slate-900 ${
                  isOrder
                    ? 'border-emerald-400 ring-2 ring-emerald-500/20'
                    : isShop
                    ? 'border-violet-400 ring-2 ring-violet-500/20'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm ${
                      isOrder
                        ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                        : isShop
                        ? 'bg-gradient-to-br from-violet-500 to-purple-700'
                        : 'bg-slate-700'
                    }`}
                  >
                    {isOrder ? (
                      <ShoppingBag className="w-5 h-5" />
                    ) : isShop ? (
                      <Store className="w-5 h-5" />
                    ) : (
                      <Bell className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isOrder
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : isShop
                            ? 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isOrder ? 'New Order Alert' : isShop ? 'Shop Alert' : 'Live Update'}
                      </span>
                      <button
                        type="button"
                        aria-label="Dismiss alert"
                        onClick={(e) => {
                          e.stopPropagation();
                          dismissAlertToast(alert.id);
                        }}
                        className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                      {alert.title}
                    </p>

                    {isOrder && meta ? (
                      <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                        {meta.customerName && (
                          <p className="font-semibold">
                            Customer: <span className="text-slate-900 dark:text-white">{meta.customerName}</span>
                          </p>
                        )}
                        {meta.itemsSummary && (
                          <p className="line-clamp-1 text-slate-500 dark:text-slate-400">{meta.itemsSummary}</p>
                        )}
                        <div className="flex items-center flex-wrap gap-2 pt-1">
                          {typeof meta.totalAmount === 'number' && (
                            <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                              ₹{meta.totalAmount.toFixed(2)}
                            </span>
                          )}
                          {meta.paymentStatus && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                              {meta.paymentStatus}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {alert.message}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Volume2 className="w-3 h-3 text-emerald-600" />
                        {new Date(alert.createdAt).toLocaleTimeString()}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                        View <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </NotificationContext.Provider>
  );
};

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationProvider');
  }
  return ctx;
}
