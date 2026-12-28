import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';
import * as founderService from './founder.service.js';
import * as mediaService from '../media/media.service.js';
import { catalogImageCreateSchema } from '../media/media.validation.js';
import {
  founderLoginSchema,
  setupFounderSchema,
  updateShopStatusSchema,
  updateOwnerStatusSchema,
  createPlanSchema,
  updatePlanSchema,
  updateSubscriptionSchema,
  recordPlatformPaymentSchema,
  ticketReplySchema,
  ticketStatusUpdateSchema,
  updatePlatformSettingsSchema,
  verifyShopSchema,
  moderateProductSchema,
  adminUpdateOrderStatusSchema,
  adminResolveRefundSchema,
  adminCreateCouponSchema,
  adminUpdateCouponSchema,
  updateSmsProviderSchema,
  sendTestSmsSchema,
} from './founder.validation.js';

export async function login(req: Request, res: Response) {
  try {
    const parseResult = founderLoginSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.loginFounder(parseResult.data);

    res.cookie('dukaanos_token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return sendSuccess(res, result, 'Founder authentication successful');
  } catch (error: any) {
    return sendError(res, error.message || 'Founder login failed', 401);
  }
}

export async function setup(req: Request, res: Response) {
  try {
    const parseResult = setupFounderSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.setupInitialFounder(parseResult.data);
    return sendSuccess(res, result, result.message, 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Founder setup failed', 400);
  }
}

export async function getMe(req: Request, res: Response) {
  try {
    if (!req.user) {
      return sendError(res, 'Authentication required before verifying platform administrative privileges.', 401);
    }

    const user = await founderService.getCurrentFounder(req.user.id);
    return sendSuccess(
      res,
      {
        user,
        ...user,
      },
      'Founder session verified successfully'
    );
  } catch (error: any) {
    const status = error.message?.includes('Access denied') ? 403 : error.message?.includes('not found') ? 401 : 500;
    return sendError(res, error.message || 'Failed to verify founder session', status);
  }
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie('dukaanos_token');
  return sendSuccess(res, null, 'Founder logged out successfully');
}

export async function getDashboardOverview(_req: Request, res: Response) {
  try {
    const result = await founderService.getDashboardOverview();
    return sendSuccess(res, result, 'Platform overview retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch platform metrics', 500);
  }
}

export async function listShops(req: Request, res: Response) {
  try {
    const result = await founderService.listShops(req.query as any);
    return sendSuccess(res, result, 'Shops list retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch shops', 500);
  }
}

export async function getShopDetail(req: Request, res: Response) {
  try {
    const shopId = req.params.id as string;
    const result = await founderService.getShopDetail(shopId);
    return sendSuccess(res, result, 'Shop detail retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Shop not found', 404);
  }
}

export async function updateShopStatus(req: Request, res: Response) {
  try {
    const shopId = req.params.id as string;
    const parseResult = updateShopStatusSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.updateShopStatus(shopId, req.user!.id, parseResult.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update shop status', 400);
  }
}

export async function listPlans(_req: Request, res: Response) {
  try {
    const result = await founderService.listPlans();
    return sendSuccess(res, result, 'Subscription plans retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch plans', 500);
  }
}

export async function createPlan(req: Request, res: Response) {
  try {
    const parseResult = createPlanSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.createPlan(req.user!.id, parseResult.data);
    return sendSuccess(res, result, 'Subscription plan created', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to create plan', 400);
  }
}

export async function updatePlan(req: Request, res: Response) {
  try {
    const planId = req.params.id as string;
    const parseResult = updatePlanSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.updatePlan(planId, req.user!.id, parseResult.data);
    return sendSuccess(res, result, 'Subscription plan updated');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update plan', 400);
  }
}

export async function listSubscriptions(req: Request, res: Response) {
  try {
    const result = await founderService.listSubscriptions(req.query as any);
    return sendSuccess(res, result, 'Subscriptions retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list subscriptions', 500);
  }
}

export async function updateSubscription(req: Request, res: Response) {
  try {
    const subscriptionId = req.params.id as string;
    const parseResult = updateSubscriptionSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.updateShopSubscription(subscriptionId, req.user!.id, parseResult.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update subscription', 400);
  }
}

export async function listPlatformPayments(req: Request, res: Response) {
  try {
    const result = await founderService.listPlatformPayments(req.query as any);
    return sendSuccess(res, result, 'Platform payments retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch payments', 500);
  }
}

export async function recordPlatformPayment(req: Request, res: Response) {
  try {
    const parseResult = recordPlatformPaymentSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.recordPlatformPayment(req.user!.id, parseResult.data);
    return sendSuccess(res, result, result.message, 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to record payment', 400);
  }
}

export async function getAnalytics(req: Request, res: Response) {
  try {
    const timeframe = typeof req.query.timeframe === 'string' ? req.query.timeframe : undefined;
    const result = await founderService.getAnalytics(timeframe);
    return sendSuccess(res, result, 'Platform analytics retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch analytics', 500);
  }
}

export async function getSecurityAuditLogs(req: Request, res: Response) {
  try {
    const result = await founderService.getSecurityAuditLogs(req.query as any);
    return sendSuccess(res, result, 'Security audit logs retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch audit logs', 500);
  }
}

export async function listSupportTickets(req: Request, res: Response) {
  try {
    const result = await founderService.listSupportTickets(req.query as any);
    return sendSuccess(res, result, 'Support tickets retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch tickets', 500);
  }
}

export async function getTicketDetail(req: Request, res: Response) {
  try {
    const ticketId = req.params.id as string;
    const result = await founderService.getTicketDetail(ticketId);
    return sendSuccess(res, result, 'Ticket detail retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Ticket not found', 404);
  }
}

export async function addTicketReply(req: Request, res: Response) {
  try {
    const ticketId = req.params.id as string;
    const parseResult = ticketReplySchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.addTicketReply(ticketId, req.user!, parseResult.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to reply to ticket', 400);
  }
}

export async function updateTicketStatus(req: Request, res: Response) {
  try {
    const ticketId = req.params.id as string;
    const parseResult = ticketStatusUpdateSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.updateTicketStatus(ticketId, parseResult.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update ticket status', 400);
  }
}

export async function getPlatformSettings(_req: Request, res: Response) {
  try {
    const result = await founderService.getPlatformSettings();
    return sendSuccess(res, result, 'Platform settings retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch platform settings', 500);
  }
}

export async function updatePlatformSettings(req: Request, res: Response) {
  try {
    const parseResult = updatePlatformSettingsSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.updatePlatformSettings(req.user!.id, parseResult.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update platform settings', 400);
  }
}

export async function listOwners(req: Request, res: Response) {
  try {
    const result = await founderService.listOwners(req.query as any);
    return sendSuccess(res, result, 'Shop owners retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve shop owners', 500);
  }
}

export async function getOwnerDetail(req: Request, res: Response) {
  try {
    const result = await founderService.getOwnerDetail(req.params.id as string);
    return sendSuccess(res, result, 'Shop owner profile retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve shop owner details', 404);
  }
}

export async function updateOwnerStatus(req: Request, res: Response) {
  try {
    const parseResult = updateOwnerStatusSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const result = await founderService.updateOwnerStatus(req.user!.id, req.params.id as string, parseResult.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update shop owner status', 400);
  }
}

export async function getPlatformActivity(req: Request, res: Response) {
  try {
    const result = await founderService.getPlatformActivity(req.query as any);
    return sendSuccess(res, result, 'Platform operational activity retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to retrieve platform operational activity', 500);
  }
}

export async function verifyAndFeatureShop(req: Request, res: Response) {
  try {
    const parsed = verifyShopSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 'Validation error', 400, parsed.error.format());
    const result = await founderService.verifyAndFeatureShop(req.user!.id, req.params.id as string, parsed.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update shop moderation settings', error.statusCode || 400);
  }
}

export async function getModerationOverview(_req: Request, res: Response) {
  try {
    const result = await founderService.getModerationOverview();
    return sendSuccess(res, result, 'Approvals & catalog overview retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load moderation overview', 500);
  }
}

export async function listMarketplaceProducts(req: Request, res: Response) {
  try {
    const result = await founderService.listMarketplaceProductsAdmin(req.query as any);
    return sendSuccess(res, result);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list products', 500);
  }
}

export async function moderateMarketplaceProduct(req: Request, res: Response) {
  try {
    const parsed = moderateProductSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 'Validation error', 400, parsed.error.format());
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const result = await founderService.moderateMarketplaceProduct(req.user!.id, req.params.id as string, {
      ...parsed.data,
      reason,
    });
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to moderate product', error.statusCode || 400);
  }
}

export async function listMarketplaceOrders(req: Request, res: Response) {
  try {
    const result = await founderService.listMarketplaceOrdersAdmin(req.query as any);
    return sendSuccess(res, result);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list orders', 500);
  }
}

export async function updateMarketplaceOrder(req: Request, res: Response) {
  try {
    const parsed = adminUpdateOrderStatusSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 'Validation error', 400, parsed.error.format());
    const result = await founderService.updateMarketplaceOrderAdmin(req.user!.id, req.params.id as string, parsed.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update order', 400);
  }
}

export async function listRefunds(req: Request, res: Response) {
  try {
    const result = await founderService.listRefundsAdmin(req.query as any);
    return sendSuccess(res, result);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch refunds', 500);
  }
}

export async function resolveRefund(req: Request, res: Response) {
  try {
    const parsed = adminResolveRefundSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 'Validation error', 400, parsed.error.format());
    const result = await founderService.resolveRefundAdmin(req.user!.id, req.params.id as string, parsed.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to resolve refund', 400);
  }
}

export async function listCoupons(_req: Request, res: Response) {
  try {
    const result = await founderService.listCouponsAdmin();
    return sendSuccess(res, result);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list coupons', 500);
  }
}

export async function createCoupon(req: Request, res: Response) {
  try {
    const parsed = adminCreateCouponSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 'Validation error', 400, parsed.error.format());
    const result = await founderService.createCouponAdmin(req.user!.id, parsed.data);
    return sendSuccess(res, result, result.message, 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to create coupon', 400);
  }
}

export async function updateCoupon(req: Request, res: Response) {
  try {
    const parsed = adminUpdateCouponSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 'Validation error', 400, parsed.error.format());
    const result = await founderService.updateCouponAdmin(req.user!.id, req.params.id as string, parsed.data);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update coupon', 400);
  }
}

export async function deleteCoupon(req: Request, res: Response) {
  try {
    const result = await founderService.deleteCouponAdmin(req.user!.id, req.params.id as string);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to delete coupon', 400);
  }
}

export async function getSmsConfig(_req: Request, res: Response) {
  try {
    const result = await founderService.getSmsDashboardData();
    return sendSuccess(res, result);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load SMS configuration', 500);
  }
}

export async function updateSmsProvider(req: Request, res: Response) {
  try {
    const parsed = updateSmsProviderSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 'Validation error', 400, parsed.error.format());
    const result = await founderService.updateSmsProviderAdmin(req.user!.id, parsed.data.smsProvider);
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update SMS provider', 400);
  }
}

export async function sendTestSms(req: Request, res: Response) {
  try {
    const parsed = sendTestSmsSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 'Validation error', 400, parsed.error.format());
    const result = await founderService.sendAdminTestSms(
      req.user!.id,
      parsed.data.phone,
      req.ip || null
    );
    return sendSuccess(res, result, result.message);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to send test SMS', error.statusCode || 400);
  }
}

export async function listCatalogImages(req: Request, res: Response) {
  try {
    const data = await mediaService.listApprovedCatalogImages({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
    });
    return sendSuccess(res, data, 'Approved catalog images retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list catalog images', 500);
  }
}

export async function createCatalogImage(req: Request, res: Response) {
  try {
    const parsed = catalogImageCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Validation error', 400, parsed.error.format());
    }
    const created = await mediaService.createApprovedCatalogImage(req.user!.id, parsed.data);
    return sendSuccess(res, created, 'Catalog image added to approved library', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to add catalog image', 400);
  }
}

export async function deleteCatalogImage(req: Request, res: Response) {
  try {
    const result = await mediaService.deleteApprovedCatalogImage(req.params.id as string);
    return sendSuccess(res, result, 'Catalog image removed from approved library');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to delete catalog image', 404);
  }
}

export async function listFeaturedShops(req: Request, res: Response) {
  try {
    const data = await founderService.listFeaturedShopsAdmin({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      city: typeof req.query.city === 'string' ? req.query.city : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    });
    return sendSuccess(res, data, 'Featured shops management data retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load featured shops', error.statusCode || 500);
  }
}

export async function featureShop(req: Request, res: Response) {
  try {
    const shopId = req.params.shopId as string || req.params.id as string;
    const order = req.body?.featuredOrder !== undefined ? Number(req.body.featuredOrder) : undefined;
    const data = await founderService.featureShopAdmin(req.user!.id, shopId, order);
    return sendSuccess(res, data, 'Shop featured successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to feature shop', error.statusCode || 400);
  }
}

export async function unfeatureShop(req: Request, res: Response) {
  try {
    const shopId = req.params.shopId as string || req.params.id as string;
    const data = await founderService.unfeatureShopAdmin(req.user!.id, shopId);
    return sendSuccess(res, data, 'Shop removed from featured list');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to unfeature shop', error.statusCode || 400);
  }
}

export async function reorderFeaturedShops(req: Request, res: Response) {
  try {
    const orderedShopIds = Array.isArray(req.body?.orderedShopIds) ? req.body.orderedShopIds : [];
    const data = await founderService.reorderFeaturedShopsAdmin(req.user!.id, orderedShopIds);
    return sendSuccess(res, data, 'Featured shops order updated');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to reorder featured shops', error.statusCode || 400);
  }
}
