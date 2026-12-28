import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';

describe('Shopkeeper Dashboard Complete End-to-End API & Isolation Tests', () => {
  let ownerAToken = '';
  let shopAId = '';
  let cashierAToken = '';
  let ownerBToken = '';
  let shopBId = '';

  let productId = '';
  let customerId = '';
  let supplierId = '';
  let couponId = '';

  beforeAll(async () => {
    await setupTestDB();

    // Register Shop A
    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'Complete Owner A',
      phone: '9830000001',
      email: 'complete-a@dukaanos.test',
      password: 'password123',
      shopName: 'Complete Kirana Mart',
      language: 'hi',
    });
    expect(regA.status).toBe(201);
    ownerAToken = regA.body.data.token;
    shopAId = regA.body.data.shop.id;

    // Cashier in Shop A
    await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Cashier A',
        phone: '9830000002',
        password: 'password123',
        role: 'CASHIER',
      });
    const cashLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: '9830000002',
      password: 'password123',
    });
    cashierAToken = cashLogin.body.data.token;

    // Register Shop B (for cross-shop isolation checks)
    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner B',
      phone: '9830000010',
      email: 'complete-b@dukaanos.test',
      password: 'password123',
      shopName: 'Shop B Store',
      language: 'en',
    });
    expect(regB.status).toBe(201);
    ownerBToken = regB.body.data.token;
    shopBId = regB.body.data.shop.id;

    // 1. Add Product
    const prod = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Toor Dal 1kg',
        sku: 'DAL-1KG',
        barcode: '8905550000001',
        unit: 'KG',
        purchaseCost: 110,
        sellingPrice: 150,
        openingStock: 20,
        lowStockThreshold: 5,
      });
    expect(prod.status).toBe(201);
    productId = prod.body.data.id;

    // 2. Add Customer
    const cust = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Mohan Verma',
        phone: '9830000099',
        openingBalance: 0,
      });
    expect(cust.status).toBe(201);
    customerId = cust.body.data.id;

    // 3. Create POS Credit Sale (total 300, paid 100 cash, due 200)
    const sale = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId, quantity: 2 }],
        customerId,
        paymentMethod: 'CREDIT',
        payments: [{ amount: 100, method: 'CASH' }],
      });
    expect(sale.status).toBe(201);

    // 4. Record Customer Udhaar Payment (50 UPI)
    const custPay = await request(app)
      .post(`/api/v1/customers/${customerId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 50,
        method: 'UPI',
        referenceNumber: 'UPI-CUST-001',
      });
    expect(custPay.status).toBe(201);

    // 5. Add Supplier + Purchase + Supplier Payment
    const sup = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Metro Traders',
        phone: '9830000050',
        openingBalance: 0,
      });
    expect(sup.status).toBe(201);
    supplierId = sup.body.data.id;

    const pur = await request(app)
      .post('/api/v1/purchases')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        supplierId,
        items: [{ productId, productName: 'Toor Dal 1kg', quantity: 5, unitCost: 110 }],
        paymentMethod: 'CREDIT',
        paidAmount: 0,
      });
    expect(pur.status).toBe(201);
    const purchaseId = pur.body.data.purchase?.id || pur.body.data.id;

    const supPay = await request(app)
      .post(`/api/v1/purchases/${purchaseId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({ amount: 250, method: 'BANK_TRANSFER', referenceNumber: 'NEFT-001' });
    expect(supPay.status).toBe(201);

    // 6. Add Expense
    const exp = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        title: 'Electricity Bill',
        category: 'UTILITIES',
        amount: 40,
        paymentMethod: 'CASH',
      });
    expect(exp.status).toBe(201);
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('1. Dashboard report returns complete real MongoDB metrics across today and thisYear', async () => {
    const [todayRes, yearRes] = await Promise.all([
      request(app)
        .get('/api/v1/reports/dashboard?period=today')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId),
      request(app)
        .get('/api/v1/reports/dashboard?period=thisYear')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId),
    ]);

    expect(todayRes.status).toBe(200);
    const s = todayRes.body.data.summary;
    expect(s.todaySales).toBe(300);
    expect(s.todayOrdersCount).toBe(1);
    expect(s.monthlySales).toBe(300);
    expect(s.totalPurchases).toBe(550);
    expect(s.purchasesCount).toBe(1);
    expect(s.totalExpenses).toBe(40);
    expect(s.totalProductsCount).toBe(1);
    expect(s.totalCustomersCount).toBe(1);
    expect(s.activeCustomersCount).toBe(1);
    expect(s.totalInventoryValue).toBeGreaterThan(0);
    expect(s.customerOutstandingCredit).toBe(150);
    expect(s.supplierOutstandingPayables).toBe(300);
    expect(todayRes.body.data.comparison.salesGrowthPercent).toBeNull();
    expect(todayRes.body.data.topCustomers[0].name).toBe('Mohan Verma');
    expect(todayRes.body.data.dailyTrend[0].sales).toBe(300);
    expect(todayRes.body.data.dailyTrend[0].purchases).toBe(550);
    expect(todayRes.body.data.dailyTrend[0].expenses).toBe(40);

    expect(yearRes.status).toBe(200);
    expect(yearRes.body.data.period.label).toBe('This Year');
    expect(yearRes.body.data.summary.completedSales).toBe(300);
  });

  it('2. Payments & Transactions report separates revenue, collections, supplier payouts, and expenses', async () => {
    const res = await request(app)
      .get('/api/v1/reports/payments?period=thisMonth')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    const sum = res.body.data.summary;
    expect(sum.salesRevenue).toBe(300);
    expect(sum.moneyCollected).toBe(150); // 100 upfront + 50 udhaar collection
    expect(sum.supplierDisbursed).toBe(250);
    expect(sum.businessExpenses).toBe(40);
    expect(sum.customerOutstanding).toBe(150);
    expect(sum.supplierOutstanding).toBe(300);
    expect(res.body.data.customerPayments.length).toBe(2);
    expect(res.body.data.supplierPayments.length).toBe(1);
  });

  it('3. Subscription endpoint returns live shop usage counts and honest gateway status', async () => {
    const res = await request(app)
      .get(`/api/v1/shops/${shopAId}/subscription`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.data.usage.productsCount).toBe(1);
    expect(res.body.data.usage.activeStaffCount).toBe(2); // Owner + Cashier
    expect(res.body.data.usage.monthlySalesCount).toBe(1);
    expect(typeof res.body.data.onlineBillingConfigured).toBe('boolean');
  });

  it('4. Offers & Coupons CRUD works end-to-end and isolates across shops', async () => {
    const createRes = await request(app)
      .post(`/api/v1/shops/${shopAId}/coupons`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        code: 'SAVE50',
        title: 'Save Rs 50 Flat',
        discountType: 'FLAT',
        discountValue: 50,
        minOrderAmount: 300,
      });
    expect(createRes.status).toBe(201);
    couponId = createRes.body.data.coupon.id || createRes.body.data.coupon._id;

    const listA = await request(app)
      .get(`/api/v1/shops/${shopAId}/coupons`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);
    expect(listA.status).toBe(200);
    expect(listA.body.data.coupons.length).toBe(1);

    const listB = await request(app)
      .get(`/api/v1/shops/${shopBId}/coupons`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId);
    expect(listB.status).toBe(200);
    expect(listB.body.data.coupons.length).toBe(0);

    const delRes = await request(app)
      .delete(`/api/v1/shops/${shopAId}/coupons/${couponId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);
    expect(delRes.status).toBe(200);
  });

  it('5. Enforces strict RBAC (Cashier 403) and cross-shop isolation (403)', async () => {
    const cashierDash = await request(app)
      .get('/api/v1/reports/dashboard')
      .set('Authorization', `Bearer ${cashierAToken}`)
      .set('x-shop-id', shopAId);
    expect(cashierDash.status).toBe(403);

    const cashierSub = await request(app)
      .get(`/api/v1/shops/${shopAId}/subscription`)
      .set('Authorization', `Bearer ${cashierAToken}`)
      .set('x-shop-id', shopAId);
    expect(cashierSub.status).toBe(403);

    const crossSub = await request(app)
      .get(`/api/v1/shops/${shopAId}/subscription`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopAId);
    expect(crossSub.status).toBe(403);

    const crossPayments = await request(app)
      .get('/api/v1/reports/payments')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId);
    expect(crossPayments.status).toBe(200);
    expect(crossPayments.body.data.summary.salesRevenue).toBe(0);
    expect(crossPayments.body.data.customerPayments).toEqual([]);
  });
});
