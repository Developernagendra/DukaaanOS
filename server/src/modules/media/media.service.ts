import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  AuditLogModel,
  CatalogImageModel,
  MediaAssetModel,
  MediaFolder,
} from '../../models/index.js';
import { uuidv4 } from '../../config/database.js';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB binary cap after client compression

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};

export function getUploadsRootDir(): string {
  return path.resolve(process.cwd(), 'uploads');
}

export class MediaStorageUnavailableError extends Error {
  statusCode = 503;
  constructor(message = 'Cloud image storage is currently unavailable. Please try again later.') {
    super(message);
    this.name = 'MediaStorageUnavailableError';
  }
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

export function getMediaStorageStatus() {
  const configured = isCloudinaryConfigured();
  return {
    provider: configured ? 'cloudinary' : 'local',
    cloudinaryConfigured: configured,
    maxFileSizeBytes: MAX_UPLOAD_BYTES,
    allowedMimeTypes: Object.keys(MIME_TO_EXT),
  };
}

function stripDataUrlPrefix(input: string): string {
  const match = input.match(/^data:[^;]+;base64,(.+)$/s);
  return (match ? match[1] : input).replace(/\s+/g, '');
}

function hasValidImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (mimeType === 'image/avif') {
    return buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  return false;
}

async function uploadToCloudinary(
  buffer: Buffer,
  mimeType: string,
  shopId: string,
  folder: MediaFolder,
  assetId: string
): Promise<{ url: string; publicId: string; bytes: number }> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();
  const rootFolder = (process.env.CLOUDINARY_FOLDER || 'dukaanos').trim().replace(/^\/+|\/+$/g, '');

  const cloudFolder = `${rootFolder}/shops/${shopId}/${folder}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = assetId;

  const paramsToSign = `folder=${cloudFolder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  const form = new FormData();
  const ext = MIME_TO_EXT[mimeType] || 'webp';
  form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), `${assetId}.${ext}`);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', cloudFolder);
  form.append('public_id', publicId);
  form.append('signature', signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    body: form,
  });

  const payload = (await response.json().catch(() => ({}))) as any;
  if (!response.ok || !payload?.secure_url) {
    throw new Error(payload?.error?.message || 'Cloudinary image upload failed.');
  }

  return {
    url: payload.secure_url,
    publicId: payload.public_id || `${cloudFolder}/${publicId}`,
    bytes: Number(payload.bytes || buffer.length),
  };
}

async function deleteFromCloudinary(publicId: string): Promise<void> {
  if (!isCloudinaryConfigured()) return;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();
  const timestamp = Math.floor(Date.now() / 1000);

  const paramsToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  const form = new FormData();
  form.append('public_id', publicId);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);

  await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, {
    method: 'POST',
    body: form,
  }).catch(() => {});
}

export async function uploadShopMedia(
  shopId: string,
  userId: string,
  input: {
    folder: 'shop-logos' | 'shop-covers' | 'products';
    mimeType: string;
    dataBase64: string;
    filename?: string;
  }
) {
  const ext = MIME_TO_EXT[input.mimeType];
  if (!ext) {
    throw new Error('Unsupported image format. Please upload JPEG, PNG, WebP, or AVIF images.');
  }

  const rawBase64 = stripDataUrlPrefix(input.dataBase64);
  if (!rawBase64 || !/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
    throw new Error('Invalid base64 image payload.');
  }

  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length === 0) {
    throw new Error('Uploaded image file is empty.');
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image exceeds the 5 MB upload limit after compression. Please choose a smaller image.');
  }
  if (!hasValidImageMagicBytes(buffer, input.mimeType)) {
    throw new Error('Uploaded file content does not match a valid image header.');
  }

  const assetId = uuidv4();
  let url: string;
  let publicId: string;
  let bytes = buffer.length;
  let storageProvider: 'cloudinary' | 'local' = 'local';

  if (isCloudinaryConfigured()) {
    const cloudRes = await uploadToCloudinary(buffer, input.mimeType, shopId, input.folder, assetId);
    url = cloudRes.url;
    publicId = cloudRes.publicId;
    bytes = cloudRes.bytes;
    storageProvider = 'cloudinary';
  } else if (process.env.NODE_ENV === 'production') {
    throw new MediaStorageUnavailableError();
  } else {
    const safeShopId = shopId.replace(/[^a-zA-Z0-9_-]/g, '');
    const relativeDir = path.join('shops', safeShopId, input.folder);
    const fullDir = path.join(getUploadsRootDir(), relativeDir);
    await fs.promises.mkdir(fullDir, { recursive: true });

    const storedFilename = `${assetId}.${ext}`;
    const fullPath = path.join(fullDir, storedFilename);
    await fs.promises.writeFile(fullPath, buffer);

    publicId = `${relativeDir}/${storedFilename}`;
    url = `/api/v1/media/files/${safeShopId}/${input.folder}/${storedFilename}`;
    storageProvider = 'local';
  }

  const asset = await MediaAssetModel.create({
    _id: assetId,
    shopId,
    uploadedByUserId: userId,
    folder: input.folder,
    storageProvider,
    publicId,
    url,
    mimeType: input.mimeType,
    bytes,
    originalFilename: input.filename ? input.filename.slice(0, 160) : null,
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId,
    action: 'MEDIA_UPLOADED',
    entity: 'MediaAsset',
    entityId: asset.id,
    details: { folder: input.folder, storageProvider, bytes },
  });

  return {
    id: asset.id,
    url: asset.url,
    folder: asset.folder,
    storageProvider: asset.storageProvider,
    mimeType: asset.mimeType,
    bytes: asset.bytes,
  };
}

async function uploadSupportToCloudinary(
  buffer: Buffer,
  mimeType: string,
  userId: string,
  assetId: string
): Promise<{ url: string; publicId: string; bytes: number }> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();
  const rootFolder = (process.env.CLOUDINARY_FOLDER || 'dukaanos').trim().replace(/^\/+|\/+$/g, '');

  const cloudFolder = `${rootFolder}/support-attachments/${userId}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = assetId;

  const paramsToSign = `folder=${cloudFolder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  const form = new FormData();
  const ext = MIME_TO_EXT[mimeType] || 'webp';
  form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), `${assetId}.${ext}`);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', cloudFolder);
  form.append('public_id', publicId);
  form.append('signature', signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
    method: 'POST',
    body: form,
  });

  const payload = (await response.json().catch(() => ({}))) as any;
  if (!response.ok || !payload?.secure_url) {
    throw new Error('Cloud support attachment upload failed.');
  }

  return {
    url: payload.secure_url,
    publicId: payload.public_id || `${cloudFolder}/${publicId}`,
    bytes: Number(payload.bytes || buffer.length),
  };
}

export async function uploadSupportAttachment(
  userId: string,
  input: {
    mimeType: string;
    dataBase64: string;
    filename?: string;
  },
  shopId?: string | null
) {
  const ext = MIME_TO_EXT[input.mimeType];
  if (!ext) {
    throw new Error('Unsupported image format. Please upload JPEG, PNG, WebP, or AVIF images.');
  }

  const rawBase64 = stripDataUrlPrefix(input.dataBase64);
  if (!rawBase64 || !/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
    throw new Error('Invalid base64 image payload.');
  }

  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length === 0) {
    throw new Error('Uploaded image file is empty.');
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image exceeds the 5 MB upload limit after compression. Please choose a smaller image.');
  }
  if (!hasValidImageMagicBytes(buffer, input.mimeType)) {
    throw new Error('Uploaded file content does not match a valid image header.');
  }

  const assetId = uuidv4();
  let url: string;
  let publicId: string;
  let bytes = buffer.length;
  let storageProvider: 'cloudinary' | 'local' = 'local';

  if (isCloudinaryConfigured()) {
    const cloudRes = await uploadSupportToCloudinary(buffer, input.mimeType, userId, assetId);
    url = cloudRes.url;
    publicId = cloudRes.publicId;
    bytes = cloudRes.bytes;
    storageProvider = 'cloudinary';
  } else if (process.env.NODE_ENV === 'production') {
    throw new MediaStorageUnavailableError();
  } else {
    const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
    const relativeDir = path.join('support-attachments', safeUserId);
    const fullDir = path.join(getUploadsRootDir(), relativeDir);
    await fs.promises.mkdir(fullDir, { recursive: true });

    const storedFilename = `${assetId}.${ext}`;
    const fullPath = path.join(fullDir, storedFilename);
    await fs.promises.writeFile(fullPath, buffer);

    publicId = `${relativeDir}/${storedFilename}`;
    url = `/api/v1/media/support-attachments/${assetId}`;
    storageProvider = 'local';
  }

  const asset = await MediaAssetModel.create({
    _id: assetId,
    shopId: shopId || null,
    uploadedByUserId: userId,
    folder: 'support-attachments',
    storageProvider,
    publicId,
    url,
    mimeType: input.mimeType,
    bytes,
    originalFilename: input.filename ? input.filename.slice(0, 160) : null,
  });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId: shopId || null,
    userId,
    action: 'SUPPORT_ATTACHMENT_UPLOADED',
    entity: 'MediaAsset',
    entityId: asset.id,
    details: { folder: 'support-attachments', storageProvider, bytes },
  });

  return {
    id: asset.id,
    url: asset.url,
    folder: asset.folder,
    storageProvider: asset.storageProvider,
    mimeType: asset.mimeType,
    bytes: asset.bytes,
  };
}

export async function getAuthorizedSupportAttachment(
  assetId: string,
  requester: { id: string; isSuperAdmin?: boolean }
) {
  const asset = await MediaAssetModel.findOne({
    _id: assetId,
    folder: 'support-attachments',
  }).lean();

  if (!asset) {
    return { status: 404 as const, error: 'Support attachment not found' };
  }

  if (!requester.isSuperAdmin && asset.uploadedByUserId !== requester.id) {
    return { status: 403 as const, error: 'Access denied to this support attachment' };
  }

  if (asset.storageProvider === 'local') {
    const uploadsRoot = getUploadsRootDir();
    const targetPath = path.resolve(uploadsRoot, asset.publicId);
    if (!targetPath.startsWith(uploadsRoot + path.sep)) {
      return { status: 404 as const, error: 'Support attachment file not found' };
    }
    return { status: 200 as const, asset, filePath: targetPath };
  }

  return { status: 200 as const, asset, filePath: null };
}

export async function deleteShopMedia(shopId: string, userId: string, url: string) {
  const asset = await MediaAssetModel.findOne({ shopId, url: url.trim() });
  if (!asset) {
    return { deleted: false, message: 'No tracked upload asset found for this shop URL.' };
  }

  if (asset.storageProvider === 'cloudinary') {
    await deleteFromCloudinary(asset.publicId);
  } else {
    const uploadsRoot = getUploadsRootDir();
    const targetPath = path.resolve(uploadsRoot, asset.publicId);
    if (targetPath.startsWith(uploadsRoot + path.sep)) {
      await fs.promises.unlink(targetPath).catch(() => {});
    }
  }

  await MediaAssetModel.deleteOne({ _id: asset._id, shopId });

  await AuditLogModel.create({
    _id: uuidv4(),
    shopId,
    userId,
    action: 'MEDIA_DELETED',
    entity: 'MediaAsset',
    entityId: asset.id,
    details: { url: asset.url },
  });

  return { deleted: true, message: 'Image deleted successfully.' };
}

export async function resolveLocalMediaFile(shopId: string, folder: string, filename: string) {
  if (
    !/^[a-zA-Z0-9_-]{4,80}$/.test(shopId) ||
    !['shop-logos', 'shop-covers', 'products'].includes(folder) ||
    !/^[a-zA-Z0-9_-]{4,80}\.(jpg|jpeg|png|webp|avif)$/i.test(filename)
  ) {
    throw new Error('Invalid media path.');
  }

  const uploadsRoot = getUploadsRootDir();
  const targetPath = path.resolve(uploadsRoot, 'shops', shopId, folder, filename);
  if (!targetPath.startsWith(uploadsRoot + path.sep)) {
    throw new Error('Invalid media path.');
  }

  await fs.promises.access(targetPath, fs.constants.R_OK);
  const ext = path.extname(filename).slice(1).toLowerCase();
  const mimeType = EXT_TO_MIME[ext] || 'application/octet-stream';

  return { filePath: targetPath, mimeType };
}

export async function listApprovedCatalogImages(query: { q?: string; category?: string }) {
  const filter: any = { isApproved: true };
  if (query.category && query.category.trim()) {
    filter.category = query.category.trim();
  }
  if (query.q && query.q.trim()) {
    const escaped = query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: { $regex: regex } }, { category: { $regex: regex } }, { tags: { $regex: regex } }];
  }

  const items = await CatalogImageModel.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  const categories = await CatalogImageModel.distinct('category', { isApproved: true });

  return {
    items: items.map((it) => ({
      id: it._id,
      title: it.title,
      category: it.category,
      tags: it.tags || [],
      imageUrl: it.imageUrl,
      licenseSource: it.licenseSource,
      createdAt: it.createdAt,
    })),
    categories: categories.filter(Boolean).sort(),
  };
}

export async function createApprovedCatalogImage(
  adminUserId: string,
  input: {
    title: string;
    category: string;
    imageUrl: string;
    tags?: string[];
    licenseSource?: string;
  }
) {
  const doc = await CatalogImageModel.create({
    _id: uuidv4(),
    title: input.title.trim(),
    category: input.category.trim(),
    imageUrl: input.imageUrl.trim(),
    tags: (input.tags || []).map((t) => t.trim()).filter(Boolean),
    licenseSource: input.licenseSource?.trim() || 'Admin Approved Catalog',
    isApproved: true,
    addedByUserId: adminUserId,
  });

  return {
    id: doc.id,
    title: doc.title,
    category: doc.category,
    tags: doc.tags,
    imageUrl: doc.imageUrl,
    licenseSource: doc.licenseSource,
    isApproved: doc.isApproved,
    createdAt: doc.createdAt,
  };
}

export async function deleteApprovedCatalogImage(id: string) {
  const deleted = await CatalogImageModel.findByIdAndDelete(id);
  if (!deleted) {
    throw new Error('Catalog image not found.');
  }
  return { deleted: true, id };
}
