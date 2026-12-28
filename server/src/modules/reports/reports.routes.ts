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
  getPaymentsReport,
} from './reports.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';
import { exportLimiter } from '../../middleware/rateLimiters.js';

export const reportsRouter = Router();

reportsRouter.use(requireAuth);
reportsRouter.use(requireShopAccess());

// Analytics & Summary JSON Endpoints
reportsRouter.get('/dashboard', requirePermission('reports:view'), getDashboardReport);
reportsRouter.get('/sales', requirePermission('reports:view'), getSalesReport);
reportsRouter.get('/products', requirePermission('reports:view'), getProductsReport);
reportsRouter.get('/inventory', requirePermission('reports:view'), getInventoryReport);
reportsRouter.get('/customers', requirePermission('reports:view'), getCustomersReport);
reportsRouter.get('/suppliers', requirePermission('reports:view'), getSuppliersReport);
reportsRouter.get('/expenses', requirePermission('reports:view'), getExpensesReport);
reportsRouter.get('/payments', requirePermission('reports:view'), getPaymentsReport);

// CSV Export Endpoints (Guarded with exportLimiter to prevent denial of service)
reportsRouter.get('/sales/export', exportLimiter, requirePermission('reports:export'), exportSalesCsv);
reportsRouter.get('/inventory/export', exportLimiter, requirePermission('reports:export'), exportInventoryCsv);
reportsRouter.get('/expenses/export', exportLimiter, requirePermission('reports:export'), exportExpensesCsv);
reportsRouter.get('/customers/export', exportLimiter, requirePermission('reports:export'), exportCustomersCsv);
reportsRouter.get('/suppliers/export', exportLimiter, requirePermission('reports:export'), exportSuppliersCsv);
