import { Request, Response } from 'express';
import * as mediaService from './media.service.js';
import { deleteMediaSchema, uploadMediaSchema } from './media.validation.js';
import { sendError, sendSuccess } from '../../utils/apiResponse.js';

export async function getStorageStatus(_req: Request, res: Response) {
  return sendSuccess(res, mediaService.getMediaStorageStatus(), 'Media storage status retrieved');
}

export async function uploadMedia(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;

    const parsed = uploadMediaSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Invalid image upload payload', 400, parsed.error.format());
    }

    if (
      (parsed.data.folder === 'shop-logos' || parsed.data.folder === 'shop-covers') &&
      req.membership?.role !== 'OWNER'
    ) {
      return sendError(res, 'Only shop owners can upload or replace shop branding images.', 403);
    }

    const result = await mediaService.uploadShopMedia(shop.id, user.id, parsed.data);
    return sendSuccess(res, result, 'Image uploaded successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Image upload failed', 400);
  }
}

export async function deleteMedia(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;

    const parsed = deleteMediaSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Invalid delete media payload', 400, parsed.error.format());
    }

    const result = await mediaService.deleteShopMedia(shop.id, user.id, parsed.data.url);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to delete media', 400);
  }
}

export async function serveLocalMedia(req: Request, res: Response) {
  try {
    const shopId = String(req.params.shopId || '');
    const folder = String(req.params.folder || '');
    const filename = String(req.params.filename || '');

    const { filePath, mimeType } = await mediaService.resolveLocalMediaFile(shopId, folder, filename);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    return res.sendFile(filePath);
  } catch {
    return sendError(res, 'Image not found', 404);
  }
}

export async function listCatalogLibrary(req: Request, res: Response) {
  try {
    const data = await mediaService.listApprovedCatalogImages({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
    });
    return sendSuccess(res, data, 'Approved catalog image library retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load catalog library', 500);
  }
}
