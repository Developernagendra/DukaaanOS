import { Request, Response } from 'express';
import {
  addStaffSchema,
  updateStaffRoleSchema,
  updateStaffStatusSchema,
} from './staff.validation.js';
import * as staffService from './staff.service.js';
import { sendSuccess, sendError } from '../../utils/apiResponse.js';

/**
 * GET /api/v1/staff - List all staff members
 */
export async function listStaff(req: Request, res: Response) {
  try {
    if (!req.shop) return sendError(res, 'Shop context required', 400);
    const staff = await staffService.listStaff(req.shop.id);
    return sendSuccess(res, staff, 'Staff list retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to list staff', 500);
  }
}

/**
 * GET /api/v1/staff/:memberId - Get staff detail
 */
export async function getStaffDetail(req: Request, res: Response) {
  try {
    if (!req.shop) return sendError(res, 'Shop context required', 400);
    const memberId = Array.isArray(req.params.memberId) ? req.params.memberId[0] : req.params.memberId;
    const detail = await staffService.getStaffDetail(req.shop.id, memberId);
    return sendSuccess(res, detail, 'Staff detail retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Staff member not found', 404);
  }
}

/**
 * POST /api/v1/staff - Add new staff member
 */
export async function addStaff(req: Request, res: Response) {
  try {
    if (!req.user || !req.shop) return sendError(res, 'Auth/Shop context required', 400);

    const parseResult = addStaffSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const member = await staffService.addStaff(req.shop.id, req.user.id, parseResult.data);
    return sendSuccess(res, member, 'Staff member added successfully', 201);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to add staff', 400);
  }
}

/**
 * PATCH /api/v1/staff/:memberId/role - Update staff role
 */
export async function updateRole(req: Request, res: Response) {
  try {
    if (!req.user || !req.shop) return sendError(res, 'Auth/Shop context required', 400);

    const parseResult = updateStaffRoleSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const memberId = Array.isArray(req.params.memberId) ? req.params.memberId[0] : req.params.memberId;
    const updated = await staffService.updateStaffRole(
      req.shop.id,
      memberId,
      req.user.id,
      parseResult.data.role
    );
    return sendSuccess(res, updated, 'Staff role updated successfully');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update role', 400);
  }
}

/**
 * PATCH /api/v1/staff/:memberId/status - Suspend or activate staff
 */
export async function updateStatus(req: Request, res: Response) {
  try {
    if (!req.user || !req.shop) return sendError(res, 'Auth/Shop context required', 400);

    const parseResult = updateStaffStatusSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 'Validation error', 400, parseResult.error.format());
    }

    const memberId = Array.isArray(req.params.memberId) ? req.params.memberId[0] : req.params.memberId;
    const updated = await staffService.updateStaffStatus(
      req.shop.id,
      memberId,
      req.user.id,
      parseResult.data.status
    );
    return sendSuccess(res, updated, `Staff member ${parseResult.data.status === 'ACTIVE' ? 'activated' : 'suspended'} successfully`);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to update status', 400);
  }
}

/**
 * DELETE /api/v1/staff/:memberId - Remove staff member
 */
export async function removeStaff(req: Request, res: Response) {
  try {
    if (!req.user || !req.shop) return sendError(res, 'Auth/Shop context required', 400);

    const memberId = Array.isArray(req.params.memberId) ? req.params.memberId[0] : req.params.memberId;
    const result = await staffService.removeStaff(req.shop.id, memberId, req.user.id);
    return sendSuccess(res, result, 'Staff member removed from shop');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to remove staff', 400);
  }
}

/**
 * GET /api/v1/staff/roles - Get all roles with permissions info
 */
export async function getRolesInfo(_req: Request, res: Response) {
  try {
    const roles = staffService.getRolesInfo();
    return sendSuccess(res, roles, 'Roles info retrieved');
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to get roles info', 500);
  }
}
