import { Router } from 'express';
import {
  listSuppliers,
  createSupplier,
  getSupplier,
  updateSupplier,
  recordSupplierPayment,
  getSupplierLedger,
  createSupplierAdjustment,
} from './suppliers.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const suppliersRouter = Router();

suppliersRouter.use(requireAuth);
suppliersRouter.use(requireShopAccess());

suppliersRouter.get('/', listSuppliers);
suppliersRouter.post('/', createSupplier);
suppliersRouter.get('/:id', getSupplier);
suppliersRouter.patch('/:id', updateSupplier);
suppliersRouter.get('/:id/ledger', getSupplierLedger);
suppliersRouter.post('/:id/payments', recordSupplierPayment);
suppliersRouter.post('/:id/adjustments', createSupplierAdjustment);
