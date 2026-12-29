import { Router } from 'express';
import * as mediaController from './media.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';
import { supportUploadLimiter } from '../../middleware/rateLimiters.js';

export const mediaRouter = Router();

// Public cached local image serving (path-traversal guarded)
mediaRouter.get('/files/:shopId/:folder/:filename', mediaController.serveLocalMedia);

// Authenticated support ticket attachments (Customers & Shopkeepers — no products:write required)
mediaRouter.post(
  '/support-upload',
  requireAuth,
  supportUploadLimiter,
  mediaController.uploadSupportAttachment
);

mediaRouter.get(
  '/support-attachments/:assetId',
  requireAuth,
  mediaController.getSupportAttachment
);

// Authenticated shopkeeper endpoints
mediaRouter.get('/status', requireAuth, mediaController.getStorageStatus);
mediaRouter.get('/catalog-library', requireAuth, mediaController.listCatalogLibrary);

mediaRouter.post(
  '/upload',
  requireAuth,
  requireShopAccess(),
  requirePermission('products:write'),
  mediaController.uploadMedia
);

mediaRouter.delete(
  '/',
  requireAuth,
  requireShopAccess(),
  requirePermission('products:write'),
  mediaController.deleteMedia
);
