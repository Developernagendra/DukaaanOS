import { Router } from 'express';
import * as controller from './marketplace.controller.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { checkoutLimiter } from '../../middleware/rateLimiters.js';

export const marketplaceRouter = Router();

const publicCache = (maxAgeSeconds: number, swrSeconds: number) =>
  (_req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => {
    res.setHeader('Cache-Control', `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${swrSeconds}`);
    next();
  };

// Public storefront discovery (cached safely — never caches private/auth endpoints)
marketplaceRouter.get('/home', publicCache(60, 300), controller.getHome);
marketplaceRouter.get('/plans', publicCache(60, 300), controller.listPlans);
marketplaceRouter.get('/featured-shops', publicCache(30, 120), controller.listFeaturedShops);
marketplaceRouter.get('/shops', publicCache(30, 120), controller.listShops);
marketplaceRouter.get('/shops/:shopId', publicCache(30, 120), controller.getShopDetail);
marketplaceRouter.get('/products', publicCache(30, 120), controller.listProducts);
marketplaceRouter.get('/products/:productId', publicCache(30, 120), controller.getProductDetail);
marketplaceRouter.post('/support', optionalAuth, controller.submitSupport);
marketplaceRouter.get('/support/my-tickets', requireAuth, controller.listMySupportTickets);
marketplaceRouter.get('/support/my-tickets/:ticketId', requireAuth, controller.getMySupportTicketDetail);
marketplaceRouter.post('/support/my-tickets/:ticketId/reply', requireAuth, controller.replyToMySupportTicket);
marketplaceRouter.post('/support/my-tickets/:ticketId/reopen', requireAuth, controller.reopenMySupportTicket);

// Razorpay public config + webhook
marketplaceRouter.get('/payments/razorpay/config', controller.getRazorpayConfig);
marketplaceRouter.post('/payments/razorpay/webhook', controller.razorpayWebhook);

// Authenticated customer endpoints
marketplaceRouter.get('/account', requireAuth, controller.getAccount);
marketplaceRouter.patch('/account', requireAuth, controller.updateAccount);

marketplaceRouter.get('/cart', requireAuth, controller.getCart);
marketplaceRouter.put('/cart', requireAuth, controller.upsertCart);
marketplaceRouter.delete('/cart', requireAuth, controller.clearCart);

marketplaceRouter.get('/wishlist', requireAuth, controller.getWishlist);
marketplaceRouter.post('/wishlist/toggle', requireAuth, controller.toggleWishlist);

marketplaceRouter.get('/notifications', requireAuth, controller.getNotifications);
marketplaceRouter.patch('/notifications/read-all', requireAuth, controller.markAllNotificationsRead);
marketplaceRouter.patch('/notifications/:id/read', requireAuth, controller.markNotificationRead);

marketplaceRouter.post('/coupons/validate', requireAuth, controller.validateCoupon);

marketplaceRouter.post('/orders', requireAuth, checkoutLimiter, controller.createOrder);
marketplaceRouter.get('/orders', requireAuth, controller.listOrders);
marketplaceRouter.get('/orders/:orderId', requireAuth, controller.getOrderDetail);
marketplaceRouter.post('/orders/:orderId/cancel', requireAuth, controller.cancelOrder);
marketplaceRouter.post('/orders/:orderId/reorder', requireAuth, controller.reorderOrder);
marketplaceRouter.post('/orders/:orderId/refund', requireAuth, controller.requestRefund);

marketplaceRouter.post('/reviews', requireAuth, controller.createReview);

marketplaceRouter.post('/payments/razorpay/order', requireAuth, controller.createRazorpayOrder);
marketplaceRouter.post('/payments/razorpay/verify', requireAuth, controller.verifyRazorpayPayment);
