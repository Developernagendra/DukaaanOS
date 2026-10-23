import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../config/prisma.js';

describe('Phase 6: DukaanOS Dashboard, Analytics & Reports Integration Tests', () => {
  let ownerAToken = '';
  let shopAId = '';

  let ownerBToken = '';
  let shopBId = '';

  let product1Id = '';
  let product2Id = '';
  let customerAId = '';
  let supplierAId = '';

  beforeAll(async () => {
    // Clean test database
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

    // 2. Register Owner B with Shop B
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

    // 3. Create Products in Shop A
    // Product 1: Aashirvaad Atta 5kg (Cost: 200, Sell: 250, Initial Stock: 20, Threshold: 5)
    const prod1Res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Aashirvaad Shudh Chakki Atta 5kg',
        sku: 'ATTA-AASH-5KG',
        barcode: '8901030000011',
        purchaseCost: 200,
        sellingPrice: 250,
        openingStock: 20,
        lowStockThreshold: 5,
        unit: 'PACK',
      });
    product1Id = prod1Res.body.data.id;

    // Product 2: Tata Tea Gold 500g (Cost: 180, Sell: 220, Initial Stock: 4, Threshold: 5 -> Low Stock!)
    const prod2Res = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Tata Tea Gold 500g',
        sku: 'TEA-TATA-500G',
        barcode: '8901030000022',
        purchaseCost: 180,
        sellingPrice: 220,
        openingStock: 4,
        lowStockThreshold: 5,
        unit: 'PACK',
      });
    product2Id = prod2Res.body.data.id;

    // 4. Create Customer in Shop A
    const custRes = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Sunil Verma',
        phone: '9876543220',
        openingBalance: 0,
      });
    customerAId = custRes.body.data.id;

    // 5. Create Supplier in Shop A
    const suppRes = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'ITC Wholesale Distributor',
        phone: '9876543230',
        openingBalance: 0,
      });
    supplierAId = suppRes.body.data.id;
  });

  it('1. GET /api/v1/reports/dashboard should handle initial/empty state gracefully without error', async () => {
    const res = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.summary.completedSales).toBe(0);
    expect(res.body.data.summary.completedSalesCount).toBe(0);
    expect(res.body.data.summary.receivedAmount).toBe(0);
    expect(res.body.data.summary.totalExpenses).toBe(0);
    expect(res.body.data.summary.estimatedGrossProfit).toBe(0);
    expect(res.body.data.summary.estimatedOperatingResult).toBe(0);
    // Product 2 has stock 4 <= threshold 5, so lowStockCount should be 1
    expect(res.body.data.summary.lowStockCount).toBe(1);
    expect(res.body.data.recentSales).toEqual([]);
    expect(res.body.data.recentPurchases).toEqual([]);
    expect(res.body.data.recentExpenses).toEqual([]);
  });

  it('2. Record Completed Sale: should update sales metrics, compute COGS and Gross Profit accurately', async () => {
    // Sell 2 units of Product 1 (2 * 250 = 500, cost = 2 * 200 = 400, gross profit = 100)
    // Paid in CASH
    const saleRes = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [
          {
            productId: product1Id,
            quantity: 2,
          },
        ],
        paymentMethod: 'CASH',
      });

    expect(saleRes.status).toBe(201);
    expect(saleRes.body.success).toBe(true);

    const reportRes = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(reportRes.status).toBe(200);
    const summary = reportRes.body.data.summary;
    expect(summary.completedSales).toBe(500);
    expect(summary.completedSalesCount).toBe(1);
    expect(summary.receivedAmount).toBe(500);
    expect(summary.estimatedCOGS).toBe(400); // 2 * 200
    expect(summary.netSalesExTax).toBe(500);
    expect(summary.estimatedGrossProfit).toBe(100); // 500 - 400
    expect(summary.estimatedGrossMarginPercent).toBe(20); // 100 / 500 = 20%
    expect(summary.estimatedOperatingResult).toBe(100); // 100 - 0 expenses
  });

  it('3. Record Cancelled Sale: should NOT count towards completed revenue or profit', async () => {
    // Create a sale to cancel
    const saleRes = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        items: [{ productId: product1Id, quantity: 1 }],
        paymentMethod: 'UPI',
      });
    const saleId = saleRes.body.data.id;

    // Cancel this sale
    const cancelRes = await request(app)
      .post(`/api/v1/sales/${saleId}/cancel`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({ reason: 'Customer changed mind' });

    expect(cancelRes.status).toBe(200);

    // Verify dashboard: completedSales should remain 500 (not 750)
    const reportRes = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    const summary = reportRes.body.data.summary;
    expect(summary.completedSales).toBe(500);
    expect(summary.completedSalesCount).toBe(1);
    expect(summary.cancelledSalesCount).toBe(1);
    expect(summary.cancelledSalesAmount).toBe(250);
    expect(summary.estimatedGrossProfit).toBe(100);
  });

  it('4. Record Credit Sale (Udhaar): revenue recognized but customer credit balance increased', async () => {
    // Sell 1 unit of Product 1 on CREDIT (250) to Sunil Verma
    // Cost = 200, Profit = 50. Total sales = 500 + 250 = 750.
    const saleRes = await request(app)
      .post('/api/v1/sales')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        customerId: customerAId,
        items: [{ productId: product1Id, quantity: 1 }],
        paymentMethod: 'CREDIT',
      });

    expect(saleRes.status).toBe(201);

    const reportRes = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    const summary = reportRes.body.data.summary;
    expect(summary.completedSales).toBe(750);
    expect(summary.completedSalesCount).toBe(2);
    expect(summary.estimatedCOGS).toBe(600); // 400 + 200
    expect(summary.estimatedGrossProfit).toBe(150); // 750 - 600
    expect(summary.customerOutstandingCredit).toBe(250); // Sunil owes 250
  });

  it('5. Customer Credit Collection: cash received increases but is NOT double-counted as new sale', async () => {
    // Sunil Verma repays 150 of his 250 credit
    const payRes = await request(app)
      .post(`/api/v1/customers/${customerAId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 150,
        method: 'UPI',
        notes: 'Partial Udhaar repayment',
      });

    expect(payRes.status).toBe(201);

    const reportRes = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    const summary = reportRes.body.data.summary;
    // Sales revenue must NOT increase (stays 750)
    expect(summary.completedSales).toBe(750);
    expect(summary.completedSalesCount).toBe(2);
    // Received Amount includes: 500 (Sale 1 cash) + 250 (Sale 2 cancelled payment) + 150 (Credit payment) = 900
    expect(summary.receivedAmount).toBe(900);
    // Customer credit outstanding is now 250 - 150 = 100
    expect(summary.customerOutstandingCredit).toBe(100);
  });

  it('6. Record Business Expense: reduces Estimated Operating Result without affecting Gross Profit', async () => {
    // Record electricity expense of ₹50
    const expRes = await request(app)
      .post('/api/v1/expenses')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        title: 'Shop Electricity Bill',
        category: 'Electricity',
        amount: 50,
        paymentMethod: 'UPI',
      });

    expect(expRes.status).toBe(201);

    const reportRes = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    const summary = reportRes.body.data.summary;
    expect(summary.totalExpenses).toBe(50);
    expect(summary.estimatedGrossProfit).toBe(150);
    // Operating Result = Gross Profit (150) - Expenses (50) = 100
    expect(summary.estimatedOperatingResult).toBe(100);
  });

  it('7. Supplier Purchase and Disbursement: inventory increased and payables tracked without double counting as expense', async () => {
    // Purchase 10 units of Product 2 from ITC Supplier for 180 each = ₹1800 (Credit purchase, unpaid)
    const purRes = await request(app)
      .post('/api/v1/purchases')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        supplierId: supplierAId,
        supplierInvoiceNumber: 'INV-ITC-999',
        items: [
          {
            productId: product2Id,
            productName: 'Tata Tea Gold 500g',
            quantity: 10,
            unitCost: 180,
          },
        ],
        paidAmount: 0,
        paymentMethod: 'CREDIT',
      });

    expect(purRes.status).toBe(201);

    // Make a partial payment to supplier of ₹800
    const paySuppRes = await request(app)
      .post(`/api/v1/suppliers/${supplierAId}/payments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        amount: 800,
        paymentMethod: 'BANK_TRANSFER',
        referenceNumber: 'NEFT-8888',
      });

    expect(paySuppRes.status).toBe(201);

    const reportRes = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    const summary = reportRes.body.data.summary;
    // Supplier payment is NOT an operating expense! Expenses must remain 50
    expect(summary.totalExpenses).toBe(50);
    expect(summary.estimatedOperatingResult).toBe(100);
    // Supplier payable: 1800 - 800 = 1000
    expect(summary.supplierOutstandingPayables).toBe(1000);
  });

  it('8. GET /api/v1/reports/sales should return structured sales over time and payment breakdown', async () => {
    const res = await request(app)
      .get('/api/v1/reports/sales?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.summary.completedSalesAmount).toBe(750);
    expect(res.body.data.summary.completedSalesCount).toBe(2);
    expect(res.body.data.byPaymentMethod).toBeInstanceOf(Array);
    expect(res.body.data.topProducts.length).toBeGreaterThan(0);
    expect(res.body.data.topProducts[0].name).toContain('Aashirvaad');
  });

  it('9. GET /api/v1/reports/inventory should calculate accurate stock valuation at purchase cost and retail price', async () => {
    // Current stock:
    // Product 1: Initial 20 - 2 (Sale 1) - 1 (Sale 3) = 17 units.
    // Cost: 17 * 200 = 3400. Retail: 17 * 250 = 4250.
    // Product 2: Initial 4 + 10 (Purchase) = 14 units.
    // Cost: 14 * 180 = 2520. Retail: 14 * 220 = 3080.
    // Total Purchase Valuation = 3400 + 2520 = 5920.
    // Total Retail Valuation = 4250 + 3080 = 7330.
    const res = await request(app)
      .get('/api/v1/reports/inventory')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const valuation = res.body.data.valuation;
    expect(valuation.totalStockUnits).toBe(31); // 17 + 14
    expect(valuation.totalPurchaseCostValuation).toBe(5920);
    expect(valuation.totalRetailValuation).toBe(7330);
    expect(valuation.potentialGrossProfit).toBe(1410); // 7330 - 5920
  });

  it('10. GET /api/v1/reports/customers should report customer credit balances correctly', async () => {
    const res = await request(app)
      .get('/api/v1/reports/customers?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.data.summary.totalOutstandingCredit).toBe(100);
    expect(res.body.data.summary.customersWithDues).toBe(1);
    expect(res.body.data.topDebtors[0].name).toBe('Sunil Verma');
    expect(res.body.data.topDebtors[0].balance).toBe(100);
  });

  it('11. GET /api/v1/reports/suppliers should report supplier payable balances correctly', async () => {
    const res = await request(app)
      .get('/api/v1/reports/suppliers?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.data.summary.totalOutstandingPayables).toBe(1000);
    expect(res.body.data.summary.suppliersWithPayables).toBe(1);
    expect(res.body.data.topCreditors[0].name).toBe('ITC Wholesale Distributor');
    expect(res.body.data.topCreditors[0].balance).toBe(1000);
  });

  it('12. GET /api/v1/reports/expenses should group expenses by category accurately', async () => {
    const res = await request(app)
      .get('/api/v1/reports/expenses?period=today')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.body.data.summary.totalExpenses).toBe(50);
    expect(res.body.data.byCategory[0].category).toBe('Electricity');
    expect(res.body.data.byCategory[0].amount).toBe(50);
  });

  it('13. CSV Export Defense: should sanitize CSV formula injection attempts', async () => {
    // Add product with a malicious formula in its name
    await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: '=cmd|’ /C calc’!A0',
        sku: '+123456789',
        purchaseCost: 10,
        sellingPrice: 20,
        openingStock: 5,
        unit: 'PCS',
      });

    const res = await request(app)
      .get('/api/v1/reports/inventory/export')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    const text = res.text;
    // Check that formula cell starts with single quote ' to disarm spreadsheet formula execution
    expect(text).toContain("\"'=cmd");
    expect(text).toContain("\"'+123456789");
  });

  it('14. Cross-Tenant Security: Owner B must NOT access Shop A reports', async () => {
    const res = await request(app)
      .get('/api/v1/reports/dashboard?period=today')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopAId); // Attempting to inspect Shop A with Shop B token

    // Expect 403 or 404 forbidden
    expect([403, 404]).toContain(res.status);
    expect(res.body.success).toBe(false);
  });
});
