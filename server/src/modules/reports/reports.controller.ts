import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';
import * as reportsService from './reports.service.js';

function getShopId(req: Request): string {
  return (req.shop?.id || req.membership?.shopId)!;
}

export async function getDashboardReport(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { period, startDate, endDate } = req.query;
    const report = await reportsService.getDashboardReport(shopId, {
      period: period as string,
      startDate: startDate as string,
      endDate: endDate as string,
    });
    return sendSuccess(res, report, 'Dashboard report retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve dashboard report', 500);
  }
}

export async function getSalesReport(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { period, startDate, endDate, groupBy } = req.query;
    const report = await reportsService.getSalesReport(shopId, {
      period: period as string,
      startDate: startDate as string,
      endDate: endDate as string,
      groupBy: groupBy as string,
    });
    return sendSuccess(res, report, 'Sales report retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve sales report', 500);
  }
}

export async function getProductsReport(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { period, startDate, endDate, limit, sortBy } = req.query;
    const report = await reportsService.getProductsReport(shopId, {
      period: period as string,
      startDate: startDate as string,
      endDate: endDate as string,
      limit: limit ? Number(limit) : undefined,
      sortBy: sortBy as any,
    });
    return sendSuccess(res, report, 'Product sales report retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve product report', 500);
  }
}

export async function getInventoryReport(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { status, search, categoryId, limit, page } = req.query;
    const report = await reportsService.getInventoryReport(shopId, {
      status: status as string,
      search: search as string,
      categoryId: categoryId as string,
      limit: limit ? Number(limit) : undefined,
      page: page ? Number(page) : undefined,
    });
    return sendSuccess(res, report, 'Inventory valuation report retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve inventory report', 500);
  }
}

export async function getCustomersReport(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { period, startDate, endDate } = req.query;
    const report = await reportsService.getCustomersReport(shopId, {
      period: period as string,
      startDate: startDate as string,
      endDate: endDate as string,
    });
    return sendSuccess(res, report, 'Customer credit report retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve customers report', 500);
  }
}

export async function getSuppliersReport(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { period, startDate, endDate } = req.query;
    const report = await reportsService.getSuppliersReport(shopId, {
      period: period as string,
      startDate: startDate as string,
      endDate: endDate as string,
    });
    return sendSuccess(res, report, 'Supplier payables report retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve suppliers report', 500);
  }
}

export async function getExpensesReport(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { period, startDate, endDate } = req.query;
    const report = await reportsService.getExpensesReport(shopId, {
      period: period as string,
      startDate: startDate as string,
      endDate: endDate as string,
    });
    return sendSuccess(res, report, 'Expenses report retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve expenses report', 500);
  }
}

// -------------------------------------------------------------
// CSV EXPORT CONTROLLER METHODS
// -------------------------------------------------------------

export async function getPaymentsReport(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { period, startDate, endDate } = req.query;
    const report = await reportsService.getPaymentsReport(shopId, {
      period: period as string,
      startDate: startDate as string,
      endDate: endDate as string,
    });
    return sendSuccess(res, report, 'Payments & transactions report retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve payments report', 500);
  }
}

export async function exportSalesCsv(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { period, startDate, endDate } = req.query;
    const csvContent = await reportsService.exportSalesCsv(shopId, {
      period: period as string,
      startDate: startDate as string,
      endDate: endDate as string,
    });

    const filename = `sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to export sales CSV', 500);
  }
}

export async function exportInventoryCsv(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const csvContent = await reportsService.exportInventoryCsv(shopId);

    const filename = `inventory-report-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to export inventory CSV', 500);
  }
}

export async function exportExpensesCsv(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const { period, startDate, endDate } = req.query;
    const csvContent = await reportsService.exportExpensesCsv(shopId, {
      period: period as string,
      startDate: startDate as string,
      endDate: endDate as string,
    });

    const filename = `expenses-report-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to export expenses CSV', 500);
  }
}

export async function exportCustomersCsv(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const csvContent = await reportsService.exportCustomersCsv(shopId);

    const filename = `customers-report-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to export customers CSV', 500);
  }
}

export async function exportSuppliersCsv(req: Request, res: Response) {
  try {
    const shopId = getShopId(req);
    const csvContent = await reportsService.exportSuppliersCsv(shopId);

    const filename = `suppliers-report-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to export suppliers CSV', 500);
  }
}
