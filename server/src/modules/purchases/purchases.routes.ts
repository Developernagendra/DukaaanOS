import { Router } from 'express';
import {
  listPurchases,
  createPurchase,
  getPurchase,
  recordPurchasePayment,
  cancelPurchase,
} from './purchases.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const purchasesRouter = Router();

purchasesRouter.use(requireAuth);
purchasesRouter.use(requireShopAccess());

purchasesRouter.get('/', listPurchases);
purchasesRouter.post('/', createPurchase);
purchasesRouter.get('/:id', getPurchase);
purchasesRouter.post('/:id/payments', recordPurchasePayment);
purchasesRouter.post('/:id/cancel', cancelPurchase);
