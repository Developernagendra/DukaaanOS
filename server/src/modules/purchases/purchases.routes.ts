import { Router } from 'express';
import {
  listPurchases,
  createPurchase,
  getPurchase,
  recordPurchasePayment,
  cancelPurchase,
  receivePurchase,
  returnPurchase,
} from './purchases.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const purchasesRouter = Router();

purchasesRouter.use(requireAuth);
purchasesRouter.use(requireShopAccess());

purchasesRouter.get('/', requirePermission('purchases:view'), listPurchases);
purchasesRouter.post('/', requirePermission('purchases:create'), createPurchase);
purchasesRouter.get('/:id', requirePermission('purchases:view'), getPurchase);
purchasesRouter.post('/:id/payments', requirePermission('purchases:create'), recordPurchasePayment);
purchasesRouter.post('/:id/receive', requirePermission('purchases:create'), receivePurchase);
purchasesRouter.post('/:id/returns', requirePermission('purchases:create'), returnPurchase);
purchasesRouter.post('/:id/cancel', requirePermission('purchases:cancel'), cancelPurchase);

