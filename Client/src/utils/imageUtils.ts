import { apiRequest } from '../services/api.js';

export type MediaFolder = 'shop-logos' | 'shop-covers' | 'products';

export interface CompressOptions {
  maxWidth: number;
  maxHeight: number;
  quality?: number;
}

export interface UploadedMediaResult {
  id: string;
  url: string;
  folder: MediaFolder;
  storageProvider: 'cloudinary' | 'local';
  mimeType: string;
  bytes: number;
}

const ALLOWED_INPUT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export interface MediaTransformOptions {
  width?: number;
  height?: number;
  quality?: number | 'auto';
  crop?: 'limit' | 'fill' | 'fit';
}

/**
 * Resolves a stored image URL against the configured API origin and
 * injects Cloudinary `f_auto,q_auto` (plus optional responsive resize) when applicable.
 */
export function resolveMediaUrl(url?: string | null, options?: MediaTransformOptions): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/api/')) {
    const base = import.meta.env.VITE_API_URL ? String(import.meta.env.VITE_API_URL).replace(/\/+$/, '') : '';
    return base ? `${base}${trimmed}` : trimmed;
  }

  // Inject Cloudinary automatic format, quality, and optional width/height thumbnail sizing
  if (trimmed.includes('res.cloudinary.com/') && trimmed.includes('/image/upload/') && !trimmed.includes('/f_auto')) {
    const parts = ['f_auto', options?.quality ? `q_${options.quality}` : 'q_auto'];
    if (options?.width && options.width > 0) parts.push(`w_${Math.round(options.width)}`);
    if (options?.height && options.height > 0) parts.push(`h_${Math.round(options.height)}`);
    if (options?.width || options?.height) parts.push(`c_${options?.crop || 'limit'}`);
    return trimmed.replace('/image/upload/', `/image/upload/${parts.join(',')}/`);
  }

  return trimmed;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The selected file does not appear to be a valid image.'));
    img.src = src;
  });
}

/**
 * Client-side canvas compression & resizing before upload.
 * Preserves aspect ratio, strips heavy camera EXIF payloads, and outputs WebP/JPEG.
 */
async function compressImageForUpload(
  file: File,
  options: CompressOptions
): Promise<{
  dataBase64: string;
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  filename: string;
  originalBytes: number;
  compressedBytes: number;
}> {
  if (!ALLOWED_INPUT_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Please upload a JPG, PNG, WebP, or AVIF image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file is too large (max 15 MB before compression).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const ratio = Math.min(1, options.maxWidth / img.width, options.maxHeight / img.height);
  const targetWidth = Math.max(1, Math.round(img.width * ratio));
  const targetHeight = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable for image compression.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const quality = options.quality ?? 0.84;
  // Prefer WebP for crisp quality + transparency + smaller size; fallback to JPEG
  let outMime: 'image/webp' | 'image/jpeg' | 'image/png' = 'image/webp';
  let dataUrl = canvas.toDataURL('image/webp', quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    dataUrl = canvas.toDataURL(outMime, quality);
  }

  const base64Payload = dataUrl.split(',')[1] || '';
  const compressedBytes = Math.round((base64Payload.length * 3) / 4);

  return {
    dataBase64: dataUrl,
    mimeType: outMime,
    filename: file.name,
    originalBytes: file.size,
    compressedBytes,
  };
}

export async function uploadMediaAsset(
  file: File,
  folder: MediaFolder
): Promise<UploadedMediaResult> {
  const compressPreset: Record<MediaFolder, CompressOptions> = {
    'shop-logos': { maxWidth: 512, maxHeight: 512, quality: 0.88 },
    'shop-covers': { maxWidth: 1600, maxHeight: 720, quality: 0.84 },
    products: { maxWidth: 1200, maxHeight: 1200, quality: 0.85 },
  };

  const compressed = await compressImageForUpload(file, compressPreset[folder]);

  return apiRequest<UploadedMediaResult>('/media/upload', {
    method: 'POST',
    body: JSON.stringify({
      folder,
      mimeType: compressed.mimeType,
      dataBase64: compressed.dataBase64,
      filename: compressed.filename,
    }),
  });
}

export async function uploadSupportAttachment(file: File): Promise<UploadedMediaResult> {
  const compressed = await compressImageForUpload(file, {
    maxWidth: 1600,
    maxHeight: 1600,
    quality: 0.85,
  });

  return apiRequest<UploadedMediaResult>('/media/support-upload', {
    method: 'POST',
    body: JSON.stringify({
      mimeType: compressed.mimeType,
      dataBase64: compressed.dataBase64,
      filename: compressed.filename,
    }),
  });
}

export async function deleteMediaAsset(url?: string | null): Promise<void> {
  if (!url) return;
  const trimmed = url.trim();
  if (!trimmed.startsWith('/api/v1/media/files/') && !trimmed.includes('res.cloudinary.com/')) {
    return;
  }

  try {
    await apiRequest('/media', {
      method: 'DELETE',
      body: JSON.stringify({ url: trimmed }),
    });
  } catch {
    // Non-blocking cleanup for referenced external URLs
  }
}
