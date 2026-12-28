import { Request, Response } from 'express';
import * as ordersService from './orders.service.js';
import {
  createShopCouponSchema,
  handleShopRefundSchema,
  updateShopOrderStatusSchema,
} from './orders.validation.js';
import { sendError, sendSuccess } from '../../utils/apiResponse.js';

export async function listOrders(req: Request, res: Response) {
  try {
    const data = await ordersService.listShopOrders(req.shop!.id, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to fetch orders.', err.statusCode || 400);
  }
}

export async function getOrder(req: Request, res: Response) {
  try {
    const order = await ordersService.getShopOrderById(req.shop!.id, String(req.params.orderId));
    return sendSuccess(res, { order });
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to fetch order.', err.statusCode || 400);
  }
}

export async function acknowledgeOrder(req: Request, res: Response) {
  try {
    const result = await ordersService.acknowledgeShopOrder(
      req.shop!.id,
      req.user!.id,
      String(req.params.orderId)
    );
    return sendSuccess(res, result, 'Order acknowledged.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to acknowledge order.', err.statusCode || 400);
  }
}

export async function updateOrderStatus(req: Request, res: Response) {
  try {
    const parsed = updateShopOrderStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const order = await ordersService.updateShopOrderStatus(
      req.shop!.id,
      req.user!.id,
      String(req.params.orderId),
      parsed.data
    );
    return sendSuccess(res, { order }, 'Order status updated.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to update order status.', err.statusCode || 400);
  }
}

export async function listCoupons(req: Request, res: Response) {
  try {
    const coupons = await ordersService.listShopCoupons(req.shop!.id);
    return sendSuccess(res, { coupons });
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to fetch coupons.', 400);
  }
}

export async function createCoupon(req: Request, res: Response) {
  try {
    const parsed = createShopCouponSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const coupon = await ordersService.createShopCoupon(req.shop!.id, req.user!.id, parsed.data);
    return sendSuccess(res, { coupon }, 'Coupon created.', 201);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to create coupon.', 400);
  }
}

export async function deleteCoupon(req: Request, res: Response) {
  try {
    const data = await ordersService.deleteShopCoupon(req.shop!.id, String(req.params.couponId));
    return sendSuccess(res, data, 'Coupon deleted.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to delete coupon.', 400);
  }
}

export async function listRefunds(req: Request, res: Response) {
  try {
    const refunds = await ordersService.listShopRefunds(req.shop!.id);
    return sendSuccess(res, { refunds });
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to fetch refund requests.', 400);
  }
}

export async function resolveRefund(req: Request, res: Response) {
  try {
    const parsed = handleShopRefundSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const refund = await ordersService.resolveShopRefund(
      req.shop!.id,
      req.user!.id,
      String(req.params.refundId),
      parsed.data
    );
    return sendSuccess(res, { refund }, 'Refund status updated.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to update refund.', 400);
  }
}
