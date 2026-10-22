import { Router } from 'express';
import * as salesController from './sales.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const salesRouter = Router();

salesRouter.use(requireAuth);
salesRouter.use(requireShopAccess());

salesRouter.post('/', salesController.checkout);
salesRouter.get('/', salesController.listSales);
salesRouter.get('/:id', salesController.getSale);
salesRouter.get('/:id/receipt', salesController.getReceipt);
salesRouter.post('/:id/cancel', salesController.cancelSale);
