import { z } from 'zod';

export const ALLOWED_MEDIA_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const;

export const ALLOWED_MEDIA_FOLDERS = ['shop-logos', 'shop-covers', 'products'] as const;

export const uploadMediaSchema = z.object({
  folder: z.enum(ALLOWED_MEDIA_FOLDERS),
  mimeType: z.enum(ALLOWED_MEDIA_MIME_TYPES),
  dataBase64: z.string().min(16, 'Image data is required'),
  filename: z.string().max(160).optional(),
});

export const uploadSupportAttachmentSchema = z.object({
  mimeType: z.enum(ALLOWED_MEDIA_MIME_TYPES),
  dataBase64: z.string().min(16, 'Image data is required'),
  filename: z.string().max(160).optional(),
});

export const deleteMediaSchema = z.object({
  url: z.string().min(1, 'Image URL is required').max(1000),
});

export const catalogImageCreateSchema = z.object({
  title: z.string().min(2, 'Title is required').max(140).trim(),
  category: z.string().min(2, 'Category is required').max(80).trim(),
  imageUrl: z
    .string()
    .min(5)
    .max(1000)
    .refine(
      (val) => val.startsWith('https://') || val.startsWith('http://') || val.startsWith('/api/v1/media/files/'),
      'Image URL must be an HTTPS URL or uploaded media path'
    ),
  tags: z.array(z.string().max(40).trim()).max(15).optional().default([]),
  licenseSource: z.string().min(2).max(120).trim().optional().default('Admin Approved Catalog'),
});
