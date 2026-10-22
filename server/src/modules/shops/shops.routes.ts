import { Router } from 'express';
import * as shopsController from './shops.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const shopsRouter = Router();

// Create new shop or list user's shops
shopsRouter.post('/', requireAuth, shopsController.createShop);
shopsRouter.get('/', requireAuth, shopsController.listShops);

// Specific shop routes protected by tenant isolation
shopsRouter.get('/:id', requireAuth, requireShopAccess(), shopsController.getShop);
shopsRouter.get('/:id/stats', requireAuth, requireShopAccess(), shopsController.getDashboardStats);
shopsRouter.patch('/:id', requireAuth, requireShopAccess(['OWNER', 'MANAGER']), shopsController.updateShop);

shopsRouter.get('/:id/members', requireAuth, requireShopAccess(), shopsController.listMembers);
shopsRouter.post('/:id/members', requireAuth, requireShopAccess(['OWNER']), shopsController.addStaff);
