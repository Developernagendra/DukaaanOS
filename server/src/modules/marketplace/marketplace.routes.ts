import { Router } from 'express';
import * as controller from './marketplace.controller.js';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { checkoutLimiter } from '../../middleware/rateLimiters.js';

export const marketplaceRouter = Router();

// Public storefront discovery
marketplaceRouter.get('/home', (_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  next();
}, controller.getHome);
marketplaceRouter.get('/plans', (_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  next();
}, controller.listPlans);
marketplaceRouter.get('/featured-shops', controller.listFeaturedShops);
marketplaceRouter.get('/shops', controller.listShops);
marketplaceRouter.get('/shops/:shopId', controller.getShopDetail);
marketplaceRouter.get('/products', controller.listProducts);
marketplaceRouter.get('/products/:productId', controller.getProductDetail);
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
