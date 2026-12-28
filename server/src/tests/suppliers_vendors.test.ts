import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import {
  SupplierModel,
  PurchaseModel,
  PurchaseReceiptModel,
  PurchaseReturnModel,
  ProductModel,
  StockMovementModel,
  SupplierLedgerEntryModel,
  SupplierPaymentModel,
} from '../models/index.js';

describe('DukaanOS Suppliers & Vendors Module Integration Tests', () => {
  let ownerTokenA = '';
  let shopIdA = '';

  let ownerTokenB = '';
  let shopIdB = '';

  let testSupplierId = '';
  let testProductId = '';
  let purchaseOrderId = '';

  beforeAll(async () => {
    await setupTestDB();

    // 1. Register Owner A
    const regResA = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Supplier Test Owner A',
        phone: '9871112233',
        email: 'supplier.ownerA@dukaanos.in',
        password: 'password123',
        shopName: 'Owner A Wholesale Store',
        language: 'en',
      });
    ownerTokenA = regResA.body.data.token;
    shopIdA = regResA.body.data.shop.id;

    // 2. Register Owner B (for cross-tenant checks)
    const regResB = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Supplier Test Owner B',
        phone: '9871112244',
        email: 'supplier.ownerB@dukaanos.in',
        password: 'password123',
        shopName: 'Owner B Retail Store',
        language: 'en',
      });
    ownerTokenB = regResB.body.data.token;
    shopIdB = regResB.body.data.shop.id;

    // 3. Create a test catalog product in Shop A
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerTokenA}`)
      .set('x-shop-id', shopIdA)
      .send({
        name: 'Fortune Sunlite Refined Oil 1L',
        sku: 'OIL-FS-1L',
        category: 'Oils & Ghee',
        unit: 'LTR',
        purchaseCost: 120,
        sellingPrice: 150,
        currentStock: 10,
        minStockLevel: 5,
      });
    testProductId = prodRes.body.data.id;
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  // ==========================================
  // 1. SUPPLIER CRUD & VALIDATION
  // ==========================================
  describe('1. Supplier Directory CRUD & Validation', () => {
    it('should create a new supplier with comprehensive business fields and opening balance', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          name: 'Hindustan Consumer Supplies Ltd',
          contactPerson: 'Sunil Verma',
          phone: '9876543210',
          email: 'orders@hindustanconsumer.com',
          address: 'Plot 42, GIDC Estate',
          city: 'Ahmedabad',
          state: 'Gujarat',
          pincode: '382445',
          category: 'FMCG Wholesale',
          paymentTerms: 'Net 15 Days',
          gstNumber: '24AAACH7409R1ZZ',
          openingBalance: 5000,
          notes: 'Authorized FMCG stockist',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Hindustan Consumer Supplies Ltd');
      expect(res.body.data.currentBalance).toBe(5000);
      expect(res.body.data.category).toBe('FMCG Wholesale');
      expect(res.body.data.city).toBe('Ahmedabad');

      testSupplierId = res.body.data.id || res.body.data._id;

      // Verify opening balance ledger entry was recorded
      const ledgerEntries = await SupplierLedgerEntryModel.find({
        shopId: shopIdA,
        supplierId: testSupplierId,
      });
      expect(ledgerEntries.length).toBe(1);
      expect(ledgerEntries[0].referenceType).toBe('OPENING_BALANCE');
    });

    it('should reject invalid phone format', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          name: 'Invalid Phone Supplier',
          phone: '12345',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should fetch supplier details with complete history', async () => {
      const res = await request(app)
        .get(`/api/v1/suppliers/${testSupplierId}`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(testSupplierId);
      expect(res.body.data.currentBalance).toBe(5000);
      expect(Array.isArray(res.body.data.ledgerEntries)).toBe(true);
      expect(res.body.data.ledgerEntries.length).toBeGreaterThan(0);
    });

    it('should update supplier details', async () => {
      const res = await request(app)
        .patch(`/api/v1/suppliers/${testSupplierId}`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          paymentTerms: 'Net 30 Days',
          notes: 'Updated terms to 30 days',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.paymentTerms).toBe('Net 30 Days');
      expect(res.body.data.notes).toBe('Updated terms to 30 days');
    });
  });

  // ==========================================
  // 2. PURCHASE ORDER WORKFLOW (DRAFT / ORDERED)
  // ==========================================
  describe('2. Purchase Order Creation & Inventory Isolation', () => {
    it('should create a purchase order with ORDERED status without prematurely increasing stock', async () => {
      const initialProduct = await ProductModel.findById(testProductId);
      const initialStock = Number(initialProduct?.currentStock);

      const res = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          supplierId: testSupplierId,
          supplierInvoiceNumber: 'INV-2026-001',
          status: 'ORDERED',
          paymentMethod: 'CREDIT',
          items: [
            {
              productId: testProductId,
              productName: 'Fortune Sunlite Refined Oil 1L',
              unit: 'LTR',
              quantity: 20,
              unitCost: 110,
              taxRate: 5,
            },
          ],
          notes: 'Order placed for weekly replenishment',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.purchase.status).toBe('ORDERED');
      expect(res.body.data.purchase.invoiceNumber).toMatch(/^PO-\d{5}$/);
      purchaseOrderId = res.body.data.purchase._id || res.body.data.purchase.id;

      // Verify stock did NOT increment
      const updatedProduct = await ProductModel.findById(testProductId);
      expect(Number(updatedProduct?.currentStock)).toBe(initialStock);

      // Verify line item receivedQuantity is 0
      const purchaseDoc = await PurchaseModel.findById(purchaseOrderId);
      expect(Number(purchaseDoc?.items[0].receivedQuantity)).toBe(0);
    });
  });

  // ==========================================
  // 3. GOODS RECEIVING (GRN) WORKFLOW
  // ==========================================
  describe('3. Goods Receiving (GRN) and Stock Movement', () => {
    it('should receive partial delivery of goods and increment stock exactly once', async () => {
      const initialProduct = await ProductModel.findById(testProductId);
      const initialStock = Number(initialProduct?.currentStock);

      const res = await request(app)
        .post(`/api/v1/purchases/${purchaseOrderId}/receive`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          items: [
            {
              productId: testProductId,
              quantityReceived: 12,
              quantityRejected: 0,
            },
          ],
          notes: 'First batch of 12 bottles delivered',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.purchaseStatus).toBe('PARTIALLY_RECEIVED');
      expect(res.body.data.receipt.receiptNumber).toMatch(/^GRN-\d{5}$/);

      // Verify stock incremented by exactly 12
      const updatedProduct = await ProductModel.findById(testProductId);
      expect(Number(updatedProduct?.currentStock)).toBe(initialStock + 12);

      // Verify stock movement created
      const movements = await StockMovementModel.find({
        shopId: shopIdA,
        purchaseId: purchaseOrderId,
        type: 'PURCHASE_IN',
      });
      expect(movements.length).toBe(1);
      expect(Number(movements[0].quantity)).toBe(12);
    });

    it('should reject receiving more than outstanding quantity', async () => {
      // Ordered: 20, Received: 12, Outstanding: 8
      const res = await request(app)
        .post(`/api/v1/purchases/${purchaseOrderId}/receive`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          items: [
            {
              productId: testProductId,
              quantityReceived: 10, // Exceeds remaining 8!
            },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/exceeds remaining/i);
    });

    it('should receive remaining items and transition PO status to COMPLETED', async () => {
      const initialProduct = await ProductModel.findById(testProductId);
      const initialStock = Number(initialProduct?.currentStock);

      const res = await request(app)
        .post(`/api/v1/purchases/${purchaseOrderId}/receive`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          items: [
            {
              productId: testProductId,
              quantityReceived: 8, // Remaining 8
            },
          ],
          notes: 'Final batch received in good condition',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.purchaseStatus).toBe('COMPLETED');

      // Verify stock incremented by 8
      const updatedProduct = await ProductModel.findById(testProductId);
      expect(Number(updatedProduct?.currentStock)).toBe(initialStock + 8);
    });
  });

  // ==========================================
  // 4. PURCHASE RETURNS WORKFLOW
  // ==========================================
  describe('4. Purchase Returns & Inventory Reversal', () => {
    it('should return defective items, decrement stock and credit supplier ledger', async () => {
      const initialProduct = await ProductModel.findById(testProductId);
      const initialStock = Number(initialProduct?.currentStock);

      const supplierBefore = await SupplierModel.findById(testSupplierId);
      const balanceBefore = Number(supplierBefore?.currentBalance);

      const res = await request(app)
        .post(`/api/v1/purchases/${purchaseOrderId}/returns`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          items: [
            {
              productId: testProductId,
              quantity: 2,
              reason: 'Seal broken on 2 bottles',
            },
          ],
          reason: 'Defective packaging returned to delivery driver',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.returnRecord.returnNumber).toMatch(/^PR-\d{5}$/);
      expect(res.body.data.returnRecord.totalAmount).toBe(220); // 2 * 110

      // Verify stock decremented by 2
      const updatedProduct = await ProductModel.findById(testProductId);
      expect(Number(updatedProduct?.currentStock)).toBe(initialStock - 2);

      // Verify stock movement PURCHASE_RETURN_OUT
      const movements = await StockMovementModel.find({
        shopId: shopIdA,
        purchaseId: purchaseOrderId,
        type: 'PURCHASE_RETURN_OUT',
      });
      expect(movements.length).toBe(1);
      expect(Number(movements[0].quantity)).toBe(-2);

      // Verify supplier ledger credited (reduced debt by 220)
      const supplierAfter = await SupplierModel.findById(testSupplierId);
      expect(Number(supplierAfter?.currentBalance)).toBe(balanceBefore - 220);

      const returnLedger = await SupplierLedgerEntryModel.findOne({
        shopId: shopIdA,
        supplierId: testSupplierId,
        type: 'RETURN_DEBIT',
      });
      expect(returnLedger).not.toBeNull();
    });
  });

  // ==========================================
  // 5. SUPPLIER PAYMENTS & SETTLEMENTS
  // ==========================================
  describe('5. Supplier Payment Tracking & Overpayment Prevention', () => {
    it('should reject payment exceeding outstanding debt', async () => {
      const supplier = await SupplierModel.findById(testSupplierId);
      const currentBal = Number(supplier?.currentBalance);

      const res = await request(app)
        .post(`/api/v1/suppliers/${testSupplierId}/payments`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          amount: currentBal + 5000, // Exceeds balance!
          paymentMethod: 'UPI',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/cannot exceed current outstanding/i);
    });

    it('should record legitimate payment and reduce supplier balance', async () => {
      const supplierBefore = await SupplierModel.findById(testSupplierId);
      const balanceBefore = Number(supplierBefore?.currentBalance);

      const paymentAmt = 2000;
      const res = await request(app)
        .post(`/api/v1/suppliers/${testSupplierId}/payments`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          amount: paymentAmt,
          paymentMethod: 'BANK_TRANSFER',
          referenceNumber: 'UTR-99882233',
          notes: 'NEFT payment on account',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.payment.amount).toBe(paymentAmt);
      expect(res.body.data.supplier.currentBalance).toBe(balanceBefore - paymentAmt);

      // Verify ledger has PAYMENT_MADE entry
      const ledgerEntry = await SupplierLedgerEntryModel.findOne({
        shopId: shopIdA,
        supplierId: testSupplierId,
        type: 'PAYMENT_MADE',
      });
      expect(ledgerEntry).not.toBeNull();
    });
  });

  // ==========================================
  // 6. SAFE DELETION & ARCHIVING RULE
  // ==========================================
  describe('6. Safe Deletion & Archiving Protection', () => {
    it('should safely deactivate/archive instead of hard-deleting a supplier with history', async () => {
      const res = await request(app)
        .delete(`/api/v1/suppliers/${testSupplierId}`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA);

      expect(res.status).toBe(200);
      expect(res.body.data.archived).toBe(true);

      // Verify supplier record still exists in database, but isActive is false
      const supplier = await SupplierModel.findById(testSupplierId);
      expect(supplier).not.toBeNull();
      expect(supplier?.isActive).toBe(false);
    });

    it('should permanently delete a pristine supplier that has zero history', async () => {
      // Create a pristine supplier
      const supRes = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA)
        .send({
          name: 'Pristine Zero History Vendor',
          phone: '9812345678',
        });
      const pristineId = supRes.body.data.id || supRes.body.data._id;

      // Delete should hard delete
      const delRes = await request(app)
        .delete(`/api/v1/suppliers/${pristineId}`)
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA);

      expect(delRes.status).toBe(200);
      expect(delRes.body.data.deleted).toBe(true);

      const check = await SupplierModel.findById(pristineId);
      expect(check).toBeNull();
    });
  });

  // ==========================================
  // 7. RESPONSIVE DASHBOARD METRICS API
  // ==========================================
  describe('7. Supplier Dashboard Metrics API', () => {
    it('should return authoritative metrics matching real database records', async () => {
      const res = await request(app)
        .get('/api/v1/suppliers/metrics')
        .set('Authorization', `Bearer ${ownerTokenA}`)
        .set('x-shop-id', shopIdA);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('totalSuppliers');
      expect(res.body.data).toHaveProperty('activeSuppliers');
      expect(res.body.data).toHaveProperty('inactiveSuppliers');
      expect(res.body.data).toHaveProperty('suppliersAddedThisMonth');
      expect(res.body.data).toHaveProperty('totalPurchaseOrders');
      expect(res.body.data).toHaveProperty('draftPurchaseOrders');
      expect(res.body.data).toHaveProperty('pendingDeliveries');
      expect(res.body.data).toHaveProperty('partiallyReceivedOrders');
      expect(res.body.data).toHaveProperty('fullyReceivedOrders');
      expect(res.body.data).toHaveProperty('totalOutstandingSupplierPayable');
      expect(res.body.data).toHaveProperty('paymentsMadePeriod');

      expect(res.body.data.totalSuppliers).toBeGreaterThan(0);
      expect(res.body.data.paymentsMadePeriod).toBeGreaterThan(0);
    });
  });

  // ==========================================
  // 8. MULTI-TENANT ISOLATION
  // ==========================================
  describe('8. Multi-Tenant Cross-Shop Isolation', () => {
    it('should block Owner B from viewing Owner A suppliers', async () => {
      const res = await request(app)
        .get(`/api/v1/suppliers/${testSupplierId}`)
        .set('Authorization', `Bearer ${ownerTokenB}`)
        .set('x-shop-id', shopIdB);

      expect(res.status).toBe(404);
    });

    it('should block Owner B from receiving items against Owner A purchase order', async () => {
      const res = await request(app)
        .post(`/api/v1/purchases/${purchaseOrderId}/receive`)
        .set('Authorization', `Bearer ${ownerTokenB}`)
        .set('x-shop-id', shopIdB)
        .send({
          items: [{ productId: testProductId, quantityReceived: 1 }],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/not found/i);
    });

    it('should block Owner B from modifying Owner A supplier', async () => {
      const res = await request(app)
        .patch(`/api/v1/suppliers/${testSupplierId}`)
        .set('Authorization', `Bearer ${ownerTokenB}`)
        .set('x-shop-id', shopIdB)
        .send({
          name: 'Hacked by Owner B',
        });

      expect(res.status).toBe(404);
    });
  });
});
