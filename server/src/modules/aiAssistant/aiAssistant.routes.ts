import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as controller from './aiAssistant.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';

export const aiAssistantRouter = Router();

const aiChatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many AI Assistant requests. Please wait a minute before asking again.',
  },
});

const allowedRoles = ['OWNER', 'MANAGER', 'REPORTS_VIEWER'] as const;

aiAssistantRouter.use(requireAuth, requireShopAccess([...allowedRoles]));

aiAssistantRouter.get('/status', controller.getStatus);
aiAssistantRouter.get('/usage', controller.getUsage);
aiAssistantRouter.get('/insights', controller.getInsights);
aiAssistantRouter.get('/conversations', controller.listConversations);
aiAssistantRouter.get('/conversations/:id', controller.getConversation);
aiAssistantRouter.delete('/conversations/:id', controller.deleteConversation);
aiAssistantRouter.post('/chat', aiChatLimiter, controller.chat);
