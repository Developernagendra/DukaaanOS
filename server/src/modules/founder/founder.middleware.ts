import { Request, Response, NextFunction } from 'express';
import { sendError } from '../../utils/apiResponse.js';

/**
 * Middleware: Strictly enforce Platform Founder / Super Admin authorization.
 * Must be preceded by requireAuth middleware.
 * Prevents shopkeepers and shop-level administrators from accessing founder controls.
 */
export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return sendError(res, 'Authentication required before verifying platform administrative privileges.', 401);
  }

  if (!req.user.isSuperAdmin) {
    return sendError(
      res,
      'Access denied: You do not have Founder Super Admin credentials for this platform.',
      403
    );
  }

  return next();
}
