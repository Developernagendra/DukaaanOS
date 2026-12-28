import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { app } from '../app.js';
import { setupTestDB, teardownTestDB } from './testHelper.js';
import { UserModel } from '../models/index.js';
import { uuidv4 } from '../config/database.js';
import { getUploadsRootDir } from '../modules/media/media.service.js';

// Valid 1x1 transparent PNG bytes in base64
const SAMPLE_PNG_BASE64 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

// Minimal valid JPEG SOI + APP0 header bytes
const SAMPLE_JPEG_BASE64 = `data:image/jpeg;base64,${Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
  0xff, 0xd9,
]).toString('base64')}`;

describe('Marketplace Photography, Shop Logo/Cover, Product Multi-Image & Media Security Suite', () => {
  const suffix = Date.now().toString().slice(-6);
  const ownerAPhone = `91${suffix.padStart(8, '1')}`.slice(0, 10);
  const ownerBPhone = `92${suffix.padStart(8, '2')}`.slice(0, 10);
  const adminPhone = `93${suffix.padStart(8, '3')}`.slice(0, 10);
  const adminEmail = `media-admin-${suffix}@dukaanos.test`;

  let ownerAToken = '';
  let shopAId = '';
  let ownerBToken = '';
  let shopBId = '';
  let adminToken = '';

  let uploadedLogoUrl = '';
  let uploadedCoverUrl = '';
  let productImg1Url = '';
  let productImg2Url = '';
  let createdProductId = '';
  let catalogImageId = '';

  beforeAll(async () => {
    await setupTestDB();

    const regA = await request(app).post('/api/v1/auth/register').send({
      name: 'Media Shop Owner A',
      phone: ownerAPhone,
      password: 'Password@123',
      shopName: 'Kaveri Fresh Mart',
      shopCategory: 'Kirana & Grocery',
      language: 'en',
    });
    expect(regA.status).toBe(201);
    ownerAToken = regA.body.data.token;
    shopAId = regA.body.data.shop.id;

    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Media Shop Owner B',
      phone: ownerBPhone,
      password: 'Password@123',
      shopName: 'Ganga Superstore',
      shopCategory: 'General Store',
      language: 'en',
    });
    expect(regB.status).toBe(201);
    ownerBToken = regB.body.data.token;
    shopBId = regB.body.data.shop.id;

    const passwordHash = await bcrypt.hash('AdminPass@123', 10);
    await UserModel.create({
      _id: uuidv4(),
      name: 'Catalog Curator Admin',
      phone: adminPhone,
      email: adminEmail,
      passwordHash,
      isSuperAdmin: true,
      accountType: 'ADMIN',
    });

    const adminLogin = await request(app).post('/api/v1/founder/auth/login').send({
      identifier: adminEmail,
      password: 'AdminPass@123',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.token;
  });

  afterAll(async () => {
    // Clean up local test upload artifacts for the two test shops
    const uploadsRoot = getUploadsRootDir();
    for (const id of [shopAId, shopBId].filter(Boolean)) {
      const shopUploadDir = path.join(uploadsRoot, 'shops', id);
      await fs.promises.rm(shopUploadDir, { recursive: true, force: true }).catch(() => {});
    }
    await teardownTestDB();
  });

  it('1. Reports media storage status cleanly without exposing secrets', async () => {
    const res = await request(app)
      .get('/api/v1/media/status')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(res.status).toBe(200);
    expect(['local', 'cloudinary']).toContain(res.body.data.provider);
    expect(res.body.data.allowedMimeTypes).toContain('image/webp');
  });

  it('2. Shop owner can upload shop logo & cover photo, save to Shop profile, and fetch via Marketplace API', async () => {
    const logoRes = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        folder: 'shop-logos',
        mimeType: 'image/png',
        dataBase64: SAMPLE_PNG_BASE64,
        filename: 'kaveri-logo.png',
      });

    expect(logoRes.status).toBe(201);
    uploadedLogoUrl = logoRes.body.data.url;
    expect(uploadedLogoUrl).toContain(`/api/v1/media/files/${shopAId}/shop-logos/`);

    const coverRes = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        folder: 'shop-covers',
        mimeType: 'image/jpeg',
        dataBase64: SAMPLE_JPEG_BASE64,
        filename: 'kaveri-cover.jpg',
      });

    expect(coverRes.status).toBe(201);
    uploadedCoverUrl = coverRes.body.data.url;
    expect(uploadedCoverUrl).toContain(`/api/v1/media/files/${shopAId}/shop-covers/`);

    // Persist logo & cover to Shop profile
    const patchRes = await request(app)
      .patch(`/api/v1/shops/${shopAId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        logoUrl: uploadedLogoUrl,
        bannerUrl: uploadedCoverUrl,
        city: 'Pune',
        pincode: '411001',
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.logoUrl).toBe(uploadedLogoUrl);
    expect(patchRes.body.data.bannerUrl).toBe(uploadedCoverUrl);

    // Public Marketplace shop detail reflects real persisted images
    const marketShopRes = await request(app).get(`/api/v1/marketplace/shops/${shopAId}`);
    expect(marketShopRes.status).toBe(200);
    expect(marketShopRes.body.data.shop.logoUrl).toBe(uploadedLogoUrl);
    expect(marketShopRes.body.data.shop.bannerUrl).toBe(uploadedCoverUrl);

    // Uploaded binary is publicly servable with safe image headers
    const fileRes = await request(app).get(uploadedLogoUrl);
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers['content-type']).toContain('image/png');
    expect(fileRes.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  it('3. Product supports multiple image uploads, replacement, persistence, and Marketplace gallery display', async () => {
    const up1 = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        folder: 'products',
        mimeType: 'image/png',
        dataBase64: SAMPLE_PNG_BASE64,
        filename: 'dal-front.png',
      });
    expect(up1.status).toBe(201);
    productImg1Url = up1.body.data.url;

    const up2 = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        folder: 'products',
        mimeType: 'image/jpeg',
        dataBase64: SAMPLE_JPEG_BASE64,
        filename: 'dal-back.jpg',
      });
    expect(up2.status).toBe(201);
    productImg2Url = up2.body.data.url;

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        name: 'Organic Toor Dal 1kg',
        unit: 'PACK',
        purchaseCost: 130,
        sellingPrice: 155,
        mrp: 175,
        openingStock: 25,
        imageUrl: productImg1Url,
        images: [productImg1Url, productImg2Url],
        isMarketplaceListed: true,
      });

    expect(prodRes.status).toBe(201);
    createdProductId = prodRes.body.data.id;
    expect(prodRes.body.data.imageUrl).toBe(productImg1Url);
    expect(prodRes.body.data.images).toEqual([productImg1Url, productImg2Url]);

    // Marketplace product detail serves both primary & multi-image gallery
    const marketProdRes = await request(app).get(`/api/v1/marketplace/products/${createdProductId}`);
    expect(marketProdRes.status).toBe(200);
    expect(marketProdRes.body.data.product.imageUrl).toBe(productImg1Url);
    expect(marketProdRes.body.data.product.images).toEqual([productImg1Url, productImg2Url]);

    // Replace primary cover with image 2 and delete old image 1
    const updateProd = await request(app)
      .patch(`/api/v1/products/${createdProductId}`)
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        imageUrl: productImg2Url,
        images: [productImg2Url],
      });
    expect(updateProd.status).toBe(200);
    expect(updateProd.body.data.imageUrl).toBe(productImg2Url);
    expect(updateProd.body.data.images).toEqual([productImg2Url]);

    const delRes = await request(app)
      .delete('/api/v1/media')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({ url: productImg1Url });
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);

    const deletedFetch = await request(app).get(productImg1Url);
    expect(deletedFetch.status).toBe(404);
  });

  it('4. Rejects invalid magic bytes, path traversal, and blocks cross-tenant media deletion', async () => {
    // Spoofed PNG payload (plain text disguised as image/png)
    const spoofed = await request(app)
      .post('/api/v1/media/upload')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .set('x-shop-id', shopAId)
      .send({
        folder: 'products',
        mimeType: 'image/png',
        dataBase64: Buffer.from('<script>alert(1)</script>').toString('base64'),
      });
    expect(spoofed.status).toBe(400);

    // Path traversal probe
    const traversal = await request(app).get('/api/v1/media/files/..%2F..%2Fpackage.json/products/evil.png');
    expect(traversal.status).toBe(404);

    // Owner B cannot delete Owner A's uploaded asset
    const crossTenantDel = await request(app)
      .delete('/api/v1/media')
      .set('Authorization', `Bearer ${ownerBToken}`)
      .set('x-shop-id', shopBId)
      .send({ url: productImg2Url });
    expect(crossTenantDel.status).toBe(200);
    expect(crossTenantDel.body.data.deleted).toBe(false);

    // Shop A's image must still exist
    const stillExists = await request(app).get(productImg2Url);
    expect(stillExists.status).toBe(200);
  });

  it('5. Supports admin-approved catalogue image library creation, merchant search, and deletion', async () => {
    const createCatImg = await request(app)
      .post('/api/v1/founder/catalog-images')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Aashirvaad Select Sharbati Atta 5kg',
        category: 'Kirana & Grocery',
        imageUrl: 'https://cdn.example.com/catalog/atta-5kg.webp',
        licenseSource: 'ITC Official Catalog',
        tags: ['atta', 'flour'],
      });
    expect(createCatImg.status).toBe(201);
    catalogImageId = createCatImg.body.data.id;

    // Merchant searches approved library
    const listRes = await request(app)
      .get('/api/v1/media/catalog-library?q=sharbati')
      .set('Authorization', `Bearer ${ownerAToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items.some((i: any) => i.id === catalogImageId)).toBe(true);

    // Admin removes entry
    const delCat = await request(app)
      .delete(`/api/v1/founder/catalog-images/${catalogImageId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCat.status).toBe(200);
  });
});
