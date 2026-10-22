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

export const customersRouter = Router();

customersRouter.use(requireAuth);
customersRouter.use(requireShopAccess());

customersRouter.get('/', listCustomers);
customersRouter.post('/', createCustomer);
customersRouter.get('/:id', getCustomer);
customersRouter.patch('/:id', updateCustomer);
customersRouter.get('/:id/ledger', getCustomerLedger);
customersRouter.get('/:id/sales', getCustomerSales);
customersRouter.post('/:id/payments', recordCustomerPayment);
customersRouter.get('/:id/payments', getCustomerPayments);
customersRouter.post('/:id/adjustments', createLedgerAdjustment);

// Khata Overview Router
export const khataRouter = Router();
khataRouter.use(requireAuth);
khataRouter.use(requireShopAccess());
khataRouter.get('/overview', getKhataOverview);
khataRouter.get('/', getKhataOverview);
