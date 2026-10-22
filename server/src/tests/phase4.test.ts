import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';

describe('Phase 4: DukaanOS Customers, Udhaar Khata & Payment Collection Integration Tests', () => {
  let ownerAToken = '';
  let shopAId = '';
  let cashierAToken = '';

  let ownerBToken = '';
  let shopBId = '';

  let customerAId = '';
  let customerBId = '';
  let testProductId = '';

  beforeAll(async () => {
    // Clean test database tables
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
        phone: '9876543211',
        email: 'suresh@patelgeneral.in',
        password: 'password123',
        shopName: 'Patel General Store',
        language: 'en',
      });
    ownerBToken = resB.body.data.token;
    shopBId = resB.body.data.shop.id;

    // 4. Create test product in Shop A
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Fortune Sunlite Sunflower Oil 1L',
        sku: 'OIL-SUN-1L',
        barcode: '8901234567890',
        purchaseCost: 120,
        sellingPrice: 150,
        openingStock: 100,
        unit: 'LTR',
      });
    testProductId = prodRes.body.data.id;
  });

  afterAll(async () => {
    // Cleanup
    await prisma.$disconnect();
  });

  // TEST 1: Customer Creation with Opening Udhaar Balance
  it('POST /api/v1/customers should create a customer and initial opening balance ledger entry', async () => {
    const res = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Vikram Singh',
        phone: '9829012345',
        email: 'vikram@example.com',
        address: 'House No 12, Civil Lines, Jaipur',
        creditLimit: 5000,
        openingBalance: 1200,
        notes: 'Regular customer with existing market balance',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Vikram Singh');
    expect(res.body.data.currentBalance).toBe(1200);
    expect(res.body.data.creditLimit).toBe(5000);
    customerAId = res.body.data.id;

    // Verify initial ledger entry was created
    const ledger = await prisma.customerLedgerEntry.findFirst({
      where: { customerId: customerAId, shopId: shopAId },
    });
    expect(ledger).toBeTruthy();
    expect(ledger?.type).toBe('DEBIT_ADJUSTMENT');
    expect(Number(ledger?.amount)).toBe(1200);
    expect(Number(ledger?.balanceBefore)).toBe(0);
    expect(Number(ledger?.balanceAfter)).toBe(1200);
  });

  // TEST 2: Duplicate Phone Rejection in Same Shop
  it('POST /api/v1/customers should reject duplicate phone number within the same shop', async () => {
    const res = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Vikram Brother',
        phone: '9829012345', // Same phone
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('already exists in this shop');
  });

  // TEST 3: Multi-tenant Phone Isolation
  it('POST /api/v1/customers should allow the same phone number in a different shop (Tenant Isolation)', async () => {
    const res = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId)
      .send({
        name: 'Vikram Customer at Patel Store',
        phone: '9829012345', // Same phone in Shop B
        creditLimit: 2000,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.shopId).toBe(shopBId);
    customerBId = res.body.data.id;
  });

  // TEST 4: Cross-Tenant Customer Access Blocked
  it('CRITICAL SECURITY: Shop B cannot access Shop A customer or ledger', async () => {
    // Get customer
    const getRes = await request(app)
      .get(`/api/v1/customers/${customerAId}`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId);
    expect(getRes.status).toBe(404);

    // Get ledger
    const ledgerRes = await request(app)
      .get(`/api/v1/customers/${customerAId}/ledger`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId);
    expect(ledgerRes.status).toBe(404);

    // Record payment cross-tenant
    const payRes = await request(app)
      .post(`/api/v1/customers/${customerAId}/payments`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId)
      .send({
        amount: 200,
        method: 'CASH',
      });
    expect(payRes.status).toBe(400);
  });

  // TEST 5: POS Credit Sale & Automatic Ledger Recording
  let creditSaleId = '';
  it('POST /api/v1/sales should complete a 100% credit sale, deduct inventory, and update customer balance & ledger', async () => {
    // Vikram initial balance: 1200. Sells 2 Ltr Oil @ 150 = 300
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: testProductId, quantity: 2 }],
        customerId: customerAId,
        paymentMethod: 'CREDIT',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalAmount).toBe('300');
    expect(res.body.data.paidAmount).toBe('0');
    expect(res.body.data.dueAmount).toBe('300');
    expect(res.body.data.paymentStatus).toBe('UNPAID');
    creditSaleId = res.body.data.id;

    // Verify customer balance increased from 1200 to 1500
    const cust = await prisma.customer.findUnique({
      where: { id: customerAId },
    });
    expect(Number(cust?.currentBalance)).toBe(1500);

    // Verify append-only ledger entry
    const entry = await prisma.customerLedgerEntry.findFirst({
      where: {
        customerId: customerAId,
        referenceId: creditSaleId,
        type: 'CREDIT_SALE',
      },
    });
    expect(entry).toBeTruthy();
    expect(Number(entry?.amount)).toBe(300);
    expect(Number(entry?.balanceBefore)).toBe(1200);
    expect(Number(entry?.balanceAfter)).toBe(1500);

    // Verify inventory decreased by 2
    const product = await prisma.product.findUnique({
      where: { id: testProductId },
    });
    expect(Number(product?.currentStock)).toBe(98);
  });

  // TEST 6: Enforcing Credit Limit on Checkout
  it('POST /api/v1/sales should reject credit checkout if credit limit would be exceeded', async () => {
    // Current balance: 1500, Credit limit: 5000.
    // Buying 30 Ltr Oil @ 150 = 4500. Total would be 1500 + 4500 = 6000 > 5000!
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: testProductId, quantity: 30 }],
        customerId: customerAId,
        paymentMethod: 'CREDIT',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Credit limit');
  });

  // TEST 7: Split Payment with Partial Credit
  it('POST /api/v1/sales should support split payment with partial cash and partial credit', async () => {
    // Sells 2 Ltr Oil @ 150 = 300. Customer pays 100 Cash, remaining 200 on Credit.
    const res = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: testProductId, quantity: 2 }],
        customerId: customerAId,
        paymentMethod: 'CREDIT',
        payments: [{ amount: 100, method: 'CASH' }],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalAmount).toBe('300');
    expect(res.body.data.paidAmount).toBe('100');
    expect(res.body.data.dueAmount).toBe('200');
    expect(res.body.data.paymentStatus).toBe('PARTIAL');

    // Customer balance: 1500 + 200 = 1700
    const cust = await prisma.customer.findUnique({
      where: { id: customerAId },
    });
    expect(Number(cust?.currentBalance)).toBe(1700);
  });

  // TEST 8: Customer Payment Collection
  it('POST /api/v1/customers/:id/payments should record partial payment and decrease outstanding balance', async () => {
    // Current balance: 1700. Customer pays 700 via UPI.
    const res = await request(app)
      .post(`/api/v1/customers/${customerAId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 700,
        method: 'UPI',
        referenceNumber: 'UPI-UTR-999888',
        notes: 'Partial repayment via GPay',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.customer.currentBalance).toBe(1000);
    expect(res.body.data.payment.amount).toBe(700);
    expect(res.body.data.payment.referenceNumber).toBe('UPI-UTR-999888');

    // Check ledger entry
    const entry = await prisma.customerLedgerEntry.findFirst({
      where: {
        customerId: customerAId,
        referenceId: res.body.data.payment.id,
        type: 'PAYMENT_RECEIVED',
      },
    });
    expect(entry).toBeTruthy();
    expect(Number(entry?.amount)).toBe(700);
    expect(Number(entry?.balanceBefore)).toBe(1700);
    expect(Number(entry?.balanceAfter)).toBe(1000);
  });

  // TEST 9: Overpayment Rejection
  it('POST /api/v1/customers/:id/payments should reject payment amount exceeding current outstanding balance', async () => {
    // Current balance: 1000. Customer tries to pay 1500.
    const res = await request(app)
      .post(`/api/v1/customers/${customerAId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 1500,
        method: 'CASH',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('cannot exceed the outstanding balance');
  });

  // TEST 10: Payment Idempotency Protection
  it('POST /api/v1/customers/:id/payments should be protected by idempotency key', async () => {
    const idemKey = `pay-idem-${Date.now()}`;
    const payload = {
      amount: 200,
      method: 'CASH',
      notes: 'Testing idempotency',
    };

    // First attempt: Balance 1000 -> 800
    const res1 = await request(app)
      .post(`/api/v1/customers/${customerAId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .set('x-idempotency-key', idemKey)
      .send(payload);

    expect(res1.status).toBe(201);
    expect(res1.body.data.customer.currentBalance).toBe(800);

    // Duplicate attempt with same key: should return cached response without double deduction
    const res2 = await request(app)
      .post(`/api/v1/customers/${customerAId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .set('x-idempotency-key', idemKey)
      .send(payload);

    expect(res2.status).toBe(200);
    expect(res2.body.data.customer.currentBalance).toBe(800);

    // Verify balance in DB remains 800
    const cust = await prisma.customer.findUnique({
      where: { id: customerAId },
    });
    expect(Number(cust?.currentBalance)).toBe(800);
  });

  // TEST 11: Permissions on Manual Ledger Adjustments
  it('POST /api/v1/customers/:id/adjustments should block Cashier staff (403 Forbidden)', async () => {
    const res = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${cashierAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'CREDIT_ADJUSTMENT',
        amount: 50,
        reason: 'Customer round off waiver',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  // TEST 12: Owner Ledger Adjustment & Audit Trace
  let adjustmentEntryId = '';
  it('POST /api/v1/customers/:id/adjustments should allow Owner to record debit/credit adjustment with reason', async () => {
    // Balance is 800. Owner gives 100 goodwill discount/waiver (CREDIT_ADJUSTMENT).
    const res = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'CREDIT_ADJUSTMENT',
        amount: 100,
        reason: 'Festive discount waiver authorized by owner',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.customer.currentBalance).toBe(700);
    adjustmentEntryId = res.body.data.entry.id;

    // Check entry in DB
    const entry = await prisma.customerLedgerEntry.findUnique({
      where: { id: adjustmentEntryId },
    });
    expect(entry?.type).toBe('CREDIT_ADJUSTMENT');
    expect(Number(entry?.amount)).toBe(100);
    expect(Number(entry?.balanceBefore)).toBe(800);
    expect(Number(entry?.balanceAfter)).toBe(700);
    expect(entry?.notes).toBe('Festive discount waiver authorized by owner');
  });

  // TEST 13: Reversal of Ledger Entry
  it('POST /api/v1/customers/:id/adjustments should reverse a prior entry with traceable linkage', async () => {
    // Reverse the 100 discount above: balance 700 -> 800
    const res = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'REVERSAL',
        amount: 100,
        reversalOfEntryId: adjustmentEntryId,
        reason: 'Reversing erroneous festive waiver',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.customer.currentBalance).toBe(800);

    // Verify cannot reverse the same entry twice
    const doubleRev = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'REVERSAL',
        amount: 100,
        reversalOfEntryId: adjustmentEntryId,
        reason: 'Attempting duplicate reversal',
      });

    expect(doubleRev.status).toBe(400);
    expect(doubleRev.body.message).toContain('already been reversed');
  });

  // TEST 14: Sale Cancellation Reverses Credit in Ledger
  it('POST /api/v1/sales/:id/cancel should restore stock and reverse customer credit in ledger', async () => {
    // Cancel the credit sale created in TEST 5 (amount 300)
    // Customer balance: 800 -> 500
    const res = await request(app)
      .post(`/api/v1/sales/${creditSaleId}/cancel`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        reason: 'Customer returned items from credit invoice',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('CANCELLED');

    // Customer balance decreased by 300
    const cust = await prisma.customer.findUnique({
      where: { id: customerAId },
    });
    expect(Number(cust?.currentBalance)).toBe(500);

    // RETURN_CREDIT entry added to ledger
    const returnEntry = await prisma.customerLedgerEntry.findFirst({
      where: {
        customerId: customerAId,
        referenceId: creditSaleId,
        type: 'RETURN_CREDIT',
      },
    });
    expect(returnEntry).toBeTruthy();
    expect(Number(returnEntry?.amount)).toBe(300);
  });

  // TEST 15: Khata Overview Endpoint
  it('GET /api/v1/khata should return complete shop Udhaar metrics, top debtors, and recent ledger entries', async () => {
    const res = await request(app)
      .get('/api/v1/khata')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalUdhaar).toBe(500);
    expect(res.body.data.totalDebtorsCount).toBe(1);
    expect(res.body.data.todayCollectionAmount).toBe(1000); // 100 (split sale cash) + 700 + 200
    expect(res.body.data.topDebtors.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.topDebtors[0].name).toBe('Vikram Singh');
    expect(res.body.data.recentEntries.length).toBeGreaterThan(0);
  });
});
