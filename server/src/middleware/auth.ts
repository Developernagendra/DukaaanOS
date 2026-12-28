import { Request, Response, NextFunction } from 'express';
import { UserModel } from '../models/index.js';
import { verifyToken } from '../utils/jwt.js';
import { sendError } from '../utils/apiResponse.js';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    let token: string | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.dukaanos_token) {
      token = req.cookies.dukaanos_token;
    }

    if (!token) {
      return sendError(res, 'Authentication required. Please login.', 401);
    }

    const payload = verifyToken(token);
    const user = await UserModel.findById(payload.userId).lean();

    if (!user) {
      return sendError(res, 'User session invalid or user not found.', 401);
    }

    if (
      payload.tokenVersion !== undefined &&
      user.tokenVersion !== undefined &&
      payload.tokenVersion !== user.tokenVersion
    ) {
      return sendError(
        res,
        'Session has been revoked or password was changed. Please login again.',
        401
      );
    }

    if (user.isSuspended) {
      return sendError(
        res,
        'Your user account has been suspended by the platform administrator. Please contact support.',
        403
      );
    }

    req.user = { ...user, id: (user as any)._id };
    req.authScope = payload.authScope || 'VERIFIED';
    req.guestSessionId = payload.guestSessionId;
    return next();
  } catch (error) {
    return sendError(res, 'Invalid or expired authentication token.', 401);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.dukaanos_token) {
      token = req.cookies.dukaanos_token;
    }
    if (token) {
      const payload = verifyToken(token);
      const user = await UserModel.findById(payload.userId).lean();
      const tokenVersionMatches =
        payload.tokenVersion === undefined ||
        user?.tokenVersion === undefined ||
        payload.tokenVersion === user.tokenVersion;
      if (user && !user.isSuspended && tokenVersionMatches) {
        req.user = { ...user, id: (user as any)._id };
        req.authScope = payload.authScope || 'VERIFIED';
        req.guestSessionId = payload.guestSessionId;
      }
    }
  } catch {
    // Guest request proceeds without user context
  }
  return next();
}
