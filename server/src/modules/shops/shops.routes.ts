import { Router } from 'express';
import * as shopsController from './shops.controller.js';
import * as ordersController from '../orders/orders.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const shopsRouter = Router();

// Create new shop or list user's shops
shopsRouter.post('/', requireAuth, shopsController.createShop);
shopsRouter.get('/', requireAuth, shopsController.listShops);

// Specific shop routes protected by tenant isolation and RBAC
shopsRouter.get('/:id', requireAuth, requireShopAccess(), requirePermission('settings:view'), shopsController.getShop);
shopsRouter.get('/:id/subscription', requireAuth, requireShopAccess(), requirePermission('settings:view'), shopsController.getSubscriptionOverview);
shopsRouter.get('/:id/stats', requireAuth, requireShopAccess(), requirePermission('dashboard:view'), shopsController.getDashboardStats);
shopsRouter.patch('/:id', requireAuth, requireShopAccess(), requirePermission('settings:write'), shopsController.updateShop);
shopsRouter.patch('/:id/status', requireAuth, requireShopAccess(), requirePermission('orders:manage'), shopsController.updateShopStatus);

shopsRouter.get('/:id/members', requireAuth, requireShopAccess(), requirePermission('staff:view'), shopsController.listMembers);
shopsRouter.post('/:id/members', requireAuth, requireShopAccess(), requirePermission('staff:manage'), shopsController.addStaff);

// Shop Marketplace Orders, Coupons & Refunds
shopsRouter.get('/:id/orders', requireAuth, requireShopAccess(), requirePermission('orders:view'), ordersController.listOrders);
shopsRouter.get('/:id/orders/:orderId', requireAuth, requireShopAccess(), requirePermission('orders:view'), ordersController.getOrder);
shopsRouter.post('/:id/orders/:orderId/acknowledge', requireAuth, requireShopAccess(), requirePermission('orders:manage'), ordersController.acknowledgeOrder);
shopsRouter.patch('/:id/orders/:orderId/status', requireAuth, requireShopAccess(), requirePermission('orders:manage'), ordersController.updateOrderStatus);

shopsRouter.get('/:id/coupons', requireAuth, requireShopAccess(), requirePermission('settings:view'), ordersController.listCoupons);
shopsRouter.post('/:id/coupons', requireAuth, requireShopAccess(), requirePermission('settings:write'), ordersController.createCoupon);
shopsRouter.delete('/:id/coupons/:couponId', requireAuth, requireShopAccess(), requirePermission('settings:write'), ordersController.deleteCoupon);

shopsRouter.get('/:id/refunds', requireAuth, requireShopAccess(), requirePermission('orders:view'), ordersController.listRefunds);
shopsRouter.patch('/:id/refunds/:refundId', requireAuth, requireShopAccess(), requirePermission('orders:manage'), ordersController.resolveRefund);
