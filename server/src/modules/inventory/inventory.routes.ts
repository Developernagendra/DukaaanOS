import { Router } from 'express';
import * as inventoryController from './inventory.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const inventoryRouter = Router();

inventoryRouter.use(requireAuth);
inventoryRouter.use(requireShopAccess());

inventoryRouter.get('/', inventoryController.getOverview);
inventoryRouter.get('/movements', inventoryController.getMovements);
inventoryRouter.post('/adjustments', inventoryController.adjustStock);
