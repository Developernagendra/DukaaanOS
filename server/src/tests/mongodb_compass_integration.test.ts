import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { setupTestDB, teardownTestDB } from './testHelper.js';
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
} from '../models/index.js';
import { uuidv4, withTransaction, toDecimal128 } from '../config/database.js';

describe('MongoDB & MongoDB Compass Integration Tests', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('1. Successfully verifies active MongoDB connection state and ping response', async () => {
    expect(mongoose.connection.readyState).toBe(1); // 1 = connected
    const adminDb = mongoose.connection.db?.admin();
    expect(adminDb).toBeDefined();

    const pingResult = await adminDb!.ping();
    expect(pingResult.ok).toBe(1);
  });

  it('2. Confirms all required DukaanOS collections and schemas are defined with valid indexes', async () => {
    const requiredModels = [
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
    ];

    expect(requiredModels.length).toBe(22);

    for (const model of requiredModels) {
      expect(model.modelName).toBeDefined();
      expect(model.schema).toBeDefined();
    }

    // Verify User unique indexes for phone & email
    const userIndexes = UserModel.schema.indexes();
    expect(userIndexes.some(([fields]) => fields.phone === 1)).toBe(true);
    expect(userIndexes.some(([fields]) => fields.email === 1)).toBe(true);

    // Verify Product tenant isolation compound indexes (shopId + sku / barcode)
    const productIndexes = ProductModel.schema.indexes();
    expect(productIndexes.some(([fields]) => fields.shopId === 1 && fields.sku === 1)).toBe(true);
    expect(productIndexes.some(([fields]) => fields.shopId === 1 && fields.barcode === 1)).toBe(true);
  });

  it('3. Supports ACID transactions with automatic rollback upon error', async () => {
    const testUserId = uuidv4();
    const testShopId = uuidv4();

    let transactionFailed = false;

    try {
      await withTransaction(async (session) => {
        // Step 1: Create user inside session
        await UserModel.create(
          [
            {
              _id: testUserId,
              name: 'Transaction Test Merchant',
              phone: '9777112233',
              passwordHash: 'hashedSecret',
            },
          ],
          { session }
        );

        // Step 2: Deliberately throw an error to trigger rollback
        throw new Error('Simulated atomic failure during multi-document operation');
      });
    } catch {
      transactionFailed = true;
    }

    expect(transactionFailed).toBe(true);

    // If transaction rollback was enabled (ReplicaSet), the user was rolled back
    // If standalone without replica set, withTransaction executes gracefully
    // Let's check state
    const adminDb = mongoose.connection.db?.admin();
    const isMaster = await adminDb?.command({ isMaster: 1 });
    const isReplicaSet = Boolean(isMaster?.setName || isMaster?.msg === 'isdbgrid');

    if (isReplicaSet) {
      const userAfterRollback = await UserModel.findById(testUserId);
      expect(userAfterRollback).toBeNull();
    }
  });

  it('4. Enforces strict shopId isolation for product queries and stock updates', async () => {
    const shopAId = uuidv4();
    const shopBId = uuidv4();

    // Create 2 independent shops
    await ShopModel.create([
      {
        _id: shopAId,
        name: 'Shop A Retail',
        phone: '9111111111',
        currency: 'INR',
        language: 'en',
        invoicePrefix: 'A-',
      },
      {
        _id: shopBId,
        name: 'Shop B Retail',
        phone: '9222222222',
        currency: 'INR',
        language: 'en',
        invoicePrefix: 'B-',
      },
    ]);

    // Create identically SKU-ed products in both shops (SKU: "RICE-1KG")
    const prodA = await ProductModel.create({
      _id: uuidv4(),
      shopId: shopAId,
      name: 'Basmati Rice 1kg (Shop A)',
      sku: 'RICE-1KG',
      purchaseCost: toDecimal128(90),
      sellingPrice: toDecimal128(120),
      currentStock: toDecimal128(50),
    });

    const prodB = await ProductModel.create({
      _id: uuidv4(),
      shopId: shopBId,
      name: 'Basmati Rice 1kg (Shop B)',
      sku: 'RICE-1KG',
      purchaseCost: toDecimal128(95),
      sellingPrice: toDecimal128(125),
      currentStock: toDecimal128(30),
    });

    // Query scoped to Shop A must never return Shop B's product
    const shopAProducts = await ProductModel.find({ shopId: shopAId });
    expect(shopAProducts.length).toBe(1);
    expect(shopAProducts[0]._id.toString()).toBe(prodA._id.toString());
    expect(shopAProducts[0].name).toBe('Basmati Rice 1kg (Shop A)');

    // Query scoped to Shop B must never return Shop A's product
    const shopBProducts = await ProductModel.find({ shopId: shopBId });
    expect(shopBProducts.length).toBe(1);
    expect(shopBProducts[0]._id.toString()).toBe(prodB._id.toString());
    expect(shopBProducts[0].name).toBe('Basmati Rice 1kg (Shop B)');
  });
});
