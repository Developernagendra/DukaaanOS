import { uuidv4 } from '../../config/database.js';
import {
  NotificationModel,
  NotificationRecipientRole,
  NotificationSoundCategory,
  NotificationType,
  ShopMemberModel,
} from '../../models/index.js';
import { emitNotificationEvent } from '../../services/realtime.js';

export interface DispatchNotificationInput {
  userId?: string | null;
  shopId?: string | null;
  recipientRole: NotificationRecipientRole;
  title: string;
  message: string;
  type: NotificationType;
  soundCategory?: NotificationSoundCategory;
  priority?: 'LOW' | 'NORMAL' | 'HIGH';
  eventKey?: string | null;
  link?: string | null;
  metadata?: Record<string, any> | null;
}

function inferSoundCategory(
  type: NotificationType,
  recipientRole?: NotificationRecipientRole
): NotificationSoundCategory {
  if (type === 'SHOP' || type === 'VERIFICATION') return 'SHOP_REGISTRATION';
  if (type === 'ORDER' || type === 'PAYMENT' || type === 'REFUND') {
    return recipientRole === 'ADMIN' ? 'ADMIN_ORDER' : 'ORDER';
  }
  if (type === 'SUPPORT') return 'SUPPORT';
  return 'GENERAL';
}

function serializeNotification(doc: any) {
  return {
    id: String(doc._id || doc.id),
    userId: doc.userId || null,
    shopId: doc.shopId || null,
    recipientRole: doc.recipientRole || 'ALL',
    title: doc.title,
    message: doc.message,
    type: doc.type,
    soundCategory: doc.soundCategory || inferSoundCategory(doc.type, doc.recipientRole),
    priority: doc.priority || 'NORMAL',
    link: doc.link || null,
    metadata: doc.metadata || null,
    isRead: Boolean(doc.isRead),
    createdAt: doc.createdAt,
  };
}

/**
 * Persists a notification idempotently (via eventKey when provided)
 * and broadcasts it over Socket.IO ONLY to authorized recipient rooms.
 */
export async function dispatchNotification(input: DispatchNotificationInput) {
  const soundCategory = input.soundCategory || inferSoundCategory(input.type, input.recipientRole);

  if (input.eventKey) {
    const existing = await NotificationModel.findOne({ eventKey: input.eventKey }).lean();
    if (existing) {
      return { created: false, notification: serializeNotification(existing) };
    }
  }

  try {
    const createdDoc = await NotificationModel.create({
      _id: uuidv4(),
      userId: input.userId || null,
      shopId: input.shopId || null,
      recipientRole: input.recipientRole,
      title: input.title,
      message: input.message,
      type: input.type,
      soundCategory,
      priority: input.priority || 'NORMAL',
      eventKey: input.eventKey || null,
      link: input.link || null,
      metadata: input.metadata || null,
      isRead: false,
    });

    const serialized = serializeNotification(createdDoc.toObject());
    emitNotificationEvent(serialized);
    return { created: true, notification: serialized };
  } catch (err: any) {
    // Handle concurrent duplicate eventKey race safely (Mongo E11000)
    if (err?.code === 11000 && input.eventKey) {
      const existing = await NotificationModel.findOne({ eventKey: input.eventKey }).lean();
      if (existing) {
        return { created: false, notification: serializeNotification(existing) };
      }
    }
    throw err;
  }
}

async function buildUserScopeFilter(user: { id: string; isSuperAdmin?: boolean; accountType?: string }) {
  const orClauses: any[] = [{ userId: user.id }];

  if (user.isSuperAdmin) {
    orClauses.push({ recipientRole: 'ADMIN' });
  } else {
    const memberships = await ShopMemberModel.find({
      userId: user.id,
      status: 'ACTIVE',
    })
      .select('shopId')
      .lean();
    const shopIds = memberships.map((m) => String(m.shopId)).filter(Boolean);
    if (shopIds.length > 0) {
      orClauses.push({
        shopId: { $in: shopIds },
        recipientRole: { $in: ['SHOPKEEPER', 'ALL'] },
      });
    }
  }

  return { $or: orClauses };
}

export async function listNotificationsForUser(
  user: { id: string; isSuperAdmin?: boolean; accountType?: string },
  query: { page?: number; limit?: number; unreadOnly?: boolean; type?: string }
) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 25, 1), 100);
  const skip = (page - 1) * limit;

  const baseScope = await buildUserScopeFilter(user);
  const filter: any = { ...baseScope };

  if (query.unreadOnly) filter.isRead = false;
  if (query.type && query.type !== 'ALL') filter.type = query.type.toUpperCase();

  const [items, total, unreadCount] = await Promise.all([
    NotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments({ ...baseScope, isRead: false }),
  ]);

  return {
    items: items.map(serializeNotification),
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function setNotificationReadState(
  user: { id: string; isSuperAdmin?: boolean; accountType?: string },
  notificationId: string,
  isRead: boolean
) {
  const baseScope = await buildUserScopeFilter(user);
  const res = await NotificationModel.updateOne(
    { _id: notificationId, ...baseScope },
    { $set: { isRead } }
  );
  if (res.matchedCount === 0) {
    const err: any = new Error('Notification not found.');
    err.statusCode = 404;
    throw err;
  }
  return { id: notificationId, isRead };
}

export async function markAllNotificationsReadForUser(user: {
  id: string;
  isSuperAdmin?: boolean;
  accountType?: string;
}) {
  const baseScope = await buildUserScopeFilter(user);
  const res = await NotificationModel.updateMany(
    { ...baseScope, isRead: false },
    { $set: { isRead: true } }
  );
  return { modifiedCount: res.modifiedCount || 0 };
}

export async function deleteNotificationForUser(
  user: { id: string; isSuperAdmin?: boolean; accountType?: string },
  notificationId: string
) {
  const baseScope = await buildUserScopeFilter(user);
  const res = await NotificationModel.deleteOne({ _id: notificationId, ...baseScope });
  if (res.deletedCount === 0) {
    const err: any = new Error('Notification not found.');
    err.statusCode = 404;
    throw err;
  }
  return { id: notificationId, deleted: true };
}
