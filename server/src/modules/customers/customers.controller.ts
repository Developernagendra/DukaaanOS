import { Request, Response } from 'express';
import * as customersService from './customers.service.js';
import {
  createCustomerSchema,
  updateCustomerSchema,
  recordCustomerPaymentSchema,
  ledgerAdjustmentSchema,
} from './customers.validation.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

export async function listCustomers(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const query = {
      search: req.query.search as string | undefined,
      hasBalance: req.query.hasBalance as string | undefined,
      isActive: req.query.isActive as string | undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    };

    const result = await customersService.listCustomers(shop.id, query);
    return sendSuccess(res, result, 'Customers retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list customers', 500);
  }
}

export async function createCustomer(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;
    const parseResult = createCustomerSchema.safeParse(req.body);

    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const customer = await customersService.createCustomer(shop.id, user.id, parseResult.data);
    return sendSuccess(res, customer, 'Customer created successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to create customer', 400);
  }
}

export async function getCustomer(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const customerId = req.params.id as string;
    const customer = await customersService.getCustomerById(shop.id, customerId);
    return sendSuccess(res, customer, 'Customer retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Customer not found', 404);
  }
}

export async function updateCustomer(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const customerId = req.params.id as string;
    const parseResult = updateCustomerSchema.safeParse(req.body);

    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const updated = await customersService.updateCustomer(shop.id, customerId, parseResult.data);
    return sendSuccess(res, updated, 'Customer updated successfully');
  } catch (error: any) {
    const status = error.message?.toLowerCase().includes('not found') ? 404 : 400;
    return sendError(res, error.message || 'Failed to update customer', status);
  }
}

export async function getCustomerLedger(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const customerId = req.params.id as string;
    const query = {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    };

    const ledger = await customersService.getCustomerLedger(shop.id, customerId, query);
    return sendSuccess(res, ledger, 'Customer ledger retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load customer ledger', 404);
  }
}

export async function getCustomerSales(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const customerId = req.params.id as string;
    const query = {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    };

    const sales = await customersService.getCustomerSales(shop.id, customerId, query);
    return sendSuccess(res, sales, 'Customer sales retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load customer sales', 404);
  }
}

export async function recordCustomerPayment(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;
    const customerId = req.params.id as string;
    const parseResult = recordCustomerPaymentSchema.safeParse(req.body);

    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const idempotencyKey =
      (req.headers['x-idempotency-key'] as string) ||
      (req.headers['idempotency-key'] as string) ||
      parseResult.data.idempotencyKey ||
      null;

    const result = await customersService.recordCustomerPayment(
      shop.id,
      user.id,
      customerId,
      {
        ...parseResult.data,
        idempotencyKey,
      } as any
    );

    const statusCode = result.isCached ? 200 : 201;
    const message = result.isCached
      ? 'Idempotent payment retrieved'
      : 'Payment recorded and ledger updated successfully';

    return sendSuccess(res, result.data, message, statusCode);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to record payment', 400);
  }
}

export async function getCustomerPayments(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const customerId = req.params.id as string;
    const query = {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    };

    const payments = await customersService.getCustomerPayments(shop.id, customerId, query);
    return sendSuccess(res, payments, 'Customer payments retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load customer payments', 404);
  }
}

export async function createLedgerAdjustment(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const user = req.user!;
    const customerId = req.params.id as string;

    // Authorization check: Only OWNER or MANAGER can adjust ledger
    const membership = req.membership!;
    if (membership.role !== 'OWNER' && membership.role !== 'MANAGER') {
      return sendError(
        res,
        'Forbidden: Only shop owners or managers can make manual ledger adjustments.',
        403
      );
    }

    const parseResult = ledgerAdjustmentSchema.safeParse(req.body);

    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0];
      const message = firstIssue ? firstIssue.message : 'Validation error';
      return sendError(res, message, 400, parseResult.error.format());
    }

    const idempotencyKey =
      (req.headers['x-idempotency-key'] as string) ||
      (req.headers['idempotency-key'] as string) ||
      parseResult.data.idempotencyKey ||
      null;

    const result = await customersService.createLedgerAdjustment(
      shop.id,
      user.id,
      customerId,
      {
        ...parseResult.data,
        idempotencyKey,
        ipAddress: req.ip || null,
        userAgent: (req.headers['user-agent'] as string) || null,
      }
    );

    const statusCode = result.isCached ? 200 : 201;
    const message = result.isCached
      ? 'Idempotent ledger adjustment retrieved'
      : 'Ledger adjustment recorded successfully';
    return sendSuccess(res, result.data, message, statusCode);
  } catch (error: any) {
    const msg = error?.message || 'Failed to record ledger adjustment';
    const lower = msg.toLowerCase();
    const status = lower.includes('not found')
      ? 404
      : lower.includes('conflict') || lower.includes('concurrent') || lower.includes('already been used')
      ? 409
      : 400;
    return sendError(res, msg, status);
  }
}

export async function getKhataOverview(req: Request, res: Response) {
  try {
    const shop = req.shop!;
    const overview = await customersService.getKhataOverview(shop.id);
    return sendSuccess(res, overview, 'Khata overview retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load khata overview', 500);
  }
}
