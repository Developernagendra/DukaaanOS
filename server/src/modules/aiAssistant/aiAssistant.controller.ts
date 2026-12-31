import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';
import * as service from './aiAssistant.service.js';
import { buildShopBusinessContext } from './businessContext.service.js';
import { getShopAiUsageSummary } from './aiUsage.service.js';
import { chatRequestSchema, insightsQuerySchema } from './aiAssistant.validation.js';

export async function getStatus(req: Request, res: Response) {
  try {
    const data = await service.getStatus(req.shop?.id);
    return sendSuccess(res, data, 'AI Assistant status loaded');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load AI status', 500);
  }
}

export async function getUsage(req: Request, res: Response) {
  try {
    const shopId = req.shop?.id;
    if (!shopId) return sendError(res, 'Authenticated shop context required.', 400);
    const data = await getShopAiUsageSummary(shopId);
    return sendSuccess(res, data, 'AI usage summary loaded');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load AI usage', 500);
  }
}

export async function getInsights(req: Request, res: Response) {
  try {
    const shopId = req.shop?.id;
    if (!shopId) {
      return sendError(res, 'Authenticated shop context required.', 400);
    }
    const parsed = insightsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(res, 'Invalid reporting period.', 400, parsed.error.flatten());
    }
    const data = await buildShopBusinessContext(shopId, parsed.data.period);
    return sendSuccess(res, data, 'Verified business insights loaded');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to calculate business insights', err.statusCode || 500);
  }
}

export async function listConversations(req: Request, res: Response) {
  try {
    const shopId = req.shop?.id;
    const userId = req.user?.id || req.user?._id;
    if (!shopId || !userId) {
      return sendError(res, 'Authenticated shop context required.', 400);
    }
    const data = await service.listConversations(shopId, userId);
    return sendSuccess(res, data, 'Conversations loaded');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load conversations', 500);
  }
}

export async function getConversation(req: Request, res: Response) {
  try {
    const shopId = req.shop?.id;
    const userId = req.user?.id || req.user?._id;
    if (!shopId || !userId) {
      return sendError(res, 'Authenticated shop context required.', 400);
    }
    const data = await service.getConversation(shopId, userId, String(req.params.id));
    return sendSuccess(res, data, 'Conversation loaded');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to load conversation', err.statusCode || 500);
  }
}

export async function deleteConversation(req: Request, res: Response) {
  try {
    const shopId = req.shop?.id;
    const userId = req.user?.id || req.user?._id;
    if (!shopId || !userId) {
      return sendError(res, 'Authenticated shop context required.', 400);
    }
    const data = await service.deleteConversation(shopId, userId, String(req.params.id));
    return sendSuccess(res, data, 'Conversation deleted');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to delete conversation', err.statusCode || 500);
  }
}

export async function chat(req: Request, res: Response) {
  try {
    const shopId = req.shop?.id;
    const userId = req.user?.id || req.user?._id;
    if (!shopId || !userId) {
      return sendError(res, 'Authenticated shop context required.', 400);
    }
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 'Invalid message request.', 400, parsed.error.flatten());
    }
    const data = await service.handleChat({
      shopId,
      userId,
      message: parsed.data.message,
      conversationId: parsed.data.conversationId || null,
      language: parsed.data.language,
      period: parsed.data.period,
    });
    return sendSuccess(res, data, 'AI response generated');
  } catch (err: any) {
    return sendError(res, err.message || 'Failed to process AI request', err.statusCode || 500);
  }
}
