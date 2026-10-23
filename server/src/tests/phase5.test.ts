import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';

describe('Phase 5: DukaanOS Suppliers, Purchases & Expenses Integration Tests', () => {
  let ownerAToken = '';
  let shopAId = '';
  let cashierAToken = '';

  let ownerBToken = '';
  let shopBId = '';

  let supplierAId = '';
  let productA1Id = '';
  let productA2Id = '';
  let purchaseAId = '';

  beforeAll(async () => {
    // Clean test database tables
    await prisma.expense.deleteMany();
    await prisma.supplierPayment.deleteMany();
    await prisma.supplierLedgerEntry.deleteMany();
    await prisma.purchaseItem.deleteMany();
    await prisma.purchase.deleteMany();
    await prisma.supplier.deleteMany();
    await prisma.customerLedgerEntry.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.saleItem.deleteMany();
    await prisma.sale.deleteMany();
    await prisma.idempotencyKey.deleteMany();
    await prisma.stockMovement.deleteMany();
    await prisma.product.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.shopMember.deleteMany();
    await prisma.shop.deleteMany();
    await prisma.user.deleteMany();

    // 1. Register Owner A with Shop A
    const resA = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Ramesh Sharma',
        phone: '9876543210',
        email: 'ramesh@sharmakiranastore.in',
        password: 'password123',
        shopName: 'Sharma Kirana Store',
        language: 'hi',
      });
    ownerAToken = resA.body.data.token;
    shopAId = resA.body.data.shop.id;

    // 2. Add Cashier staff to Shop A
    await request(app)
      .post(`/api/v1/shops/${shopAId}/members`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Mohan Cashier',
        phone: '9876543212',
        role: 'CASHIER',
        password: 'cashierpassword',
      });

    const cashierLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        identifier: '9876543212',
        password: 'cashierpassword',
      });
    cashierAToken = cashierLogin.body.data.token;

    // 3. Register Owner B with Shop B
    const resB = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Suresh Patel',
        phone: '9123456780',
        email: 'suresh@patelretail.in',
        password: 'password123',
        shopName: 'Patel Supermarket',
        language: 'en',
      });
    ownerBToken = resB.body.data.token;
    shopBId = resB.body.data.shop.id;

    // 4. Create initial products in Shop A
    const prod1Res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Fortune Sunlite Sunflower Oil 1L',
        sku: 'OIL-FS-1L',
        barcode: '8901234567890',
        unit: 'LTR',
        purchaseCost: 120.0,
        sellingPrice: 150.0,
        currentStock: 10,
        lowStockThreshold: 5,
      });
    productA1Id = prod1Res.body.data.id;

    const prod2Res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Aashirvaad Shudh Chakki Atta 5kg',
        sku: 'ATTA-AAS-5KG',
        barcode: '8901234567891',
        unit: 'PACK',
        purchaseCost: 210.0,
        sellingPrice: 245.0,
        currentStock: 15,
        lowStockThreshold: 5,
      });
    productA2Id = prod2Res.body.data.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. Supplier Management & Cross-Tenant Security', () => {
    it('POST /api/v1/suppliers should create a supplier with contact details and optional opening balance', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          name: 'Shree Ganesh FMCG Wholesalers',
          contactPerson: 'Mukesh Bhai',
          phone: '9822012345',
          email: 'mukesh@ganeshwholesalers.com',
          address: 'Ganj Golai Market, Shop #14',
          gstNumber: '27AAAAA0000A1Z5',
          notes: 'Primary FMCG distributor for oil and grains',
          openingBalance: 5000.0,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Shree Ganesh FMCG Wholesalers');
      expect(Number(res.body.data.currentBalance)).toBe(5000.0);
      supplierAId = res.body.data.id;

      // Verify opening balance ledger entry was created
      const ledger = await prisma.supplierLedgerEntry.findFirst({
        where: { shopId: shopAId, supplierId: supplierAId },
      });
      expect(ledger).toBeTruthy();
      expect(Number(ledger?.amount)).toBe(5000.0);
      expect(ledger?.type).toBe('PURCHASE_BILL');
    });

    it('GET /api/v1/suppliers should list suppliers scoped strictly to shop A with summary', async () => {
      const res = await request(app)
        .get('/api/v1/suppliers')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(200);
      expect(res.body.data.suppliers.length).toBe(1);
      expect(res.body.data.summary.totalPayableBalance).toBe(5000.0);
      expect(res.body.data.summary.suppliersWithDuesCount).toBe(1);
    });

    it('CRITICAL SECURITY: Owner B cannot view or access Shop A supplier', async () => {
      // Attempt to get supplierAId from Shop B context
      const res = await request(app)
        .get(`/api/v1/suppliers/${supplierAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect(res.status).toBe(404);

      // Attempt to spoof x-shop-id with Shop A
      const spoofRes = await request(app)
        .get(`/api/v1/suppliers/${supplierAId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopAId);

      expect(spoofRes.status).toBe(403);
    });

    it('PATCH /api/v1/suppliers/:id should update supplier details correctly', async () => {
      const res = await request(app)
        .patch(`/api/v1/suppliers/${supplierAId}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          contactPerson: 'Mukesh Agarwal',
          notes: 'Updated contact person full name',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.contactPerson).toBe('Mukesh Agarwal');
      expect(res.body.data.notes).toBe('Updated contact person full name');
    });
  });

  describe('2. Purchase Creation & Decimal-Safe Inventory Integration', () => {
    it('POST /api/v1/purchases should record a multi-item purchase and increase product stocks atomically', async () => {
      const stock1Before = Number(
        (await prisma.product.findUniqueOrThrow({ where: { id: productA1Id } })).currentStock
      ); // 10
      const stock2Before = Number(
        (await prisma.product.findUniqueOrThrow({ where: { id: productA2Id } })).currentStock
      ); // 15

      const res = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          supplierId: supplierAId,
          supplierInvoiceNumber: 'BILL-2026-9812',
          purchaseDate: new Date().toISOString(),
          items: [
            {
              productId: productA1Id,
              productName: 'Fortune Sunlite Sunflower Oil 1L',
              unit: 'LTR',
              quantity: 20,
              unitCost: 125.0, // New replacement cost policy test: price increased from 120 to 125
              discount: 50.0, // item discount
              taxRate: 5.0, // 5% GST
            },
            {
              productId: productA2Id,
              productName: 'Aashirvaad Shudh Chakki Atta 5kg',
              unit: 'PACK',
              quantity: 10,
              unitCost: 205.0, // New replacement cost policy test: price dropped from 210 to 205
              discount: 0,
              taxRate: 0,
            },
          ],
          discountAmount: 100.0, // Additional bill discount
          paymentMethod: 'UPI',
          paidAmount: 2000.0, // Partial payment of 2000, rest on credit
          notes: 'Weekly restocking order',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      const purchase = res.body.data.purchase;
      purchaseAId = purchase.id;

      // Item 1: (20 * 125) - 50 = 2450. Tax 5% on 2450 = 122.50. Total = 2572.50
      // Item 2: (10 * 205) = 2050. Tax 0. Total = 2050
      // Subtotal: 2500 + 2050 = 4550
      // Total Discount: 50 (item) + 100 (bill) = 150
      // Total Tax: 122.50
      // Total Amount: 4550 - 150 + 122.50 = 4522.50
      expect(purchase.totalAmount).toBe(4522.5);
      expect(purchase.paidAmount).toBe(2000.0);
      expect(purchase.dueAmount).toBe(2522.5);
      expect(purchase.paymentStatus).toBe('PARTIAL');

      // 1. Verify stock increased exactly once
      const stock1After = Number(
        (await prisma.product.findUniqueOrThrow({ where: { id: productA1Id } })).currentStock
      );
      const stock2After = Number(
        (await prisma.product.findUniqueOrThrow({ where: { id: productA2Id } })).currentStock
      );
      expect(stock1After).toBe(stock1Before + 20); // 30
      expect(stock2After).toBe(stock2Before + 10); // 25

      // 2. Verify latest purchase replacement cost policy updated
      const prod1 = await prisma.product.findUniqueOrThrow({ where: { id: productA1Id } });
      const prod2 = await prisma.product.findUniqueOrThrow({ where: { id: productA2Id } });
      expect(Number(prod1.purchaseCost)).toBe(125.0);
      expect(Number(prod2.purchaseCost)).toBe(205.0);

      // 3. Verify StockMovement audit records created
      const movements = await prisma.stockMovement.findMany({
        where: { purchaseId: purchaseAId },
      });
      expect(movements.length).toBe(2);
      expect(movements.every((m) => m.type === 'PURCHASE_IN')).toBe(true);

      // 4. Verify supplier payable balance increased by dueAmount
      // Initial opening balance was 5000. + 2522.50 = 7522.50
      const updatedSupplier = await prisma.supplier.findUniqueOrThrow({
        where: { id: supplierAId },
      });
      expect(Number(updatedSupplier.currentBalance)).toBe(7522.5);
    });

    it('POST /api/v1/purchases with inline product creation should create product and initialize stock', async () => {
      const res = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          supplierId: supplierAId,
          supplierInvoiceNumber: 'INV-NEW-PROD-01',
          items: [
            {
              productName: 'Tata Salt 1kg Vacuum Evaporated',
              sku: 'SALT-TATA-1KG',
              barcode: '8901234999999',
              unit: 'PACK',
              quantity: 50,
              unitCost: 22.0,
              sellingPrice: 28.0,
              discount: 0,
              taxRate: 0,
            },
          ],
          paymentMethod: 'CASH',
          paidAmount: 1100.0, // Fully paid: 50 * 22 = 1100
        });

      expect(res.status).toBe(201);
      const newProduct = await prisma.product.findFirst({
        where: { shopId: shopAId, sku: 'SALT-TATA-1KG' },
      });
      expect(newProduct).toBeTruthy();
      expect(Number(newProduct?.currentStock)).toBe(50);
      expect(Number(newProduct?.purchaseCost)).toBe(22.0);
      expect(Number(newProduct?.sellingPrice)).toBe(28.0);
    });

    it('Direct cash purchase without supplier must be fully paid', async () => {
      const failRes = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          items: [
            {
              productId: productA1Id,
              productName: 'Fortune Sunlite Sunflower Oil 1L',
              quantity: 5,
              unitCost: 125.0,
            },
          ],
          paymentMethod: 'CASH',
          paidAmount: 300.0, // Total is 625, but only paying 300 with NO supplier
        });

      expect(failRes.status).toBe(400);
      expect(failRes.body.message).toContain('credit balance');
    });

    it('Idempotency protection should prevent duplicate purchase submissions', async () => {
      const idempotencyKey = 'purchase-idem-key-12345';
      const payload = {
        supplierId: supplierAId,
        supplierInvoiceNumber: 'BILL-IDEM-01',
        items: [
          {
            productId: productA1Id,
            productName: 'Fortune Sunlite Sunflower Oil 1L',
            quantity: 2,
            unitCost: 125.0,
          },
        ],
        paymentMethod: 'CASH',
        paidAmount: 250.0,
        idempotencyKey,
      };

      const res1 = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send(payload);

      expect(res1.status).toBe(201);

      // Repeat request with exact same idempotency key
      const res2 = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send(payload);

      expect(res2.status).toBe(201);
      expect(res2.body.data.purchase.invoiceNumber).toBe(res1.body.data.purchase.invoiceNumber);
    });
  });

  describe('3. Supplier Payments, Ledger & Overpayment Guards', () => {
    it('POST /api/v1/suppliers/:id/payments should record payment and reduce payable balance', async () => {
      const supplierBefore = await prisma.supplier.findUniqueOrThrow({
        where: { id: supplierAId },
      });
      const balanceBefore = Number(supplierBefore.currentBalance);

      const res = await request(app)
        .post(`/api/v1/suppliers/${supplierAId}/payments`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          amount: 2522.5, // Pay off the exact due from purchaseAId
          method: 'BANK_TRANSFER',
          purchaseId: purchaseAId,
          referenceNumber: 'NEFT-AXIS-991201',
          notes: 'Settlement for purchase bill',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      const supplierAfter = await prisma.supplier.findUniqueOrThrow({
        where: { id: supplierAId },
      });
      expect(Number(supplierAfter.currentBalance)).toBe(balanceBefore - 2522.5);

      // Verify the linked purchase is now fully paid
      const purchaseAfter = await prisma.purchase.findUniqueOrThrow({
        where: { id: purchaseAId },
      });
      expect(Number(purchaseAfter.dueAmount)).toBe(0);
      expect(purchaseAfter.paymentStatus).toBe('PAID');
    });

    it('Overpayment guard should reject payment amount exceeding current payable balance', async () => {
      const supplier = await prisma.supplier.findUniqueOrThrow({
        where: { id: supplierAId },
      });
      const currentBalance = Number(supplier.currentBalance); // 5000 opening balance remains

      const res = await request(app)
        .post(`/api/v1/suppliers/${supplierAId}/payments`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          amount: currentBalance + 1000.0, // Exceeds balance
          method: 'CASH',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('cannot exceed current outstanding payable balance');
    });

    it('GET /api/v1/suppliers/:id/ledger should return audit ledger with running balance', async () => {
      const res = await request(app)
        .get(`/api/v1/suppliers/${supplierAId}/ledger`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(200);
      expect(res.body.data.entries.length).toBeGreaterThan(0);
      expect(res.body.data.supplier.currentBalance).toBe(5000.0);
    });
  });

  describe('4. Purchase Reversal / Cancellation', () => {
    it('POST /api/v1/purchases/:id/cancel should revert stock and adjust supplier balance', async () => {
      // Create a credit purchase to cancel
      const purchaseRes = await request(app)
        .post('/api/v1/purchases')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          supplierId: supplierAId,
          items: [
            {
              productId: productA1Id,
              productName: 'Fortune Sunlite Sunflower Oil 1L',
              quantity: 10,
              unitCost: 125.0,
            },
          ],
          paymentMethod: 'CREDIT',
          paidAmount: 0,
        });

      const cancelTargetPurchaseId = purchaseRes.body.data.purchase.id;
      const stockBeforeCancel = Number(
        (await prisma.product.findUniqueOrThrow({ where: { id: productA1Id } })).currentStock
      );
      const supplierBalBefore = Number(
        (await prisma.supplier.findUniqueOrThrow({ where: { id: supplierAId } })).currentBalance
      );

      // Cancel the purchase
      const cancelRes = await request(app)
        .post(`/api/v1/purchases/${cancelTargetPurchaseId}/cancel`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          reason: 'Supplier delivered incorrect batch with short expiry',
        });

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.status).toBe('CANCELLED');

      // Check stock reversed
      const stockAfterCancel = Number(
        (await prisma.product.findUniqueOrThrow({ where: { id: productA1Id } })).currentStock
      );
      expect(stockAfterCancel).toBe(stockBeforeCancel - 10);

      // Check supplier balance reversed
      const supplierBalAfter = Number(
        (await prisma.supplier.findUniqueOrThrow({ where: { id: supplierAId } })).currentBalance
      );
      expect(supplierBalAfter).toBe(supplierBalBefore - 1250.0);
    });
  });

  describe('5. Expenses Management Module', () => {
    let expenseId = '';

    it('POST /api/v1/expenses should create valid shop expense with categories', async () => {
      const res = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          title: 'Shop Rent for October',
          category: 'Rent',
          amount: 15000.0,
          paymentMethod: 'BANK_TRANSFER',
          payeeName: 'Ramprasad Landlord',
          referenceNumber: 'RTGS-RENT-1026',
          notes: 'Shop #4 Main Road premise monthly rent',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe('Shop Rent for October');
      expect(res.body.data.category).toBe('Rent');
      expect(Number(res.body.data.amount)).toBe(15000.0);
      expenseId = res.body.data.id;
    });

    it('POST /api/v1/expenses should record electricity bill expense', async () => {
      const res = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          title: 'MSEDCL Commercial Power Bill',
          category: 'Electricity',
          amount: 2450.0,
          paymentMethod: 'UPI',
          referenceNumber: 'UPI-BILL-331290',
        });

      expect(res.status).toBe(201);
    });

    it('GET /api/v1/expenses should support category and date filtering', async () => {
      const res = await request(app)
        .get('/api/v1/expenses?category=Rent')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(200);
      expect(res.body.data.expenses.length).toBe(1);
      expect(res.body.data.expenses[0].category).toBe('Rent');
    });

    it('GET /api/v1/expenses/summary should calculate monthly breakdown and totals', async () => {
      const res = await request(app)
        .get('/api/v1/expenses/summary')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId);

      expect(res.status).toBe(200);
      expect(res.body.data.thisMonth.totalAmount).toBe(17450.0); // 15000 + 2450
      expect(res.body.data.thisMonth.count).toBe(2);
      expect(res.body.data.categoryBreakdown.length).toBe(2);
    });

    it('PATCH /api/v1/expenses/:id should update expense details', async () => {
      const res = await request(app)
        .patch(`/api/v1/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send({
          notes: 'Updated rent receipt confirmed by landlord',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.notes).toBe('Updated rent receipt confirmed by landlord');
    });

    it('CRITICAL SECURITY: Owner B cannot view or delete Shop A expense', async () => {
      const getRes = await request(app)
        .get(`/api/v1/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect(getRes.status).toBe(404);

      const delRes = await request(app)
        .delete(`/api/v1/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${ownerBToken}`)
        .set('x-shop-id', shopBId);

      expect(delRes.status).toBe(404);
    });
  });
});
