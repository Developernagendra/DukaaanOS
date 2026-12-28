import { Request, Response } from 'express';
import { stockAdjustmentSchema } from './inventory.validation.js';
import * as inventoryService from './inventory.service.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

export async function getOverview(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const query = {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string | undefined,
      categoryId: req.query.categoryId as string | undefined,
      stockStatus: req.query.stockStatus as any,
    };

    const overview = await inventoryService.getInventoryOverview(shop.id, query);
    return sendSuccess(res, overview, 'Inventory overview retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to get inventory overview', 500);
  }
}

export async function getMovements(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const query = {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      productId: req.query.productId as string | undefined,
      type: req.query.type as any,
    };

    const movements = await inventoryService.getStockMovements(shop.id, query);
    return sendSuccess(res, movements, 'Stock movements retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list stock movements', 500);
  }
}

export async function adjustStock(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;
    const parseResult = stockAdjustmentSchema.safeParse(req.body);
    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0];
      const errorMessage = firstIssue ? firstIssue.message : 'Validation error';
      return sendError(res, errorMessage, 400, parseResult.error.format());
    }

    const result = await inventoryService.adjustStock(shop.id, user.id, parseResult.data);
    return sendSuccess(res, result, 'Stock adjusted successfully', 200);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to adjust stock', 400);
  }
}
