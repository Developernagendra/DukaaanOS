import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { dispatchNotification } from '../modules/notifications/notifications.service.js';
import { NotificationModel, UserModel } from '../models/index.js';

describe('Real-Time Notifications System & Tenant Isolation Tests', () => {
  let ownerAToken = '';
  let ownerAId = '';
  let shopAId = '';
  let ownerBToken = '';
  let ownerBId = '';
  let shopBId = '';
  let adminToken = '';
  let adminId = '';
  let notifAId = '';

  beforeAll(async () => {
    await setupTestDB();

    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner A',
      phone: '9111100001',
      password: 'Password123!',
      shopName: 'Shop A Mart',
      shopCategory: 'Kirana & Grocery',
    });
    ownerAToken = regA.body.data.token;
    ownerAId = regA.body.data.user.id;
    shopAId = regA.body.data.shop.id;

    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner B',
      phone: '9111100002',
      password: 'Password123!',
      shopName: 'Shop B Fashion',
      shopCategory: 'Clothing & Apparel',
    });
    ownerBToken = regB.body.data.token;
    ownerBId = regB.body.data.user.id;
    shopBId = regB.body.data.shop.id;

    const adminSetup = await request(app).post('/api/v1/auth/register').send({
      name: 'Platform Admin',
      phone: '9111100009',
      email: 'rt-admin@dukaanos.in',
      password: 'AdminPassword123!',
      shopName: 'Admin HQ',
      shopCategory: 'General Store',
    });
    adminId = adminSetup.body.data.user.id;
    await UserModel.updateOne({ _id: adminId }, { $set: { isSuperAdmin: true } });
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: '9111100009',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.data.token;
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('prevents duplicate notifications when the same eventKey is dispatched twice', async () => {
    const first = await dispatchNotification({
      userId: ownerAId,
      shopId: shopAId,
      recipientRole: 'SHOPKEEPER',
      title: 'New Order #ORD-DUP-1',
      message: 'Test idempotent order notification',
      type: 'ORDER',
      eventKey: 'test:dup:order:1',
    });
    const second = await dispatchNotification({
      userId: ownerAId,
      shopId: shopAId,
      recipientRole: 'SHOPKEEPER',
      title: 'New Order #ORD-DUP-1',
      message: 'Test idempotent order notification',
      type: 'ORDER',
      eventKey: 'test:dup:order:1',
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.notification.id).toBe(first.notification.id);
    notifAId = first.notification.id;

    const count = await NotificationModel.countDocuments({ eventKey: 'test:dup:order:1' });
    expect(count).toBe(1);
  });

  it('allows Owner A to read their own notification and prevents Owner B from accessing it', async () => {
    const resA = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(resA.status).toBe(200);
    expect(resA.body.data.items.some((n: any) => n.id === notifAId)).toBe(true);
    expect(resA.body.data.unreadCount).toBeGreaterThanOrEqual(1);

    const resB = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(resB.status).toBe(200);
    expect(resB.body.data.items.some((n: any) => n.id === notifAId)).toBe(false);

    // Cross-tenant mark-read MUST fail with 404
    const crossRead = await request(app)
      .patch(`/api/v1/notifications/${notifAId}/read`)
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(crossRead.status).toBe(404);

    // Cross-tenant delete MUST fail with 404
    const crossDelete = await request(app)
      .delete(`/api/v1/notifications/${notifAId}`)
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(crossDelete.status).toBe(404);
  });

  it('supports mark read, mark unread, mark all read, and delete', async () => {
    const markRead = await request(app)
      .patch(`/api/v1/notifications/${notifAId}/read`)
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(markRead.status).toBe(200);
    expect(markRead.body.data.isRead).toBe(true);

    const markUnread = await request(app)
      .patch(`/api/v1/notifications/${notifAId}/unread`)
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(markUnread.status).toBe(200);
    expect(markUnread.body.data.isRead).toBe(false);

    const markAll = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(markAll.status).toBe(200);

    const delRes = await request(app)
      .delete(`/api/v1/notifications/${notifAId}`)
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(delRes.status).toBe(200);
  });

  it('delivers ADMIN support ticket notifications only to superadmins', async () => {
    const ticketRes = await request(app).post('/api/v1/marketplace/support').send({
      contactName: 'Customer Test',
      contactPhone: '9123456789',
      contactEmail: 'cust@example.com',
      category: 'BILLING',
      priority: 'HIGH',
      subject: 'Invoice mismatch test',
      message: 'My invoice total looks incorrect, please check.',
    });
    expect(ticketRes.status).toBe(201);
    const ticketNumber = ticketRes.body.data.ticketNumber;

    const adminNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminNotifs.status).toBe(200);
    expect(
      adminNotifs.body.data.items.some((n: any) => n.title.includes(ticketNumber) && n.type === 'SUPPORT')
    ).toBe(true);

    const shopNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${ownerBToken}`);
    expect(shopNotifs.status).toBe(200);
    expect(
      shopNotifs.body.data.items.some((n: any) => n.title.includes(ticketNumber))
    ).toBe(false);
  });

  it('notifies admin when a shopkeeper adds a new product', async () => {
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Realtime Test Rice 5kg',
        unit: 'KG',
        purchaseCost: 250,
        sellingPrice: 320,
        openingStock: 10,
      });
    expect(prodRes.status).toBe(201);

    const adminNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminNotifs.status).toBe(200);
    expect(
      adminNotifs.body.data.items.some(
        (n: any) => n.type === 'PRODUCT' && n.title.includes('Realtime Test Rice 5kg')
      )
    ).toBe(true);
  });

  it('blocks unauthenticated access to /api/v1/notifications', async () => {
    const res = await request(app).get('/api/v1/notifications');
    expect(res.status).toBe(401);
  });
});
