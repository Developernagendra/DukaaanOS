import { Router } from 'express';
import { searchPosProducts } from '../sales/sales.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const posRouter = Router();

posRouter.use(requireAuth);
posRouter.use(requireShopAccess());

posRouter.get('/products', searchPosProducts);
