import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';
import {
  createSupplierSchema,
  updateSupplierSchema,
  recordSupplierPaymentSchema,
  supplierAdjustmentSchema,
} from './suppliers.validation.js';
import * as suppliersService from './suppliers.service.js';

export async function listSuppliers(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const { search, status, page, limit } = req.query;

    const result = await suppliersService.listSuppliers(shopId, {
      search: search as string,
      status: status as any,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    return sendSuccess(res, result, 'Suppliers retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list suppliers', 500);
  }
}

export async function getSupplier(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const id = req.params.id as string;

    const supplier = await suppliersService.getSupplierById(shopId, id);
    if (!supplier) {
      return sendError(res, 'Supplier not found', 404);
    }

    return sendSuccess(res, supplier, 'Supplier details retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve supplier', 500);
  }
}

export async function createSupplier(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;

    const parsed = createSupplierSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.errors[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.errors }
      );
    }

    const supplier = await suppliersService.createSupplier(shopId, userId, parsed.data);
    return sendSuccess(res, supplier, 'Supplier created successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to create supplier', 500);
  }
}

export async function updateSupplier(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const id = req.params.id as string;

    const parsed = updateSupplierSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.errors[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.errors }
      );
    }

    const supplier = await suppliersService.updateSupplier(shopId, id, parsed.data);
    if (!supplier) {
      return sendError(res, 'Supplier not found', 404);
    }

    return sendSuccess(res, supplier, 'Supplier updated successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update supplier', 500);
  }
}

export async function recordSupplierPayment(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;
    const id = req.params.id as string;

    const parsed = recordSupplierPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.errors[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.errors }
      );
    }

    const result = await suppliersService.recordSupplierPayment(
      shopId,
      userId,
      id,
      parsed.data
    );

    return sendSuccess(res, result, 'Supplier payment recorded successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to record supplier payment', 400);
  }
}

export async function getSupplierLedger(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const id = req.params.id as string;
    const { startDate, endDate, type, page, limit } = req.query;

    const result = await suppliersService.getSupplierLedger(shopId, id, {
      startDate: startDate as string,
      endDate: endDate as string,
      type: type as any,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    if (!result) {
      return sendError(res, 'Supplier not found', 404);
    }

    return sendSuccess(res, result, 'Supplier ledger entries retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve supplier ledger', 500);
  }
}

export async function createSupplierAdjustment(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;
    const id = req.params.id as string;

    const parsed = supplierAdjustmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.errors[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.errors }
      );
    }

    const entry = await suppliersService.createSupplierAdjustment(
      shopId,
      userId,
      id,
      parsed.data
    );

    return sendSuccess(res, entry, 'Supplier adjustment recorded successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to record supplier adjustment', 400);
  }
}
