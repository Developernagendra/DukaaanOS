import { Router } from 'express';
import {
  listSuppliers,
  getSupplierDashboardMetrics,
  createSupplier,
  getSupplier,
  updateSupplier,
  deleteSupplier,
  recordSupplierPayment,
  getDisbursementVoucher,
  downloadDisbursementVoucherPdf,
  getSupplierLedger,
  createSupplierAdjustment,
} from './suppliers.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const suppliersRouter = Router();

suppliersRouter.use(requireAuth);
suppliersRouter.use(requireShopAccess());

suppliersRouter.get('/', requirePermission('suppliers:view'), listSuppliers);
suppliersRouter.get('/metrics', requirePermission('suppliers:view'), getSupplierDashboardMetrics);
suppliersRouter.get('/payments/:paymentId/voucher', requirePermission('suppliers:view'), getDisbursementVoucher);
suppliersRouter.get('/payments/:paymentId/voucher/pdf', requirePermission('suppliers:view'), downloadDisbursementVoucherPdf);
suppliersRouter.post('/', requirePermission('suppliers:write'), createSupplier);
suppliersRouter.get('/:id', requirePermission('suppliers:view'), getSupplier);
suppliersRouter.patch('/:id', requirePermission('suppliers:write'), updateSupplier);
suppliersRouter.delete('/:id', requirePermission('suppliers:write'), deleteSupplier);
suppliersRouter.get('/:id/ledger', requirePermission('suppliers:view'), getSupplierLedger);
suppliersRouter.post('/:id/payments', requirePermission('suppliers:write'), recordSupplierPayment);
suppliersRouter.post('/:id/adjustments', requirePermission('suppliers:write'), createSupplierAdjustment);

