import { Request, Response } from 'express';
import { createShopSchema, updateShopSchema, updateShopStatusSchema, addStaffSchema } from './shops.validation.js';
import * as shopsService from './shops.service.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

export async function createShop(req: Request, res: Response) {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }

    const parseResult = createShopSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const shop = await shopsService.createShop(req.user.id, parseResult.data);
    return sendSuccess(res, shop, 'Shop created successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to create shop', 400);
  }
}

export async function listShops(req: Request, res: Response) {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }

    const shops = await shopsService.getUserShops(req.user.id);
    return sendSuccess(res, shops, 'Shops retrieved successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to fetch shops', 500);
  }
}

export async function getShop(req: Request, res: Response) {
  try {
    const shopId = req.params.id as string;
    const shop = await shopsService.getShopDetails(shopId);
    return sendSuccess(res, shop, 'Shop details retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to get shop', 404);
  }
}

export async function updateShop(req: Request, res: Response) {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }

    const shopId = req.params.id as string;
    const parseResult = updateShopSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const updated = await shopsService.updateShopProfile(shopId, req.user.id, parseResult.data);
    return sendSuccess(res, updated, 'Shop profile updated successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update shop', 400);
  }
}

export async function updateShopStatus(req: Request, res: Response) {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }

    const shopId = req.params.id as string;
    const parseResult = updateShopStatusSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const updated = await shopsService.updateShopAvailability(shopId, req.user.id, parseResult.data.isOpen);
    return sendSuccess(res, updated, `Shop is now ${updated.isOpen ? 'OPEN' : 'CLOSED'}`);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update shop status', 400);
  }
}

export async function listMembers(req: Request, res: Response) {
  try {
    const shopId = req.params.id as string;
    const members = await shopsService.listShopMembers(shopId);
    return sendSuccess(res, members, 'Staff list retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list members', 500);
  }
}

export async function addStaff(req: Request, res: Response) {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }

    const shopId = req.params.id as string;
    const parseResult = addStaffSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const member = await shopsService.addStaffMember(shopId, req.user.id, parseResult.data);
    return sendSuccess(res, member, 'Staff added successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to add staff', 400);
  }
}

export async function getDashboardStats(req: Request, res: Response) {
  try {
    const shopId = req.params.id as string;
    const stats = await shopsService.getShopDashboardStats(shopId);
    return sendSuccess(res, stats, 'Dashboard stats retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to get stats', 500);
  }
}

export async function getSubscriptionOverview(req: Request, res: Response) {
  try {
    const shopId = req.params.id as string;
    const data = await shopsService.getShopSubscriptionOverview(shopId);
    return sendSuccess(res, data, 'Shop subscription overview retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to load subscription details', 500);
  }
}

