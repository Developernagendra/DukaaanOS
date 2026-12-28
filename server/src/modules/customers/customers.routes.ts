import { Router } from 'express';
import {
  listCustomers,
  createCustomer,
  getCustomer,
  updateCustomer,
  getCustomerLedger,
  getCustomerSales,
  recordCustomerPayment,
  getCustomerPayments,
  createLedgerAdjustment,
  getKhataOverview,
} from './customers.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const customersRouter = Router();

customersRouter.use(requireAuth);
customersRouter.use(requireShopAccess());

customersRouter.get('/', requirePermission('customers:view'), listCustomers);
customersRouter.post('/', requirePermission('customers:write'), createCustomer);
customersRouter.get('/:id', requirePermission('customers:view'), getCustomer);
customersRouter.patch('/:id', requirePermission('customers:write'), updateCustomer);
customersRouter.get('/:id/ledger', requirePermission('khata:view'), getCustomerLedger);
customersRouter.get('/:id/sales', requirePermission('sales:view'), getCustomerSales);
customersRouter.post('/:id/payments', requirePermission('khata:collect'), recordCustomerPayment);
customersRouter.get('/:id/payments', requirePermission('khata:view'), getCustomerPayments);
customersRouter.post('/:id/adjustments', requirePermission('khata:collect'), createLedgerAdjustment);

// Khata Overview Router
export const khataRouter = Router();
khataRouter.use(requireAuth);
khataRouter.use(requireShopAccess());
khataRouter.get('/overview', requirePermission('khata:view'), getKhataOverview);
khataRouter.get('/', requirePermission('khata:view'), getKhataOverview);
