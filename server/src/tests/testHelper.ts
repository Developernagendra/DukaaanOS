import { connectDB, disconnectDB } from '../config/database.js';
import {
  UserModel,
  ShopModel,
  ShopMemberModel,
  CategoryModel,
  ProductModel,
  StockMovementModel,
  CustomerModel,
  CustomerLedgerEntryModel,
  SupplierModel,
  SupplierLedgerEntryModel,
  SaleModel,
  PaymentModel,
  PurchaseModel,
  SupplierPaymentModel,
  ExpenseModel,
  AuditLogModel,
  IdempotencyKeyModel,
  SubscriptionPlanModel,
  SubscriptionModel,
  PlatformPaymentModel,
  SupportTicketModel,
  PlatformSettingsModel,
  MarketplaceOrderModel,
  MarketplaceCartModel,
  WishlistModel,
  ReviewModel,
  CouponModel,
  RefundRequestModel,
  NotificationModel,
  AiConversationModel,
  AiUsageMonthlyModel,
} from '../models/index.js';

export async function setupTestDB() {
  const testUri =
    process.env.TEST_MONGODB_URI ||
    'mongodb://127.0.0.1:27017/dukaanos_test?replicaSet=rs0&directConnection=true';
  await connectDB(testUri);
  await cleanTestDB();
}

export async function cleanTestDB() {
  await Promise.all([
    UserModel.deleteMany({}),
    ShopModel.deleteMany({}),
    ShopMemberModel.deleteMany({}),
    CategoryModel.deleteMany({}),
    ProductModel.deleteMany({}),
    StockMovementModel.deleteMany({}),
    CustomerModel.deleteMany({}),
    CustomerLedgerEntryModel.deleteMany({}),
    SupplierModel.deleteMany({}),
    SupplierLedgerEntryModel.deleteMany({}),
    SaleModel.deleteMany({}),
    PaymentModel.deleteMany({}),
    PurchaseModel.deleteMany({}),
    SupplierPaymentModel.deleteMany({}),
    ExpenseModel.deleteMany({}),
    AuditLogModel.deleteMany({}),
    IdempotencyKeyModel.deleteMany({}),
    SubscriptionPlanModel.deleteMany({}),
    SubscriptionModel.deleteMany({}),
    PlatformPaymentModel.deleteMany({}),
    SupportTicketModel.deleteMany({}),
    PlatformSettingsModel.deleteMany({}),
    MarketplaceOrderModel.deleteMany({}),
    MarketplaceCartModel.deleteMany({}),
    WishlistModel.deleteMany({}),
    ReviewModel.deleteMany({}),
    CouponModel.deleteMany({}),
    RefundRequestModel.deleteMany({}),
    NotificationModel.deleteMany({}),
    AiConversationModel.deleteMany({}),
    AiUsageMonthlyModel.deleteMany({}),
  ]);
}

export async function teardownTestDB() {
  await cleanTestDB();
  await disconnectDB();
}
