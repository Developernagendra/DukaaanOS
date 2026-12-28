import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

declare global {
  namespace Express {
    interface Request {
      id?: string;
      startTime?: number;
    }
  }
}

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'oldpassword',
  'newpassword',
  'token',
  'authorization',
  'cookie',
  'secret',
  'jwt_secret',
  'creditcard',
  'cvv',
  'resettoken',
  'resetpasswordtoken',
  'devresettoken',
  'refreshtoken',
  'dukaanos_token',
  'otp',
  'pin',
  'access_token',
  'msg91_auth_key',
  'razorpay_key_secret',
  'razorpay_webhook_secret',
  'cloudinary_api_secret',
]);

/**
 * Recursively sanitize objects to redact passwords and tokens from logs.
 */
export function sanitizeLogData(data: any): any {
  if (!data || typeof data !== 'object') {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(sanitizeLogData);
  }

  const sanitized: Record<string, any> = {};
  for (const [key, val] of Object.entries(data)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null) {
      sanitized[key] = sanitizeLogData(val);
    } else {
      sanitized[key] = val;
    }
  }
  return sanitized;
}

/**
 * Middleware: Attach unique Request / Correlation ID to every request.
 */
export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const reqId = (req.headers['x-request-id'] as string) || crypto.randomUUID();
  req.id = reqId;
  req.startTime = Date.now();
  res.setHeader('x-request-id', reqId);
  next();
}

/**
 * Structured request/response logging middleware.
 */
export function structuredLoggingMiddleware(req: Request, res: Response, next: NextFunction) {
  if (process.env.NODE_ENV === 'test') {
    return next();
  }

  res.on('finish', () => {
    const duration = req.startTime ? Date.now() - req.startTime : 0;
    const logEntry = {
      timestamp: new Date().toISOString(),
      requestId: req.id,
      method: req.method,
      path: req.originalUrl || req.url,
      statusCode: res.statusCode,
      durationMs: duration,
      ip: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
      shopId: req.headers['x-shop-id'] || undefined,
      userId: req.user?.id || undefined,
    };

    if (res.statusCode >= 500) {
      console.error(JSON.stringify({ level: 'ERROR', ...logEntry }));
    } else if (duration >= 1000) {
      console.warn(JSON.stringify({ level: 'SLOW', ...logEntry }));
    } else if (res.statusCode >= 400) {
      console.warn(JSON.stringify({ level: 'WARN', ...logEntry }));
    } else if (process.env.NODE_ENV === 'production') {
      console.log(JSON.stringify({ level: 'INFO', ...logEntry }));
    }
  });

  next();
}
