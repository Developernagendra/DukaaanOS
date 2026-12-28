import { Router } from 'express';
import * as salesController from './sales.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';
import { checkoutLimiter } from '../../middleware/rateLimiters.js';

export const salesRouter = Router();

salesRouter.use(requireAuth);
salesRouter.use(requireShopAccess());

salesRouter.post('/', checkoutLimiter, requirePermission('pos:create'), salesController.checkout);
salesRouter.get('/', requirePermission('sales:view'), salesController.listSales);
salesRouter.get('/:id', requirePermission('sales:view'), salesController.getSale);
salesRouter.get('/:id/receipt', requirePermission('sales:view'), salesController.getReceipt);
salesRouter.post('/:id/whatsapp', requirePermission('sales:view'), salesController.sendWhatsAppInvoice);
salesRouter.get('/:id/whatsapp/history', requirePermission('sales:view'), salesController.getWhatsAppInvoiceHistory);
salesRouter.post('/:id/cancel', requirePermission('sales:cancel'), salesController.cancelSale);
