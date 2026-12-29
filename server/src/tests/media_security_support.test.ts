import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import {
  uploadShopMedia,
  uploadSupportAttachment,
  MediaStorageUnavailableError,
} from '../modules/media/media.service.js';
import { MediaAssetModel } from '../models/index.js';

const VALID_PNG_BASE64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]).toString('base64');

describe('Media Security & Support Attachment Uploads', () => {
  let customerAToken = '';
  let customerBToken = '';
  let shopAToken = '';
  let shopAId = '';
  let createdAttachmentId = '';
  const origEnv = { ...process.env };

  beforeAll(async () => {
    await setupTestDB();

    const custA = await request(app).post('/api/v1/auth/register').send({
      name: 'Support Customer A',
      phone: '9876500111',
      email: 'cust.a.media@test.local',
      password: 'Password@123',
      accountType: 'CUSTOMER',
    });
    customerAToken = custA.body.data.token;

    const custB = await request(app).post('/api/v1/auth/register').send({
      name: 'Support Customer B',
      phone: '9876500112',
      email: 'cust.b.media@test.local',
      password: 'Password@123',
      accountType: 'CUSTOMER',
    });
    customerBToken = custB.body.data.token;

    const shopA = await request(app).post('/api/v1/auth/register').send({
      name: 'Support Merchant A',
      phone: '9876500113',
      email: 'shop.a.media@test.local',
      password: 'Password@123',
      accountType: 'MERCHANT',
      shopName: 'Media Security Store',
      shopCategory: 'Kirana & Grocery',
    });
    shopAToken = shopA.body.data.token;
    shopAId = shopA.body.data.shop.id;
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  afterAll(async () => {
    await MediaAssetModel.deleteMany({ folder: 'support-attachments' });
    await teardownTestDB();
  });

  it('rejects unauthenticated guest uploads with 401', async () => {
    const res = await request(app).post('/api/v1/media/support-upload').send({
      mimeType: 'image/png',
      dataBase64: VALID_PNG_BASE64,
      filename: 'guest.png',
    });
    expect(res.status).toBe(401);
  });

  it('allows authenticated customer to upload support attachment without products:write', async () => {
    const res = await request(app)
      .post('/api/v1/media/support-upload')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        mimeType: 'image/png',
        dataBase64: VALID_PNG_BASE64,
        filename: 'issue.png',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.folder).toBe('support-attachments');
    createdAttachmentId = res.body.data.id;
  });

  it('allows authenticated shopkeeper to upload support attachment', async () => {
    const res = await request(app)
      .post('/api/v1/media/support-upload')
      .set('Authorization', `Bearer ${shopAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        mimeType: 'image/png',
        dataBase64: VALID_PNG_BASE64,
        filename: 'merchant-issue.png',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.folder).toBe('support-attachments');
  });

  it('blocks another customer and unauthenticated user from reading attachment', async () => {
    const guestRes = await request(app).get(`/api/v1/media/support-attachments/${createdAttachmentId}`);
    expect(guestRes.status).toBe(401);

    const otherCustRes = await request(app)
      .get(`/api/v1/media/support-attachments/${createdAttachmentId}`)
      .set('Authorization', `Bearer ${customerBToken}`);
    expect(otherCustRes.status).toBe(403);

    const ownerRes = await request(app)
      .get(`/api/v1/media/support-attachments/${createdAttachmentId}`)
      .set('Authorization', `Bearer ${customerAToken}`);
    expect(ownerRes.status).toBe(200);
  });

  it('rejects unsupported MIME types and spoofed magic bytes', async () => {
    const badMime = await request(app)
      .post('/api/v1/media/support-upload')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        mimeType: 'image/svg+xml',
        dataBase64: Buffer.from('<svg></svg>').toString('base64'),
        filename: 'xss.svg',
      });
    expect(badMime.status).toBe(400);

    const badMagic = await request(app)
      .post('/api/v1/media/support-upload')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        mimeType: 'image/png',
        dataBase64: Buffer.from('NOT_A_REAL_PNG_FILE_CONTENT').toString('base64'),
        filename: 'fake.png',
      });
    expect(badMagic.status).toBe(400);
  });

  it('rejects oversized support attachment (> 5 MB)', async () => {
    const oversizedBuf = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(5 * 1024 * 1024 + 128),
    ]);
    await expect(
      uploadSupportAttachment('user-oversize', {
        mimeType: 'image/png',
        dataBase64: oversizedBuf.toString('base64'),
        filename: 'huge.png',
      })
    ).rejects.toThrow(/5 MB/i);
  });

  it('blocks silent ephemeral local disk fallback in production when Cloudinary is unconfigured', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;

    await expect(
      uploadShopMedia('shop-prod-check', 'user-prod-check', {
        folder: 'products',
        mimeType: 'image/png',
        dataBase64: VALID_PNG_BASE64,
        filename: 'prod.png',
      })
    ).rejects.toThrow(MediaStorageUnavailableError);

    await expect(
      uploadSupportAttachment('user-prod-check', {
        mimeType: 'image/png',
        dataBase64: VALID_PNG_BASE64,
        filename: 'prod-support.png',
      })
    ).rejects.toThrow(MediaStorageUnavailableError);
  });
});
