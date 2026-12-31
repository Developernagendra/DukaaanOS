import crypto from 'crypto';
import {
  AuditLogModel,
  CategoryModel,
  CouponModel,
  CustomerModel,
  MarketplaceCartModel,
  MarketplaceOrderModel,
  NotificationModel,
  PlatformSettingsModel,
  ProductModel,
  RefundRequestModel,
  ReviewModel,
  ShopMemberModel,
  ShopModel,
  StockMovementModel,
  SubscriptionPlanModel,
  SupportTicketModel,
  UserModel,
  WishlistModel,
} from '../../models/index.js';
import { normalizePhone } from '../auth/auth.validation.js';
import { ensureDefaultPlansAndSettings } from '../founder/founder.service.js';
import { toDecimal128, toNumber, uuidv4, withTransaction } from '../../config/database.js';
import { dispatchNotification } from '../notifications/notifications.service.js';
import { emitNotificationEvent, emitOrderCreated, emitOrderUpdated } from '../../services/realtime.js';

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeShopPublic(s: any) {
  return {
    id: s._id,
    slug: s.slug || s._id,
    name: s.name,
    category: s.category || 'General Store',
    description: s.description || null,
    address: s.address || null,
    city: s.city || null,
    state: s.state || null,
    pincode: s.pincode || null,
    phone: s.phone,
    bannerUrl: s.bannerUrl || null,
    logoUrl: s.logoUrl || null,
    isVerified: Boolean(s.isVerified),
    verificationStatus: s.verificationStatus || 'UNVERIFIED',
    verifiedAt: s.verifiedAt || null,
    isFeatured: Boolean(s.isFeatured),
    supportsDelivery: s.supportsDelivery !== false,
    supportsPickup: s.supportsPickup !== false,
    deliveryFee: toNumber(s.deliveryFee),
    minOrderAmount: toNumber(s.minOrderAmount),
    isOpen: s.isOpen !== false,
    ratingAvg: Number(s.ratingAvg || 0),
    ratingCount: Number(s.ratingCount || 0),
    createdAt: s.createdAt,
  };
}

function serializeProductPublic(p: any, shopMap?: Map<string, any>, categoryMap?: Map<string, string>) {
  const sellingPrice = toNumber(p.sellingPrice);
  const mrp = p.mrp != null ? toNumber(p.mrp) : null;
  const currentStock = toNumber(p.currentStock);
  const shop = shopMap?.get(p.shopId);

  return {
    id: p._id,
    shopId: p.shopId,
    name: p.name,
    description: p.description || null,
    unit: p.unit,
    sellingPrice,
    mrp,
    discountPercent: mrp && mrp > sellingPrice ? Math.round(((mrp - sellingPrice) / mrp) * 100) : 0,
    currentStock,
    inStock: currentStock > 0,
    imageUrl: p.imageUrl || null,
    images: Array.isArray(p.images) ? p.images : [],
    tags: Array.isArray(p.tags) ? p.tags : [],
    productAttributes: p.productAttributes && typeof p.productAttributes === 'object' ? p.productAttributes : {},
    variants: Array.isArray(p.variants) ? p.variants : [],
    sizeChart: p.sizeChart && typeof p.sizeChart === 'object' ? p.sizeChart : null,
    isFeatured: Boolean(p.isFeatured),
    ratingAvg: Number(p.ratingAvg || 0),
    ratingCount: Number(p.ratingCount || 0),
    categoryName: p.categoryId && categoryMap ? categoryMap.get(p.categoryId) || null : null,
    shop: shop
      ? {
          id: shop._id,
          name: shop.name,
          category: shop.category || 'General Store',
          city: shop.city || null,
          pincode: shop.pincode || null,
          isVerified: Boolean(shop.isVerified),
          isOpen: shop.isOpen !== false,
          supportsDelivery: shop.supportsDelivery !== false,
          supportsPickup: shop.supportsPickup !== false,
          deliveryFee: toNumber(shop.deliveryFee),
        }
      : null,
  };
}

function serializeOrder(o: any, shopName: string, user?: any) {
  return {
    id: o._id,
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
    razorpayOrderId: o.razorpayOrderId || null,
    razorpayPaymentId: o.razorpayPaymentId || null,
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

// ---------------------------------------------------------------------------
// PUBLIC DISCOVERY (with short 20s TTL read cache to shield MongoDB under burst traffic)
// ---------------------------------------------------------------------------

const PUBLIC_CACHE_TTL_MS = 20_000;
let homeCache: { data: any; expiresAt: number } | null = null;
let homeInFlight: Promise<any> | null = null;
let featuredShopsCache: { data: any; expiresAt: number } | null = null;
let featuredShopsInFlight: Promise<any> | null = null;

export function invalidateMarketplaceCache(): void {
  homeCache = null;
  featuredShopsCache = null;
}

export async function getMarketplaceHome() {
  if (homeCache && Date.now() < homeCache.expiresAt) {
    return homeCache.data;
  }
  if (homeInFlight) {
    return homeInFlight;
  }
  homeInFlight = computeMarketplaceHome().finally(() => {
    homeInFlight = null;
  });
  return homeInFlight;
}

async function computeMarketplaceHome() {
  const activeShopFilter = { isSuspended: { $ne: true }, isDeleted: { $ne: true } };
  const featuredShopFilter = {
    isFeatured: true,
    isSuspended: { $ne: true },
    isDeleted: { $ne: true },
    isMarketplaceVisible: { $ne: false },
    verificationStatus: 'VERIFIED' as const,
    isVerified: true,
  };

  const [featuredShopsRaw, categoriesAgg, citiesAgg, activeCoupons, activeShopsMinimal] =
    await Promise.all([
      ShopModel.find(featuredShopFilter)
        .sort({ featuredOrder: 1, featuredAt: -1, createdAt: -1 })
        .limit(10)
        .lean(),
      ShopModel.aggregate([
        { $match: activeShopFilter },
        { $group: { _id: { $ifNull: ['$category', 'General Store'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]),
      ShopModel.aggregate([
        { $match: { ...activeShopFilter, city: { $nin: [null, ''] } } },
        { $group: { _id: '$city', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]),
      CouponModel.find({
        isActive: true,
        shopId: null,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      })
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      ShopModel.find(activeShopFilter)
        .select('_id name city pincode isVerified isOpen supportsDelivery supportsPickup deliveryFee')
        .lean(),
    ]);

  const activeShopsCount = activeShopsMinimal.length;
  const shopMap = new Map(activeShopsMinimal.map((s: any) => [s._id, s]));
  const activeShopIds = Array.from(shopMap.keys());
  const publicProductFilter = {
    shopId: { $in: activeShopIds },
    isActive: true,
    isMarketplaceListed: { $ne: false },
    moderationStatus: 'APPROVED' as const,
    currentStock: { $gt: 0 },
  };

  const [productsRaw, listedProductsCount] = await Promise.all([
    ProductModel.find(publicProductFilter)
      .select('_id shopId name categoryId unit sellingPrice mrp currentStock imageUrl images isFeatured ratingAvg ratingCount variants createdAt')
      .sort({ isFeatured: -1, ratingAvg: -1, currentStock: -1, createdAt: -1 })
      .limit(12)
      .lean(),
    ProductModel.countDocuments(publicProductFilter),
  ]);

  const catIds = productsRaw.map((p: any) => p.categoryId).filter((id): id is string => Boolean(id));
  const categories = catIds.length
    ? await CategoryModel.find({ _id: { $in: catIds } }).select('_id name').lean()
    : [];
  const categoryMap = new Map(categories.map((c: any) => [c._id, c.name]));

  const result = {
    stats: {
      totalShops: activeShopsCount,
      totalProducts: listedProductsCount,
    },
    categories: categoriesAgg.map((c: any) => ({ name: c._id, count: c.count })),
    cities: citiesAgg.map((c: any) => ({ city: c._id, count: c.count })),
    featuredShops: featuredShopsRaw.map(serializeShopPublic),
    featuredProducts: productsRaw.map((p: any) => serializeProductPublic(p, shopMap, categoryMap)),
    activeOffers: activeCoupons.map((c: any) => ({
      id: c._id,
      code: c.code,
      title: c.description || c.code,
      description: c.description || null,
      discountType: c.discountType,
      discountValue: toNumber(c.discountValue),
      minOrderAmount: toNumber(c.minOrderAmount),
      maxDiscountAmount: c.maxDiscount != null ? toNumber(c.maxDiscount) : null,
      expiresAt: c.expiresAt || null,
    })),
  };
  homeCache = { data: result, expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS };
  return result;
}

export async function getFeaturedPublicShops() {
  if (featuredShopsCache && Date.now() < featuredShopsCache.expiresAt) {
    return featuredShopsCache.data;
  }
  if (featuredShopsInFlight) {
    return featuredShopsInFlight;
  }
  featuredShopsInFlight = computeFeaturedPublicShops().finally(() => {
    featuredShopsInFlight = null;
  });
  return featuredShopsInFlight;
}

async function computeFeaturedPublicShops() {
  const featuredShopFilter = {
    isFeatured: true,
    isSuspended: { $ne: true },
    isDeleted: { $ne: true },
    isMarketplaceVisible: { $ne: false },
    verificationStatus: 'VERIFIED' as const,
    isVerified: true,
  };

  const shops = await ShopModel.find(featuredShopFilter)
    .sort({ featuredOrder: 1, featuredAt: -1, createdAt: -1 })
    .limit(10)
    .lean();

  const payload = {
    items: shops.map(serializeShopPublic),
    maxLimit: 10,
  };
  featuredShopsCache = { data: payload, expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS };
  return payload;
}

export async function listPublicShops(query: {
  q?: string;
  city?: string;
  pincode?: string;
  category?: string;
  verifiedOnly?: boolean;
  openOnly?: boolean;
  fulfillment?: 'delivery' | 'pickup';
  sort?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const filter: any = { isSuspended: { $ne: true } };

  if (query.q?.trim()) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [{ name: rx }, { description: rx }, { city: rx }, { category: rx }];
  }
  if (query.city?.trim()) {
    filter.city = new RegExp(escapeRegex(query.city.trim()), 'i');
  }
  if (query.pincode?.trim()) {
    filter.pincode = query.pincode.trim();
  }
  if (query.category?.trim() && query.category !== 'ALL') {
    filter.category = new RegExp(`^${escapeRegex(query.category.trim())}$`, 'i');
  }
  if (query.verifiedOnly) filter.isVerified = true;
  if (query.openOnly) filter.isOpen = { $ne: false };
  if (query.fulfillment === 'delivery') filter.supportsDelivery = { $ne: false };
  else if (query.fulfillment === 'pickup') filter.supportsPickup = { $ne: false };

  let sortObj: any = { isFeatured: -1, isVerified: -1, ratingAvg: -1, createdAt: -1 };
  if (query.sort === 'rating') sortObj = { ratingAvg: -1, ratingCount: -1 };
  else if (query.sort === 'newest') sortObj = { createdAt: -1 };

  const [shops, total] = await Promise.all([
    ShopModel.find(filter).sort(sortObj).skip((page - 1) * limit).limit(limit).lean(),
    ShopModel.countDocuments(filter),
  ]);

  return {
    items: shops.map(serializeShopPublic),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getPublicShopDetail(
  shopId: string,
  query: { q?: string; category?: string; inStockOnly?: boolean; page?: number; limit?: number }
) {
  const shop = await ShopModel.findOne({
    $or: [{ _id: shopId }, { slug: shopId }],
    isSuspended: { $ne: true },
    isDeleted: { $ne: true },
  }).lean();
  if (!shop) throw new Error('Shop not found.');

  const resolvedShopId = shop._id;
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(60, Math.max(1, Number(query.limit || 24)));

  const productFilter: any = {
    shopId: resolvedShopId,
    isActive: true,
    isMarketplaceListed: { $ne: false },
    moderationStatus: { $ne: 'REJECTED' },
  };
  if (query.q?.trim()) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    productFilter.$or = [{ name: rx }, { description: rx }, { tags: rx }];
  }
  if (query.inStockOnly) productFilter.currentStock = { $gt: 0 };

  const shopCategories = await CategoryModel.find({ shopId: resolvedShopId }).select('_id name').lean();
  const categoryMap = new Map(shopCategories.map((c: any) => [c._id, c.name]));

  if (query.category?.trim() && query.category !== 'ALL') {
    const matchedCat = shopCategories.find(
      (c: any) => c.name.toLowerCase() === query.category!.trim().toLowerCase()
    );
    if (matchedCat) productFilter.categoryId = matchedCat._id;
  }

  const shopMap = new Map([[resolvedShopId, shop]]);

  const [products, totalProducts, coupons, reviewsRaw] = await Promise.all([
    ProductModel.find(productFilter).sort({ isFeatured: -1, currentStock: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ProductModel.countDocuments(productFilter),
    CouponModel.find({
      isActive: true,
      $or: [{ shopId: resolvedShopId }, { shopId: null }],
      $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }],
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    ReviewModel.find({ shopId: resolvedShopId }).sort({ createdAt: -1 }).limit(15).lean(),
  ]);

  const reviewerIds = Array.from(new Set(reviewsRaw.map((r: any) => r.userId)));
  const reviewers = reviewerIds.length
    ? await UserModel.find({ _id: { $in: reviewerIds } }).select('_id name').lean()
    : [];
  const reviewerMap = new Map((reviewers as any[]).map((u) => [u._id, u.name]));

  return {
    shop: serializeShopPublic(shop),
    categories: shopCategories.map((c: any) => ({ id: c._id, name: c.name })),
    products: products.map((p: any) => serializeProductPublic(p, shopMap, categoryMap)),
    pagination: {
      page,
      limit,
      total: totalProducts,
      totalPages: Math.max(1, Math.ceil(totalProducts / limit)),
    },
    coupons: coupons.map((c: any) => ({
      id: c._id,
      code: c.code,
      title: c.description || c.code,
      description: c.description || null,
      discountType: c.discountType,
      discountValue: toNumber(c.discountValue),
      minOrderAmount: toNumber(c.minOrderAmount),
      scope: c.shopId ? 'SHOP' : 'PLATFORM',
    })),
    reviews: reviewsRaw.map((r: any) => ({
      id: r._id,
      customerName: reviewerMap.get(r.userId) || 'Customer',
      rating: r.rating,
      title: r.title || null,
      comment: r.comment || null,
      isVerifiedPurchase: Boolean(r.isVerifiedPurchase),
      createdAt: r.createdAt,
    })),
  };
}

export async function listPublicProducts(query: {
  q?: string;
  category?: string;
  shopId?: string;
  city?: string;
  pincode?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(60, Math.max(1, Number(query.limit || 24)));

  const shopFilter: any = { isSuspended: { $ne: true } };
  if (query.shopId) shopFilter._id = query.shopId;
  if (query.city?.trim()) shopFilter.city = new RegExp(escapeRegex(query.city.trim()), 'i');
  if (query.pincode?.trim()) shopFilter.pincode = query.pincode.trim();

  const eligibleShops = await ShopModel.find(shopFilter)
    .select('_id name city pincode category isVerified isOpen supportsDelivery supportsPickup deliveryFee')
    .lean();
  const shopMap = new Map(eligibleShops.map((s: any) => [s._id, s]));

  let filteredShopIds = eligibleShops.map((s: any) => s._id);
  let matchedCatIds: string[] = [];
  let matchedShopIds: string[] = [];

  if (query.category?.trim() && query.category !== 'ALL') {
    const rxCat = new RegExp(`^${escapeRegex(query.category.trim())}$`, 'i');
    const cats = await CategoryModel.find({ shopId: { $in: filteredShopIds }, name: rxCat }).select('_id shopId').lean();
    matchedCatIds = cats.map((c: any) => c._id);
    matchedShopIds = eligibleShops.filter((s: any) => s.category && rxCat.test(s.category)).map((s: any) => s._id);
    if (matchedCatIds.length === 0 && matchedShopIds.length === 0) {
      filteredShopIds = [];
    }
  }

  if (filteredShopIds.length === 0) {
    return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
  }

  const productFilter: any = {
    shopId: { $in: filteredShopIds },
    isActive: true,
    isMarketplaceListed: { $ne: false },
    moderationStatus: 'APPROVED' as const,
  };

  if (matchedCatIds.length > 0 || matchedShopIds.length > 0) {
    const orConds: any[] = [];
    if (matchedCatIds.length) orConds.push({ categoryId: { $in: matchedCatIds } });
    if (matchedShopIds.length) orConds.push({ shopId: { $in: matchedShopIds } });
    productFilter.$and = [{ $or: orConds }];
  }

  if (query.q?.trim()) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    const qOr = [{ name: rx }, { description: rx }, { tags: rx }];
    productFilter.$and = [...(productFilter.$and || []), { $or: qOr }];
  }
  if (query.inStockOnly) {
    productFilter.currentStock = { $gt: 0 };
  }
  if (query.minPrice != null || query.maxPrice != null) {
    productFilter.sellingPrice = {};
    if (query.minPrice != null) productFilter.sellingPrice.$gte = query.minPrice;
    if (query.maxPrice != null) productFilter.sellingPrice.$lte = query.maxPrice;
  }

  let sortObj: any = { isFeatured: -1, currentStock: -1, createdAt: -1 };
  if (query.sort === 'price_asc') sortObj = { sellingPrice: 1 };
  else if (query.sort === 'price_desc') sortObj = { sellingPrice: -1 };
  else if (query.sort === 'rating') sortObj = { ratingAvg: -1, ratingCount: -1 };
  else if (query.sort === 'newest') sortObj = { createdAt: -1 };

  const [products, total] = await Promise.all([
    ProductModel.find(productFilter).sort(sortObj).skip((page - 1) * limit).limit(limit).lean(),
    ProductModel.countDocuments(productFilter),
  ]);

  const catIds = products.map((p: any) => p.categoryId).filter((id): id is string => Boolean(id));
  const categories = catIds.length ? await CategoryModel.find({ _id: { $in: catIds } }).select('_id name').lean() : [];
  const categoryMap = new Map(categories.map((c: any) => [c._id, c.name]));

  return {
    items: products.map((p: any) => serializeProductPublic(p, shopMap, categoryMap)),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getPublicProductDetail(productId: string) {
  const product = await ProductModel.findOne({
    _id: productId,
    isActive: true,
    isMarketplaceListed: { $ne: false },
    moderationStatus: { $ne: 'REJECTED' },
  }).lean();

  if (!product) throw new Error('Product not found.');

  const shop = await ShopModel.findOne({ _id: product.shopId, isSuspended: { $ne: true } }).lean();
  if (!shop) throw new Error('Shop is currently unavailable.');

  const [category, reviewsRaw, relatedRaw] = await Promise.all([
    product.categoryId ? CategoryModel.findById(product.categoryId).select('_id name').lean() : null,
    ReviewModel.find({ shopId: product.shopId, $or: [{ productId }, { productId: null }] })
      .sort({ createdAt: -1 })
      .limit(15)
      .lean(),
    ProductModel.find({
      shopId: product.shopId,
      _id: { $ne: productId },
      isActive: true,
      isMarketplaceListed: { $ne: false },
      moderationStatus: { $ne: 'REJECTED' },
    })
      .limit(6)
      .lean(),
  ]);

  const reviewerIds = Array.from(new Set(reviewsRaw.map((r: any) => r.userId)));
  const reviewers = reviewerIds.length
    ? await UserModel.find({ _id: { $in: reviewerIds } }).select('_id name').lean()
    : [];
  const reviewerMap = new Map((reviewers as any[]).map((u) => [u._id, u.name]));

  const shopMap = new Map([[shop._id, shop]]);
  const categoryMap = new Map(category ? [[category._id, category.name]] : []);

  return {
    product: serializeProductPublic(product, shopMap, categoryMap),
    shop: serializeShopPublic(shop),
    relatedProducts: relatedRaw.map((p: any) => serializeProductPublic(p, shopMap, categoryMap)),
    reviews: reviewsRaw.map((r: any) => ({
      id: r._id,
      customerName: reviewerMap.get(r.userId) || 'Customer',
      rating: r.rating,
      title: r.title || null,
      comment: r.comment || null,
      isVerifiedPurchase: Boolean(r.isVerifiedPurchase),
      createdAt: r.createdAt,
    })),
  };
}

// ---------------------------------------------------------------------------
// CUSTOMER ACCOUNT, CART, WISHLIST, NOTIFICATIONS
// ---------------------------------------------------------------------------

function forbiddenError(message: string): Error {
  const err: any = new Error(message);
  err.statusCode = 403;
  return err;
}

function assertOrderAccess(
  order: any,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED',
  guestSessionId?: string
) {
  if (authScope === 'MOBILE_GUEST') {
    if (!guestSessionId || order.sessionTag !== guestSessionId) {
      throw forbiddenError('Identity verification required to view or manage existing customer orders.');
    }
  }
}

export async function getCustomerAccount(
  userId: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED'
) {
  const user = await UserModel.findById(userId).select('-passwordHash -customerPinHash').lean();
  if (!user) throw new Error('Account not found.');

  if (authScope === 'MOBILE_GUEST') {
    return {
      user: {
        id: user._id,
        name: 'Customer',
        email: null,
        phone: user.phone || null,
        hasSecurityPin: Boolean((await UserModel.findById(userId).select('customerPinHash').lean())?.customerPinHash),
        authScope: 'MOBILE_GUEST' as const,
        requiresVerification: true,
        accountType: user.accountType || 'CUSTOMER',
        savedAddresses: [],
      },
      counts: {
        orders: 0,
        wishlist: 0,
        unreadNotifications: 0,
      },
    };
  }

  const [ordersCount, wishlistDoc, unreadNotifications] = await Promise.all([
    MarketplaceOrderModel.countDocuments({ customerId: userId }),
    WishlistModel.findOne({ userId }).lean(),
    NotificationModel.countDocuments({ userId, isRead: false }),
  ]);

  return {
    user: {
      id: user._id,
      name: user.name,
      email: user.email || null,
      phone: user.phone || null,
      hasSecurityPin: Boolean((await UserModel.findById(userId).select('customerPinHash').lean())?.customerPinHash),
      authScope: 'VERIFIED' as const,
      requiresVerification: false,
      accountType: user.accountType || 'MERCHANT',
      savedAddresses: user.savedAddresses || [],
    },
    counts: {
      orders: ordersCount,
      wishlist: wishlistDoc?.productIds?.length || 0,
      unreadNotifications,
    },
  };
}

export async function updateCustomerAccount(
  userId: string,
  input: { name?: string; savedAddresses?: any[] },
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED'
) {
  if (authScope === 'MOBILE_GUEST') {
    throw forbiddenError('Additional verification is required before modifying customer account details or saved addresses.');
  }
  const updateData: any = {};
  if (input.name !== undefined) updateData.name = input.name.trim();
  if (input.savedAddresses !== undefined) {
    updateData.savedAddresses = input.savedAddresses.map((addr) => ({
      ...addr,
      id: addr.id || uuidv4(),
    }));
  }

  const updated = await UserModel.findByIdAndUpdate(userId, { $set: updateData }, { returnDocument: 'after' })
    .select('-passwordHash -customerPinHash')
    .lean();
  if (!updated) throw new Error('Account not found.');

  return {
    id: updated._id,
    name: updated.name,
    email: updated.email || null,
    phone: updated.phone || null,
    accountType: updated.accountType || 'MERCHANT',
    savedAddresses: updated.savedAddresses || [],
  };
}

export async function getCart(userId: string) {
  const cart = await MarketplaceCartModel.findOne({ userId }).lean();
  if (!cart || !cart.items || cart.items.length === 0) {
    return { items: [], groups: [], itemCount: 0, grandSubtotal: 0 };
  }

  const productIds = cart.items.map((i: any) => i.productId);
  const products = await ProductModel.find({
    _id: { $in: productIds },
    isActive: true,
    isMarketplaceListed: { $ne: false },
    moderationStatus: { $ne: 'REJECTED' },
  }).lean();
  const productMap = new Map(products.map((p: any) => [p._id, p]));

  const shopIds = Array.from(new Set(products.map((p: any) => p.shopId)));
  const shops = await ShopModel.find({ _id: { $in: shopIds }, isSuspended: { $ne: true } }).lean();
  const shopMap = new Map(shops.map((s: any) => [s._id, s]));

  const enrichedItems: any[] = [];
  for (const item of cart.items as any[]) {
    const product = productMap.get(item.productId);
    const shop = product ? shopMap.get(product.shopId) : null;
    if (!product || !shop) continue;

    const productVariants = Array.isArray((product as any).variants) ? (product as any).variants : [];
    const matchedVariant = item.variantId
      ? productVariants.find((v: any) => v.id === item.variantId)
      : null;

    const unitPrice =
      matchedVariant && typeof matchedVariant.priceOverride === 'number' && Number.isFinite(matchedVariant.priceOverride)
        ? matchedVariant.priceOverride
        : toNumber(product.sellingPrice);
    const availableStock = matchedVariant ? Number(matchedVariant.stock) : toNumber(product.currentStock);

    enrichedItems.push({
      productId: product._id,
      shopId: shop._id,
      shopName: shop.name,
      name: product.name,
      unit: product.unit,
      imageUrl: product.imageUrl || null,
      unitPrice,
      quantity: item.quantity,
      availableStock,
      lineTotal: roundMoney(unitPrice * item.quantity),
      variantId: item.variantId || null,
      size: matchedVariant?.size || item.size || null,
      colour: matchedVariant?.colour || item.colour || null,
    });
  }

  const groupMap = new Map<string, any>();
  for (const item of enrichedItems) {
    const shop = shopMap.get(item.shopId);
    if (!groupMap.has(item.shopId)) {
      groupMap.set(item.shopId, {
        shop: serializeShopPublic(shop),
        items: [],
        subtotal: 0,
      });
    }
    const g = groupMap.get(item.shopId);
    g.items.push(item);
    g.subtotal = roundMoney(g.subtotal + item.lineTotal);
  }

  const grandSubtotal = roundMoney(enrichedItems.reduce((sum, i) => sum + i.lineTotal, 0));
  const itemCount = enrichedItems.reduce((sum, i) => sum + i.quantity, 0);

  return {
    items: enrichedItems,
    groups: Array.from(groupMap.values()),
    itemCount,
    grandSubtotal,
  };
}

export async function upsertCartItem(
  userId: string,
  productId: string,
  quantity: number,
  variantMeta?: { variantId?: string | null; size?: string | null; colour?: string | null }
) {
  const product = await ProductModel.findOne({
    _id: productId,
    isActive: true,
    isMarketplaceListed: { $ne: false },
    moderationStatus: { $ne: 'REJECTED' },
  }).lean();
  if (!product) throw new Error('Product not found or unavailable.');

  const shop = await ShopModel.findOne({ _id: product.shopId, isSuspended: { $ne: true } }).lean();
  if (!shop) throw new Error('Shop is currently unavailable.');

  const variantId = variantMeta?.variantId?.trim() || null;
  const productVariants = Array.isArray((product as any).variants) ? (product as any).variants : [];
  let matchedVariant: any = null;

  if (quantity > 0) {
    if (variantId) {
      matchedVariant = productVariants.find((v: any) => v.id === variantId);
      if (!matchedVariant) {
        throw new Error('Selected size/colour variant is no longer available.');
      }
      if (matchedVariant.isAvailable === false) {
        throw new Error('Selected size/colour is currently unavailable.');
      }
      if (Number(matchedVariant.stock) < quantity) {
        throw new Error(`Only ${matchedVariant.stock} available in stock for this size/colour.`);
      }
    } else if (productVariants.length > 0) {
      throw new Error('Please select your size first.');
    } else if (toNumber(product.currentStock) < quantity) {
      throw new Error(`Only ${toNumber(product.currentStock)} ${product.unit} available in stock.`);
    }
  }

  let cart = await MarketplaceCartModel.findOne({ userId });
  if (!cart) {
    cart = new MarketplaceCartModel({ _id: uuidv4(), userId, shopId: product.shopId, items: [] });
  }

  const idx = cart.items.findIndex(
    (i: any) => i.productId === productId && (i.variantId || null) === variantId
  );
  if (quantity <= 0) {
    if (idx >= 0) cart.items.splice(idx, 1);
  } else if (idx >= 0) {
    cart.items[idx].quantity = quantity;
    (cart.items[idx] as any).size = matchedVariant?.size || variantMeta?.size || null;
    (cart.items[idx] as any).colour = matchedVariant?.colour || variantMeta?.colour || null;
  } else {
    cart.items.push({
      productId,
      quantity,
      variantId,
      size: matchedVariant?.size || variantMeta?.size || null,
      colour: matchedVariant?.colour || variantMeta?.colour || null,
    } as any);
  }

  await cart.save();
  return getCart(userId);
}

export async function clearCart(userId: string, shopId?: string) {
  if (shopId) {
    const shopProducts = await ProductModel.find({ shopId }).select('_id').lean();
    const shopProdIds = shopProducts.map((p: any) => p._id);
    if (shopProdIds.length > 0) {
      await MarketplaceCartModel.updateOne({ userId }, { $pull: { items: { productId: { $in: shopProdIds } } } });
    }
  } else {
    await MarketplaceCartModel.deleteOne({ userId });
  }
  return getCart(userId);
}

export async function getWishlist(userId: string, authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED') {
  if (authScope === 'MOBILE_GUEST') {
    throw forbiddenError('Verification required to view saved wishlist items.');
  }
  const entry = await WishlistModel.findOne({ userId }).lean();
  const productIds = entry?.productIds || [];
  if (productIds.length === 0) return [];

  const products = await ProductModel.find({ _id: { $in: productIds }, isActive: true }).lean();
  const shopIds = Array.from(new Set(products.map((p: any) => p.shopId)));
  const shops = await ShopModel.find({ _id: { $in: shopIds }, isSuspended: { $ne: true } }).lean();
  const shopMap = new Map(shops.map((s: any) => [s._id, s]));

  return products
    .filter((p: any) => shopMap.has(p.shopId))
    .map((p: any) => serializeProductPublic(p, shopMap));
}

export async function toggleWishlist(
  userId: string,
  productId: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED'
) {
  if (authScope === 'MOBILE_GUEST') {
    throw forbiddenError('Verification required to modify wishlist items.');
  }
  const existing = await WishlistModel.findOne({ userId });
  if (existing && existing.productIds.includes(productId)) {
    await WishlistModel.updateOne({ userId }, { $pull: { productIds: productId } });
    return { wishlisted: false };
  }

  const product = await ProductModel.findOne({ _id: productId, isActive: true }).lean();
  if (!product) throw new Error('Product not found.');

  if (existing) {
    await WishlistModel.updateOne({ userId }, { $addToSet: { productIds: productId } });
  } else {
    await WishlistModel.create({ _id: uuidv4(), userId, productIds: [productId] });
  }
  return { wishlisted: true };
}

export async function listUserNotifications(
  userId: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED'
) {
  if (authScope === 'MOBILE_GUEST') {
    return { unreadCount: 0, items: [] };
  }
  const items = await NotificationModel.find({ userId }).sort({ createdAt: -1 }).limit(30).lean();
  const unreadCount = items.filter((n: any) => !n.isRead).length;
  return {
    unreadCount,
    items: items.map((n: any) => ({
      id: n._id,
      title: n.title,
      message: n.message,
      type: n.type,
      link: n.link || null,
      isRead: Boolean(n.isRead),
      createdAt: n.createdAt,
    })),
  };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  await NotificationModel.updateOne({ _id: notificationId, userId }, { $set: { isRead: true } });
  return { ok: true };
}

export async function markAllNotificationsRead(userId: string) {
  await NotificationModel.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
  return { ok: true };
}

// ---------------------------------------------------------------------------
// COUPONS
// ---------------------------------------------------------------------------

async function evaluateCoupon(codeRaw: string, shopId: string | null | undefined, subtotal: number) {
  const code = codeRaw.trim().toUpperCase();
  const coupon = await CouponModel.findOne({
    code,
    isActive: true,
    $or: shopId ? [{ shopId }, { shopId: null }] : [{ shopId: null }],
  }).lean();

  if (!coupon) {
    throw new Error('Coupon code is invalid or not applicable to this shop.');
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
    throw new Error('This coupon has expired.');
  }
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    throw new Error('This coupon has reached its usage limit.');
  }
  const minOrder = toNumber(coupon.minOrderAmount);
  if (subtotal < minOrder) {
    throw new Error(`Minimum order of ₹${minOrder} is required for coupon ${code}.`);
  }

  const val = toNumber(coupon.discountValue);
  let discountAmount = coupon.discountType === 'PERCENT' ? (subtotal * val) / 100 : val;
  if (coupon.maxDiscount != null) {
    discountAmount = Math.min(discountAmount, toNumber(coupon.maxDiscount));
  }
  discountAmount = roundMoney(Math.min(subtotal, Math.max(0, discountAmount)));

  return { coupon, discountAmount };
}

export async function validateCouponPublic(input: { code: string; shopId?: string | null; subtotal: number }) {
  const { coupon, discountAmount } = await evaluateCoupon(input.code, input.shopId, input.subtotal);
  return {
    code: coupon.code,
    title: coupon.description || coupon.code,
    discountType: coupon.discountType,
    discountValue: toNumber(coupon.discountValue),
    discountAmount,
  };
}

// ---------------------------------------------------------------------------
// ATOMIC ORDER CHECKOUT, CANCELLATION & REFUNDS
// ---------------------------------------------------------------------------

export async function createMarketplaceOrder(
  userId: string,
  input: {
    shopId: string;
    items: Array<{
      productId: string;
      quantity: number;
      variantId?: string | null;
      size?: string | null;
      colour?: string | null;
    }>;
    fulfillmentType: 'DELIVERY' | 'PICKUP';
    paymentMethod: 'COD' | 'RAZORPAY' | 'UPI';
    couponCode?: string | null;
    customerNotes?: string | null;
    deliveryAddress?: {
      name: string;
      phone: string;
      line1: string;
      locality?: string | null;
      city: string;
      state?: string;
      pincode: string;
    } | null;
    idempotencyKey?: string | null;
  },
  sessionContext?: {
    authScope?: 'VERIFIED' | 'MOBILE_GUEST';
    guestSessionId?: string;
    cartKey?: string;
  }
) {
  const user = await UserModel.findById(userId).lean();
  if (!user) throw new Error('Customer account not found.');

  if (sessionContext?.authScope === 'MOBILE_GUEST') {
    const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
    const recentPendingCount = await MarketplaceOrderModel.countDocuments({
      customerId: userId,
      status: 'PENDING',
      createdAt: { $gte: tenMinsAgo },
    });
    if (recentPendingCount >= 3) {
      const err: any = new Error(
        'Too many pending orders placed recently. Please wait a few minutes or verify your Security PIN.'
      );
      err.statusCode = 429;
      throw err;
    }
  }

  const shop = await ShopModel.findOne({
    _id: input.shopId,
    isSuspended: { $ne: true },
  }).lean();
  if (!shop) throw new Error('Shop not found or currently unavailable.');

  if (input.idempotencyKey) {
    const existing = await MarketplaceOrderModel.findOne({
      customerId: userId,
      idempotencyKey: input.idempotencyKey,
    }).lean();
    if (existing) {
      return serializeOrder(existing, shop.name, user);
    }
  }

  if (input.fulfillmentType === 'DELIVERY' && !input.deliveryAddress) {
    throw new Error('Delivery address is required for home delivery.');
  }
  if (shop.isOpen === false) throw new Error(`${shop.name} is currently closed for new orders.`);
  if (input.fulfillmentType === 'DELIVERY' && shop.supportsDelivery === false) {
    throw new Error(`${shop.name} only supports store pickup.`);
  }
  if (input.fulfillmentType === 'PICKUP' && shop.supportsPickup === false) {
    throw new Error(`${shop.name} does not support self-pickup.`);
  }

  return withTransaction(async (session) => {
    let subtotal = 0;
    const orderItems: any[] = [];
    const stockUpdates: Array<{ productId: string; quantity: number; previousStock: number; newStock: number }> = [];
    const deductedProductIds: string[] = [];

    // Group by productId + variantId so multiple sizes/colours of the same shirt stay distinct
    const qtyByKey = new Map<
      string,
      { productId: string; variantId: string | null; size: string | null; colour: string | null; quantity: number }
    >();
    for (const row of input.items) {
      const vId = row.variantId?.trim() || null;
      const key = `${row.productId}__${vId || ''}`;
      const existing = qtyByKey.get(key);
      if (existing) {
        existing.quantity += row.quantity;
      } else {
        qtyByKey.set(key, {
          productId: row.productId,
          variantId: vId,
          size: row.size?.trim() || null,
          colour: row.colour?.trim() || null,
          quantity: row.quantity,
        });
      }
    }

    for (const { productId, variantId, size, colour, quantity } of qtyByKey.values()) {
      const product = await ProductModel.findOne({
        _id: productId,
        shopId: input.shopId,
        isActive: true,
        isMarketplaceListed: { $ne: false },
        moderationStatus: { $ne: 'REJECTED' },
      })
        .session(session)
        .lean();

      if (!product) {
        throw new Error('One or more selected products are no longer available.');
      }

      const prevStock = toNumber(product.currentStock);
      const productVariants = Array.isArray((product as any).variants) ? (product as any).variants : [];
      let selectedVariant: any = null;

      if (variantId) {
        selectedVariant = productVariants.find((v: any) => v.id === variantId);
        if (!selectedVariant) {
          throw new Error(`Selected variant for "${product.name}" is no longer available.`);
        }
        if (selectedVariant.isAvailable === false) {
          throw new Error(`Selected size/colour for "${product.name}" is currently unavailable.`);
        }
        if (Number(selectedVariant.stock) < quantity) {
          throw new Error(
            `Insufficient stock for "${product.name}" (${[selectedVariant.size, selectedVariant.colour].filter(Boolean).join(', ')}). Available: ${selectedVariant.stock}.`
          );
        }
      } else if (productVariants.length > 0) {
        throw new Error(`Please select a size/colour variant for "${product.name}".`);
      }

      // Atomic conditional stock decrement (per-variant when variantId is specified)
      const decremented = variantId
        ? await ProductModel.findOneAndUpdate(
            {
              _id: productId,
              shopId: input.shopId,
              variants: {
                $elemMatch: { id: variantId, isAvailable: { $ne: false }, stock: { $gte: quantity } },
              },
            },
            { $inc: { 'variants.$.stock': -quantity, currentStock: -quantity } },
            { session, returnDocument: 'after' }
          ).lean()
        : await ProductModel.findOneAndUpdate(
            { _id: productId, shopId: input.shopId, currentStock: { $gte: quantity } },
            { $inc: { currentStock: -quantity } },
            { session, returnDocument: 'after' }
          ).lean();

      if (!decremented) {
        throw new Error(`Insufficient stock for "${product.name}". Available: ${prevStock}.`);
      }

      const nextStock = toNumber(decremented.currentStock);
      const unitPrice =
        selectedVariant && typeof selectedVariant.priceOverride === 'number' && Number.isFinite(selectedVariant.priceOverride)
          ? selectedVariant.priceOverride
          : toNumber(product.sellingPrice);
      const totalPrice = roundMoney(unitPrice * quantity);
      subtotal = roundMoney(subtotal + totalPrice);

      orderItems.push({
        productId,
        productName: product.name,
        unit: product.unit,
        imageUrl: product.imageUrl || null,
        quantity,
        unitPrice,
        totalPrice,
        variantId: selectedVariant?.id || null,
        size: selectedVariant?.size || size || null,
        colour: selectedVariant?.colour || colour || null,
      });
      stockUpdates.push({ productId, quantity, previousStock: prevStock, newStock: nextStock });
      deductedProductIds.push(productId);
    }

    const minOrderAmount = toNumber(shop.minOrderAmount);
    if (minOrderAmount > 0 && subtotal < minOrderAmount) {
      throw new Error(`Minimum order amount for ${shop.name} is ₹${minOrderAmount}.`);
    }

    let discountAmount = 0;
    let appliedCouponCode: string | null = null;
    if (input.couponCode && input.couponCode.trim()) {
      const evaluated = await evaluateCoupon(input.couponCode, input.shopId, subtotal);
      discountAmount = evaluated.discountAmount;
      appliedCouponCode = evaluated.coupon.code;
      await CouponModel.updateOne(
        { _id: evaluated.coupon._id },
        { $inc: { usedCount: 1 } },
        session ? { session } : {}
      );
    }

    const platformSettings = await PlatformSettingsModel.findOne().lean();
    const defaultCommissionRate = Number(platformSettings?.defaultCommissionRate ?? 5);
    const platformFee = roundMoney(Number(platformSettings?.platformFeeFixed ?? 0));
    const commissionRate =
      shop.commissionRateOverride != null ? Number(shop.commissionRateOverride) : defaultCommissionRate;

    const deliveryFee = input.fulfillmentType === 'DELIVERY' ? roundMoney(toNumber(shop.deliveryFee)) : 0;
    const netMerchandise = Math.max(0, roundMoney(subtotal - discountAmount));
    const commissionAmount = roundMoney((netMerchandise * commissionRate) / 100);
    const totalAmount = roundMoney(netMerchandise + deliveryFee + platformFee);
    const netShopPayout = roundMoney(Math.max(0, netMerchandise + deliveryFee - commissionAmount));

    const orderId = uuidv4();
    const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    // Sync / upsert verified customer into Shopkeeper's Customers directory (strictly scoped by shopId)
    const rawCustomerPhone = input.deliveryAddress?.phone || user.phone || '';
    const normCustomerPhone = normalizePhone(rawCustomerPhone) || rawCustomerPhone.trim();
    const resolvedCustomerName = input.deliveryAddress?.name?.trim() || user.name || 'Online Customer';
    const defaultUserAddr = Array.isArray((user as any).savedAddresses) ? (user as any).savedAddresses[0] : null;
    const addrSource = input.deliveryAddress || defaultUserAddr;
    const formattedAddress = addrSource
      ? [addrSource.line1, addrSource.locality, addrSource.city, addrSource.state, addrSource.pincode]
          .filter(Boolean)
          .join(', ')
      : null;

    let shopCustomer = normCustomerPhone
      ? await CustomerModel.findOne({
          shopId: input.shopId,
          phone: normCustomerPhone,
          isActive: true,
        }).session(session)
      : await CustomerModel.findOne({
          shopId: input.shopId,
          marketplaceUserId: userId,
          isActive: true,
        }).session(session);

    if (shopCustomer) {
      shopCustomer.name = shopCustomer.name || resolvedCustomerName;
      if (formattedAddress) shopCustomer.address = formattedAddress;
      if (user.isPhoneVerified) shopCustomer.isPhoneVerified = true;
      shopCustomer.marketplaceUserId = userId;
      shopCustomer.totalPurchases = roundMoney((shopCustomer.totalPurchases || 0) + totalAmount);
      shopCustomer.pendingOrderAmount = roundMoney((shopCustomer.pendingOrderAmount || 0) + totalAmount);
      shopCustomer.onlineOrdersCount = (shopCustomer.onlineOrdersCount || 0) + 1;
      await shopCustomer.save({ session: session || undefined });
    } else {
      const [createdCust] = await CustomerModel.create(
        [
          {
            _id: uuidv4(),
            shopId: input.shopId,
            name: resolvedCustomerName,
            phone: normCustomerPhone || null,
            email: user.email || null,
            address: formattedAddress,
            isPhoneVerified: Boolean(user.isPhoneVerified),
            marketplaceUserId: userId,
            totalPurchases: totalAmount,
            pendingOrderAmount: totalAmount,
            onlineOrdersCount: 1,
            currentBalance: toDecimal128(0),
            isActive: true,
          },
        ],
        session ? { session } : {}
      );
      shopCustomer = createdCust;
    }

    const [created] = await MarketplaceOrderModel.create(
      [
        {
          _id: orderId,
          orderNumber,
          customerId: userId,
          shopCustomerId: shopCustomer._id,
          sessionTag: sessionContext?.guestSessionId || null,
          shopId: input.shopId,
          items: orderItems,
          subtotal,
          discountAmount,
          couponCode: appliedCouponCode,
          deliveryFee,
          platformFee,
          commissionRate,
          commissionAmount,
          netShopPayout,
          totalAmount,
          fulfillmentType: input.fulfillmentType,
          deliveryAddress:
            input.fulfillmentType === 'DELIVERY' && input.deliveryAddress
              ? {
                  recipientName: input.deliveryAddress.name,
                  phone: normCustomerPhone || input.deliveryAddress.phone,
                  line1: input.deliveryAddress.line1,
                  locality: input.deliveryAddress.locality || null,
                  city: input.deliveryAddress.city,
                  state: input.deliveryAddress.state || null,
                  pincode: input.deliveryAddress.pincode,
                }
              : null,
          customerNotes: input.customerNotes?.trim() || null,
          status: 'PENDING',
          paymentMethod: input.paymentMethod,
          paymentStatus: 'PENDING',
          idempotencyKey: input.idempotencyKey || null,
          statusHistory: [
            { status: 'PENDING', note: 'Order placed by customer', timestamp: new Date(), updatedByUserId: userId },
          ],
        },
      ],
      session ? { session } : {}
    );

    const movements = stockUpdates.map((su) => ({
      _id: uuidv4(),
      shopId: input.shopId,
      productId: su.productId,
      type: 'SALE_OUT',
      quantity: toDecimal128(su.quantity),
      previousStock: toDecimal128(su.previousStock),
      newStock: toDecimal128(su.newStock),
      reason: `Marketplace Order ${orderNumber}`,
      referenceType: 'MarketplaceOrder',
      referenceId: orderId,
      createdByUserId: userId,
    }));
    await StockMovementModel.insertMany(movements, session ? { session } : {});

    await MarketplaceCartModel.updateOne(
      { userId: sessionContext?.cartKey || userId },
      { $pull: { items: { productId: { $in: deductedProductIds } } } },
      session ? { session } : {}
    );

    const memberships = await ShopMemberModel.find({
      shopId: input.shopId,
      status: 'ACTIVE',
      role: { $in: ['OWNER', 'MANAGER', 'STAFF'] },
    }).lean();

    const orderCustomerName = input.deliveryAddress?.name || user.name || 'Customer';
    const itemsSummary = (created.items || [])
      .slice(0, 4)
      .map((it: any) => `${it.productName} × ${toNumber(it.quantity)}`)
      .join(', ');
    const orderMetadata = {
      orderId,
      orderNumber,
      shopId: input.shopId,
      shopName: shop.name,
      customerName: orderCustomerName,
      fulfillmentType: input.fulfillmentType,
      itemCount: (created.items || []).length,
      itemsSummary,
      totalAmount,
      paymentMethod: input.paymentMethod,
      paymentStatus: created.paymentStatus,
    };

    const notifications = [
      {
        _id: uuidv4(),
        userId,
        shopId: input.shopId,
        recipientRole: 'CUSTOMER' as const,
        title: `Order ${orderNumber} placed`,
        message: `Your order of ₹${totalAmount.toFixed(2)} with ${shop.name} has been placed.`,
        type: 'ORDER' as const,
        soundCategory: 'ORDER' as const,
        priority: 'NORMAL' as const,
        eventKey: `order:placed:customer:${orderId}`,
        link: `/marketplace/orders/${orderId}`,
        metadata: orderMetadata,
        isRead: false,
      },
      ...memberships.map((m: any) => ({
        _id: uuidv4(),
        userId: m.userId,
        shopId: input.shopId,
        recipientRole: 'SHOPKEEPER' as const,
        title: `New Order ${orderNumber}`,
        message: `${orderCustomerName} • ${itemsSummary || `${(created.items || []).length} item(s)`} • ₹${totalAmount.toFixed(2)} (${created.paymentStatus})`,
        type: 'ORDER' as const,
        soundCategory: 'ORDER' as const,
        priority: 'HIGH' as const,
        eventKey: `order:placed:shop:${orderId}:${m.userId}`,
        link: `/shop/orders?orderId=${encodeURIComponent(orderId)}`,
        metadata: orderMetadata,
        isRead: false,
      })),
    ];
    await NotificationModel.insertMany(notifications, session ? { session } : {});

    // Emit after commit below via side-effect capture
    (created as any)._rtNotifications = notifications;

    await AuditLogModel.create(
      [
        {
          _id: uuidv4(),
          shopId: input.shopId,
          userId,
          action: 'MARKETPLACE_ORDER_PLACED',
          entity: 'MarketplaceOrder',
          entityId: orderId,
          details: { orderNumber, totalAmount, paymentMethod: input.paymentMethod },
        },
      ],
      session ? { session } : {}
    );

    const serializedOrder = serializeOrder(created.toJSON(), shop.name, user);
    return {
      order: serializedOrder,
      orderMetadata,
      rtNotifications: (created as any)._rtNotifications || [],
    };
  }).then(async ({ order, orderMetadata, rtNotifications }) => {
    try {
      const emitResult = emitOrderCreated({
        eventId: `order:created:${order.id}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        shopId: order.shopId,
        shopName: order.shopName || shop.name,
        customerId: order.customerId,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        fulfillmentType: order.fulfillmentType,
        deliveryAddress: order.deliveryAddress,
        items: order.items,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount,
        couponCode: order.couponCode,
        deliveryFee: order.deliveryFee,
        platformFee: order.platformFee,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        status: order.status,
        customerNotes: order.customerNotes,
        statusHistory: order.statusHistory,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      });
      await MarketplaceOrderModel.updateOne(
        { _id: order.id },
        { $set: { notificationStatus: emitResult.emitted ? 'SENT' : 'PENDING', notificationFailureReason: null } }
      ).catch(() => {});
    } catch (err: any) {
      await MarketplaceOrderModel.updateOne(
        { _id: order.id },
        { $set: { notificationStatus: 'FAILED', notificationFailureReason: String(err?.message || err).slice(0, 300) } }
      ).catch(() => {});
    }

    for (const n of rtNotifications) {
      emitNotificationEvent({
        id: n._id,
        userId: n.userId,
        shopId: n.shopId,
        recipientRole: n.recipientRole,
        title: n.title,
        message: n.message,
        type: n.type,
        soundCategory: n.soundCategory,
        priority: n.priority,
        link: n.link,
        metadata: n.metadata,
        isRead: false,
        createdAt: new Date(),
      });
    }
    await dispatchNotification({
      recipientRole: 'ADMIN',
      shopId: input.shopId,
      title: `New Customer Order ${order.orderNumber}`,
      message: `${orderMetadata.customerName} ordered ₹${Number(order.totalAmount || 0).toFixed(2)} from ${order.shopName || 'a shop'} (${orderMetadata.paymentStatus}).`,
      type: 'ORDER',
      soundCategory: 'ADMIN_ORDER',
      priority: 'HIGH',
      eventKey: `order:placed:admin:${order.id}`,
      link: `/founder/orders?orderId=${encodeURIComponent(order.id)}`,
      metadata: orderMetadata,
    }).catch((err) => {
      console.error('[Notifications] Failed to dispatch admin order alert:', err);
    });
    return order;
  }).catch(async (err: any) => {
    // Handle concurrent duplicate checkout race safely via unique idempotencyKey index
    if (err?.code === 11000 && input.idempotencyKey) {
      const existing = await MarketplaceOrderModel.findOne({
        customerId: userId,
        idempotencyKey: input.idempotencyKey,
      }).lean();
      if (existing) {
        return serializeOrder(existing, shop.name, user);
      }
    }
    throw err;
  });
}

export async function listCustomerOrders(
  userId: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED',
  guestSessionId?: string
) {
  const filter: any = { customerId: userId };
  if (authScope === 'MOBILE_GUEST') {
    // Strictly isolate mobile-only guest sessions: only show orders placed in THIS active session
    filter.sessionTag = guestSessionId || '__UNSET__';
  }
  const orders = await MarketplaceOrderModel.find(filter).sort({ createdAt: -1 }).lean();
  const shopIds = Array.from(new Set(orders.map((o: any) => o.shopId)));
  const [shops, user] = await Promise.all([
    shopIds.length ? ShopModel.find({ _id: { $in: shopIds } }).select('_id name').lean() : [],
    UserModel.findById(userId).select('_id name phone').lean(),
  ]);
  const shopMap = new Map((shops as any[]).map((s) => [s._id, s.name]));
  return orders.map((o: any) => serializeOrder(o, shopMap.get(o.shopId) || 'Store', user));
}

export async function getCustomerOrderDetail(
  userId: string,
  orderId: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED',
  guestSessionId?: string
) {
  const order = await MarketplaceOrderModel.findOne({ _id: orderId, customerId: userId }).lean();
  if (!order) throw new Error('Order not found.');
  assertOrderAccess(order, authScope, guestSessionId);

  const [shop, refundRequest, user] = await Promise.all([
    ShopModel.findById(order.shopId).lean(),
    RefundRequestModel.findOne({ orderId }).sort({ createdAt: -1 }).lean(),
    UserModel.findById(userId).select('_id name phone').lean(),
  ]);

  return {
    order: serializeOrder(order, shop?.name || 'Store', user),
    shop: shop ? serializeShopPublic(shop) : null,
    refundRequest: refundRequest
      ? {
          id: refundRequest._id,
          amount: toNumber(refundRequest.amount),
          reason: refundRequest.reason,
          status: refundRequest.status,
          resolutionNote: refundRequest.adminNotes || null,
          createdAt: refundRequest.createdAt,
        }
      : null,
  };
}

export async function cancelCustomerOrder(
  userId: string,
  orderId: string,
  reason?: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED',
  guestSessionId?: string
) {
  return withTransaction(async (session) => {
    const order = await MarketplaceOrderModel.findOne({ _id: orderId, customerId: userId }).session(session);
    if (!order) throw new Error('Order not found.');
    assertOrderAccess(order, authScope, guestSessionId);

    if (!['PENDING', 'ACCEPTED'].includes(order.status)) {
      throw new Error(`Order cannot be cancelled once it is ${order.status.toLowerCase()}.`);
    }

    for (const item of order.items as any[]) {
      const qty = toNumber(item.quantity);
      const restored = item.variantId
        ? await ProductModel.findOneAndUpdate(
            { _id: item.productId, shopId: order.shopId, 'variants.id': item.variantId },
            { $inc: { 'variants.$.stock': qty, currentStock: qty } },
            { session: session || undefined, returnDocument: 'after' }
          ).lean()
        : await ProductModel.findOneAndUpdate(
            { _id: item.productId, shopId: order.shopId },
            { $inc: { currentStock: qty } },
            { session: session || undefined, returnDocument: 'after' }
          ).lean();
      const newStock = restored ? toNumber(restored.currentStock) : qty;
      const prevStock = Math.max(0, newStock - qty);
      await StockMovementModel.create(
        [
          {
            _id: uuidv4(),
            shopId: order.shopId,
            productId: item.productId,
            type: 'RETURN_IN',
            quantity: toDecimal128(qty),
            previousStock: toDecimal128(prevStock),
            newStock: toDecimal128(newStock),
            reason: `Cancelled Marketplace Order ${order.orderNumber}`,
            referenceType: 'MarketplaceOrder',
            referenceId: order._id,
            createdByUserId: userId,
          },
        ],
        session ? { session } : {}
      );
    }

    const previousPaymentStatus = order.paymentStatus;
    order.status = 'CANCELLED';
    order.cancelledAt = new Date();
    order.cancellationReason = reason || 'Cancelled by customer';
    if (order.paymentStatus === 'PAID') {
      order.paymentStatus = 'REFUNDED';
    }
    order.statusHistory.push({
      status: 'CANCELLED',
      note: order.cancellationReason,
      timestamp: new Date(),
      updatedByUserId: userId,
    });
    await order.save({ session: session || undefined });

    if (order.shopCustomerId) {
      const cust = await CustomerModel.findOne({ _id: order.shopCustomerId, shopId: order.shopId }).session(session);
      if (cust) {
        const orderAmt = toNumber(order.totalAmount);
        cust.totalPurchases = Math.max(0, roundMoney((cust.totalPurchases || 0) - orderAmt));
        cust.onlineOrdersCount = Math.max(0, (cust.onlineOrdersCount || 0) - 1);
        if (previousPaymentStatus === 'PENDING') {
          cust.pendingOrderAmount = Math.max(0, roundMoney((cust.pendingOrderAmount || 0) - orderAmt));
        }
        await cust.save({ session: session || undefined });
      }
    }

    const shop = await ShopModel.findById(order.shopId).select('_id name').lean();
    return serializeOrder(order.toJSON(), shop?.name || 'Store');
  }).then(async (cancelled) => {
    emitOrderUpdated({
      eventId: `order:updated:${cancelled.id}:CANCELLED:${cancelled.updatedAt || Date.now()}`,
      orderId: cancelled.id,
      orderNumber: cancelled.orderNumber,
      shopId: cancelled.shopId,
      shopName: cancelled.shopName,
      customerId: cancelled.customerId,
      customerName: cancelled.customerName,
      customerPhone: cancelled.customerPhone,
      fulfillmentType: cancelled.fulfillmentType,
      deliveryAddress: cancelled.deliveryAddress,
      items: cancelled.items,
      subtotal: cancelled.subtotal,
      discountAmount: cancelled.discountAmount,
      couponCode: cancelled.couponCode,
      deliveryFee: cancelled.deliveryFee,
      platformFee: cancelled.platformFee,
      totalAmount: cancelled.totalAmount,
      paymentMethod: cancelled.paymentMethod,
      paymentStatus: cancelled.paymentStatus,
      status: cancelled.status,
      customerNotes: cancelled.customerNotes,
      cancellationReason: cancelled.cancellationReason,
      statusHistory: cancelled.statusHistory,
      cancelledAt: cancelled.cancelledAt,
      createdAt: cancelled.createdAt,
      updatedAt: cancelled.updatedAt,
    });
    await Promise.all([
      dispatchNotification({
        shopId: cancelled.shopId,
        recipientRole: 'SHOPKEEPER',
        title: `Order Cancelled: ${cancelled.orderNumber}`,
        message: `Customer cancelled order ${cancelled.orderNumber}.`,
        type: 'ORDER',
        soundCategory: 'ORDER',
        eventKey: `order:cancelled:shop:${cancelled.id}`,
        link: '/shop/orders',
      }).catch(() => {}),
      dispatchNotification({
        recipientRole: 'ADMIN',
        shopId: cancelled.shopId,
        title: `Order Cancelled: ${cancelled.orderNumber}`,
        message: `Order ${cancelled.orderNumber} at ${cancelled.shopName || 'Store'} was cancelled by customer.`,
        type: 'ORDER',
        soundCategory: 'ORDER',
        eventKey: `order:cancelled:admin:${cancelled.id}`,
        link: '/founder/orders',
      }).catch(() => {}),
    ]);
    return cancelled;
  });
}

export async function reorderCustomerOrder(
  userId: string,
  orderId: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED',
  guestSessionId?: string,
  cartKey?: string
) {
  const order = await MarketplaceOrderModel.findOne({ _id: orderId, customerId: userId }).lean();
  if (!order) throw new Error('Order not found.');
  assertOrderAccess(order, authScope, guestSessionId);

  const shop = await ShopModel.findOne({ _id: order.shopId, isSuspended: { $ne: true } }).lean();
  if (!shop) throw new Error('Store is currently unavailable for reordering.');

  const resolvedCartKey = cartKey || userId;
  let cart = await MarketplaceCartModel.findOne({ userId: resolvedCartKey });
  if (!cart) {
    cart = new MarketplaceCartModel({ _id: uuidv4(), userId: resolvedCartKey, shopId: order.shopId, items: [] });
  }

  let addedCount = 0;
  const skippedItems: string[] = [];

  for (const item of (order.items || []) as any[]) {
    const product = await ProductModel.findOne({
      _id: item.productId,
      shopId: order.shopId,
      isActive: true,
      isMarketplaceListed: { $ne: false },
      moderationStatus: { $ne: 'REJECTED' },
    }).lean();

    const available = product ? toNumber(product.currentStock) : 0;
    const desired = Math.max(1, toNumber(item.quantity));
    if (!product || available <= 0) {
      skippedItems.push(item.productName || 'Unavailable item');
      continue;
    }

    const qtyToSet = Math.min(desired, available);
    const existingIdx = cart.items.findIndex((c: any) => c.productId === item.productId);
    if (existingIdx >= 0) {
      cart.items[existingIdx].quantity = Math.min(available, cart.items[existingIdx].quantity + qtyToSet);
    } else {
      cart.items.push({ productId: item.productId, quantity: qtyToSet });
    }
    addedCount += 1;
  }

  await cart.save();
  const cartState = await getCart(resolvedCartKey);
  return {
    cart: cartState,
    addedCount,
    skippedItems,
    shopId: shop._id,
    shopName: shop.name,
  };
}

export async function requestOrderRefund(
  userId: string,
  orderId: string,
  input: { reason: string; amount?: number },
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED',
  guestSessionId?: string
) {
  const order = await MarketplaceOrderModel.findOne({ _id: orderId, customerId: userId }).lean();
  if (!order) throw new Error('Order not found.');
  assertOrderAccess(order, authScope, guestSessionId);

  if (!['DELIVERED', 'CANCELLED'].includes(order.status)) {
    throw new Error('Refund requests can only be submitted for delivered or cancelled orders.');
  }

  const existing = await RefundRequestModel.findOne({
    orderId,
    status: { $in: ['REQUESTED', 'APPROVED', 'PROCESSED'] },
  }).lean();
  if (existing) {
    throw new Error('A refund request already exists for this order.');
  }

  const maxAmount = toNumber(order.totalAmount);
  const amount = Math.min(maxAmount, input.amount ?? maxAmount);

  const refund = await RefundRequestModel.create({
    _id: uuidv4(),
    orderId,
    shopId: order.shopId,
    customerId: userId,
    amount,
    reason: input.reason.trim(),
    status: 'REQUESTED',
  });

  await Promise.all([
    dispatchNotification({
      shopId: order.shopId,
      recipientRole: 'SHOPKEEPER',
      title: `Refund Requested: ${order.orderNumber}`,
      message: `A customer requested a refund of ₹${amount.toFixed(2)}.`,
      type: 'REFUND',
      soundCategory: 'ORDER',
      eventKey: `refund:requested:shop:${refund._id}`,
      link: '/shop/orders',
    }).catch(() => {}),
    dispatchNotification({
      recipientRole: 'ADMIN',
      shopId: order.shopId,
      title: `Refund Requested: ${order.orderNumber}`,
      message: `Refund of ₹${amount.toFixed(2)} requested for order ${order.orderNumber}.`,
      type: 'REFUND',
      soundCategory: 'ORDER',
      eventKey: `refund:requested:admin:${refund._id}`,
      link: '/founder/orders',
    }).catch(() => {}),
  ]);

  return {
    id: refund._id,
    orderId: refund.orderId,
    amount,
    reason: refund.reason,
    status: refund.status,
    createdAt: refund.createdAt,
  };
}

// ---------------------------------------------------------------------------
// REVIEWS & RATINGS
// ---------------------------------------------------------------------------

export async function submitReview(
  userId: string,
  input: {
    shopId: string;
    productId?: string | null;
    orderId?: string | null;
    rating: number;
    title?: string | null;
    comment?: string | null;
  }
) {
  const user = await UserModel.findById(userId).lean();
  if (!user) throw new Error('User not found.');

  const shop = await ShopModel.findOne({ _id: input.shopId, isSuspended: { $ne: true } }).lean();
  if (!shop) throw new Error('Shop not found.');

  let isVerifiedPurchase = false;
  if (input.orderId) {
    const order = await MarketplaceOrderModel.findOne({
      _id: input.orderId,
      customerId: userId,
      shopId: input.shopId,
      status: { $ne: 'CANCELLED' },
    }).lean();
    if (!order) throw new Error('You can only review orders belonging to your account.');
    isVerifiedPurchase = order.status === 'DELIVERED' || order.paymentStatus === 'PAID';
  } else {
    const anyOrder = await MarketplaceOrderModel.findOne({
      customerId: userId,
      shopId: input.shopId,
      status: 'DELIVERED',
    }).lean();
    isVerifiedPurchase = Boolean(anyOrder);
  }

  const review = await ReviewModel.create({
    _id: uuidv4(),
    shopId: input.shopId,
    productId: input.productId || null,
    orderId: input.orderId || null,
    userId,
    rating: input.rating,
    title: input.title?.trim() || null,
    comment: input.comment?.trim() || null,
    isVerifiedPurchase,
  });

  const shopStats = await ReviewModel.aggregate([
    { $match: { shopId: input.shopId } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  if (shopStats[0]) {
    await ShopModel.updateOne(
      { _id: input.shopId },
      { $set: { ratingAvg: roundMoney(shopStats[0].avg), ratingCount: shopStats[0].count } }
    );
  }

  if (input.productId) {
    const prodStats = await ReviewModel.aggregate([
      { $match: { productId: input.productId } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    if (prodStats[0]) {
      await ProductModel.updateOne(
        { _id: input.productId },
        { $set: { ratingAvg: roundMoney(prodStats[0].avg), ratingCount: prodStats[0].count } }
      );
    }
  }

  await dispatchNotification({
    shopId: input.shopId,
    recipientRole: 'SHOPKEEPER',
    title: `New ${input.rating}★ Customer Review`,
    message: input.title?.trim() || `A customer left a ${input.rating}-star review on your store.`,
    type: 'REVIEW',
    soundCategory: 'GENERAL',
    eventKey: `review:created:${review._id}`,
    link: input.productId ? `/products/${input.productId}` : '/shop/orders',
  }).catch(() => {});

  return {
    id: review._id,
    customerName: user.name,
    rating: review.rating,
    title: review.title || null,
    comment: review.comment || null,
    isVerifiedPurchase,
    createdAt: review.createdAt,
  };
}

// ---------------------------------------------------------------------------
// RAZORPAY INTEGRATION (SAFE CONDITIONAL CREDENTIALS + HMAC VERIFICATION)
// ---------------------------------------------------------------------------

export function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  return {
    configured: Boolean(keyId && keySecret),
    keyId: keyId && keySecret ? keyId : null,
  };
}

export async function createRazorpayOrderForMarketplaceOrder(
  userId: string,
  orderId: string,
  authScope: 'VERIFIED' | 'MOBILE_GUEST' = 'VERIFIED',
  guestSessionId?: string
) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    const err: any = new Error(
      'Razorpay is not configured on the server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to accept online payments, or choose Cash on Delivery / Pay at Store.'
    );
    err.statusCode = 503;
    throw err;
  }

  const order = await MarketplaceOrderModel.findOne({ _id: orderId, customerId: userId });
  if (!order) throw new Error('Order not found.');
  assertOrderAccess(order, authScope, guestSessionId);
  if (order.paymentStatus === 'PAID') throw new Error('Order has already been paid.');

  const amountPaise = Math.round(toNumber(order.totalAmount) * 100);
  const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: order.orderNumber,
      notes: { orderId: order._id, shopId: order.shopId },
    }),
  });

  const payload: any = await response.json();
  if (!response.ok) {
    console.error('Razorpay order creation failed', { status: response.status, error: payload });
    throw new Error(payload?.error?.description || 'Failed to initiate Razorpay payment order.');
  }

  order.razorpayOrderId = payload.id;
  await order.save();

  return {
    razorpayOrderId: payload.id,
    amount: payload.amount,
    currency: payload.currency,
    keyId,
  };
}

export function verifyRazorpaySignatureHMAC(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string,
  keySecret: string
): boolean {
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(razorpaySignature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function verifyRazorpayPayment(
  userId: string,
  input: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }
) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    const err: any = new Error('Razorpay payment verification is unavailable because RAZORPAY_KEY_SECRET is not set.');
    err.statusCode = 503;
    throw err;
  }

  const order = await MarketplaceOrderModel.findOne({ _id: input.orderId, customerId: userId });
  if (!order) throw new Error('Order not found.');
  if (order.razorpayOrderId && order.razorpayOrderId !== input.razorpayOrderId) {
    throw new Error('Razorpay order ID mismatch.');
  }

  const valid = verifyRazorpaySignatureHMAC(
    input.razorpayOrderId,
    input.razorpayPaymentId,
    input.razorpaySignature,
    keySecret
  );
  if (!valid) {
    order.paymentStatus = 'FAILED';
    await order.save();
    const shop = await ShopModel.findById(order.shopId).select('_id name').lean();
    emitOrderUpdated({
      eventId: `order:updated:${order._id}:PAYMENT_FAILED:${Date.now()}`,
      orderId: String(order._id),
      orderNumber: order.orderNumber,
      shopId: order.shopId,
      shopName: shop?.name || 'Store',
      customerId: order.customerId,
      customerName: order.deliveryAddress?.recipientName || 'Customer',
      fulfillmentType: order.fulfillmentType,
      items: [],
      subtotal: toNumber(order.subtotal),
      discountAmount: toNumber(order.discountAmount),
      deliveryFee: toNumber(order.deliveryFee),
      totalAmount: toNumber(order.totalAmount),
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      status: order.status,
      statusHistory: order.statusHistory,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    });
    const err: any = new Error('Invalid payment signature. Verification failed.');
    err.statusCode = 400;
    throw err;
  }

  const wasPending = order.paymentStatus === 'PENDING';
  order.paymentStatus = 'PAID';
  order.paymentMethod = 'RAZORPAY';
  order.razorpayOrderId = input.razorpayOrderId;
  order.razorpayPaymentId = input.razorpayPaymentId;
  order.statusHistory.push({
    status: order.status,
    note: `Online payment verified (${input.razorpayPaymentId})`,
    timestamp: new Date(),
    updatedByUserId: userId,
  });
  await order.save();

  if (wasPending && order.shopCustomerId) {
    const cust = await CustomerModel.findOne({ _id: order.shopCustomerId, shopId: order.shopId });
    if (cust) {
      cust.pendingOrderAmount = Math.max(0, roundMoney((cust.pendingOrderAmount || 0) - toNumber(order.totalAmount)));
      await cust.save();
    }
  }

  const [shop, user] = await Promise.all([
    ShopModel.findById(order.shopId).select('_id name').lean(),
    UserModel.findById(userId).select('_id name phone').lean(),
  ]);

  const serialized = serializeOrder(order.toJSON(), shop?.name || 'Store', user);
  emitOrderUpdated({
    eventId: `order:updated:${serialized.id}:PAID:${Date.now()}`,
    orderId: serialized.id,
    orderNumber: serialized.orderNumber,
    shopId: serialized.shopId,
    shopName: serialized.shopName,
    customerId: serialized.customerId,
    customerName: serialized.customerName,
    customerPhone: serialized.customerPhone,
    fulfillmentType: serialized.fulfillmentType,
    deliveryAddress: serialized.deliveryAddress,
    items: serialized.items,
    subtotal: serialized.subtotal,
    discountAmount: serialized.discountAmount,
    couponCode: serialized.couponCode,
    deliveryFee: serialized.deliveryFee,
    platformFee: serialized.platformFee,
    totalAmount: serialized.totalAmount,
    paymentMethod: serialized.paymentMethod,
    paymentStatus: serialized.paymentStatus,
    status: serialized.status,
    statusHistory: serialized.statusHistory,
    createdAt: serialized.createdAt,
    updatedAt: serialized.updatedAt,
  });
  return serialized;
}

export async function handleRazorpayWebhook(rawBody: string, signature: string | undefined) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    const err: any = new Error('Razorpay webhook secret not configured.');
    err.statusCode = 503;
    throw err;
  }
  if (!signature) {
    const err: any = new Error('Missing x-razorpay-signature header.');
    err.statusCode = 400;
    throw err;
  }

  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    const err: any = new Error('Invalid webhook signature.');
    err.statusCode = 400;
    throw err;
  }

  const event = JSON.parse(rawBody);
  const paymentEntity = event?.payload?.payment?.entity;
  const razorpayOrderId = paymentEntity?.order_id;
  const razorpayPaymentId = paymentEntity?.id;

  if (razorpayOrderId) {
    const order = await MarketplaceOrderModel.findOne({ razorpayOrderId });
    if (order) {
      if (event.event === 'payment.captured' || event.event === 'order.paid') {
        if (order.paymentStatus !== 'PAID') {
          const wasPending = order.paymentStatus === 'PENDING';
          order.paymentStatus = 'PAID';
          order.razorpayPaymentId = razorpayPaymentId || order.razorpayPaymentId;
          await order.save();
          if (wasPending && order.shopCustomerId) {
            const cust = await CustomerModel.findOne({ _id: order.shopCustomerId, shopId: order.shopId });
            if (cust) {
              cust.pendingOrderAmount = Math.max(0, roundMoney((cust.pendingOrderAmount || 0) - toNumber(order.totalAmount)));
              await cust.save();
            }
          }
          const shop = await ShopModel.findById(order.shopId).select('_id name').lean();
          const serialized = serializeOrder(order.toJSON(), shop?.name || 'Store');
          emitOrderUpdated({
            eventId: `order:updated:${serialized.id}:WEBHOOK_PAID:${Date.now()}`,
            orderId: serialized.id,
            orderNumber: serialized.orderNumber,
            shopId: serialized.shopId,
            shopName: serialized.shopName,
            customerId: serialized.customerId,
            customerName: serialized.customerName,
            fulfillmentType: serialized.fulfillmentType,
            items: serialized.items,
            subtotal: serialized.subtotal,
            discountAmount: serialized.discountAmount,
            deliveryFee: serialized.deliveryFee,
            totalAmount: serialized.totalAmount,
            paymentMethod: serialized.paymentMethod,
            paymentStatus: serialized.paymentStatus,
            status: serialized.status,
            statusHistory: serialized.statusHistory,
            createdAt: serialized.createdAt,
            updatedAt: serialized.updatedAt,
          });
        }
      } else if (event.event === 'payment.failed' && order.paymentStatus !== 'PAID') {
        order.paymentStatus = 'FAILED';
        await order.save();
        const shop = await ShopModel.findById(order.shopId).select('_id name').lean();
        const serialized = serializeOrder(order.toJSON(), shop?.name || 'Store');
        emitOrderUpdated({
          eventId: `order:updated:${serialized.id}:WEBHOOK_FAILED:${Date.now()}`,
          orderId: serialized.id,
          orderNumber: serialized.orderNumber,
          shopId: serialized.shopId,
          shopName: serialized.shopName,
          customerId: serialized.customerId,
          customerName: serialized.customerName,
          fulfillmentType: serialized.fulfillmentType,
          items: serialized.items,
          subtotal: serialized.subtotal,
          discountAmount: serialized.discountAmount,
          deliveryFee: serialized.deliveryFee,
          totalAmount: serialized.totalAmount,
          paymentMethod: serialized.paymentMethod,
          paymentStatus: serialized.paymentStatus,
          status: serialized.status,
          statusHistory: serialized.statusHistory,
          createdAt: serialized.createdAt,
          updatedAt: serialized.updatedAt,
        });
      }
    }
  }

  return { received: true };
}

// ---------------------------------------------------------------------------
// SUPPORT / CONTACT INQUIRY
// ---------------------------------------------------------------------------

export async function submitSupportInquiry(
  userId: string | undefined,
  input: {
    contactName: string;
    contactPhone?: string | null;
    contactEmail: string;
    subject: string;
    category:
      | 'BILLING'
      | 'TECHNICAL'
      | 'FEATURE_REQUEST'
      | 'HARDWARE'
      | 'ORDER'
      | 'MARKETPLACE'
      | 'ACCOUNT'
      | 'INVENTORY'
      | 'SUBSCRIPTION'
      | 'OTHER';
    priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    message: string;
    shopId?: string | null;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
  }
) {
  const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const priority = input.priority || 'MEDIUM';
  const cleanName = input.contactName.trim();
  const cleanMessage = input.message.trim();
  const ticket = await SupportTicketModel.create({
    _id: uuidv4(),
    ticketNumber,
    shopId: input.shopId || null,
    userId: userId || null,
    contactName: cleanName,
    contactPhone: input.contactPhone ? input.contactPhone.trim() : null,
    contactEmail: input.contactEmail.trim(),
    subject: input.subject.trim(),
    category: input.category,
    priority,
    status: 'OPEN',
    attachmentUrl: input.attachmentUrl || null,
    attachmentName: input.attachmentName || null,
    messages: [
      {
        _id: uuidv4(),
        senderId: userId || 'guest',
        senderName: cleanName,
        senderRole: 'USER',
        text: cleanMessage,
        isInternalNote: false,
        createdAt: new Date(),
      },
    ],
    activityLog: [
      {
        _id: uuidv4(),
        action: 'TICKET_CREATED',
        actorName: cleanName,
        actorRole: userId ? 'USER' : 'GUEST',
        note: `Ticket created (${input.category}, ${priority})`,
        createdAt: new Date(),
      },
    ],
  });

  await dispatchNotification({
    recipientRole: 'ADMIN',
    shopId: input.shopId || null,
    title: `New Support Ticket ${ticket.ticketNumber}`,
    message: `${cleanName} raised a ${priority} ticket: ${ticket.subject}`,
    type: 'SUPPORT',
    soundCategory: 'SUPPORT',
    priority: priority === 'URGENT' || priority === 'HIGH' ? 'HIGH' : 'NORMAL',
    eventKey: `support:created:admin:${ticket._id}`,
    link: '/founder/support',
  }).catch(() => {});

  return {
    id: ticket._id,
    ticketNumber: ticket.ticketNumber,
    contactName: ticket.contactName,
    contactPhone: ticket.contactPhone,
    contactEmail: ticket.contactEmail,
    subject: ticket.subject,
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.status,
    description: cleanMessage,
    attachmentUrl: ticket.attachmentUrl,
    attachmentName: ticket.attachmentName,
    createdAt: ticket.createdAt,
  };
}

function sanitizeTicketForUser(t: any) {
  const publicMessages = (t.messages || [])
    .filter((m: any) => !m.isInternalNote)
    .map((m: any) => ({
      id: m._id || m.id,
      senderName: m.senderName,
      senderRole: m.senderRole,
      text: m.text,
      createdAt: m.createdAt,
    }));

  return {
    id: t._id || t.id,
    ticketNumber: t.ticketNumber,
    contactName: t.contactName || '',
    contactPhone: t.contactPhone || '',
    contactEmail: t.contactEmail || '',
    subject: t.subject,
    category: t.category,
    priority: t.priority,
    status: t.status,
    description: publicMessages[0]?.text || '',
    attachmentUrl: t.attachmentUrl || null,
    attachmentName: t.attachmentName || null,
    messages: publicMessages,
    messageCount: publicMessages.length,
    resolvedAt: t.resolvedAt || null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

export async function listMySupportTickets(userId: string) {
  const tickets = await SupportTicketModel.find({ userId })
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean();

  return {
    items: tickets.map(sanitizeTicketForUser),
    total: tickets.length,
  };
}

export async function getMySupportTicketDetail(userId: string, ticketId: string) {
  const ticket = await SupportTicketModel.findOne({ _id: ticketId, userId }).lean();
  if (!ticket) {
    const err: any = new Error('Support ticket not found.');
    err.statusCode = 404;
    throw err;
  }
  return sanitizeTicketForUser(ticket);
}

export async function replyToMySupportTicket(userId: string, userName: string, ticketId: string, text: string) {
  const ticket = await SupportTicketModel.findOne({ _id: ticketId, userId });
  if (!ticket) {
    const err: any = new Error('Support ticket not found.');
    err.statusCode = 404;
    throw err;
  }
  if (ticket.status === 'CLOSED') {
    const err: any = new Error('Closed tickets cannot receive new replies. Please create a new ticket.');
    err.statusCode = 400;
    throw err;
  }

  const msgId = uuidv4();
  ticket.messages.push({
    _id: msgId,
    id: msgId,
    senderId: userId,
    senderName: userName || ticket.contactName || 'User',
    senderRole: 'USER',
    text: text.trim(),
    isInternalNote: false,
    createdAt: new Date(),
  });

  if (ticket.status === 'WAITING_ON_CUSTOMER') {
    ticket.status = 'OPEN';
  }

  ticket.activityLog = ticket.activityLog || [];
  ticket.activityLog.push({
    _id: uuidv4(),
    action: 'USER_REPLIED',
    actorName: userName || ticket.contactName || 'User',
    actorRole: 'USER',
    note: 'Customer/Shopkeeper added a reply',
    createdAt: new Date(),
  });

  await ticket.save();
  await dispatchNotification({
    recipientRole: 'ADMIN',
    shopId: ticket.shopId || null,
    title: `User Replied: ${ticket.ticketNumber}`,
    message: `${userName || ticket.contactName || 'User'} replied to "${ticket.subject}".`,
    type: 'SUPPORT',
    soundCategory: 'SUPPORT',
    eventKey: `support:reply:user:${msgId}`,
    link: '/founder/support',
  }).catch(() => {});
  return sanitizeTicketForUser(ticket.toObject());
}

export async function reopenMySupportTicket(userId: string, userName: string, ticketId: string) {
  const ticket = await SupportTicketModel.findOne({ _id: ticketId, userId });
  if (!ticket) {
    const err: any = new Error('Support ticket not found.');
    err.statusCode = 404;
    throw err;
  }
  if (ticket.status !== 'RESOLVED') {
    const err: any = new Error('Only resolved tickets can be reopened.');
    err.statusCode = 400;
    throw err;
  }

  ticket.status = 'OPEN';
  ticket.resolvedAt = null;
  ticket.activityLog = ticket.activityLog || [];
  ticket.activityLog.push({
    _id: uuidv4(),
    action: 'TICKET_REOPENED',
    actorName: userName || ticket.contactName || 'User',
    actorRole: 'USER',
    note: 'Ticket reopened by user',
    createdAt: new Date(),
  });

  await ticket.save();
  await dispatchNotification({
    recipientRole: 'ADMIN',
    shopId: ticket.shopId || null,
    title: `Ticket Reopened: ${ticket.ticketNumber}`,
    message: `${userName || ticket.contactName || 'User'} reopened "${ticket.subject}".`,
    type: 'SUPPORT',
    soundCategory: 'SUPPORT',
    eventKey: `support:reopened:${ticket._id}:${Date.now()}`,
    link: '/founder/support',
  }).catch(() => {});
  return sanitizeTicketForUser(ticket.toObject());
}

export async function listPublicPlans() {
  await ensureDefaultPlansAndSettings();
  const plans = await SubscriptionPlanModel.find({ isActive: true })
    .sort({ displayOrder: 1, createdAt: 1 })
    .select('_id code name description monthlyPrice annualPrice currency trialDays maxStaff maxProducts features displayOrder')
    .lean();

  return plans.map((p: any) => ({
    id: p._id,
    code: p.code,
    name: p.name,
    description: p.description || '',
    monthlyPrice: toNumber(p.monthlyPrice),
    annualPrice: toNumber(p.annualPrice),
    currency: p.currency || 'INR',
    trialDays: Number(p.trialDays || 0),
    maxStaff: Number(p.maxStaff || 0),
    maxProducts: Number(p.maxProducts || 0),
    features: Array.isArray(p.features) ? p.features : [],
    displayOrder: Number(p.displayOrder || 0),
  }));
}
