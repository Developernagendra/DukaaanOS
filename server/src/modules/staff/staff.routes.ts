import { Router } from 'express';
import * as staffController from './staff.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireShopAccess } from '../../middleware/tenant.js';
import { requirePermission } from '../../middleware/permissions.js';

export const staffRouter = Router();

// GET /api/v1/staff/roles - Role info (any member can see)
staffRouter.get(
  '/roles',
  requireAuth,
  requireShopAccess(),
  staffController.getRolesInfo
);

// GET /api/v1/staff - List staff (needs staff:view or staff:manage)
staffRouter.get(
  '/',
  requireAuth,
  requireShopAccess(),
  requirePermission('staff:view'),
  staffController.listStaff
);

// POST /api/v1/staff - Add staff (owner only via staff:manage)
staffRouter.post(
  '/',
  requireAuth,
  requireShopAccess(),
  requirePermission('staff:manage'),
  staffController.addStaff
);

// GET /api/v1/staff/:memberId - Detail (needs staff:view)
staffRouter.get(
  '/:memberId',
  requireAuth,
  requireShopAccess(),
  requirePermission('staff:view'),
  staffController.getStaffDetail
);

// PATCH /api/v1/staff/:memberId/role - Update role (owner only)
staffRouter.patch(
  '/:memberId/role',
  requireAuth,
  requireShopAccess(),
  requirePermission('staff:manage'),
  staffController.updateRole
);

// PATCH /api/v1/staff/:memberId/status - Suspend/activate (owner only)
staffRouter.patch(
  '/:memberId/status',
  requireAuth,
  requireShopAccess(),
  requirePermission('staff:manage'),
  staffController.updateStatus
);

// DELETE /api/v1/staff/:memberId - Remove (owner only)
staffRouter.delete(
  '/:memberId',
  requireAuth,
  requireShopAccess(),
  requirePermission('staff:manage'),
  staffController.removeStaff
);
