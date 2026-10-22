import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma.js';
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
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!user) {
      return sendError(res, 'User session invalid or user not found.', 401);
    }

    req.user = user;
    return next();
  } catch (error) {
    return sendError(res, 'Invalid or expired authentication token.', 401);
  }
}
