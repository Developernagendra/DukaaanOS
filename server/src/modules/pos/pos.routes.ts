import { Router } from 'express';
import { searchPosProducts } from '../sales/sales.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const posRouter = Router();

posRouter.use(requireAuth);
posRouter.use(requireShopAccess());

posRouter.get('/products', requirePermission('pos:view'), searchPosProducts);
