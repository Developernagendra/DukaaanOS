import { Router } from 'express';
import {
  getDashboardReport,
  getSalesReport,
  getProductsReport,
  getInventoryReport,
  getCustomersReport,
  getSuppliersReport,
  getExpensesReport,
  exportSalesCsv,
  exportInventoryCsv,
  exportExpensesCsv,
  exportCustomersCsv,
  exportSuppliersCsv,
} from './reports.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const reportsRouter = Router();

reportsRouter.use(requireAuth);
reportsRouter.use(requireShopAccess());

// Analytics & Summary JSON Endpoints
reportsRouter.get('/dashboard', getDashboardReport);
reportsRouter.get('/sales', getSalesReport);
reportsRouter.get('/products', getProductsReport);
reportsRouter.get('/inventory', getInventoryReport);
reportsRouter.get('/customers', getCustomersReport);
reportsRouter.get('/suppliers', getSuppliersReport);
reportsRouter.get('/expenses', getExpensesReport);

// CSV Export Endpoints
reportsRouter.get('/sales/export', exportSalesCsv);
reportsRouter.get('/inventory/export', exportInventoryCsv);
reportsRouter.get('/expenses/export', exportExpensesCsv);
reportsRouter.get('/customers/export', exportCustomersCsv);
reportsRouter.get('/suppliers/export', exportSuppliersCsv);
