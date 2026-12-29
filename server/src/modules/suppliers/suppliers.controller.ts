import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';
import {
  createSupplierSchema,
  updateSupplierSchema,
  recordSupplierPaymentSchema,
  supplierAdjustmentSchema,
} from './suppliers.validation.js';
import * as suppliersService from './suppliers.service.js';
import { generateDisbursementVoucherPdf } from './voucherPdf.js';

export async function listSuppliers(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const { search, status, category, page, limit } = req.query;

    const result = await suppliersService.listSuppliers(shopId, {
      search: search as string,
      status: status as any,
      category: category as string,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    return sendSuccess(res, result, 'Suppliers retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list suppliers', 500);
  }
}

export async function getSupplierDashboardMetrics(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const { startDate, endDate } = req.query;

    const metrics = await suppliersService.getSupplierDashboardMetrics(shopId, {
      startDate: startDate as string,
      endDate: endDate as string,
    });

    return sendSuccess(res, metrics, 'Supplier dashboard metrics retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve supplier metrics', 500);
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
        parsed.error.issues[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.issues }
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
        parsed.error.issues[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.issues }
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
        parsed.error.issues[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.issues }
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
        parsed.error.issues[0]?.message || 'Validation error',
        400,
        { errors: parsed.error.issues }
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

export async function getDisbursementVoucher(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const paymentId = req.params.paymentId as string;

    const voucher = await suppliersService.getDisbursementVoucher(shopId, paymentId);
    if (!voucher) {
      return sendError(res, 'Disbursement voucher not found in this shop', 404);
    }

    return sendSuccess(res, voucher, 'Disbursement voucher retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve disbursement voucher', 500);
  }
}

export async function downloadDisbursementVoucherPdf(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const paymentId = req.params.paymentId as string;

    const voucher = await suppliersService.getDisbursementVoucher(shopId, paymentId);
    if (!voucher) {
      return sendError(res, 'Disbursement voucher not found in this shop', 404);
    }

    const pdfBuffer = await generateDisbursementVoucherPdf(voucher);
    const safeVoucherNo = voucher.voucherNumber.replace(/[^a-zA-Z0-9_-]/g, '-');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Disbursement-Voucher-${safeVoucherNo}.pdf"`
    );
    res.setHeader('Content-Length', String(pdfBuffer.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(pdfBuffer);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to generate voucher PDF', 500);
  }
}

export async function deleteSupplier(req: Request, res: Response) {
  try {
    const shopId = req.shop!.id;
    const userId = req.user!.id;
    const id = req.params.id as string;

    const result = await suppliersService.deleteOrArchiveSupplier(shopId, userId, id);
    return sendSuccess(res, result, result.message, 200);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to delete or archive supplier', 400);
  }
}

