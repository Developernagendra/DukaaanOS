import { Router } from 'express';
import * as mediaController from './media.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const mediaRouter = Router();

// Public cached local image serving (path-traversal guarded)
mediaRouter.get('/files/:shopId/:folder/:filename', mediaController.serveLocalMedia);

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
