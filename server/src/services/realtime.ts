import http from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { verifyToken } from '../utils/jwt.js';
import { ShopMemberModel, UserModel } from '../models/index.js';

let ioInstance: SocketIOServer | null = null;

interface AuthenticatedSocket extends Socket {
  data: {
    userId: string;
    isSuperAdmin: boolean;
    accountType: string;
    shopIds: string[];
  };
}

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) cookies[key] = val;
  }
  return cookies;
}

export function initRealtimeServer(httpServer: http.Server): SocketIOServer {
  if (ioInstance) return ioInstance;

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || process.env.CLIENT_URL || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (process.env.NODE_ENV !== 'production' && origin.startsWith('http://localhost:')) {
          return callback(null, true);
        }
        if (allowedOrigins.length > 0 && allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        if (process.env.NODE_ENV !== 'production' && allowedOrigins.length === 0) {
          return callback(null, true);
        }
        return callback(new Error('Socket origin not allowed'));
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Strict JWT authentication & room authorization on handshake
  io.use(async (socket: Socket, next) => {
    try {
      let token: string | undefined;
      const authToken = socket.handshake.auth?.token;
      const authHeader = socket.handshake.headers?.authorization;
      const cookies = parseCookieHeader(socket.handshake.headers?.cookie);

      if (typeof authToken === 'string' && authToken.trim()) {
        token = authToken.trim();
      } else if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
      } else if (cookies.dukaanos_token) {
        token = cookies.dukaanos_token;
      }

      if (!token) {
        return next(new Error('Authentication required for real-time connection.'));
      }

      const payload = verifyToken(token);
      const user = await UserModel.findById(payload.userId)
        .select('_id isSuperAdmin accountType isSuspended tokenVersion')
        .lean();

      if (!user || user.isSuspended) {
        return next(new Error('User session invalid or suspended.'));
      }

      if (
        payload.tokenVersion !== undefined &&
        user.tokenVersion !== undefined &&
        payload.tokenVersion !== user.tokenVersion
      ) {
        return next(new Error('Session revoked. Please login again.'));
      }

      const memberships = await ShopMemberModel.find({
        userId: user._id,
        status: 'ACTIVE',
      })
        .select('shopId')
        .lean();

      const shopIds = Array.from(new Set(memberships.map((m) => String(m.shopId)).filter(Boolean)));

      socket.data = {
        userId: String(user._id),
        isSuperAdmin: Boolean(user.isSuperAdmin),
        accountType: String(user.accountType || 'USER'),
        shopIds,
      };
      return next();
    } catch {
      return next(new Error('Invalid or expired real-time token.'));
    }
  });

  io.on('connection', (rawSocket) => {
    const socket = rawSocket as AuthenticatedSocket;
    const { userId, isSuperAdmin, shopIds } = socket.data;

    // Automatically join ONLY server-authorized, role-based rooms.
    // Canonical room formats: user:{userId}, shop:{shopId}, admin:{adminId}
    // Legacy aliases (shop_{shopId}, super_admin) kept for backward compatibility.
    socket.join(`user:${userId}`);
    for (const shopId of shopIds) {
      socket.join(`shop:${shopId}`);
      socket.join(`shop_${shopId}`);
    }
    if (isSuperAdmin) {
      socket.join(`admin:${userId}`);
      socket.join('super_admin');
    }

    socket.emit('realtime:ready', {
      userId,
      roomsJoined: {
        user: true,
        shops: shopIds.length,
        admin: isSuperAdmin,
      },
    });
  });

  // Note: For horizontal multi-instance deployment (e.g. >1 Render backend instance),
  // configure @socket.io/redis-adapter here using REDIS_URL when Redis is provisioned.
  ioInstance = io;
  return io;
}

export function emitShopVerificationUpdated(payload: {
  shopId: string;
  verificationStatus: string;
  isVerified: boolean;
  verifiedAt?: string | null;
}): void {
  if (!ioInstance) return;
  try {
    ioInstance.to('super_admin').emit('shop:verification_updated', payload);
    ioInstance.to(`shop_${payload.shopId}`).emit('shop:verification_updated', payload);
  } catch (err) {
    console.error('[Realtime] Failed to emit shop:verification_updated:', err);
  }
}

export function emitFeaturedShopsUpdated(payload: {
  shopId?: string;
  featuredCount: number;
  updatedAt: string;
}): void {
  if (!ioInstance) return;
  try {
    ioInstance.to('super_admin').emit('featured_shops:updated', payload);
    ioInstance.emit('marketplace:featured_shops_updated', payload);
  } catch (err) {
    console.error('[Realtime] Failed to emit featured_shops:updated:', err);
  }
}

export function emitShopStatusChanged(payload: {
  shopId: string;
  isOpen: boolean;
  updatedAt: string;
}): void {
  if (!ioInstance) return;
  try {
    // Public non-sensitive availability payload only
    ioInstance.to(`shop_${payload.shopId}`).emit('shop:status_changed', payload);
    ioInstance.to('super_admin').emit('shop:status_changed', payload);
    ioInstance.emit('marketplace:shop_status_changed', payload);
  } catch (err) {
    console.error('[Realtime] Failed to emit shop:status_changed:', err);
  }
}

export function emitNotificationEvent(notification: {
  id: string;
  userId?: string | null;
  shopId?: string | null;
  recipientRole?: string;
  title: string;
  message: string;
  type: string;
  soundCategory?: string;
  priority?: string;
  link?: string | null;
  metadata?: Record<string, any> | null;
  isRead: boolean;
  createdAt: Date | string;
}): void {
  if (!ioInstance) return;
  try {
    if (notification.recipientRole === 'ADMIN') {
      ioInstance.to('super_admin').emit('notification:new', notification);
      return;
    }
    if (notification.userId) {
      ioInstance.to(`user:${notification.userId}`).emit('notification:new', notification);
      return;
    }
    if (notification.shopId && notification.recipientRole !== 'CUSTOMER') {
      ioInstance.to(`shop:${notification.shopId}`).emit('notification:new', notification);
    }
  } catch (err) {
    console.error('[Realtime] Failed to emit notification event:', err);
  }
}

export interface RealtimeOrderPayload {
  eventId: string;
  orderId: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  fulfillmentType: string;
  deliveryAddress?: Record<string, any> | null;
  items: Array<{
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
  }>;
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
  statusHistory?: Array<{
    status: string;
    note?: string | null;
    updatedByUserId?: string | null;
    timestamp: Date | string;
  }>;
  acceptedAt?: Date | string | null;
  preparingAt?: Date | string | null;
  readyAt?: Date | string | null;
  outForDeliveryAt?: Date | string | null;
  deliveredAt?: Date | string | null;
  rejectedAt?: Date | string | null;
  cancelledAt?: Date | string | null;
  acknowledgedAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt?: Date | string;
}

/**
 * Emits `order:created` strictly to the matching shop room (`shop:{shopId}`)
 * and a summary payload (without leaking customer phone unnecessarily) to admin rooms.
 * MongoDB persistence must succeed BEFORE calling this helper.
 */
export function emitOrderCreated(payload: RealtimeOrderPayload): { emitted: boolean; shopRoomSize: number } {
  if (!ioInstance) return { emitted: false, shopRoomSize: 0 };
  try {
    const shopRoom = `shop:${payload.shopId}`;
    const roomSockets = ioInstance.sockets.adapter.rooms.get(shopRoom);
    const shopRoomSize = roomSockets ? roomSockets.size : 0;

    // Emit full authorized Swiggy-style alert payload ONLY to the target shop room
    ioInstance.to(shopRoom).emit('order:created', payload);

    // Emit admin summary to Super Admin monitoring room
    const adminSummary = {
      ...payload,
      customerPhone: undefined,
      deliveryAddress: payload.deliveryAddress
        ? {
            city: payload.deliveryAddress.city,
            locality: payload.deliveryAddress.locality,
            pincode: payload.deliveryAddress.pincode,
          }
        : null,
    };
    ioInstance.to('super_admin').emit('order:created', adminSummary);

    return { emitted: true, shopRoomSize };
  } catch (err) {
    console.error('[Realtime] Failed to emit order:created:', err);
    return { emitted: false, shopRoomSize: 0 };
  }
}

/**
 * Emits `order:updated` to target shop + admin rooms and
 * `customer:order-updated` strictly to the owning customer room (`user:{customerId}`).
 */
export function emitOrderUpdated(payload: RealtimeOrderPayload): boolean {
  if (!ioInstance) return false;
  try {
    ioInstance.to(`shop:${payload.shopId}`).emit('order:updated', payload);
    ioInstance.to(`user:${payload.customerId}`).emit('customer:order-updated', {
      eventId: payload.eventId,
      orderId: payload.orderId,
      orderNumber: payload.orderNumber,
      shopId: payload.shopId,
      shopName: payload.shopName,
      status: payload.status,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentStatus,
      fulfillmentType: payload.fulfillmentType,
      totalAmount: payload.totalAmount,
      cancellationReason: payload.cancellationReason || null,
      statusHistory: payload.statusHistory || [],
      acceptedAt: payload.acceptedAt || null,
      preparingAt: payload.preparingAt || null,
      readyAt: payload.readyAt || null,
      outForDeliveryAt: payload.outForDeliveryAt || null,
      deliveredAt: payload.deliveredAt || null,
      rejectedAt: payload.rejectedAt || null,
      cancelledAt: payload.cancelledAt || null,
      updatedAt: payload.updatedAt || new Date().toISOString(),
    });
    ioInstance.to('super_admin').emit('order:updated', {
      ...payload,
      customerPhone: undefined,
      deliveryAddress: payload.deliveryAddress
        ? {
            city: payload.deliveryAddress.city,
            locality: payload.deliveryAddress.locality,
            pincode: payload.deliveryAddress.pincode,
          }
        : null,
    });
    return true;
  } catch (err) {
    console.error('[Realtime] Failed to emit order:updated:', err);
    return false;
  }
}
