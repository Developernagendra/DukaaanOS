import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import {
  CustomerModel,
  CustomerLedgerEntryModel,
  AuditLogModel,
} from '../models/index.js';

describe('Khata Manual Ledger Adjustment End-to-End Tests', () => {
  let ownerAToken = '';
  let ownerAId = '';
  let shopAId = '';
  let cashierAToken = '';
  let customerAId = '';

  let ownerBToken = '';
  let shopBId = '';
  let customerBId = '';

  beforeAll(async () => {
    await setupTestDB();

    // Register Shop A Owner
    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'Sharma Ji Owner',
      phone: '9876500001',
      email: 'khata-a@dukaanos.test',
      password: 'password123',
      shopName: 'Sharma Kirana A',
      language: 'hi',
    });
    expect(regA.status).toBe(201);
    ownerAToken = regA.body.data.token;
    ownerAId = regA.body.data.user.id;
    shopAId = regA.body.data.shop.id;

    // Add Cashier to Shop A
    const staffRes = await request(app)
      .post('/api/v1/staff')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Cashier Ravi',
        phone: '9876500002',
        password: 'password123',
        role: 'CASHIER',
      });
    expect(staffRes.status).toBe(201);

    const cashierLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: '9876500002',
      password: 'password123',
    });
    expect(cashierLogin.status).toBe(200);
    cashierAToken = cashierLogin.body.data.token;

    // Create Customer A with ₹1,000 opening balance
    const custA = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Ramesh Kumar',
        phone: '9876500010',
        openingBalance: 1000,
      });
    expect(custA.status).toBe(201);
    customerAId = custA.body.data.id;

    // Register Shop B & Customer B (cross-tenant isolation checks)
    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Gupta Ji Owner',
      phone: '9876500020',
      email: 'khata-b@dukaanos.test',
      password: 'password123',
      shopName: 'Gupta Store B',
      language: 'en',
    });
    expect(regB.status).toBe(201);
    ownerBToken = regB.body.data.token;
    shopBId = regB.body.data.shop.id;

    const custB = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId)
      .send({
        name: 'Shop B Customer',
        phone: '9876500021',
        openingBalance: 500,
      });
    expect(custB.status).toBe(201);
    customerBId = custB.body.data.id;
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  let debitEntryId = '';

  it('1. Valid DEBIT adjustment: ₹1,000 -> +₹200 = ₹1,200 with full audit metadata', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const res = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .set('x-idempotency-key', 'khata-adj-debit-1')
      .send({
        type: 'DEBIT_ADJUSTMENT',
        amount: 200,
        reason: 'Missed item from morning slip',
        adjustmentDate: today,
        referenceNumber: 'ADJ-2026-001',
        notes: 'Confirmed over call with customer',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.customer.currentBalance).toBe(1200);
    expect(res.body.data.entry.balanceBefore).toBe(1000);
    expect(res.body.data.entry.balanceAfter).toBe(1200);
    expect(res.body.data.entry.reason).toBe('Missed item from morning slip');
    expect(res.body.data.entry.referenceNumber).toBe('ADJ-2026-001');
    expect(res.body.data.entry.notes).toBe('Confirmed over call with customer');
    expect(res.body.data.entry.createdByUser?.id).toBe(ownerAId);

    debitEntryId = res.body.data.entry.id;

    // Verify audit log persisted
    const audit = await AuditLogModel.findOne({
      shopId: shopAId,
      entity: 'CustomerLedgerEntry',
      entityId: debitEntryId,
    }).lean();
    expect(audit).toBeTruthy();
    expect(audit?.action).toBe('LEDGER_ADJUSTMENT');
  });

  it('2. Valid CREDIT adjustment: ₹1,200 -> -₹300 = ₹900', async () => {
    const res = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .set('x-idempotency-key', 'khata-adj-credit-1')
      .send({
        type: 'CREDIT_ADJUSTMENT',
        amount: 300,
        reason: 'Damaged packet goodwill discount',
        referenceNumber: 'ADJ-2026-002',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.customer.currentBalance).toBe(900);
    expect(res.body.data.entry.balanceBefore).toBe(1200);
    expect(res.body.data.entry.balanceAfter).toBe(900);
    // When separate notes are omitted, legacy `notes` mirrors `reason`
    expect(res.body.data.entry.notes).toBe('Damaged packet goodwill discount');
  });

  it('3. Supports decimal amounts accurately and rejects >2 decimal places', async () => {
    const badDec = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'DEBIT_ADJUSTMENT',
        amount: 10.123,
        reason: 'Three decimal precision test',
      });
    expect(badDec.status).toBe(400);
    expect(badDec.body.message).toContain('2 decimal places');

    const debitDec = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'DEBIT_ADJUSTMENT',
        amount: 12.75,
        reason: 'Weighing difference decimal charge',
      });
    expect(debitDec.status).toBe(201);
    expect(debitDec.body.data.customer.currentBalance).toBe(912.75);

    const creditDec = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'CREDIT_ADJUSTMENT',
        amount: 12.75,
        reason: 'Decimal round-off waiver',
      });
    expect(creditDec.status).toBe(201);
    expect(creditDec.body.data.customer.currentBalance).toBe(900);
  });

  it('4. Rejects empty, zero, negative amounts, missing reason, invalid type, and future date', async () => {
    const cases = [
      {
        label: 'empty amount',
        body: { type: 'DEBIT_ADJUSTMENT', amount: '', reason: 'Empty amount test' },
      },
      {
        label: 'zero amount',
        body: { type: 'DEBIT_ADJUSTMENT', amount: 0, reason: 'Zero amount test' },
      },
      {
        label: 'negative amount',
        body: { type: 'CREDIT_ADJUSTMENT', amount: -50, reason: 'Negative amount test' },
      },
      {
        label: 'missing reason',
        body: { type: 'DEBIT_ADJUSTMENT', amount: 100 },
      },
      {
        label: 'legacy notes without reason',
        body: { type: 'DEBIT_ADJUSTMENT', amount: 100, notes: 'Only notes provided' },
      },
      {
        label: 'short reason',
        body: { type: 'DEBIT_ADJUSTMENT', amount: 100, reason: 'ab' },
      },
      {
        label: 'invalid type',
        body: { type: 'INVALID_TYPE', amount: 100, reason: 'Invalid type test' },
      },
      {
        label: 'invalid date',
        body: { type: 'DEBIT_ADJUSTMENT', amount: 100, reason: 'Bad date test', adjustmentDate: '2026-02-31' },
      },
      {
        label: 'future date',
        body: { type: 'DEBIT_ADJUSTMENT', amount: 100, reason: 'Future date test', adjustmentDate: '2099-01-01' },
      },
    ];

    const entriesBefore = await CustomerLedgerEntryModel.countDocuments({ shopId: shopAId, customerId: customerAId });

    for (const tc of cases) {
      const res = await request(app)
        .post(`/api/v1/customers/${customerAId}/adjustments`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .send(tc.body);

      expect(res.status, `Expected 400 for ${tc.label}, got ${res.status}: ${JSON.stringify(res.body)}`).toBe(400);
      expect(res.body.success).toBe(false);
    }

    const entriesAfter = await CustomerLedgerEntryModel.countDocuments({ shopId: shopAId, customerId: customerAId });
    expect(entriesAfter).toBe(entriesBefore);
  });

  it('5. Rejects credit adjustment exceeding outstanding balance without creating ledger entry', async () => {
    const entriesBefore = await CustomerLedgerEntryModel.countDocuments({ shopId: shopAId, customerId: customerAId });
    const res = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'CREDIT_ADJUSTMENT',
        amount: 950,
        reason: 'Exceeds balance credit test',
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('cannot exceed');

    const cust = await CustomerModel.findById(customerAId);
    expect(Number(cust?.currentBalance)).toBe(900);
    const entriesAfter = await CustomerLedgerEntryModel.countDocuments({ shopId: shopAId, customerId: customerAId });
    expect(entriesAfter).toBe(entriesBefore);
  });

  it('6. Enforces invalid customer ID (404), cross-tenant isolation (404), and RBAC (403)', async () => {
    const badCust = await request(app)
      .post('/api/v1/customers/00000000-0000-4000-8000-000000000999/adjustments')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({ type: 'DEBIT_ADJUSTMENT', amount: 50, reason: 'Invalid customer test' });
    expect(badCust.status).toBe(404);

    const crossTenant = await request(app)
      .post(`/api/v1/customers/${customerBId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({ type: 'DEBIT_ADJUSTMENT', amount: 50, reason: 'Cross tenant attempt' });
    expect(crossTenant.status).toBe(404);

    const cashierAttempt = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${cashierAToken}`)
      .set('x-shop-id', shopAId)
      .send({ type: 'DEBIT_ADJUSTMENT', amount: 50, reason: 'Cashier unauthorized test' });
    expect(cashierAttempt.status).toBe(403);
  });

  it('7. Enforces idempotency for duplicate/double-click submissions and detects payload conflicts (409)', async () => {
    const key = 'khata-idem-double-click-001';
    const payload = {
      type: 'DEBIT_ADJUSTMENT',
      amount: 100,
      reason: 'Double click test adjustment',
    };

    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/v1/customers/${customerAId}/adjustments`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .set('x-idempotency-key', key)
        .send(payload),
      request(app)
        .post(`/api/v1/customers/${customerAId}/adjustments`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId)
        .set('x-idempotency-key', key)
        .send(payload),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 201]);

    const cust = await CustomerModel.findById(customerAId);
    expect(Number(cust?.currentBalance)).toBe(1000);

    const conflict = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .set('x-idempotency-key', key)
      .send({
        type: 'DEBIT_ADJUSTMENT',
        amount: 250,
        reason: 'Different payload reusing same key',
      });
    expect(conflict.status).toBe(409);
  });

  it('8. Handles concurrent distinct adjustments atomically with zero lost updates', async () => {
    // Starting balance is 1000. Fire 5 simultaneous +50 debit adjustments -> expected final balance = 1250
    const results = await Promise.all(
      [1, 2, 3, 4, 5].map((n) =>
        request(app)
          .post(`/api/v1/customers/${customerAId}/adjustments`)
          .set('Authorization', `Bearer ${ownerAToken}`)
          .set('x-shop-id', shopAId)
          .set('x-idempotency-key', `khata-concurrent-${n}`)
          .send({
            type: 'DEBIT_ADJUSTMENT',
            amount: 50,
            reason: `Concurrent adjustment #${n}`,
          })
      )
    );

    for (const r of results) {
      expect(r.status).toBe(201);
    }

    const cust = await CustomerModel.findById(customerAId);
    expect(Number(cust?.currentBalance)).toBe(1250);

    // Every balanceAfter must be unique across the 5 concurrent adjustments (1050, 1100, 1150, 1200, 1250)
    const afterValues = results.map((r) => r.body.data.entry.balanceAfter).sort((a, b) => a - b);
    expect(afterValues).toEqual([1050, 1100, 1150, 1200, 1250]);
  });

  it('9. Reversal flow rejects mismatched amount, reverses accurately, marks original as reversed, and matches Khata overview', async () => {
    const mismatchRev = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'REVERSAL',
        amount: 150,
        reversalOfEntryId: debitEntryId,
        reason: 'Wrong reversal amount test',
      });
    expect(mismatchRev.status).toBe(400);

    const revRes = await request(app)
      .post(`/api/v1/customers/${customerAId}/adjustments`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        type: 'REVERSAL',
        amount: 200,
        reversalOfEntryId: debitEntryId,
        reason: 'Reversing initial 200 debit adjustment',
      });
    expect(revRes.status).toBe(201);
    expect(revRes.body.data.customer.currentBalance).toBe(1050);

    // Ledger and Khata overview share the exact same balance & author metadata
    const [ledgerRes, khataRes] = await Promise.all([
      request(app)
        .get(`/api/v1/customers/${customerAId}/ledger?limit=50`)
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId),
      request(app)
        .get('/api/v1/khata')
        .set('Authorization', `Bearer ${ownerAToken}`)
        .set('x-shop-id', shopAId),
    ]);

    expect(ledgerRes.status).toBe(200);
    expect(ledgerRes.body.data.customer.currentBalance).toBe(1050);
    const originalInLedger = ledgerRes.body.data.items.find((e: any) => e.id === debitEntryId);
    expect(originalInLedger?.isReversed).toBe(true);
    expect(originalInLedger?.createdByUser?.name).toBe('Sharma Ji Owner');
    expect(originalInLedger?.referenceNumber).toBe('ADJ-2026-001');

    expect(khataRes.status).toBe(200);
    expect(khataRes.body.data.totalUdhaar).toBe(1050);
    expect(khataRes.body.data.recentEntries[0].createdByUser?.name).toBe('Sharma Ji Owner');
  });
});
