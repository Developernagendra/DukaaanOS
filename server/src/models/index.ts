import mongoose, { Schema, Model } from 'mongoose';
import { uuidv4, toNumber, toDecimal128 } from '../config/database.js';
import { OFFICIAL_SUPPORT_CONFIG } from '../config/support.js';

// Global schema transform options to ensure exact JSON shape matching frontend expectations
const schemaOptions = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    getters: true,
    transform: (_doc: any, ret: any) => {
      ret.id = ret._id;
      delete ret.__v;
      return ret;
    },
  },
  toObject: {
    virtuals: true,
    getters: true,
    transform: (_doc: any, ret: any) => {
      ret.id = ret._id;
      delete ret.__v;
      return ret;
    },
  },
};

const decimalGetter = (v: any) => (v != null ? toNumber(v) : 0);

export type DecimalField = any;

// ==========================================
// 1. USER MODEL
// ==========================================
export type AccountType = 'MERCHANT' | 'CUSTOMER' | 'ADMIN';

export interface ISavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  locality?: string | null;
  city: string;
  state?: string | null;
  pincode: string;
  isDefault: boolean;
}

export interface IUser {
  _id: string;
  id: string;
  email?: string | null;
  phone?: string | null;
  name: string;
  passwordHash?: string | null;
  customerPinHash?: string | null;
  isPhoneVerified?: boolean;
  accountType: AccountType;
  isSuperAdmin: boolean;
  tokenVersion: number;
  resetPasswordToken?: string | null;
  resetPasswordExpires?: Date | null;
  isSuspended: boolean;
  suspensionReason?: string | null;
  suspendedAt?: Date | null;
  suspendedByUserId?: string | null;
  savedAddresses?: ISavedAddress[];
  createdAt: Date;
  updatedAt: Date;
}

const SavedAddressSchema = new Schema<ISavedAddress>(
  {
    id: { type: String, default: uuidv4 },
    label: { type: String, default: 'Home' },
    recipientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    line1: { type: String, required: true, trim: true },
    line2: { type: String, default: null },
    locality: { type: String, default: null },
    city: { type: String, required: true, trim: true },
    state: { type: String, default: null },
    pincode: { type: String, required: true, trim: true },
    isDefault: { type: Boolean, default: false },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    _id: { type: String, default: uuidv4 },
    email: { type: String, trim: true, lowercase: true, default: null },
    phone: { type: String, trim: true, default: null },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, default: null },
    customerPinHash: { type: String, default: null },
    isPhoneVerified: { type: Boolean, default: false },
    accountType: {
      type: String,
      enum: ['MERCHANT', 'CUSTOMER', 'ADMIN'],
      default: 'MERCHANT',
      index: true,
    },
    isSuperAdmin: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    resetPasswordToken: { type: String, default: null, index: true },
    resetPasswordExpires: { type: Date, default: null },
    isSuspended: { type: Boolean, default: false },
    suspensionReason: { type: String, default: null },
    suspendedAt: { type: Date, default: null },
    suspendedByUserId: { type: String, ref: 'User', default: null },
    savedAddresses: { type: [SavedAddressSchema], default: [] },
  },
  schemaOptions
);

// Enforce real uniqueness for phone & email using partial filter expressions so multiple nulls don't collide
UserSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: 'string' } },
  }
);

UserSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: { phone: { $type: 'string' } },
  }
);

export const UserModel: Model<IUser> = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

// ==========================================
// 2. SHOP MODEL
// ==========================================
export type VerificationStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface IShop {
  _id: string;
  id: string;
  slug?: string | null;
  name: string;
  legalName?: string | null;
  phone: string;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  category?: string;
  description?: string | null;
  bannerUrl?: string | null;
  logoUrl?: string | null;
  gstNumber?: string | null;
  currency: string;
  language: string;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  lowStockAlertDefault: DecimalField;
  isSuspended: boolean;
  suspensionReason?: string | null;
  suspendedAt?: Date | null;
  suspendedByUserId?: string | null;
  isVerified: boolean;
  verificationStatus: VerificationStatus;
  verificationNotes?: string | null;
  verifiedAt?: Date | null;
  verifiedBy?: string | null;
  isFeatured: boolean;
  featuredAt?: Date | null;
  featuredOrder?: number;
  featuredBy?: string | null;
  supportsDelivery: boolean;
  supportsPickup: boolean;
  deliveryFee: number;
  minOrderAmount: number;
  isOpen: boolean;
  commissionRateOverride?: number | null;
  ratingAvg: number;
  ratingCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const ShopSchema = new Schema<IShop>(
  {
    _id: { type: String, default: uuidv4 },
    slug: { type: String, trim: true, lowercase: true, default: null },
    name: { type: String, required: true, trim: true },
    legalName: { type: String, trim: true, default: null },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true, default: null },
    address: { type: String, trim: true, default: null },
    city: { type: String, trim: true, default: null, index: true },
    state: { type: String, trim: true, default: null },
    pincode: { type: String, trim: true, default: null, index: true },
    category: { type: String, trim: true, default: 'Kirana & Grocery', index: true },
    description: { type: String, trim: true, default: null },
    bannerUrl: { type: String, trim: true, default: null },
    logoUrl: { type: String, trim: true, default: null },
    gstNumber: { type: String, trim: true, uppercase: true, default: null },
    currency: { type: String, default: 'INR' },
    language: { type: String, default: 'hi' },
    invoicePrefix: { type: String, default: 'INV-' },
    nextInvoiceNumber: { type: Number, default: 1 },
    lowStockAlertDefault: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(5),
      get: decimalGetter,
    },
    isSuspended: { type: Boolean, default: false },
    suspensionReason: { type: String, default: null },
    suspendedAt: { type: Date, default: null },
    suspendedByUserId: { type: String, ref: 'User', default: null },
    isVerified: { type: Boolean, default: false, index: true },
    verificationStatus: {
      type: String,
      enum: ['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'],
      default: 'UNVERIFIED',
      index: true,
    },
    verificationNotes: { type: String, default: null },
    verifiedAt: { type: Date, default: null },
    verifiedBy: { type: String, ref: 'User', default: null },
    isFeatured: { type: Boolean, default: false, index: true },
    featuredAt: { type: Date, default: null },
    featuredOrder: { type: Number, default: 0, index: true },
    featuredBy: { type: String, ref: 'User', default: null },
    supportsDelivery: { type: Boolean, default: true },
    supportsPickup: { type: Boolean, default: true },
    deliveryFee: { type: Number, default: 0 },
    minOrderAmount: { type: Number, default: 0 },
    isOpen: { type: Boolean, default: true },
    commissionRateOverride: { type: Number, default: null },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  schemaOptions
);

ShopSchema.index(
  { slug: 1 },
  {
    unique: true,
    partialFilterExpression: { slug: { $type: 'string', $gt: '' } },
  }
);
ShopSchema.index({ isFeatured: 1, verificationStatus: 1, isSuspended: 1, featuredOrder: 1, featuredAt: -1 });
ShopSchema.index({ verificationStatus: 1, isSuspended: 1, createdAt: -1 });

export const ShopModel: Model<IShop> = mongoose.models.Shop || mongoose.model<IShop>('Shop', ShopSchema);

// ==========================================
// 3. SHOP MEMBER MODEL (RBAC)
// ==========================================
export type Role = 'OWNER' | 'STAFF' | 'CASHIER' | 'MANAGER' | 'INVENTORY_STAFF' | 'REPORTS_VIEWER';
export type MemberStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED';

export interface IShopMember {
  _id: string;
  id: string;
  shopId: string;
  userId: string;
  role: Role;
  status: MemberStatus;
  permissions?: any;
  joinedAt: Date;
}

const ShopMemberSchema = new Schema<IShopMember>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    userId: { type: String, required: true, ref: 'User', index: true },
    role: {
      type: String,
      enum: ['OWNER', 'STAFF', 'CASHIER', 'MANAGER', 'INVENTORY_STAFF', 'REPORTS_VIEWER'],
      default: 'STAFF',
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INVITED', 'SUSPENDED'],
      default: 'ACTIVE',
    },
    permissions: { type: Schema.Types.Mixed, default: null },
    joinedAt: { type: Date, default: Date.now },
  },
  schemaOptions
);

ShopMemberSchema.index({ shopId: 1, userId: 1 }, { unique: true });

export const ShopMemberModel: Model<IShopMember> =
  mongoose.models.ShopMember || mongoose.model<IShopMember>('ShopMember', ShopMemberSchema);

// ==========================================
// 4. CATEGORY MODEL
// ==========================================
export interface ICategory {
  _id: string;
  id: string;
  shopId: string;
  name: string;
  description?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema = new Schema<ICategory>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: null },
  },
  schemaOptions
);

CategorySchema.index({ shopId: 1, name: 1 }, { unique: true });

export const CategoryModel: Model<ICategory> =
  mongoose.models.Category || mongoose.model<ICategory>('Category', CategorySchema);

// ==========================================
// 5. PRODUCT MODEL
// ==========================================
export type Unit = 'PCS' | 'KG' | 'GM' | 'LTR' | 'ML' | 'PACK' | 'BOX' | 'DOZEN' | 'METER';

export type ProductModerationStatus = 'APPROVED' | 'PENDING' | 'REJECTED';

export interface IProductVariant {
  id: string;
  size?: string | null;
  colour?: string | null;
  sku?: string | null;
  priceOverride?: number | null;
  stock: number;
  isAvailable: boolean;
}

export interface ISizeChartRow {
  size: string;
  chest?: string;
  length?: string;
  waist?: string;
  hip?: string;
  inseam?: string;
  shoulder?: string;
}

export interface ISizeChart {
  unit: 'IN' | 'CM';
  rows: ISizeChartRow[];
}

export interface IProduct {
  _id: string;
  id: string;
  shopId: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  categoryId?: string | null;
  unit: Unit;
  purchaseCost: DecimalField;
  sellingPrice: DecimalField;
  mrp?: DecimalField | null;
  currentStock: DecimalField;
  lowStockThreshold: DecimalField;
  expiryDate?: Date | null;
  batchNumber?: string | null;
  productAttributes?: Record<string, string | number | boolean | null>;
  variants?: IProductVariant[];
  sizeChart?: ISizeChart | null;
  description?: string | null;
  imageUrl?: string | null;
  images?: string[];
  tags?: string[];
  isMarketplaceListed: boolean;
  isFeatured: boolean;
  moderationStatus: ProductModerationStatus;
  ratingAvg: number;
  ratingCount: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<IProduct>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    name: { type: String, required: true, trim: true },
    sku: { type: String, trim: true, default: undefined },
    barcode: { type: String, trim: true, default: undefined },
    categoryId: { type: String, ref: 'Category', default: null },
    unit: {
      type: String,
      enum: ['PCS', 'KG', 'GM', 'LTR', 'ML', 'PACK', 'BOX', 'DOZEN', 'METER'],
      default: 'PCS',
    },
    purchaseCost: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    sellingPrice: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    mrp: {
      type: Schema.Types.Decimal128,
      default: null,
      get: (v: any) => (v != null ? toNumber(v) : null),
    },
    currentStock: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    lowStockThreshold: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(5),
      get: decimalGetter,
    },
    expiryDate: { type: Date, default: null },
    batchNumber: { type: String, trim: true, default: undefined },
    productAttributes: { type: Schema.Types.Mixed, default: {} },
    variants: { type: Schema.Types.Mixed, default: [] },
    sizeChart: { type: Schema.Types.Mixed, default: null },
    description: { type: String, trim: true, default: null },
    imageUrl: { type: String, trim: true, default: null },
    images: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    isMarketplaceListed: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    moderationStatus: {
      type: String,
      enum: ['APPROVED', 'PENDING', 'REJECTED'],
      default: 'APPROVED',
      index: true,
    },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  schemaOptions
);

ProductSchema.index(
  { shopId: 1, sku: 1 },
  { unique: true, partialFilterExpression: { sku: { $type: 'string', $gt: '' } } }
);
ProductSchema.index(
  { shopId: 1, barcode: 1 },
  { unique: true, partialFilterExpression: { barcode: { $type: 'string', $gt: '' } } }
);
ProductSchema.index({ shopId: 1, name: 1 });
ProductSchema.index({ shopId: 1, isActive: 1, categoryId: 1 });
ProductSchema.index({ isActive: 1, isMarketplaceListed: 1, createdAt: -1 });
ProductSchema.index({ isActive: 1, isMarketplaceListed: 1, moderationStatus: 1, createdAt: -1 });
ProductSchema.index({ shopId: 1, isActive: 1, currentStock: 1 });

export const ProductModel: Model<IProduct> =
  mongoose.models.Product || mongoose.model<IProduct>('Product', ProductSchema);

// ==========================================
// 6. STOCK MOVEMENT MODEL
// ==========================================
export type StockMovementType =
  | 'OPENING_STOCK'
  | 'PURCHASE_IN'
  | 'PURCHASE_RETURN_OUT'
  | 'SALE_OUT'
  | 'RETURN_IN'
  | 'ADJUSTMENT_UP'
  | 'ADJUSTMENT_DOWN'
  | 'DAMAGED_EXPIRED';

export interface IStockMovement {
  _id: string;
  id: string;
  shopId: string;
  productId: string;
  type: StockMovementType;
  quantity: DecimalField;
  previousStock: DecimalField;
  newStock: DecimalField;
  reason?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  purchaseId?: string | null;
  createdByUserId?: string | null;
  createdAt: Date;
}

const StockMovementSchema = new Schema<IStockMovement>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    productId: { type: String, required: true, ref: 'Product', index: true },
    type: {
      type: String,
      enum: [
        'OPENING_STOCK',
        'PURCHASE_IN',
        'PURCHASE_RETURN_OUT',
        'SALE_OUT',
        'RETURN_IN',
        'ADJUSTMENT_UP',
        'ADJUSTMENT_DOWN',
        'DAMAGED_EXPIRED',
      ],
      required: true,
    },
    quantity: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    previousStock: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    newStock: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    reason: { type: String, default: null },
    referenceType: { type: String, default: null },
    referenceId: { type: String, default: null },
    purchaseId: { type: String, ref: 'Purchase', default: null },
    createdByUserId: { type: String, ref: 'User', default: null },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  schemaOptions
);

StockMovementSchema.index({ shopId: 1, createdAt: 1 });
StockMovementSchema.index({ shopId: 1, productId: 1, createdAt: -1 });

export const StockMovementModel: Model<IStockMovement> =
  mongoose.models.StockMovement || mongoose.model<IStockMovement>('StockMovement', StockMovementSchema);

// ==========================================
// 7. CUSTOMER & UDHAAR LEDGER
// ==========================================
export type CustomerLedgerType =
  | 'CREDIT_SALE'
  | 'PAYMENT_RECEIVED'
  | 'RETURN_CREDIT'
  | 'DEBIT_ADJUSTMENT'
  | 'CREDIT_ADJUSTMENT'
  | 'ADJUSTMENT'
  | 'REVERSAL';

export interface ICustomer {
  _id: string;
  id: string;
  shopId: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  isActive: boolean;
  isPhoneVerified?: boolean;
  marketplaceUserId?: string | null;
  totalPurchases?: number;
  pendingOrderAmount?: number;
  onlineOrdersCount?: number;
  currentBalance: DecimalField;
  creditLimit?: DecimalField | null;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: null },
    email: { type: String, trim: true, lowercase: true, default: null },
    address: { type: String, trim: true, default: null },
    notes: { type: String, trim: true, default: null },
    isActive: { type: Boolean, default: true, index: true },
    isPhoneVerified: { type: Boolean, default: false },
    marketplaceUserId: { type: String, ref: 'User', default: null, index: true },
    totalPurchases: { type: Number, default: 0 },
    pendingOrderAmount: { type: Number, default: 0 },
    onlineOrdersCount: { type: Number, default: 0 },
    currentBalance: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    creditLimit: {
      type: Schema.Types.Decimal128,
      default: null,
      get: (v: any) => (v != null ? toNumber(v) : null),
    },
  },
  schemaOptions
);

CustomerSchema.index(
  { shopId: 1, phone: 1 },
  {
    name: 'unique_active_shop_customer_phone',
    unique: true,
    partialFilterExpression: { phone: { $type: 'string' }, isActive: true },
  }
);
CustomerSchema.index({ shopId: 1, name: 1 });
CustomerSchema.index({ shopId: 1, isActive: 1, currentBalance: -1 });

export const CustomerModel: Model<ICustomer> =
  mongoose.models.Customer || mongoose.model<ICustomer>('Customer', CustomerSchema);

export interface ICustomerLedgerEntry {
  _id: string;
  id: string;
  shopId: string;
  customerId: string;
  type: CustomerLedgerType;
  amount: DecimalField;
  balanceBefore: DecimalField;
  balanceAfter: DecimalField;
  referenceType?: string | null;
  referenceId?: string | null;
  referenceNumber?: string | null;
  reversalOfEntryId?: string | null;
  reason?: string | null;
  adjustmentDate?: Date | null;
  notes?: string | null;
  createdByUserId?: string | null;
  createdAt: Date;
}

const CustomerLedgerEntrySchema = new Schema<ICustomerLedgerEntry>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    customerId: { type: String, required: true, ref: 'Customer', index: true },
    type: {
      type: String,
      enum: [
        'CREDIT_SALE',
        'PAYMENT_RECEIVED',
        'RETURN_CREDIT',
        'DEBIT_ADJUSTMENT',
        'CREDIT_ADJUSTMENT',
        'ADJUSTMENT',
        'REVERSAL',
      ],
      required: true,
    },
    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    balanceBefore: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    balanceAfter: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    referenceType: { type: String, default: null },
    referenceId: { type: String, default: null },
    referenceNumber: { type: String, trim: true, default: null },
    reversalOfEntryId: { type: String, default: null },
    reason: { type: String, trim: true, default: null },
    adjustmentDate: { type: Date, default: null },
    notes: { type: String, default: null },
    createdByUserId: { type: String, ref: 'User', default: null },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  schemaOptions
);

CustomerLedgerEntrySchema.index({ shopId: 1, customerId: 1, createdAt: -1 });
CustomerLedgerEntrySchema.index({ shopId: 1, type: 1, createdAt: -1 });

export const CustomerLedgerEntryModel: Model<ICustomerLedgerEntry> =
  mongoose.models.CustomerLedgerEntry ||
  mongoose.model<ICustomerLedgerEntry>('CustomerLedgerEntry', CustomerLedgerEntrySchema);

// ==========================================
// 8. SUPPLIER & SUPPLIER LEDGER
// ==========================================
export type SupplierLedgerType =
  | 'PURCHASE_BILL'
  | 'PAYMENT_MADE'
  | 'RETURN_DEBIT'
  | 'DEBIT_ADJUSTMENT'
  | 'CREDIT_ADJUSTMENT'
  | 'ADJUSTMENT'
  | 'REVERSAL';

export interface ISupplier {
  _id: string;
  id: string;
  shopId: string;
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  category?: string | null;
  paymentTerms?: string | null;
  gstNumber?: string | null;
  notes?: string | null;
  isActive: boolean;
  currentBalance: DecimalField;
  createdAt: Date;
  updatedAt: Date;
}

const SupplierSchema = new Schema<ISupplier>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, trim: true, default: null },
    phone: { type: String, trim: true, default: null },
    email: { type: String, trim: true, lowercase: true, default: null },
    address: { type: String, trim: true, default: null },
    city: { type: String, trim: true, default: null },
    state: { type: String, trim: true, default: null },
    pincode: { type: String, trim: true, default: null },
    category: { type: String, trim: true, default: null },
    paymentTerms: { type: String, trim: true, default: null },
    gstNumber: { type: String, trim: true, uppercase: true, default: null },
    notes: { type: String, trim: true, default: null },
    isActive: { type: Boolean, default: true, index: true },
    currentBalance: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
  },
  schemaOptions
);

SupplierSchema.index({ shopId: 1, name: 1 });
SupplierSchema.index({ shopId: 1, phone: 1 });

export const SupplierModel: Model<ISupplier> =
  mongoose.models.Supplier || mongoose.model<ISupplier>('Supplier', SupplierSchema);

export interface ISupplierLedgerEntry {
  _id: string;
  id: string;
  shopId: string;
  supplierId: string;
  type: SupplierLedgerType;
  amount: DecimalField;
  balanceBefore: DecimalField;
  balanceAfter: DecimalField;
  referenceType?: string | null;
  referenceId?: string | null;
  reversalOfEntryId?: string | null;
  notes?: string | null;
  createdByUserId?: string | null;
  createdAt: Date;
}

const SupplierLedgerEntrySchema = new Schema<ISupplierLedgerEntry>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    supplierId: { type: String, required: true, ref: 'Supplier', index: true },
    type: {
      type: String,
      enum: [
        'PURCHASE_BILL',
        'PAYMENT_MADE',
        'RETURN_DEBIT',
        'DEBIT_ADJUSTMENT',
        'CREDIT_ADJUSTMENT',
        'ADJUSTMENT',
        'REVERSAL',
      ],
      required: true,
    },
    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    balanceBefore: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    balanceAfter: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    referenceType: { type: String, default: null },
    referenceId: { type: String, default: null },
    reversalOfEntryId: { type: String, default: null },
    notes: { type: String, default: null },
    createdByUserId: { type: String, ref: 'User', default: null },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  schemaOptions
);

export const SupplierLedgerEntryModel: Model<ISupplierLedgerEntry> =
  mongoose.models.SupplierLedgerEntry ||
  mongoose.model<ISupplierLedgerEntry>('SupplierLedgerEntry', SupplierLedgerEntrySchema);

// ==========================================
// 9. SALES, SALE ITEMS & PAYMENTS
// ==========================================
export type PaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'CREDIT' | 'BANK_TRANSFER' | 'SPLIT';
export type PaymentStatus = 'PAID' | 'PARTIAL' | 'UNPAID';
export type SaleStatus = 'COMPLETED' | 'CANCELLED';
export type DiscountType = 'PERCENT' | 'FIXED';

export interface ISaleItem {
  _id: string;
  id: string;
  productId?: string | null;
  productName: string;
  sku?: string | null;
  unit: Unit;
  quantity: DecimalField;
  unitPrice: DecimalField;
  costPriceSnapshot: DecimalField;
  discount: DecimalField;
  taxRate: DecimalField;
  taxAmount: DecimalField;
  totalPrice: DecimalField;
}

export interface ISale {
  _id: string;
  id: string;
  shopId: string;
  invoiceNumber: string;
  customerId?: string | null;
  subtotal: DecimalField;
  discountType?: DiscountType | null;
  discountValue: DecimalField;
  discountAmount: DecimalField;
  taxRate: DecimalField;
  taxAmount: DecimalField;
  totalAmount: DecimalField;
  paidAmount: DecimalField;
  dueAmount: DecimalField;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  cancelledAt?: Date | null;
  cancellationReason?: string | null;
  notes?: string | null;
  createdByUserId?: string | null;
  items: ISaleItem[];
  createdAt: Date;
  updatedAt: Date;
}

const SaleItemSchema = new Schema<ISaleItem>(
  {
    _id: { type: String, default: uuidv4 },
    productId: { type: String, ref: 'Product', default: null },
    productName: { type: String, required: true },
    sku: { type: String, default: null },
    unit: { type: String, default: 'PCS' },
    quantity: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    unitPrice: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    costPriceSnapshot: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    discount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    taxRate: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    taxAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    totalPrice: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
  },
  { _id: true, toJSON: { getters: true }, toObject: { getters: true } }
);

const SaleSchema = new Schema<ISale>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    invoiceNumber: { type: String, required: true },
    customerId: { type: String, ref: 'Customer', default: null, index: true },
    subtotal: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    discountType: { type: String, enum: ['PERCENT', 'FIXED'], default: null },
    discountValue: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    discountAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    taxRate: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    taxAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    totalAmount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    paidAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    dueAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'PARTIAL', 'UNPAID'],
      default: 'PAID',
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'CREDIT', 'BANK_TRANSFER', 'SPLIT'],
      default: 'CASH',
    },
    status: {
      type: String,
      enum: ['COMPLETED', 'CANCELLED'],
      default: 'COMPLETED',
      index: true,
    },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, default: null },
    notes: { type: String, default: null },
    createdByUserId: { type: String, ref: 'User', default: null },
    items: [SaleItemSchema],
  },
  schemaOptions
);

SaleSchema.index({ shopId: 1, invoiceNumber: 1 }, { unique: true });
SaleSchema.index({ shopId: 1, createdAt: 1 });
SaleSchema.index({ shopId: 1, status: 1, createdAt: -1 });

export const SaleModel: Model<ISale> = mongoose.models.Sale || mongoose.model<ISale>('Sale', SaleSchema);

export interface IPayment {
  _id: string;
  id: string;
  shopId: string;
  saleId?: string | null;
  customerId?: string | null;
  amount: DecimalField;
  method: PaymentMethod;
  referenceNumber?: string | null;
  notes?: string | null;
  recordedByUserId?: string | null;
  createdAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    saleId: { type: String, ref: 'Sale', default: null, index: true },
    customerId: { type: String, ref: 'Customer', default: null, index: true },
    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    method: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'CREDIT', 'BANK_TRANSFER', 'SPLIT'],
      required: true,
    },
    referenceNumber: { type: String, default: null },
    notes: { type: String, default: null },
    recordedByUserId: { type: String, ref: 'User', default: null },
    createdAt: { type: Date, default: Date.now },
  },
  schemaOptions
);

PaymentSchema.index({ shopId: 1, customerId: 1, createdAt: -1 });
PaymentSchema.index({ shopId: 1, createdAt: -1 });

export const PaymentModel: Model<IPayment> =
  mongoose.models.Payment || mongoose.model<IPayment>('Payment', PaymentSchema);

// ==========================================
// 10. PURCHASES & SUPPLIER PAYMENTS
// ==========================================
export interface IPurchaseItem {
  _id: string;
  id: string;
  productId?: string | null;
  productName: string;
  sku?: string | null;
  unit: Unit;
  quantity: DecimalField;
  receivedQuantity?: DecimalField;
  unitCost: DecimalField;
  discount: DecimalField;
  taxRate: DecimalField;
  taxAmount: DecimalField;
  totalCost: DecimalField;
}

export type PurchaseStatus =
  | 'DRAFT'
  | 'ORDERED'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED'
  | 'COMPLETED'
  | 'CANCELLED';

export interface IPurchase {
  _id: string;
  id: string;
  shopId: string;
  invoiceNumber: string;
  supplierInvoiceNumber?: string | null;
  supplierId?: string | null;
  subtotal: DecimalField;
  discountAmount: DecimalField;
  taxAmount: DecimalField;
  totalAmount: DecimalField;
  paidAmount: DecimalField;
  dueAmount: DecimalField;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  status: PurchaseStatus;
  cancelledAt?: Date | null;
  cancellationReason?: string | null;
  purchaseDate: Date;
  notes?: string | null;
  createdByUserId?: string | null;
  items: IPurchaseItem[];
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseItemSchema = new Schema<IPurchaseItem>(
  {
    _id: { type: String, default: uuidv4 },
    productId: { type: String, ref: 'Product', default: null },
    productName: { type: String, required: true },
    sku: { type: String, default: null },
    unit: { type: String, default: 'PCS' },
    quantity: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    receivedQuantity: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    unitCost: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    discount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    taxRate: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    taxAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    totalCost: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
  },
  { _id: true, toJSON: { getters: true }, toObject: { getters: true } }
);

const PurchaseSchema = new Schema<IPurchase>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    invoiceNumber: { type: String, required: true },
    supplierInvoiceNumber: { type: String, default: null },
    supplierId: { type: String, ref: 'Supplier', default: null, index: true },
    subtotal: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    discountAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    taxAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    totalAmount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    paidAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    dueAmount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'PARTIAL', 'UNPAID'],
      default: 'PAID',
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'CREDIT', 'BANK_TRANSFER', 'SPLIT'],
      default: 'CASH',
    },
    status: {
      type: String,
      enum: ['DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'COMPLETED', 'CANCELLED'],
      default: 'COMPLETED',
      index: true,
    },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, default: null },
    purchaseDate: { type: Date, default: Date.now },
    notes: { type: String, default: null },
    createdByUserId: { type: String, ref: 'User', default: null },
    items: [PurchaseItemSchema],
  },
  schemaOptions
);

PurchaseSchema.index({ shopId: 1, invoiceNumber: 1 }, { unique: true });
PurchaseSchema.index({ shopId: 1, purchaseDate: 1 });

export const PurchaseModel: Model<IPurchase> =
  mongoose.models.Purchase || mongoose.model<IPurchase>('Purchase', PurchaseSchema);

export interface ISupplierPayment {
  _id: string;
  id: string;
  shopId: string;
  supplierId: string;
  purchaseId?: string | null;
  amount: DecimalField;
  method: PaymentMethod | 'CHEQUE' | 'OTHER';
  referenceNumber?: string | null;
  notes?: string | null;
  recordedByUserId?: string | null;
  createdAt: Date;
}

const SupplierPaymentSchema = new Schema<ISupplierPayment>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    supplierId: { type: String, required: true, ref: 'Supplier', index: true },
    purchaseId: { type: String, ref: 'Purchase', default: null },
    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    method: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'CREDIT', 'BANK_TRANSFER', 'SPLIT', 'CHEQUE', 'OTHER'],
      default: 'CASH',
    },
    referenceNumber: { type: String, default: null },
    notes: { type: String, default: null },
    recordedByUserId: { type: String, ref: 'User', default: null },
    createdAt: { type: Date, default: Date.now },
  },
  schemaOptions
);

SupplierPaymentSchema.index({ shopId: 1, supplierId: 1, createdAt: -1 });
SupplierPaymentSchema.index({ shopId: 1, createdAt: -1 });

export const SupplierPaymentModel: Model<ISupplierPayment> =
  mongoose.models.SupplierPayment || mongoose.model<ISupplierPayment>('SupplierPayment', SupplierPaymentSchema);

// ==========================================
// 10B. PURCHASE RECEIPTS & GOODS RECEIVED (GRN)
// ==========================================
export interface IPurchaseReceiptItem {
  _id: string;
  productId: string;
  productName: string;
  quantityReceived: DecimalField;
  quantityRejected?: DecimalField;
  unitCost: DecimalField;
}

export interface IPurchaseReceipt {
  _id: string;
  id: string;
  shopId: string;
  purchaseId: string;
  supplierId?: string | null;
  receiptNumber: string;
  receiptDate: Date;
  receivedByUserId?: string | null;
  notes?: string | null;
  items: IPurchaseReceiptItem[];
  createdAt: Date;
}

const PurchaseReceiptItemSchema = new Schema<IPurchaseReceiptItem>(
  {
    _id: { type: String, default: uuidv4 },
    productId: { type: String, required: true, ref: 'Product' },
    productName: { type: String, required: true },
    quantityReceived: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    quantityRejected: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    unitCost: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
  },
  { _id: true, toJSON: { getters: true }, toObject: { getters: true } }
);

const PurchaseReceiptSchema = new Schema<IPurchaseReceipt>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    purchaseId: { type: String, required: true, ref: 'Purchase', index: true },
    supplierId: { type: String, ref: 'Supplier', default: null, index: true },
    receiptNumber: { type: String, required: true },
    receiptDate: { type: Date, default: Date.now },
    receivedByUserId: { type: String, ref: 'User', default: null },
    notes: { type: String, default: null },
    items: [PurchaseReceiptItemSchema],
  },
  schemaOptions
);

PurchaseReceiptSchema.index({ shopId: 1, receiptNumber: 1 });

export const PurchaseReceiptModel: Model<IPurchaseReceipt> =
  mongoose.models.PurchaseReceipt || mongoose.model<IPurchaseReceipt>('PurchaseReceipt', PurchaseReceiptSchema);

// ==========================================
// 10C. PURCHASE RETURNS
// ==========================================
export interface IPurchaseReturnItem {
  _id: string;
  productId: string;
  productName: string;
  quantity: DecimalField;
  unitCost: DecimalField;
  totalAmount: DecimalField;
  reason?: string | null;
}

export interface IPurchaseReturn {
  _id: string;
  id: string;
  shopId: string;
  purchaseId: string;
  supplierId?: string | null;
  returnNumber: string;
  returnDate: Date;
  reason: string;
  totalAmount: DecimalField;
  createdByUserId?: string | null;
  returnedByUserId?: string | null;
  items: IPurchaseReturnItem[];
  createdAt: Date;
}

const PurchaseReturnItemSchema = new Schema<IPurchaseReturnItem>(
  {
    _id: { type: String, default: uuidv4 },
    productId: { type: String, required: true, ref: 'Product' },
    productName: { type: String, required: true },
    quantity: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    unitCost: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    totalAmount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    reason: { type: String, default: null },
  },
  { _id: true, toJSON: { getters: true }, toObject: { getters: true } }
);

const PurchaseReturnSchema = new Schema<IPurchaseReturn>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    purchaseId: { type: String, required: true, ref: 'Purchase', index: true },
    supplierId: { type: String, default: null, ref: 'Supplier', index: true },
    returnNumber: { type: String, required: true },
    returnDate: { type: Date, default: Date.now },
    reason: { type: String, required: true },
    totalAmount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    createdByUserId: { type: String, ref: 'User', default: null },
    returnedByUserId: { type: String, ref: 'User', default: null },
    items: [PurchaseReturnItemSchema],
  },
  schemaOptions
);

PurchaseReturnSchema.index({ shopId: 1, returnNumber: 1 });

export const PurchaseReturnModel: Model<IPurchaseReturn> =
  mongoose.models.PurchaseReturn || mongoose.model<IPurchaseReturn>('PurchaseReturn', PurchaseReturnSchema);

// ==========================================
// 11. EXPENSE MODEL
// ==========================================
export interface IExpense {
  _id: string;
  id: string;
  shopId: string;
  title: string;
  category: string;
  amount: DecimalField;
  paymentMethod: PaymentMethod;
  supplierId?: string | null;
  payeeName?: string | null;
  referenceNumber?: string | null;
  receiptUrl?: string | null;
  notes?: string | null;
  expenseDate: Date;
  recordedByUserId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    title: { type: String, default: 'Expense' },
    category: { type: String, required: true, index: true },
    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'CARD', 'CREDIT', 'BANK_TRANSFER', 'SPLIT'],
      default: 'CASH',
    },
    supplierId: { type: String, ref: 'Supplier', default: null },
    payeeName: { type: String, default: null },
    referenceNumber: { type: String, default: null },
    receiptUrl: { type: String, default: null },
    notes: { type: String, default: null },
    expenseDate: { type: Date, default: Date.now, index: true },
    recordedByUserId: { type: String, ref: 'User', default: null },
  },
  schemaOptions
);

export const ExpenseModel: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>('Expense', ExpenseSchema);

// ==========================================
// 12. AUDIT LOG MODEL
// ==========================================
export interface IAuditLog {
  _id: string;
  id: string;
  shopId?: string | null;
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: any;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, ref: 'Shop', default: null, index: true },
    userId: { type: String, ref: 'User', default: null, index: true },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: String, default: null },
    details: { type: Schema.Types.Mixed, default: null },
    ipAddress: { type: String, default: null },
    userAgent: { type: String, default: null },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  schemaOptions
);

AuditLogSchema.index({ shopId: 1, createdAt: -1 });
AuditLogSchema.index({ entity: 1, entityId: 1, createdAt: -1 });

export const AuditLogModel: Model<IAuditLog> =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

// ==========================================
// 13. IDEMPOTENCY KEY MODEL
// ==========================================
export interface IIdempotencyKey {
  _id: string;
  id: string;
  key: string;
  shopId: string;
  endpoint: string;
  requestPayloadHash: string;
  responseStatusCode: number;
  responseBody: any;
  createdAt: Date;
  expiresAt: Date;
}

const IdempotencyKeySchema = new Schema<IIdempotencyKey>(
  {
    _id: { type: String, default: uuidv4 },
    key: { type: String, required: true },
    shopId: { type: String, required: true, ref: 'Shop' },
    endpoint: { type: String, required: true },
    requestPayloadHash: { type: String, required: true },
    responseStatusCode: { type: Number, required: true },
    responseBody: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  schemaOptions
);

IdempotencyKeySchema.index({ shopId: 1, key: 1 }, { unique: true });

export const IdempotencyKeyModel: Model<IIdempotencyKey> =
  mongoose.models.IdempotencyKey || mongoose.model<IIdempotencyKey>('IdempotencyKey', IdempotencyKeySchema);

// ==========================================
// 12. SUBSCRIPTION PLAN MODEL (Founder Managed)
// ==========================================
export interface ISubscriptionPlan {
  _id: string;
  id: string;
  code: string;
  name: string;
  description: string;
  monthlyPrice: DecimalField;
  annualPrice: DecimalField;
  currency: string;
  trialDays: number;
  maxStaff: number;
  maxProducts: number;
  features: string[];
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    _id: { type: String, default: uuidv4 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    monthlyPrice: {
      type: Schema.Types.Decimal128,
      required: true,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    annualPrice: {
      type: Schema.Types.Decimal128,
      required: true,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    currency: { type: String, default: 'INR' },
    trialDays: { type: Number, default: 14 },
    maxStaff: { type: Number, default: 3 },
    maxProducts: { type: Number, default: 500 },
    features: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  schemaOptions
);

export const SubscriptionPlanModel: Model<ISubscriptionPlan> =
  mongoose.models.SubscriptionPlan ||
  mongoose.model<ISubscriptionPlan>('SubscriptionPlan', SubscriptionPlanSchema);

// ==========================================
// 13. SUBSCRIPTION MODEL (Shop Level)
// ==========================================
export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
export type BillingCycle = 'MONTHLY' | 'ANNUAL' | 'NONE';

export interface ISubscription {
  _id: string;
  id: string;
  shopId: string;
  planId?: string | null;
  planCode: string;
  status: SubscriptionStatus;
  billingCycle: BillingCycle;
  startsAt: Date;
  expiresAt?: Date | null;
  cancelledAt?: Date | null;
  amount: DecimalField;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    planId: { type: String, ref: 'SubscriptionPlan', default: null },
    planCode: { type: String, required: true, default: 'FREE_TRIAL', uppercase: true },
    status: {
      type: String,
      enum: ['TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED'],
      default: 'TRIAL',
      index: true,
    },
    billingCycle: {
      type: String,
      enum: ['MONTHLY', 'ANNUAL', 'NONE'],
      default: 'NONE',
    },
    startsAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    amount: {
      type: Schema.Types.Decimal128,
      default: () => toDecimal128(0),
      get: decimalGetter,
    },
    notes: { type: String, default: null },
  },
  schemaOptions
);

export const SubscriptionModel: Model<ISubscription> =
  mongoose.models.Subscription || mongoose.model<ISubscription>('Subscription', SubscriptionSchema);

// ==========================================
// 14. PLATFORM PAYMENT / INVOICE MODEL (SaaS Revenue)
// ==========================================
export type PlatformPaymentStatus = 'SUCCESS' | 'FAILED' | 'PENDING' | 'REFUNDED';
export type PlatformGateway = 'RAZORPAY' | 'STRIPE' | 'MANUAL_BANK' | 'CASH';

export interface IPlatformPayment {
  _id: string;
  id: string;
  invoiceNumber: string;
  shopId: string;
  planCode: string;
  amount: DecimalField;
  currency: string;
  status: PlatformPaymentStatus;
  paymentGateway: PlatformGateway;
  gatewayPaymentId?: string | null;
  gatewayOrderId?: string | null;
  paidAt?: Date | null;
  periodStart: Date;
  periodEnd: Date;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformPaymentSchema = new Schema<IPlatformPayment>(
  {
    _id: { type: String, default: uuidv4 },
    invoiceNumber: { type: String, required: true, unique: true },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    planCode: { type: String, required: true, uppercase: true },
    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      get: decimalGetter,
    },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILED', 'PENDING', 'REFUNDED'],
      default: 'PENDING',
      index: true,
    },
    paymentGateway: {
      type: String,
      enum: ['RAZORPAY', 'STRIPE', 'MANUAL_BANK', 'CASH'],
      default: 'MANUAL_BANK',
    },
    gatewayPaymentId: { type: String, default: null },
    gatewayOrderId: { type: String, default: null },
    paidAt: { type: Date, default: null },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    notes: { type: String, default: null },
  },
  schemaOptions
);

export const PlatformPaymentModel: Model<IPlatformPayment> =
  mongoose.models.PlatformPayment ||
  mongoose.model<IPlatformPayment>('PlatformPayment', PlatformPaymentSchema);

// ==========================================
// 15. SUPPORT TICKET MODEL
// ==========================================
export type TicketCategory =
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
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'RESOLVED' | 'CLOSED';

export interface ITicketActivity {
  _id: string;
  action: string;
  actorName: string;
  actorRole: string;
  note?: string | null;
  createdAt: Date;
}

export interface ITicketMessage {
  _id: string;
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'USER' | 'FOUNDER_SUPPORT';
  text: string;
  isInternalNote: boolean;
  createdAt: Date;
}

export interface ISupportTicket {
  _id: string;
  id: string;
  ticketNumber: string;
  shopId?: string | null;
  userId?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  messages: ITicketMessage[];
  activityLog?: ITicketActivity[];
  assignedToUserId?: string | null;
  resolvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const TicketMessageSchema = new Schema<ITicketMessage>(
  {
    _id: { type: String, default: uuidv4 },
    senderId: { type: String, required: true },
    senderName: { type: String, required: true },
    senderRole: {
      type: String,
      enum: ['USER', 'FOUNDER_SUPPORT'],
      default: 'USER',
    },
    text: { type: String, required: true, trim: true },
    isInternalNote: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  schemaOptions
);

const TicketActivitySchema = new Schema<ITicketActivity>(
  {
    _id: { type: String, default: uuidv4 },
    action: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, default: 'USER' },
    note: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  schemaOptions
);

const SupportTicketSchema = new Schema<ISupportTicket>(
  {
    _id: { type: String, default: uuidv4 },
    ticketNumber: { type: String, required: true, unique: true },
    shopId: { type: String, ref: 'Shop', default: null, index: true },
    userId: { type: String, ref: 'User', default: null, index: true },
    contactName: { type: String, default: null },
    contactPhone: { type: String, default: null },
    contactEmail: { type: String, default: null },
    subject: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'BILLING',
        'TECHNICAL',
        'FEATURE_REQUEST',
        'HARDWARE',
        'ORDER',
        'MARKETPLACE',
        'ACCOUNT',
        'INVENTORY',
        'SUBSCRIPTION',
        'OTHER',
      ],
      default: 'OTHER',
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
      index: true,
    },
    attachmentUrl: { type: String, default: null },
    attachmentName: { type: String, default: null },
    messages: [TicketMessageSchema],
    activityLog: [TicketActivitySchema],
    assignedToUserId: { type: String, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
  },
  schemaOptions
);

export const SupportTicketModel: Model<ISupportTicket> =
  mongoose.models.SupportTicket ||
  mongoose.model<ISupportTicket>('SupportTicket', SupportTicketSchema);

// ==========================================
// 16. PLATFORM SETTINGS MODEL (Global Founder Settings)
// ==========================================
export interface IPlatformSettings {
  _id: string;
  id: string;
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  paymentGatewayEnabled: boolean;
  smsProvider: 'msg91' | 'twilio';
  defaultTrialDays: number;
  defaultCommissionRate: number;
  platformFeeFixed: number;
  featuredShopFee: number;
  featuredProductFee: number;
  customerMembershipFee: number;
  maintenanceMode: boolean;
  updatedByUserId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformSettingsSchema = new Schema<IPlatformSettings>(
  {
    _id: { type: String, default: 'PLATFORM_SETTINGS_GLOBAL' },
    platformName: { type: String, default: 'DukaanOS' },
    supportEmail: { type: String, default: OFFICIAL_SUPPORT_CONFIG.email },
    supportPhone: { type: String, default: OFFICIAL_SUPPORT_CONFIG.phoneDisplay },
    paymentGatewayEnabled: { type: Boolean, default: false },
    smsProvider: { type: String, enum: ['msg91', 'twilio'], default: 'msg91' },
    defaultTrialDays: { type: Number, default: 14 },
    defaultCommissionRate: { type: Number, default: 2.5 },
    platformFeeFixed: { type: Number, default: 0 },
    featuredShopFee: { type: Number, default: 499 },
    featuredProductFee: { type: Number, default: 99 },
    customerMembershipFee: { type: Number, default: 99 },
    maintenanceMode: { type: Boolean, default: false },
    updatedByUserId: { type: String, ref: 'User', default: null },
  },
  schemaOptions
);

export const PlatformSettingsModel: Model<IPlatformSettings> =
  mongoose.models.PlatformSettings ||
  mongoose.model<IPlatformSettings>('PlatformSettings', PlatformSettingsSchema);

// ==========================================
// 17. MARKETPLACE ORDER MODEL
// ==========================================
export type MarketplaceOrderStatus =
  | 'NEW'
  | 'PENDING'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_FAILED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REJECTED';

export type FulfillmentType = 'DELIVERY' | 'PICKUP';
export type MarketplacePaymentMethod = 'COD' | 'RAZORPAY' | 'UPI';
export type MarketplacePaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface IMarketplaceOrderItem {
  productId: string;
  productName: string;
  unit: string;
  imageUrl?: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  variantId?: string | null;
  size?: string | null;
  colour?: string | null;
}

export interface IMarketplaceOrderStatusEvent {
  status: MarketplaceOrderStatus;
  note?: string | null;
  updatedByUserId?: string | null;
  timestamp: Date;
}

export interface IMarketplaceOrder {
  _id: string;
  id: string;
  orderNumber: string;
  customerId: string;
  shopCustomerId?: string | null;
  sessionTag?: string | null;
  shopId: string;
  items: IMarketplaceOrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  deliveryFee: number;
  platformFee: number;
  commissionRate: number;
  commissionAmount: number;
  netShopPayout: number;
  totalAmount: number;
  fulfillmentType: FulfillmentType;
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
  customerNotes?: string | null;
  status: MarketplaceOrderStatus;
  cancellationReason?: string | null;
  paymentMethod: MarketplacePaymentMethod;
  paymentStatus: MarketplacePaymentStatus;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  idempotencyKey?: string | null;
  statusHistory: IMarketplaceOrderStatusEvent[];
  acceptedAt?: Date | null;
  preparingAt?: Date | null;
  readyAt?: Date | null;
  outForDeliveryAt?: Date | null;
  deliveredAt?: Date | null;
  rejectedAt?: Date | null;
  cancelledAt?: Date | null;
  acknowledgedAt?: Date | null;
  notificationStatus?: 'PENDING' | 'SENT' | 'FAILED';
  notificationFailureReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const MarketplaceOrderSchema = new Schema<IMarketplaceOrder>(
  {
    _id: { type: String, default: uuidv4 },
    orderNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, required: true, ref: 'User', index: true },
    shopCustomerId: { type: String, ref: 'Customer', default: null, index: true },
    sessionTag: { type: String, default: null, index: true },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    items: [
      {
        productId: { type: String, required: true, ref: 'Product' },
        productName: { type: String, required: true },
        unit: { type: String, default: 'PCS' },
        imageUrl: { type: String, default: null },
        quantity: { type: Number, required: true },
        unitPrice: { type: Number, required: true },
        totalPrice: { type: Number, required: true },
        variantId: { type: String, default: null },
        size: { type: String, default: null },
        colour: { type: String, default: null },
      },
    ],
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    couponCode: { type: String, default: null },
    deliveryFee: { type: Number, default: 0 },
    platformFee: { type: Number, default: 0 },
    commissionRate: { type: Number, default: 0 },
    commissionAmount: { type: Number, default: 0 },
    netShopPayout: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    fulfillmentType: { type: String, enum: ['DELIVERY', 'PICKUP'], default: 'DELIVERY' },
    deliveryAddress: { type: Schema.Types.Mixed, default: null },
    customerNotes: { type: String, default: null },
    status: {
      type: String,
      enum: [
        'NEW',
        'PENDING',
        'PAYMENT_PENDING',
        'PAYMENT_FAILED',
        'ACCEPTED',
        'PREPARING',
        'READY',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'CANCELLED',
        'REJECTED',
      ],
      default: 'PENDING',
      index: true,
    },
    cancellationReason: { type: String, default: null },
    paymentMethod: { type: String, enum: ['COD', 'RAZORPAY', 'UPI'], default: 'COD' },
    paymentStatus: { type: String, enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'], default: 'PENDING', index: true },
    razorpayOrderId: { type: String, default: null, index: true },
    razorpayPaymentId: { type: String, default: null },
    idempotencyKey: { type: String, default: null },
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: null },
        updatedByUserId: { type: String, default: null },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    acceptedAt: { type: Date, default: null },
    preparingAt: { type: Date, default: null },
    readyAt: { type: Date, default: null },
    outForDeliveryAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    acknowledgedAt: { type: Date, default: null },
    notificationStatus: {
      type: String,
      enum: ['PENDING', 'SENT', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    notificationFailureReason: { type: String, default: null },
  },
  schemaOptions
);

MarketplaceOrderSchema.index({ customerId: 1, createdAt: -1 });
MarketplaceOrderSchema.index({ shopId: 1, status: 1, createdAt: -1 });
MarketplaceOrderSchema.index({ status: 1, createdAt: -1 });
MarketplaceOrderSchema.index(
  { customerId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const MarketplaceOrderModel: Model<IMarketplaceOrder> =
  mongoose.models.MarketplaceOrder ||
  mongoose.model<IMarketplaceOrder>('MarketplaceOrder', MarketplaceOrderSchema);

// ==========================================
// 18. MARKETPLACE CART MODEL
// ==========================================
export interface IMarketplaceCart {
  _id: string;
  id: string;
  userId: string;
  shopId?: string | null;
  items: Array<{
    productId: string;
    quantity: number;
  }>;
  updatedAt: Date;
}

const MarketplaceCartSchema = new Schema<IMarketplaceCart>(
  {
    _id: { type: String, default: uuidv4 },
    userId: { type: String, required: true, unique: true, ref: 'User' },
    shopId: { type: String, ref: 'Shop', default: null },
    items: [
      {
        productId: { type: String, required: true, ref: 'Product' },
        quantity: { type: Number, required: true, min: 0.01 },
        variantId: { type: String, default: null },
        size: { type: String, default: null },
        colour: { type: String, default: null },
      },
    ],
  },
  schemaOptions
);

export const MarketplaceCartModel: Model<IMarketplaceCart> =
  mongoose.models.MarketplaceCart ||
  mongoose.model<IMarketplaceCart>('MarketplaceCart', MarketplaceCartSchema);

// ==========================================
// 19. WISHLIST MODEL
// ==========================================
export interface IWishlist {
  _id: string;
  id: string;
  userId: string;
  productIds: string[];
  updatedAt: Date;
}

const WishlistSchema = new Schema<IWishlist>(
  {
    _id: { type: String, default: uuidv4 },
    userId: { type: String, required: true, unique: true, ref: 'User' },
    productIds: [{ type: String, ref: 'Product' }],
  },
  schemaOptions
);

export const WishlistModel: Model<IWishlist> =
  mongoose.models.Wishlist || mongoose.model<IWishlist>('Wishlist', WishlistSchema);

// ==========================================
// 20. REVIEW MODEL
// ==========================================
export interface IReview {
  _id: string;
  id: string;
  userId: string;
  shopId: string;
  productId?: string | null;
  orderId?: string | null;
  rating: number;
  title?: string | null;
  comment?: string | null;
  isVerifiedPurchase: boolean;
  createdAt: Date;
}

const ReviewSchema = new Schema<IReview>(
  {
    _id: { type: String, default: uuidv4 },
    userId: { type: String, required: true, ref: 'User', index: true },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    productId: { type: String, ref: 'Product', default: null, index: true },
    orderId: { type: String, ref: 'MarketplaceOrder', default: null },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, default: null },
    comment: { type: String, trim: true, default: null },
    isVerifiedPurchase: { type: Boolean, default: false },
  },
  schemaOptions
);

export const ReviewModel: Model<IReview> =
  mongoose.models.Review || mongoose.model<IReview>('Review', ReviewSchema);

// ==========================================
// 21. COUPON MODEL
// ==========================================
export interface ICoupon {
  _id: string;
  id: string;
  code: string;
  shopId?: string | null;
  description?: string | null;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  maxDiscount?: number | null;
  minOrderAmount: number;
  usageLimit?: number | null;
  usedCount: number;
  expiresAt?: Date | null;
  isActive: boolean;
  createdAt: Date;
}

const CouponSchema = new Schema<ICoupon>(
  {
    _id: { type: String, default: uuidv4 },
    code: { type: String, required: true, uppercase: true, trim: true, unique: true },
    shopId: { type: String, ref: 'Shop', default: null, index: true },
    description: { type: String, default: null },
    discountType: { type: String, enum: ['PERCENT', 'FLAT'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    maxDiscount: { type: Number, default: null },
    minOrderAmount: { type: Number, default: 0 },
    usageLimit: { type: Number, default: null },
    usedCount: { type: Number, default: 0 },
    expiresAt: { type: Date, default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  schemaOptions
);

export const CouponModel: Model<ICoupon> =
  mongoose.models.Coupon || mongoose.model<ICoupon>('Coupon', CouponSchema);

// ==========================================
// 22. REFUND REQUEST MODEL
// ==========================================
export type RefundStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'PROCESSED';

export interface IRefundRequest {
  _id: string;
  id: string;
  orderId: string;
  customerId: string;
  shopId: string;
  amount: number;
  reason: string;
  status: RefundStatus;
  adminNotes?: string | null;
  processedByUserId?: string | null;
  processedAt?: Date | null;
  createdAt: Date;
}

const RefundRequestSchema = new Schema<IRefundRequest>(
  {
    _id: { type: String, default: uuidv4 },
    orderId: { type: String, required: true, ref: 'MarketplaceOrder', index: true },
    customerId: { type: String, required: true, ref: 'User', index: true },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    amount: { type: Number, required: true, min: 0.01 },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'PROCESSED'],
      default: 'REQUESTED',
      index: true,
    },
    adminNotes: { type: String, default: null },
    processedByUserId: { type: String, ref: 'User', default: null },
    processedAt: { type: Date, default: null },
  },
  schemaOptions
);

export const RefundRequestModel: Model<IRefundRequest> =
  mongoose.models.RefundRequest || mongoose.model<IRefundRequest>('RefundRequest', RefundRequestSchema);

// ==========================================
// 23. NOTIFICATION MODEL
// ==========================================
export type NotificationType =
  | 'ORDER'
  | 'PAYMENT'
  | 'VERIFICATION'
  | 'SYSTEM'
  | 'SUPPORT'
  | 'PRODUCT'
  | 'STOCK'
  | 'REVIEW'
  | 'SUBSCRIPTION'
  | 'SECURITY'
  | 'REFUND'
  | 'SHOP';

export type NotificationSoundCategory = 'ORDER' | 'ADMIN_ORDER' | 'SHOP_REGISTRATION' | 'SUPPORT' | 'GENERAL';
export type NotificationRecipientRole = 'CUSTOMER' | 'SHOPKEEPER' | 'ADMIN' | 'ALL';

export interface INotification {
  _id: string;
  id: string;
  userId?: string | null;
  shopId?: string | null;
  recipientRole?: NotificationRecipientRole;
  title: string;
  message: string;
  type: NotificationType;
  soundCategory?: NotificationSoundCategory;
  priority?: 'LOW' | 'NORMAL' | 'HIGH';
  eventKey?: string | null;
  link?: string | null;
  metadata?: Record<string, any> | null;
  isRead: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    _id: { type: String, default: uuidv4 },
    userId: { type: String, ref: 'User', default: null, index: true },
    shopId: { type: String, ref: 'Shop', default: null, index: true },
    recipientRole: {
      type: String,
      enum: ['CUSTOMER', 'SHOPKEEPER', 'ADMIN', 'ALL'],
      default: 'ALL',
      index: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'ORDER',
        'PAYMENT',
        'VERIFICATION',
        'SYSTEM',
        'SUPPORT',
        'PRODUCT',
        'STOCK',
        'REVIEW',
        'SUBSCRIPTION',
        'SECURITY',
        'REFUND',
        'SHOP',
      ],
      default: 'SYSTEM',
    },
    soundCategory: {
      type: String,
      enum: ['ORDER', 'ADMIN_ORDER', 'SHOP_REGISTRATION', 'SUPPORT', 'GENERAL'],
      default: 'GENERAL',
    },
    priority: {
      type: String,
      enum: ['LOW', 'NORMAL', 'HIGH'],
      default: 'NORMAL',
    },
    eventKey: { type: String, default: null },
    link: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: null },
    isRead: { type: Boolean, default: false, index: true },
  },
  schemaOptions
);

NotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ shopId: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ recipientRole: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index(
  { eventKey: 1 },
  {
    unique: true,
    partialFilterExpression: { eventKey: { $type: 'string', $gt: '' } },
  }
);

export const NotificationModel: Model<INotification> =
  mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);

// ==========================================
// 24. OTP CHALLENGE MODEL (CONDITIONAL PHONE VERIFICATION)
// ==========================================
export type OtpPurpose = 'REGISTRATION' | 'CUSTOMER_LOGIN';

export interface IOtpChallenge {
  _id: string;
  id: string;
  phone: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  maxAttempts: number;
  resendCount: number;
  windowStartAt: Date;
  verifiedTokenHash?: string | null;
  verifiedAt?: Date | null;
  lastSentAt: Date;
  expiresAt: Date;
  createdAt: Date;
}

const OtpChallengeSchema = new Schema<IOtpChallenge>(
  {
    _id: { type: String, default: uuidv4 },
    phone: { type: String, required: true, trim: true, index: true },
    purpose: { type: String, enum: ['REGISTRATION', 'CUSTOMER_LOGIN'], default: 'REGISTRATION' },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    resendCount: { type: Number, default: 1 },
    windowStartAt: { type: Date, default: Date.now },
    verifiedTokenHash: { type: String, default: null, index: true },
    verifiedAt: { type: Date, default: null },
    lastSentAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  schemaOptions
);

OtpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
OtpChallengeSchema.index({ phone: 1, purpose: 1 }, { unique: true });

export const OtpChallengeModel: Model<IOtpChallenge> =
  mongoose.models.OtpChallenge || mongoose.model<IOtpChallenge>('OtpChallenge', OtpChallengeSchema);

// ==========================================
// 25. SMS DELIVERY LOG MODEL
// ==========================================
export type SmsProviderType = 'msg91' | 'twilio';
export type SmsDeliveryStatus = 'SENT' | 'FAILED';
export type SmsPurpose = 'CUSTOMER_OTP' | 'REGISTRATION_OTP' | 'ADMIN_TEST';

export interface ISmsDeliveryLog {
  _id: string;
  id: string;
  provider: SmsProviderType;
  purpose: SmsPurpose;
  maskedPhone: string;
  status: SmsDeliveryStatus;
  providerMessageId?: string | null;
  httpStatus?: number | null;
  errorMessage?: string | null;
  requestedByIp?: string | null;
  createdAt: Date;
}

const SmsDeliveryLogSchema = new Schema<ISmsDeliveryLog>(
  {
    _id: { type: String, default: uuidv4 },
    provider: { type: String, enum: ['msg91', 'twilio'], required: true, index: true },
    purpose: {
      type: String,
      enum: ['CUSTOMER_OTP', 'REGISTRATION_OTP', 'ADMIN_TEST'],
      required: true,
      index: true,
    },
    maskedPhone: { type: String, required: true, trim: true },
    status: { type: String, enum: ['SENT', 'FAILED'], required: true, index: true },
    providerMessageId: { type: String, default: null },
    httpStatus: { type: Number, default: null },
    errorMessage: { type: String, default: null },
    requestedByIp: { type: String, default: null },
  },
  schemaOptions
);

SmsDeliveryLogSchema.index({ createdAt: -1 });
SmsDeliveryLogSchema.index({ status: 1, createdAt: -1 });

export const SmsDeliveryLogModel: Model<ISmsDeliveryLog> =
  mongoose.models.SmsDeliveryLog ||
  mongoose.model<ISmsDeliveryLog>('SmsDeliveryLog', SmsDeliveryLogSchema);

// ==========================================
// 26. MEDIA ASSET MODEL (TENANT-SCOPED UPLOADS)
// ==========================================
export type MediaFolder = 'shop-logos' | 'shop-covers' | 'products' | 'catalog' | 'support-attachments';
export type MediaStorageProvider = 'cloudinary' | 'local';

export interface IMediaAsset {
  _id: string;
  id: string;
  shopId?: string | null;
  uploadedByUserId: string;
  folder: MediaFolder;
  storageProvider: MediaStorageProvider;
  publicId: string;
  url: string;
  mimeType: string;
  bytes: number;
  originalFilename?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const MediaAssetSchema = new Schema<IMediaAsset>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, ref: 'Shop', default: null, index: true },
    uploadedByUserId: { type: String, ref: 'User', required: true },
    folder: {
      type: String,
      enum: ['shop-logos', 'shop-covers', 'products', 'catalog', 'support-attachments'],
      required: true,
      index: true,
    },
    storageProvider: {
      type: String,
      enum: ['cloudinary', 'local'],
      required: true,
    },
    publicId: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true, index: true },
    mimeType: { type: String, required: true, trim: true },
    bytes: { type: Number, required: true },
    originalFilename: { type: String, default: null },
  },
  schemaOptions
);

MediaAssetSchema.index({ shopId: 1, url: 1 });
MediaAssetSchema.index({ shopId: 1, createdAt: -1 });
MediaAssetSchema.index({ uploadedByUserId: 1, folder: 1, createdAt: -1 });

export const MediaAssetModel: Model<IMediaAsset> =
  mongoose.models.MediaAsset || mongoose.model<IMediaAsset>('MediaAsset', MediaAssetSchema);

// ==========================================
// 27. ADMIN-APPROVED CATALOG IMAGE LIBRARY
// ==========================================
export interface ICatalogImage {
  _id: string;
  id: string;
  title: string;
  category: string;
  tags: string[];
  imageUrl: string;
  licenseSource: string;
  isApproved: boolean;
  addedByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

const CatalogImageSchema = new Schema<ICatalogImage>(
  {
    _id: { type: String, default: uuidv4 },
    title: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, trim: true, index: true },
    tags: { type: [String], default: [] },
    imageUrl: { type: String, required: true, trim: true },
    licenseSource: { type: String, trim: true, default: 'Admin Approved Catalog' },
    isApproved: { type: Boolean, default: true, index: true },
    addedByUserId: { type: String, ref: 'User', required: true },
  },
  schemaOptions
);

CatalogImageSchema.index({ isApproved: 1, category: 1, createdAt: -1 });

export const CatalogImageModel: Model<ICatalogImage> =
  mongoose.models.CatalogImage || mongoose.model<ICatalogImage>('CatalogImage', CatalogImageSchema);

// ==========================================
// INVOICE WHATSAPP SHARE LOG MODEL
// ==========================================
export type InvoiceShareMethod = 'CLOUD_API' | 'WA_ME_FALLBACK';
export type InvoiceShareStatus =
  | 'INITIATED'
  | 'SUBMITTED'
  | 'DELIVERED'
  | 'READ'
  | 'FAILED'
  | 'OPENED_WA_ME';

export interface IInvoiceShareLog {
  _id: string;
  id: string;
  shopId: string;
  saleId: string;
  customerId?: string | null;
  invoiceNumber: string;
  destinationPhone: string;
  method: InvoiceShareMethod;
  status: InvoiceShareStatus;
  messageText: string;
  providerMessageId?: string | null;
  failureReason?: string | null;
  idempotencyKey?: string | null;
  sentByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceShareLogSchema = new Schema<IInvoiceShareLog>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    saleId: { type: String, required: true, ref: 'Sale', index: true },
    customerId: { type: String, ref: 'Customer', default: null },
    invoiceNumber: { type: String, required: true, trim: true },
    destinationPhone: { type: String, required: true, trim: true },
    method: { type: String, enum: ['CLOUD_API', 'WA_ME_FALLBACK'], required: true },
    status: {
      type: String,
      enum: ['INITIATED', 'SUBMITTED', 'DELIVERED', 'READ', 'FAILED', 'OPENED_WA_ME'],
      default: 'INITIATED',
      index: true,
    },
    messageText: { type: String, required: true },
    providerMessageId: { type: String, default: null },
    failureReason: { type: String, default: null },
    idempotencyKey: { type: String, default: undefined },
    sentByUserId: { type: String, required: true, ref: 'User' },
  },
  schemaOptions
);

InvoiceShareLogSchema.index(
  { shopId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string', $gt: '' } },
  }
);
InvoiceShareLogSchema.index({ shopId: 1, saleId: 1, createdAt: -1 });

export const InvoiceShareLogModel: Model<IInvoiceShareLog> =
  mongoose.models.InvoiceShareLog ||
  mongoose.model<IInvoiceShareLog>('InvoiceShareLog', InvoiceShareLogSchema);

// Re-export AI Dukaan Assistant models
export * from './aiAssistant.js';
