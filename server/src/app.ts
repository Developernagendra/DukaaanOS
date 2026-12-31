import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import zlib from 'node:zlib';
import { sendSuccess, sendError } from './utils/apiResponse.js';
import { correlationIdMiddleware, structuredLoggingMiddleware } from './middleware/observability.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { customerAuthRouter } from './modules/customerAuth/customerAuth.routes.js';
import { shopsRouter } from './modules/shops/shops.routes.js';
import { categoriesRouter } from './modules/categories/categories.routes.js';
import { productsRouter } from './modules/products/products.routes.js';
import { inventoryRouter } from './modules/inventory/inventory.routes.js';
import { salesRouter } from './modules/sales/sales.routes.js';
import { posRouter } from './modules/pos/pos.routes.js';
import { customersRouter, khataRouter } from './modules/customers/customers.routes.js';
import { suppliersRouter } from './modules/suppliers/suppliers.routes.js';
import { purchasesRouter } from './modules/purchases/purchases.routes.js';
import { expensesRouter } from './modules/expenses/expenses.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';
import { staffRouter } from './modules/staff/staff.routes.js';
import { founderRouter } from './modules/founder/founder.routes.js';
import { marketplaceRouter } from './modules/marketplace/marketplace.routes.js';
import { mediaRouter } from './modules/media/media.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { aiAssistantRouter } from './modules/aiAssistant/aiAssistant.routes.js';
import { listPlans as listPublicPlansController } from './modules/marketplace/marketplace.controller.js';

export const app = express();

// 0. Reverse-proxy awareness so rate-limiting & IP logging see real client IPs behind Nginx/Cloudflare/ALB
if (process.env.NODE_ENV === 'production' || process.env.TRUST_PROXY_HOPS) {
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS) || 1);
}

// 1. Security Headers (CSP, HSTS, Clickjacking, MIME-sniffing defenses)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://checkout.razorpay.com', 'https://verify.msg91.com', 'https://www.google.com', 'https://www.gstatic.com', 'https://challenges.cloudflare.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'", 'https://api.msg91.com', 'https://control.msg91.com', 'https://verify.msg91.com', 'https://www.google.com', 'https://challenges.cloudflare.com', 'https://api.razorpay.com', 'wss:', 'ws:'],
        frameSrc: ["'self'", 'https://api.razorpay.com', 'https://verify.msg91.com', 'https://www.google.com', 'https://challenges.cloudflare.com'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    hsts:
      process.env.NODE_ENV === 'production'
        ? { maxAge: 31536000, includeSubDomains: true, preload: true }
        : false,
    frameguard: { action: 'deny' },
    xContentTypeOptions: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginEmbedderPolicy: false,
  })
);

// 2. Correlation ID & Observability
app.use(correlationIdMiddleware);
app.use(structuredLoggingMiddleware);

// 2b. Zero-dependency Gzip Compression for JSON API payloads >= 1 KB
app.use((req: Request, res: Response, next: NextFunction) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip') || req.method === 'HEAD') {
    return next();
  }
  const origJson = res.json.bind(res);
  res.json = (body: any) => {
    // Only compress once and skip streaming/already-encoded responses
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return origJson(body);
    }
    const serialized = JSON.stringify(body);
    if (!serialized || serialized.length < 1024) {
      return origJson(body);
    }
    zlib.gzip(Buffer.from(serialized), (err, compressed) => {
      if (err || res.headersSent) {
        return origJson(body);
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', compressed.length);
      res.end(compressed);
    });
    return res;
  };
  return next();
});

// 3. Strict CORS Configuration
const allowedOrigins = (process.env.ALLOWED_ORIGINS || process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // In development/test mode, allow localhost dev servers
      if (process.env.NODE_ENV !== 'production' && (!origin || origin.startsWith('http://localhost:'))) {
        return callback(null, true);
      }
      // Server-to-server or mobile API calls without origin header
      if (!origin) {
        return callback(null, true);
      }
      // Production explicit origin allowlist
      if (allowedOrigins.length > 0 && allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      // In development fallback if no allowed origins explicitly set
      if (process.env.NODE_ENV !== 'production' && allowedOrigins.length === 0) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin "${origin}" not allowed by security policy.`));
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-shop-id', 'x-request-id', 'x-idempotency-key', 'idempotency-key'],
    credentials: true,
  })
);

// 4. Rate Limiting (General API protection, bypassed in tests)
const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    message: 'Too many requests. Please slow down and try again later.',
  },
});
app.use('/api/', globalApiLimiter);

// 5. Body Parsers with Strict Size Limits
app.use(cookieParser());

// 5b. CSRF Origin Guard for cookie-authenticated state-changing requests
app.use('/api/', (req: Request, res: Response, next: NextFunction) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  if (req.originalUrl.includes('/payments/razorpay/webhook')) return next();
  // Requests carrying an explicit Bearer token are immune to browser CSRF auto-attach
  if (req.headers.authorization?.startsWith('Bearer ')) return next();
  if (!req.cookies?.dukaanos_token) return next();

  const origin = req.headers.origin;
  if (!origin) return next(); // Non-browser / server-to-server call

  const isLocalDev = process.env.NODE_ENV !== 'production' && origin.startsWith('http://localhost:');
  if (isLocalDev || allowedOrigins.includes(origin)) return next();

  return sendError(res, 'Cross-site request blocked by CSRF protection.', 403);
});
// Scoped higher body cap exclusively for compressed image uploads
app.use('/api/v1/media/upload', express.json({ limit: '8mb' }));
app.use('/api/v1/media/support-upload', express.json({ limit: '8mb' }));
app.use(
  express.json({
    limit: '1mb',
    verify: (req: Request, _res, buf) => {
      if (req.originalUrl.includes('/payments/razorpay/webhook')) {
        req.rawBody = buf.toString('utf8');
      }
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (process.env.NODE_ENV !== 'test' && process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// 6. Root & Lightweight Liveness Probe (zero DB query — for Render health checks / probes)
app.get('/', (_req: Request, res: Response) => {
  return sendSuccess(
    res,
    {
      service: 'DukaanOS API',
      status: 'UP',
      health: '/api/v1/health',
      liveness: '/api/v1/health/live',
    },
    'DukaanOS API is running'
  );
});

app.get('/api/v1/health/live', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  return sendSuccess(
    res,
    { status: 'ALIVE', uptimeSeconds: Math.floor(process.uptime()) },
    'Process is alive'
  );
});

// 6b. Health Check with MongoDB Connectivity & Latency Probe
app.get('/api/v1/health', async (_req: Request, res: Response) => {
  const startPing = Date.now();
  try {
    if (mongoose.connection.readyState !== 1) {
      throw new Error('MongoDB not connected');
    }
    await mongoose.connection.db?.admin().ping();
    const latencyMs = Date.now() - startPing;
    const memory = process.memoryUsage();

    return sendSuccess(
      res,
      {
        status: 'UP',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        database: 'CONNECTED',
        databaseEngine: 'MongoDB',
        databaseLatencyMs: latencyMs,
        memory: {
          rssMb: Math.round(memory.rss / (1024 * 1024)),
          heapUsedMb: Math.round(memory.heapUsed / (1024 * 1024)),
        },
        version: '1.0.0',
      },
      'DukaanOS API is operational'
    );
  } catch (error: any) {
    return sendError(res, 'Database connection failed', 503, {
      details: process.env.NODE_ENV === 'production' ? 'Database unavailable' : error.message,
    });
  }
});

// 7. Mount Module Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/customer-auth', customerAuthRouter);
app.use('/api/v1/shops', shopsRouter);
app.use('/api/v1/categories', categoriesRouter);
app.use('/api/v1/products', productsRouter);
app.use('/api/v1/inventory', inventoryRouter);
app.use('/api/v1/sales', salesRouter);
app.use('/api/v1/pos', posRouter);
app.use('/api/v1/customers', customersRouter);
app.use('/api/v1/khata', khataRouter);
app.use('/api/v1/suppliers', suppliersRouter);
app.use('/api/v1/purchases', purchasesRouter);
app.use('/api/v1/expenses', expensesRouter);
app.use('/api/v1/notifications', notificationsRouter);
app.use('/api/v1/ai-assistant', aiAssistantRouter);
app.use('/api/v1/reports', reportsRouter);
app.use('/api/v1/staff', staffRouter);
app.use('/api/v1/founder', founderRouter);
app.use('/api/v1/marketplace', marketplaceRouter);
app.use('/api/v1/media', mediaRouter);
app.get('/api/v1/plans', (_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  next();
}, listPublicPlansController);

// 8. 404 Fallback
app.use((req: Request, res: Response) => {
  return sendError(res, `Route not found: ${req.method} ${req.originalUrl}`, 404);
});

// 9. Global Production-Safe Error Handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  const statusCode = err.status || err.statusCode || 500;

  if (statusCode >= 500) {
    console.error('Unhandled Server Error:', {
      message: err.message,
      stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined,
    });
  }

  // Hide internal implementation details and stack traces in production
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred. Please contact support if the issue persists.'
      : err.message || 'Internal Server Error';

  return sendError(res, message, statusCode);
});

