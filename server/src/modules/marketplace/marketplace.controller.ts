import { Request, Response } from 'express';
import * as marketplaceService from './marketplace.service.js';
import {
  cancelOrderSchema,
  createMarketplaceOrderSchema,
  createRazorpayOrderSchema,
  createReviewSchema,
  createSupportInquirySchema,
  refundRequestSchema,
  toggleWishlistSchema,
  updateAccountSchema,
  upsertCartSchema,
  userTicketReplySchema,
  validateCouponSchema,
  verifyRazorpaySchema,
} from './marketplace.validation.js';
import { sendError, sendSuccess } from '../../utils/apiResponse.js';

export async function getHome(_req: Request, res: Response) {
  try {
    const data = await marketplaceService.getMarketplaceHome();
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load marketplace homepage.', 500);
  }
}

export async function listPlans(_req: Request, res: Response) {
  try {
    const data = await marketplaceService.listPublicPlans();
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load subscription plans.', 500);
  }
}

export async function listFeaturedShops(_req: Request, res: Response) {
  try {
    const data = await marketplaceService.getFeaturedPublicShops();
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load featured shops.', 500);
  }
}

export async function listShops(req: Request, res: Response) {
  try {
    const data = await marketplaceService.listPublicShops({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      city: typeof req.query.city === 'string' ? req.query.city : undefined,
      pincode: typeof req.query.pincode === 'string' ? req.query.pincode : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      verifiedOnly: req.query.verifiedOnly === 'true',
      openOnly: req.query.openOnly === 'true',
      fulfillment:
        req.query.fulfillment === 'delivery' || req.query.fulfillment === 'pickup'
          ? req.query.fulfillment
          : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to list shops.', 500);
  }
}

export async function getShopDetail(req: Request, res: Response) {
  try {
    const shopId = String(req.params.shopId);
    const data = await marketplaceService.getPublicShopDetail(shopId, {
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      inStockOnly: req.query.inStockOnly === 'true',
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 24,
    });
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Shop not found.', 404);
  }
}

export async function listProducts(req: Request, res: Response) {
  try {
    const data = await marketplaceService.listPublicProducts({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      shopId: typeof req.query.shopId === 'string' ? req.query.shopId : undefined,
      city: typeof req.query.city === 'string' ? req.query.city : undefined,
      pincode: typeof req.query.pincode === 'string' ? req.query.pincode : undefined,
      minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      inStockOnly: req.query.inStockOnly === 'true',
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 24,
    });
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to list products.', 500);
  }
}

export async function getProductDetail(req: Request, res: Response) {
  try {
    const productId = String(req.params.productId);
    const data = await marketplaceService.getPublicProductDetail(productId);
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Product not found.', 404);
  }
}

function getCartKey(req: Request): string {
  if (req.authScope === 'MOBILE_GUEST' && req.guestSessionId) {
    return `guest:${req.guestSessionId}`;
  }
  return req.user!.id;
}

export async function getAccount(req: Request, res: Response) {
  try {
    const data = await marketplaceService.getCustomerAccount(req.user!.id, req.authScope);
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load account.', err.statusCode || 400);
  }
}

export async function updateAccount(req: Request, res: Response) {
  try {
    const parsed = updateAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.updateCustomerAccount(req.user!.id, parsed.data, req.authScope);
    return sendSuccess(res, data, 'Account updated successfully.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to update account.', err.statusCode || 400);
  }
}

export async function getCart(req: Request, res: Response) {
  try {
    const data = await marketplaceService.getCart(getCartKey(req));
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to fetch cart.', 400);
  }
}

export async function upsertCart(req: Request, res: Response) {
  try {
    const parsed = upsertCartSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.upsertCartItem(
      getCartKey(req),
      parsed.data.productId,
      parsed.data.quantity,
      {
        variantId: parsed.data.variantId || null,
        size: parsed.data.size || null,
        colour: parsed.data.colour || null,
      }
    );
    return sendSuccess(res, data, 'Cart updated.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to update cart.', 400);
  }
}

export async function clearCart(req: Request, res: Response) {
  try {
    const shopId = typeof req.query.shopId === 'string' ? req.query.shopId : undefined;
    const data = await marketplaceService.clearCart(getCartKey(req), shopId);
    return sendSuccess(res, data, 'Cart cleared.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to clear cart.', 400);
  }
}

export async function getWishlist(req: Request, res: Response) {
  try {
    const items = await marketplaceService.getWishlist(req.user!.id, req.authScope);
    return sendSuccess(res, { items });
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load wishlist.', err.statusCode || 400);
  }
}

export async function toggleWishlist(req: Request, res: Response) {
  try {
    const parsed = toggleWishlistSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.toggleWishlist(req.user!.id, parsed.data.productId, req.authScope);
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to toggle wishlist.', err.statusCode || 400);
  }
}

export async function getNotifications(req: Request, res: Response) {
  try {
    const data = await marketplaceService.listUserNotifications(req.user!.id, req.authScope);
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load notifications.', err.statusCode || 400);
  }
}

export async function markNotificationRead(req: Request, res: Response) {
  try {
    const data = await marketplaceService.markNotificationRead(req.user!.id, String(req.params.id));
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to mark notification read.', 400);
  }
}

export async function markAllNotificationsRead(req: Request, res: Response) {
  try {
    const data = await marketplaceService.markAllNotificationsRead(req.user!.id);
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to mark notifications read.', 400);
  }
}

export async function validateCoupon(req: Request, res: Response) {
  try {
    const parsed = validateCouponSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.validateCouponPublic(parsed.data);
    return sendSuccess(res, data, 'Coupon applied!');
  } catch (err: any) {
    return sendError(res, err.message || 'Invalid coupon.', 400);
  }
}

export async function createOrder(req: Request, res: Response) {
  try {
    const parsed = createMarketplaceOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const headerKey =
      (req.headers['x-idempotency-key'] as string | undefined) ||
      (req.headers['idempotency-key'] as string | undefined);
    const data = await marketplaceService.createMarketplaceOrder(
      req.user!.id,
      {
        ...parsed.data,
        idempotencyKey: parsed.data.idempotencyKey || headerKey || null,
      },
      {
        authScope: req.authScope,
        guestSessionId: req.guestSessionId,
        cartKey: getCartKey(req),
      }
    );
    return sendSuccess(res, data, 'Order placed successfully!', 201);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to place order.', err.statusCode || 400);
  }
}

export async function listOrders(req: Request, res: Response) {
  try {
    const orders = await marketplaceService.listCustomerOrders(
      req.user!.id,
      req.authScope,
      req.guestSessionId
    );
    return sendSuccess(res, {
      orders,
      sessionRestricted: req.authScope === 'MOBILE_GUEST',
    });
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load orders.', err.statusCode || 400);
  }
}

export async function getOrderDetail(req: Request, res: Response) {
  try {
    const data = await marketplaceService.getCustomerOrderDetail(
      req.user!.id,
      String(req.params.orderId),
      req.authScope,
      req.guestSessionId
    );
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Order not found.', err.statusCode || 404);
  }
}

export async function cancelOrder(req: Request, res: Response) {
  try {
    const parsed = cancelOrderSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.cancelCustomerOrder(
      req.user!.id,
      String(req.params.orderId),
      parsed.data.reason,
      req.authScope,
      req.guestSessionId
    );
    return sendSuccess(res, data, 'Order cancelled and stock restored.');
  } catch (err: any) {
    return sendError(res, err.message || 'Cannot cancel order.', err.statusCode || 400);
  }
}

export async function reorderOrder(req: Request, res: Response) {
  try {
    const data = await marketplaceService.reorderCustomerOrder(
      req.user!.id,
      String(req.params.orderId),
      req.authScope,
      req.guestSessionId,
      getCartKey(req)
    );
    return sendSuccess(res, data, 'Items added to your cart.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to reorder.', err.statusCode || 400);
  }
}

export async function requestRefund(req: Request, res: Response) {
  try {
    const parsed = refundRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.requestOrderRefund(
      req.user!.id,
      String(req.params.orderId),
      parsed.data,
      req.authScope,
      req.guestSessionId
    );
    return sendSuccess(res, data, 'Refund request submitted.', 201);
  } catch (err: any) {
    return sendError(res, err.message || 'Cannot submit refund request.', err.statusCode || 400);
  }
}

export async function createReview(req: Request, res: Response) {
  try {
    const parsed = createReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.submitReview(req.user!.id, parsed.data);
    return sendSuccess(res, data, 'Thank you for your review!', 201);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to submit review.', 400);
  }
}

export async function getRazorpayConfig(_req: Request, res: Response) {
  return sendSuccess(res, marketplaceService.getRazorpayConfig());
}

export async function createRazorpayOrder(req: Request, res: Response) {
  try {
    const parsed = createRazorpayOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.createRazorpayOrderForMarketplaceOrder(
      req.user!.id,
      parsed.data.orderId,
      req.authScope,
      req.guestSessionId
    );
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to create Razorpay order.', err.statusCode || 400);
  }
}

export async function verifyRazorpayPayment(req: Request, res: Response) {
  try {
    const parsed = verifyRazorpaySchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.verifyRazorpayPayment(req.user!.id, parsed.data);
    return sendSuccess(res, data, 'Payment verified successfully.');
  } catch (err: any) {
    return sendError(res, err.message || 'Payment verification failed.', err.statusCode || 400);
  }
}

export async function razorpayWebhook(req: Request, res: Response) {
  try {
    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    const rawBody = req.rawBody ?? (typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    const data = await marketplaceService.handleRazorpayWebhook(rawBody, signature);
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Webhook verification failed.', err.statusCode || 400);
  }
}

export async function submitSupport(req: Request, res: Response) {
  try {
    const parsed = createSupportInquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.submitSupportInquiry(req.user?.id, parsed.data);
    return sendSuccess(res, data, 'Your support ticket has been created successfully.', 201);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to submit support inquiry.', 400);
  }
}

export async function listMySupportTickets(req: Request, res: Response) {
  try {
    const data = await marketplaceService.listMySupportTickets(req.user!.id);
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load your support tickets.', err.statusCode || 500);
  }
}

export async function getMySupportTicketDetail(req: Request, res: Response) {
  try {
    const data = await marketplaceService.getMySupportTicketDetail(req.user!.id, req.params.ticketId as string);
    return sendSuccess(res, data);
  } catch (err: any) {
    return sendError(res, err.message || 'Ticket not found.', err.statusCode || 404);
  }
}

export async function replyToMySupportTicket(req: Request, res: Response) {
  try {
    const parsed = userTicketReplySchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.flatten().fieldErrors);
    }
    const data = await marketplaceService.replyToMySupportTicket(
      req.user!.id,
      req.user!.name || 'User',
      req.params.ticketId as string,
      parsed.data.text
    );
    return sendSuccess(res, data, 'Reply added successfully.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to send reply.', err.statusCode || 400);
  }
}

export async function reopenMySupportTicket(req: Request, res: Response) {
  try {
    const data = await marketplaceService.reopenMySupportTicket(
      req.user!.id,
      req.user!.name || 'User',
      req.params.ticketId as string
    );
    return sendSuccess(res, data, 'Ticket reopened successfully.');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to reopen ticket.', err.statusCode || 400);
  }
}
