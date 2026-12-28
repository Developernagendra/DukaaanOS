import { Router } from 'express';
import * as inventoryController from './inventory.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';
import { inventoryAdjustLimiter } from '../../middleware/rateLimiters.js';

export const inventoryRouter = Router();

inventoryRouter.use(requireAuth);
inventoryRouter.use(requireShopAccess());

inventoryRouter.get('/', requirePermission('inventory:view'), inventoryController.getOverview);
inventoryRouter.get('/movements', requirePermission('inventory:view'), inventoryController.getMovements);
inventoryRouter.post('/adjustments', inventoryAdjustLimiter, requirePermission('inventory:adjust'), inventoryController.adjustStock);
inventoryRouter.post('/adjust', inventoryAdjustLimiter, requirePermission('inventory:adjust'), inventoryController.adjustStock);
