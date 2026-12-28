import {
  AuditLogModel,
  CouponModel,
  CustomerModel,
  MarketplaceOrderModel,
  NotificationModel,
  ProductModel,
  RefundRequestModel,
  ShopModel,
  StockMovementModel,
  UserModel,
} from '../../models/index.js';
import { toDecimal128, toNumber, uuidv4, withTransaction } from '../../config/database.js';
import { dispatchNotification } from '../notifications/notifications.service.js';
import { emitNotificationEvent, emitOrderUpdated } from '../../services/realtime.js';

function serializeShopOrder(o: any, shopName: string, user?: any) {
  return {
    id: String(o._id || o.id),
    orderNumber: o.orderNumber,
    customerId: o.customerId,
    shopId: o.shopId,
    shopName,
    customerName: o.deliveryAddress?.recipientName || user?.name || 'Customer',
    customerPhone: o.deliveryAddress?.phone || user?.phone || '',
    fulfillmentType: o.fulfillmentType,
    deliveryAddress: o.deliveryAddress || null,
    items: (o.items || []).map((it: any) => ({
      productId: it.productId,
      productName: it.productName,
      unit: it.unit,
      imageUrl: it.imageUrl || null,
      quantity: toNumber(it.quantity),
      unitPrice: toNumber(it.unitPrice),
      lineTotal: toNumber(it.totalPrice),
      variantId: it.variantId || null,
      size: it.size || null,
      colour: it.colour || null,
    })),
    subtotal: toNumber(o.subtotal),
    discountAmount: toNumber(o.discountAmount),
    couponCode: o.couponCode || null,
    deliveryFee: toNumber(o.deliveryFee),
    platformFee: toNumber(o.platformFee),
    totalAmount: toNumber(o.totalAmount),
    commissionRate: Number(o.commissionRate || 0),
    commissionAmount: toNumber(o.commissionAmount),
    netShopPayout: toNumber(o.netShopPayout),
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    status: o.status,
    statusHistory: o.statusHistory || [],
    customerNotes: o.customerNotes || null,
    cancellationReason: o.cancellationReason || null,
    acceptedAt: o.acceptedAt || null,
    preparingAt: o.preparingAt || null,
    readyAt: o.readyAt || null,
    outForDeliveryAt: o.outForDeliveryAt || null,
    deliveredAt: o.deliveredAt || null,
    rejectedAt: o.rejectedAt || null,
    cancelledAt: o.cancelledAt || null,
    acknowledgedAt: o.acknowledgedAt || null,
    notificationStatus: o.notificationStatus || 'PENDING',
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

export async function listShopOrders(
  shopId: string,
  query: {
    status?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  }
) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const filter: any = { shopId };

  if (query.status && query.status !== 'ALL') {
    const tokens = query.status
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    if (tokens.includes('NEW') && !tokens.includes('PENDING')) {
      tokens.push('PENDING');
    }
    filter.status = tokens.length === 1 ? tokens[0] : { $in: tokens };
  }

  if (query.dateFrom || query.dateTo) {
    const range: Record<string, Date> = {};
    if (query.dateFrom) {
      const d = new Date(query.dateFrom);
      if (!Number.isNaN(d.getTime())) range.$gte = d;
    }
    if (query.dateTo) {
      const d = new Date(query.dateTo);
      if (!Number.isNaN(d.getTime())) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(query.dateTo.trim())) {
          d.setHours(23, 59, 59, 999);
        }
        range.$lte = d;
      }
    }
    if (Object.keys(range).length > 0) {
      filter.createdAt = range;
    }
  }

  if (query.search?.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(escaped, 'i');
    const matchingUsers = await UserModel.find({
      $or: [{ name: rx }, { phone: rx }],
    })
      .select('_id')
      .limit(50)
      .lean();
    const userIds = matchingUsers.map((u: any) => String(u._id));
    filter.$or = [
      { orderNumber: rx },
      { 'deliveryAddress.recipientName': rx },
      { 'deliveryAddress.phone': rx },
      ...(userIds.length > 0 ? [{ customerId: { $in: userIds } }] : []),
    ];
  }

  const [shop, orders, total, summaryAgg] = await Promise.all([
    ShopModel.findById(shopId).select('_id name').lean(),
    MarketplaceOrderModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    MarketplaceOrderModel.countDocuments(filter),
    MarketplaceOrderModel.aggregate([
      { $match: { shopId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const customerIds = Array.from(new Set(orders.map((o: any) => o.customerId)));
  const users = customerIds.length
    ? await UserModel.find({ _id: { $in: customerIds } }).select('_id name phone').lean()
    : [];
  const userMap = new Map((users as any[]).map((u) => [u._id, u]));

  const countsByStatus: Record<string, number> = {};
  for (const row of summaryAgg as any[]) {
    countsByStatus[row._id] = row.count;
  }
  const newCount = (countsByStatus.PENDING || 0) + (countsByStatus.NEW || 0);
  countsByStatus.NEW_COMBINED = newCount;
  countsByStatus.CANCELLED_REJECTED = (countsByStatus.CANCELLED || 0) + (countsByStatus.REJECTED || 0);

  return {
    items: orders.map((o: any) => serializeShopOrder(o, shop?.name || 'Store', userMap.get(o.customerId))),
    countsByStatus,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getShopOrderById(shopId: string, orderId: string) {
  const [order, shop] = await Promise.all([
    MarketplaceOrderModel.findOne({ _id: orderId, shopId }).lean(),
    ShopModel.findById(shopId).select('_id name').lean(),
  ]);
  if (!order) {
    const err: any = new Error('Marketplace order not found for this shop.');
    err.statusCode = 404;
    throw err;
  }
  const user = await UserModel.findById(order.customerId).select('_id name phone').lean();
  return serializeShopOrder(order, shop?.name || 'Store', user);
}

export async function acknowledgeShopOrder(shopId: string, userId: string, orderId: string) {
  const order = await MarketplaceOrderModel.findOneAndUpdate(
    { _id: orderId, shopId, acknowledgedAt: null },
    { $set: { acknowledgedAt: new Date() } },
    { returnDocument: 'after' }
  ).lean();
  if (!order) {
    const existing = await MarketplaceOrderModel.findOne({ _id: orderId, shopId }).lean();
    if (!existing) {
      const err: any = new Error('Marketplace order not found for this shop.');
      err.statusCode = 404;
      throw err;
    }
    return { id: String(existing._id), acknowledgedAt: existing.acknowledgedAt, alreadyAcknowledged: true };
  }
  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId,
    action: 'MARKETPLACE_ORDER_ACKNOWLEDGED',
    entity: 'MarketplaceOrder',
    entityId: orderId,
    details: { orderNumber: order.orderNumber },
  }).catch(() => {});
  return { id: String(order._id), acknowledgedAt: order.acknowledgedAt, alreadyAcknowledged: false };
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  NEW: ['ACCEPTED', 'REJECTED'],
  PENDING: ['ACCEPTED', 'REJECTED'],
  PAYMENT_PENDING: ['ACCEPTED', 'REJECTED', 'CANCELLED', 'PAYMENT_FAILED'],
  PAYMENT_FAILED: ['CANCELLED', 'REJECTED'],
  ACCEPTED: ['PREPARING', 'READY', 'REJECTED'],
  PREPARING: ['READY'],
  READY: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  REJECTED: [],
};

export async function updateShopOrderStatus(
  shopId: string,
  userId: string,
  orderId: string,
  input: {
    status:
      | 'ACCEPTED'
      | 'PREPARING'
      | 'READY'
      | 'OUT_FOR_DELIVERY'
      | 'DELIVERED'
      | 'REJECTED'
      | 'CANCELLED'
      | 'PAYMENT_FAILED';
    note?: string;
    markPaid?: boolean;
  }
) {
  return withTransaction(async (session) => {
    const [order, shop] = await Promise.all([
      MarketplaceOrderModel.findOne({ _id: orderId, shopId }).session(session),
      ShopModel.findById(shopId).select('_id name').lean(),
    ]);
    if (!order) {
      const err: any = new Error('Marketplace order not found for this shop.');
      err.statusCode = 404;
      throw err;
    }

    if (order.status === input.status) {
      const err: any = new Error(`Order is already marked ${input.status.replace(/_/g, ' ')}.`);
      err.statusCode = 409;
      throw err;
    }

    const allowedNext = VALID_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(input.status)) {
      const err: any = new Error(`Cannot transition order from ${order.status} to ${input.status}.`);
      err.statusCode = 400;
      throw err;
    }

    if (input.status === 'OUT_FOR_DELIVERY' && order.fulfillmentType === 'PICKUP') {
      const err: any = new Error('Pickup orders cannot be marked Out for Delivery.');
      err.statusCode = 400;
      throw err;
    }

    const previousPaymentStatus = order.paymentStatus;
    const now = new Date();

    if (input.status === 'REJECTED' || input.status === 'CANCELLED') {
      for (const item of order.items as any[]) {
        const qty = toNumber(item.quantity);
        const restored = item.variantId
          ? await ProductModel.findOneAndUpdate(
              { _id: item.productId, shopId, 'variants.id': item.variantId },
              { $inc: { 'variants.$.stock': qty, currentStock: qty } },
              { session: session || undefined, returnDocument: 'after' }
            ).lean()
          : await ProductModel.findOneAndUpdate(
              { _id: item.productId, shopId },
              { $inc: { currentStock: qty } },
              { session: session || undefined, returnDocument: 'after' }
            ).lean();
        const newStock = restored ? toNumber(restored.currentStock) : qty;
        const prevStock = Math.max(0, newStock - qty);
        await StockMovementModel.create(
          [
            {
              _id: uuidv4(),
              shopId,
              productId: item.productId,
              type: 'RETURN_IN',
              quantity: toDecimal128(qty),
              previousStock: toDecimal128(prevStock),
              newStock: toDecimal128(newStock),
              reason: `Shop ${input.status.toLowerCase()} order ${order.orderNumber}`,
              referenceType: 'MarketplaceOrder',
              referenceId: order._id,
              createdByUserId: userId,
            },
          ],
          session ? { session } : {}
        );
      }
      order.cancellationReason =
        input.note || (input.status === 'REJECTED' ? 'Rejected by store' : 'Cancelled by store');
      if (order.paymentStatus === 'PAID') {
        order.paymentStatus = 'REFUNDED';
      }
    }

    order.status = input.status;
    if (!order.acknowledgedAt && ['ACCEPTED', 'REJECTED'].includes(input.status)) {
      order.acknowledgedAt = now;
    }
    if (input.status === 'ACCEPTED') order.acceptedAt = now;
    if (input.status === 'PREPARING') order.preparingAt = now;
    if (input.status === 'READY') order.readyAt = now;
    if (input.status === 'OUT_FOR_DELIVERY') order.outForDeliveryAt = now;
    if (input.status === 'DELIVERED') order.deliveredAt = now;
    if (input.status === 'REJECTED') order.rejectedAt = now;
    if (input.status === 'CANCELLED') order.cancelledAt = now;
    if (input.status === 'PAYMENT_FAILED') order.paymentStatus = 'FAILED';

    // Never auto-mark online Razorpay/UPI payments as PAID without verified confirmation unless explicitly COD delivered
    if (
      (input.status === 'DELIVERED' && order.paymentMethod === 'COD') ||
      (input.markPaid && order.paymentMethod === 'COD')
    ) {
      order.paymentStatus = 'PAID';
    }
    order.statusHistory.push({
      status: input.status,
      note: input.note || `Marked ${input.status.replace(/_/g, ' ')} by store`,
      timestamp: now,
      updatedByUserId: userId,
    });
    await order.save({ session: session || undefined });

    if (order.shopCustomerId) {
      const cust = await CustomerModel.findOne({ _id: order.shopCustomerId, shopId }).session(session);
      if (cust) {
        const orderAmt = toNumber(order.totalAmount);
        if (input.status === 'REJECTED' || input.status === 'CANCELLED') {
          cust.totalPurchases = Math.max(0, Math.round(((cust.totalPurchases || 0) - orderAmt) * 100) / 100);
          cust.onlineOrdersCount = Math.max(0, (cust.onlineOrdersCount || 0) - 1);
          if (previousPaymentStatus === 'PENDING') {
            cust.pendingOrderAmount = Math.max(0, Math.round(((cust.pendingOrderAmount || 0) - orderAmt) * 100) / 100);
          }
          await cust.save({ session: session || undefined });
        } else if (previousPaymentStatus === 'PENDING' && order.paymentStatus === 'PAID') {
          cust.pendingOrderAmount = Math.max(0, Math.round(((cust.pendingOrderAmount || 0) - orderAmt) * 100) / 100);
          await cust.save({ session: session || undefined });
        }
      }
    }

    const shopName = shop?.name || 'Store';
    const customerNotif = {
      _id: uuidv4(),
      userId: order.customerId,
      shopId,
      recipientRole: 'CUSTOMER' as const,
      title: `Order ${order.orderNumber}: ${input.status.replace(/_/g, ' ')}`,
      message: input.note || `Your order with ${shopName} is now ${input.status.toLowerCase().replace(/_/g, ' ')}.`,
      type: 'ORDER' as const,
      soundCategory: 'ORDER' as const,
      priority: 'HIGH' as const,
      eventKey: `order:status:${order._id}:${input.status}`,
      link: `/marketplace/orders/${order._id}`,
      metadata: {
        orderId: String(order._id),
        orderNumber: order.orderNumber,
        shopId,
        shopName,
        status: input.status,
        totalAmount: toNumber(order.totalAmount),
        paymentStatus: order.paymentStatus,
      },
      isRead: false,
    };
    const existingNotif = await NotificationModel.findOne({ eventKey: customerNotif.eventKey })
      .session(session)
      .lean();
    if (!existingNotif) {
      await NotificationModel.create([customerNotif], session ? { session } : {});
    }

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId,
          userId,
          action: `MARKETPLACE_ORDER_${input.status}`,
          entity: 'MarketplaceOrder',
          entityId: order._id,
          details: { status: input.status, note: input.note },
        },
      ],
      session ? { session } : {}
    );

    const customerUser = await UserModel.findById(order.customerId).select('_id name phone').lean();
    const result = serializeShopOrder(order.toJSON(), shopName, customerUser);
    return { result, rt: existingNotif ? null : customerNotif };
  }).then(({ result, rt }) => {
    emitOrderUpdated({
      eventId: `order:updated:${result.id}:${result.status}:${result.updatedAt || Date.now()}`,
      orderId: result.id,
      orderNumber: result.orderNumber,
      shopId: result.shopId,
      shopName: result.shopName,
      customerId: result.customerId,
      customerName: result.customerName,
      customerPhone: result.customerPhone,
      fulfillmentType: result.fulfillmentType,
      deliveryAddress: result.deliveryAddress,
      items: result.items,
      subtotal: result.subtotal,
      discountAmount: result.discountAmount,
      couponCode: result.couponCode,
      deliveryFee: result.deliveryFee,
      platformFee: result.platformFee,
      totalAmount: result.totalAmount,
      paymentMethod: result.paymentMethod,
      paymentStatus: result.paymentStatus,
      status: result.status,
      customerNotes: result.customerNotes,
      cancellationReason: result.cancellationReason,
      statusHistory: result.statusHistory,
      acceptedAt: result.acceptedAt,
      preparingAt: result.preparingAt,
      readyAt: result.readyAt,
      outForDeliveryAt: result.outForDeliveryAt,
      deliveredAt: result.deliveredAt,
      rejectedAt: result.rejectedAt,
      cancelledAt: result.cancelledAt,
      acknowledgedAt: result.acknowledgedAt,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    });

    if (rt) {
      emitNotificationEvent({
        id: rt._id,
        userId: rt.userId,
        shopId: rt.shopId,
        recipientRole: rt.recipientRole,
        title: rt.title,
        message: rt.message,
        type: rt.type,
        soundCategory: rt.soundCategory,
        priority: rt.priority,
        link: rt.link,
        metadata: rt.metadata,
        isRead: false,
        createdAt: new Date(),
      });
    }
    return result;
  });
}

export async function listShopCoupons(shopId: string) {
  const coupons = await CouponModel.find({ shopId }).sort({ createdAt: -1 }).lean();
  return coupons.map((c: any) => ({
    id: c._id,
    code: c.code,
    title: c.description || c.code,
    description: c.description || null,
    discountType: c.discountType,
    discountValue: toNumber(c.discountValue),
    minOrderAmount: toNumber(c.minOrderAmount),
    maxDiscountAmount: c.maxDiscount != null ? toNumber(c.maxDiscount) : null,
    usageLimit: c.usageLimit ?? null,
    usedCount: c.usedCount || 0,
    isActive: Boolean(c.isActive),
    expiresAt: c.expiresAt || null,
    createdAt: c.createdAt,
  }));
}

export async function createShopCoupon(shopId: string, userId: string, input: any) {
  const code = input.code.trim().toUpperCase();
  const exists = await CouponModel.findOne({ code }).lean();
  if (exists) {
    throw new Error(`Coupon code "${code}" already exists.`);
  }

  const desc = input.description?.trim()
    ? `${input.title.trim()} — ${input.description.trim()}`
    : input.title.trim();

  const created = await CouponModel.create({
    _id: uuidv4(),
    code,
    description: desc,
    discountType: input.discountType,
    discountValue: Number(input.discountValue),
    minOrderAmount: Number(input.minOrderAmount ?? 0),
    maxDiscount: input.maxDiscountAmount != null ? Number(input.maxDiscountAmount) : null,
    shopId,
    usageLimit: input.usageLimit ?? null,
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    isActive: true,
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId,
    action: 'SHOP_COUPON_CREATED',
    entity: 'Coupon',
    entityId: created._id,
    details: { code: created.code },
  });

  return {
    id: created._id,
    code: created.code,
    title: created.description || created.code,
    discountType: created.discountType,
    discountValue: toNumber(created.discountValue),
    minOrderAmount: toNumber(created.minOrderAmount),
    isActive: created.isActive,
  };
}

export async function deleteShopCoupon(shopId: string, couponId: string) {
  const deleted = await CouponModel.findOneAndDelete({ _id: couponId, shopId });
  if (!deleted) throw new Error('Coupon not found for this shop.');
  return { deleted: true };
}

export async function listShopRefunds(shopId: string) {
  const refunds = await RefundRequestModel.find({ shopId }).sort({ createdAt: -1 }).lean();
  const orderIds = refunds.map((r: any) => r.orderId);
  const customerIds = refunds.map((r: any) => r.customerId);
  const [orders, users] = await Promise.all([
    orderIds.length
      ? MarketplaceOrderModel.find({ _id: { $in: orderIds } }).select('_id orderNumber deliveryAddress totalAmount').lean()
      : [],
    customerIds.length ? UserModel.find({ _id: { $in: customerIds } }).select('_id name').lean() : [],
  ]);
  const orderMap = new Map((orders as any[]).map((o) => [o._id, o]));
  const userMap = new Map((users as any[]).map((u) => [u._id, u]));

  return refunds.map((r: any) => {
    const o = orderMap.get(r.orderId);
    const u = userMap.get(r.customerId);
    return {
      id: r._id,
      orderId: r.orderId,
      orderNumber: o?.orderNumber || r.orderId,
      customerName: o?.deliveryAddress?.recipientName || u?.name || 'Customer',
      amount: toNumber(r.amount),
      reason: r.reason,
      status: r.status,
      resolutionNote: r.adminNotes || null,
      createdAt: r.createdAt,
    };
  });
}

export async function resolveShopRefund(
  shopId: string,
  userId: string,
  refundId: string,
  input: { status: 'APPROVED' | 'REJECTED' | 'PROCESSED'; resolutionNote?: string }
) {
  const refund = await RefundRequestModel.findOne({ _id: refundId, shopId });
  if (!refund) throw new Error('Refund request not found for this shop.');

  refund.status = input.status;
  refund.adminNotes = input.resolutionNote || null;
  refund.processedByUserId = userId;
  refund.processedAt = new Date();
  await refund.save();

  if (input.status === 'PROCESSED' || input.status === 'APPROVED') {
    await MarketplaceOrderModel.updateOne(
      { _id: refund.orderId, shopId, paymentStatus: 'PAID' },
      { $set: { paymentStatus: 'REFUNDED' } }
    );
  }

  await dispatchNotification({
    userId: refund.customerId,
    shopId,
    recipientRole: 'CUSTOMER',
    title: `Refund ${input.status.toLowerCase()}`,
    message: input.resolutionNote || `Your refund request of ₹${toNumber(refund.amount).toFixed(2)} was ${input.status.toLowerCase()}.`,
    type: 'REFUND',
    soundCategory: 'ORDER',
    eventKey: `refund:${refund._id}:${input.status}`,
    link: `/marketplace/orders/${refund.orderId}`,
  }).catch(() => {});

  return {
    id: refund._id,
    status: refund.status,
    resolutionNote: refund.adminNotes,
  };
}
