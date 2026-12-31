import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimiters.js';
import { requireSuperAdmin } from './founder.middleware.js';
import * as founderController from './founder.controller.js';
import { getAdminAiUsageOverview } from '../aiAssistant/aiUsage.service.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

export const founderRouter = Router();

// ==========================================
// 1. Unauthenticated Platform Founder Auth
// ==========================================
founderRouter.post('/auth/login', authLimiter, founderController.login);
founderRouter.post('/login', authLimiter, founderController.login);
founderRouter.post('/auth/setup', authLimiter, founderController.setup);
founderRouter.post('/setup', authLimiter, founderController.setup);
founderRouter.post('/setup-initial', authLimiter, founderController.setup);
founderRouter.post('/auth/logout', founderController.logout);
founderRouter.post('/logout', founderController.logout);

// ==========================================
// 2. Protected Founder Super Admin Endpoints
// ==========================================
founderRouter.use(requireAuth);
founderRouter.use(requireSuperAdmin);

// Cache-Control: Private, no-cache for sensitive administrative data
founderRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Identity & Session Restoration (Supports both /auth/me and /me)
founderRouter.get('/auth/me', founderController.getMe);
founderRouter.get('/me', founderController.getMe);

// Dashboard Overview (Supports both /dashboard and /dashboard/overview)
founderRouter.get('/dashboard', founderController.getDashboardOverview);
founderRouter.get('/dashboard/overview', founderController.getDashboardOverview);

// Shop and Tenant Management
founderRouter.get('/shops', founderController.listShops);
founderRouter.get('/shops/:id', founderController.getShopDetail);
founderRouter.patch('/shops/:id/status', founderController.updateShopStatus);

// Shop Owners Management
founderRouter.get('/owners', founderController.listOwners);
founderRouter.get('/owners/:id', founderController.getOwnerDetail);
founderRouter.patch('/owners/:id/status', founderController.updateOwnerStatus);

// Platform Operations & Unified Activity Feed
founderRouter.get('/activity', founderController.getPlatformActivity);
founderRouter.get('/operations/activity', founderController.getPlatformActivity);

// Subscription Plans
founderRouter.get('/plans', founderController.listPlans);
founderRouter.post('/plans', founderController.createPlan);
founderRouter.patch('/plans/:id', founderController.updatePlan);

// Subscriptions
founderRouter.get('/subscriptions', founderController.listSubscriptions);
founderRouter.patch('/subscriptions/:id', founderController.updateSubscription);

// Platform Revenue & Payments (Supports both /revenue/payments and /payments)
founderRouter.get('/revenue/payments', founderController.listPlatformPayments);
founderRouter.get('/payments', founderController.listPlatformPayments);
founderRouter.post('/revenue/payments', founderController.recordPlatformPayment);
founderRouter.post('/payments', founderController.recordPlatformPayment);

// Platform Business Analytics
founderRouter.get('/analytics', founderController.getAnalytics);

// AI Assistant Usage Monitoring (metrics only — never exposes shop transcripts)
founderRouter.get('/ai-usage', async (req, res) => {
  try {
    const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : undefined;
    const data = await getAdminAiUsageOverview(month);
    return sendSuccess(res, data, 'AI usage overview loaded');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load AI usage overview', 500);
  }
});

// Security Center & Audit Logs (Supports both /security/audit-logs and /security/logs)
founderRouter.get('/security/audit-logs', founderController.getSecurityAuditLogs);
founderRouter.get('/security/logs', founderController.getSecurityAuditLogs);

// Support & Customer Success
founderRouter.get('/support/tickets', founderController.listSupportTickets);
founderRouter.get('/support/tickets/:id', founderController.getTicketDetail);
founderRouter.post('/support/tickets/:id/reply', founderController.addTicketReply);
founderRouter.post('/support/tickets/:id/messages', founderController.addTicketReply);
founderRouter.patch('/support/tickets/:id/status', founderController.updateTicketStatus);
founderRouter.patch('/support/tickets/:id', founderController.updateTicketStatus);

// Platform Global Settings & SMS OTP Infrastructure
founderRouter.get('/settings', founderController.getPlatformSettings);
founderRouter.patch('/settings', founderController.updatePlatformSettings);
founderRouter.get('/sms/config', founderController.getSmsConfig);
founderRouter.patch('/sms/provider', founderController.updateSmsProvider);
founderRouter.post('/sms/test', founderController.sendTestSms);

// Marketplace Verification, Moderation, Orders, Refunds & Coupons
founderRouter.get('/moderation/overview', founderController.getModerationOverview);
founderRouter.get('/featured-shops', founderController.listFeaturedShops);
founderRouter.patch('/featured-shops/reorder', founderController.reorderFeaturedShops);
founderRouter.patch('/shops/:shopId/feature', founderController.featureShop);
founderRouter.patch('/shops/:shopId/unfeature', founderController.unfeatureShop);
founderRouter.patch('/shops/:id/verification', founderController.verifyAndFeatureShop);
founderRouter.get('/products', founderController.listMarketplaceProducts);
founderRouter.patch('/products/:id/moderation', founderController.moderateMarketplaceProduct);
founderRouter.get('/orders', founderController.listMarketplaceOrders);
founderRouter.patch('/orders/:id', founderController.updateMarketplaceOrder);
founderRouter.get('/refunds', founderController.listRefunds);
founderRouter.patch('/refunds/:id', founderController.resolveRefund);
founderRouter.get('/coupons', founderController.listCoupons);
founderRouter.post('/coupons', founderController.createCoupon);
founderRouter.patch('/coupons/:id', founderController.updateCoupon);
founderRouter.delete('/coupons/:id', founderController.deleteCoupon);

// Admin-Approved Catalogue Image Library
founderRouter.get('/catalog-images', founderController.listCatalogImages);
founderRouter.post('/catalog-images', founderController.createCatalogImage);
founderRouter.delete('/catalog-images/:id', founderController.deleteCatalogImage);
