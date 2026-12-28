import { Request, Response, NextFunction } from 'express';
import { Role, ShopModel, ShopMemberModel } from '../models/index.js';
import { sendError } from '../utils/apiResponse.js';

export function requireShopAccess(allowedRoles?: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return sendError(res, 'Authentication required before verifying shop access.', 401);
      }

      // Shop ID can come from request header, route params (:shopId), or :id on /shops routes
      const shopId = (req.headers['x-shop-id'] ||
        req.params.shopId ||
        (req.baseUrl.includes('/shops') ? req.params.id : undefined)) as string | undefined;

      if (!shopId) {
        return sendError(res, 'Shop ID is required for tenant context.', 400);
      }

      // SuperAdmin override for platform maintenance
      if (req.user.isSuperAdmin) {
        const shop = await ShopModel.findById(shopId).lean();
        if (!shop) {
          return sendError(res, 'Shop not found.', 404);
        }
        const formattedShop = { ...shop, id: (shop as any)._id };
        req.shop = formattedShop;
        req.activeRole = 'OWNER';
        return next();
      }

      // Check user's active membership in this specific shop
      const membership = await ShopMemberModel.findOne({
        shopId,
        userId: req.user.id || req.user._id,
      }).lean();

      if (!membership || membership.status !== 'ACTIVE') {
        return sendError(res, 'Access denied. You are not an active member of this shop.', 403);
      }

      const shop = await ShopModel.findById(shopId).lean();
      if (!shop) {
        return sendError(res, 'Associated shop not found.', 404);
      }

      if (shop.isSuspended) {
        return sendError(res, 'This shop account has been suspended. Please contact support.', 403);
      }

      // Role authorization check
      if (allowedRoles && allowedRoles.length > 0) {
        // OWNER always has full access
        if (membership.role !== 'OWNER' && !allowedRoles.includes(membership.role)) {
          return sendError(res, 'You do not have the required permissions for this action.', 403);
        }
      }

      const formattedShop = { ...shop, id: (shop as any)._id };
      const formattedMember = { ...membership, id: (membership as any)._id, shop: formattedShop };

      req.shop = formattedShop;
      req.shopMember = formattedMember;
      req.membership = formattedMember;
      req.activeRole = membership.role;
      return next();
    } catch (error) {
      return sendError(res, 'Error verifying shop tenant access.', 500);
    }
  };
}
