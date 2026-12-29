import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';
import {
  createPurchaseSchema,
  cancelPurchaseSchema,
  receivePurchaseSchema,
  purchaseReturnSchema,
} from './purchases.validation.js';
import { recordSupplierPaymentSchema } from '../suppliers/suppliers.validation.js';
import * as purchasesService from './purchases.service.js';
import * as suppliersService from '../suppliers/suppliers.service.js';

export async function listPurchases(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const { supplierId, paymentStatus, status, startDate, endDate, search, page, limit } = req.query;

    const result = await purchasesService.listPurchases(shopId, {
      supplierId: supplierId as string,
      paymentStatus: paymentStatus as any,
      status: status as any,
      startDate: startDate as string,
      endDate: endDate as string,
      search: search as string,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    return sendSuccess(res, result, 'Purchases retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list purchases', 500);
  }
}

export async function getPurchase(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const id = req.params.id as string;

    const purchase = await purchasesService.getPurchaseById(shopId, id);
    if (!purchase) {
      return sendError(res, 'Purchase not found', 404);
    }

    return sendSuccess(res, purchase, 'Purchase details retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve purchase', 500);
  }
}

export async function createPurchase(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;

    const parsed = createPurchaseSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.issues }
      );
    }

    const result = await purchasesService.createPurchase(shopId, userId, parsed.data);
    return sendSuccess(res, result, 'Purchase recorded and stock updated successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to record purchase', 400);
  }
}

export async function recordPurchasePayment(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;
    const id = req.params.id as string;

    const purchase = await purchasesService.getPurchaseById(shopId, id);
    if (!purchase) {
      return sendError(res, 'Purchase not found', 404);
    }

    if (!purchase.supplierId) {
      return sendError(res, 'Cannot record supplier payment for cash purchases without a linked supplier', 400);
    }

    const parsed = recordSupplierPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.issues }
      );
    }

    const paymentResult = await suppliersService.recordSupplierPayment(
      shopId,
      userId,
      purchase.supplierId,
      {
        ...parsed.data,
        purchaseId: purchase.id,
      }
    );

    return sendSuccess(res, paymentResult, 'Payment against purchase recorded successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to record purchase payment', 400);
  }
}

export async function cancelPurchase(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;
    const id = req.params.id as string;

    const parsed = cancelPurchaseSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.issues }
      );
    }

    const result = await purchasesService.cancelPurchase(shopId, userId, id, parsed.data.reason);
    return sendSuccess(res, result, 'Purchase cancelled and inventory reversed successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to cancel purchase', 400);
  }
}

export async function receivePurchase(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;
    const id = req.params.id as string;

    const parsed = receivePurchaseSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.issues }
      );
    }

    const result = await purchasesService.receivePurchaseOrder(shopId, userId, id, parsed.data);
    return sendSuccess(res, result, 'Goods received and stock updated successfully', 200);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to receive goods', 400);
  }
}

export async function returnPurchase(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;
    const id = req.params.id as string;

    const parsed = purchaseReturnSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.issues }
      );
    }

    const result = await purchasesService.returnPurchaseItems(shopId, userId, id, parsed.data);
    return sendSuccess(res, result, 'Purchase return processed and stock adjusted successfully', 200);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to process purchase return', 400);
  }
}

