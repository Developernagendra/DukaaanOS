import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { MediaAssetModel, ProductModel, ShopModel } from '../src/models/index.js';
import { connectDB, disconnectDB } from '../src/config/database.js';

const APPLY_MODE = process.argv.includes('--apply');

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

interface LocalMediaFile {
  fullPath: string;
  shopId: string;
  folder: string;
  filename: string;
  assetId: string;
  mimeType: string;
  bytes: number;
  localUrl: string;
}

function collectLocalFiles(uploadsRoot: string): LocalMediaFile[] {
  const results: LocalMediaFile[] = [];
  const shopsDir = path.join(uploadsRoot, 'shops');
  if (!fs.existsSync(shopsDir)) return results;

  for (const shopId of fs.readdirSync(shopsDir)) {
    const shopPath = path.join(shopsDir, shopId);
    if (!fs.statSync(shopPath).isDirectory()) continue;

    for (const folder of fs.readdirSync(shopPath)) {
      const folderPath = path.join(shopPath, folder);
      if (!fs.statSync(folderPath).isDirectory()) continue;

      for (const filename of fs.readdirSync(folderPath)) {
        const fullPath = path.join(folderPath, filename);
        const stat = fs.statSync(fullPath);
        if (!stat.isFile()) continue;

        const ext = path.extname(filename).toLowerCase();
        const mimeType = EXT_TO_MIME[ext];
        if (!mimeType) continue;

        const assetId = path.basename(filename, ext);
        results.push({
          fullPath,
          shopId,
          folder,
          filename,
          assetId,
          mimeType,
          bytes: stat.size,
          localUrl: `/api/v1/media/files/${shopId}/${folder}/${filename}`,
        });
      }
    }
  }
  return results;
}

async function uploadToCloudinary(file: LocalMediaFile): Promise<{ url: string; publicId: string; bytes: number }> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const rootFolder = (process.env.CLOUDINARY_FOLDER || 'dukaanos').trim().replace(/^\/+|\/+$/g, '');

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Missing Cloudinary credentials in environment.');
  }

  const buffer = await fs.promises.readFile(file.fullPath);
  const cloudFolder = `${rootFolder}/shops/${file.shopId}/${file.folder}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = `folder=${cloudFolder}&public_id=${file.assetId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)], { type: file.mimeType }), file.filename);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', cloudFolder);
  form.append('public_id', file.assetId);
  form.append('signature', signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    body: form,
  });

  const payload = (await response.json().catch(() => ({}))) as any;
  if (!response.ok || !payload?.secure_url) {
    throw new Error(payload?.error?.message || `Cloudinary upload failed (${response.status})`);
  }

  return {
    url: payload.secure_url,
    publicId: payload.public_id || `${cloudFolder}/${file.assetId}`,
    bytes: Number(payload.bytes || buffer.length),
  };
}

async function main() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) throw new Error('MONGODB_URI is not set.');

  const uploadsRoot = path.resolve(process.cwd(), 'uploads');
  const files = collectLocalFiles(uploadsRoot);

  console.log(`Mode: ${APPLY_MODE ? 'APPLY (UPLOAD + UPDATE DB)' : 'DRY-RUN (READ-ONLY)'}`);
  console.log(`Local image files found: ${files.length}`);

  await connectDB(mongoUri);
  console.log('MongoDB connected.');

  try {
    const manifest: Array<{
      localUrl: string;
      assetId: string;
      shopId: string;
      folder: string;
      bytes: number;
      mediaAssetCount: number;
      productRefs: number;
      shopRefs: number;
      newUrl?: string;
      newPublicId?: string;
    }> = [];

    for (const file of files) {
      const [mediaAssetCount, productRefs, shopRefs] = await Promise.all([
        MediaAssetModel.countDocuments({ url: file.localUrl }),
        ProductModel.countDocuments({ $or: [{ imageUrl: file.localUrl }, { images: file.localUrl }] }),
        ShopModel.countDocuments({ $or: [{ logoUrl: file.localUrl }, { bannerUrl: file.localUrl }] }),
      ]);

      const entry: (typeof manifest)[number] = {
        localUrl: file.localUrl,
        assetId: file.assetId,
        shopId: file.shopId,
        folder: file.folder,
        bytes: file.bytes,
        mediaAssetCount,
        productRefs,
        shopRefs,
      };

      if (APPLY_MODE) {
        const uploaded = await uploadToCloudinary(file);
        entry.newUrl = uploaded.url;
        entry.newPublicId = uploaded.publicId;

        await MediaAssetModel.updateMany(
          { url: file.localUrl },
          {
            $set: {
              url: uploaded.url,
              publicId: uploaded.publicId,
              storageProvider: 'cloudinary',
              bytes: uploaded.bytes,
            },
          }
        );

        await ProductModel.updateMany(
          { imageUrl: file.localUrl },
          { $set: { imageUrl: uploaded.url } }
        );
        await ProductModel.updateMany(
          { images: file.localUrl },
          { $set: { 'images.$[elem]': uploaded.url } },
          { arrayFilters: [{ elem: file.localUrl }] }
        );

        await ShopModel.updateMany({ logoUrl: file.localUrl }, { $set: { logoUrl: uploaded.url } });
        await ShopModel.updateMany({ bannerUrl: file.localUrl }, { $set: { bannerUrl: uploaded.url } });

        console.log(`MIGRATED: ${file.localUrl} -> ${uploaded.url}`);
      } else {
        console.log(
          `[DRY-RUN] ${file.folder}/${file.filename} (${Math.round(file.bytes / 1024)} KB) | MediaAsset:${mediaAssetCount} Product:${productRefs} Shop:${shopRefs}`
        );
      }

      manifest.push(entry);
    }

    const totalMediaAssets = manifest.reduce((s, e) => s + e.mediaAssetCount, 0);
    const totalProductRefs = manifest.reduce((s, e) => s + e.productRefs, 0);
    const totalShopRefs = manifest.reduce((s, e) => s + e.shopRefs, 0);
    console.log('--- SUMMARY ---');
    console.log(`Files: ${manifest.length} | MediaAsset refs: ${totalMediaAssets} | Product refs: ${totalProductRefs} | Shop refs: ${totalShopRefs}`);

    if (APPLY_MODE) {
      const backupsDir = path.resolve(process.cwd(), 'backups');
      await fs.promises.mkdir(backupsDir, { recursive: true });
      const manifestPath = path.join(backupsDir, `media-migration-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
      await fs.promises.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
      console.log(`Rollback manifest saved to: ${manifestPath}`);
    }
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error('Migration error:', err.message);
  process.exit(1);
});
