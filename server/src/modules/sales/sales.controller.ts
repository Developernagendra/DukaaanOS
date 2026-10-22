import { Request, Response } from 'express';
import { checkoutSchema, cancelSaleSchema } from './sales.validation.js';
import * as salesService from './sales.service.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

export async function searchPosProducts(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const query = {
      search: req.query.search as string | undefined,
      categoryId: req.query.categoryId as string | undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    };

    const products = await salesService.searchPosProducts(shop.id, query);
    return sendSuccess(res, products, 'POS products retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to search POS products', 500);
  }
}

export async function checkout(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;
    const parseResult = checkoutSchema.safeParse(req.body);

    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const idempotencyKey =
      (req.headers['x-idempotency-key'] as string) ||
      (req.headers['idempotency-key'] as string) ||
      parseResult.data.idempotencyKey ||
      null;

    const result = await salesService.createSale(shop.id, user.id, {
      ...parseResult.data,
      idempotencyKey,
    } as any);
    const statusCode = result.isCached ? 200 : 201;
    const message = result.isCached
      ? 'Idempotent checkout response retrieved'
      : 'Checkout completed successfully';
    return sendSuccess(res, result.sale, message, statusCode);
  } catch (error: any) {

    return sendError(res, error.message || 'Checkout failed', 400);
  }
}

export async function listSales(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const query = {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string | undefined,
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
      paymentMethod: req.query.paymentMethod as any,
      status: req.query.status as any,
    };

    const sales = await salesService.listSales(shop.id, query);
    return sendSuccess(res, sales, 'Sales history retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list sales', 500);
  }
}

export async function getSale(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const saleId = req.params.id as string;
    const sale = await salesService.getSaleById(shop.id, saleId);
    return sendSuccess(res, sale, 'Sale retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Sale not found', 404);
  }
}

export async function getReceipt(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const saleId = req.params.id as string;
    const receipt = await salesService.getSaleReceipt(shop.id, saleId);
    return sendSuccess(res, receipt, 'Receipt data retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load receipt', 404);
  }
}

export async function cancelSale(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;
    const saleId = req.params.id as string;
    const parseResult = cancelSaleSchema.safeParse(req.body);

    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const cancelledSale = await salesService.cancelSale(
      shop.id,
      user.id,
      saleId,
      parseResult.data.reason
    );
    return sendSuccess(res, cancelledSale, 'Sale cancelled and stock restored successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to cancel sale', 400);
  }
}
