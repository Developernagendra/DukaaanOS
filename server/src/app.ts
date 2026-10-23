import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { prisma } from './config/prisma.js';
import { sendSuccess, sendError } from './utils/apiResponse.js';
import { authRouter } from './modules/auth/auth.routes.js';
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

export const app = express();



app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow localhost dev servers or undefined (like curl/mobile apps)
      if (!origin || origin.startsWith('http://localhost:')) {
        callback(null, true);
      } else {
        callback(null, origin === process.env.CLIENT_URL);
      }
    },
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Health Check with Database Connectivity probe
app.get('/api/v1/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return sendSuccess(res, {
      status: 'UP',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      database: 'CONNECTED',
      version: '1.0.0',
    }, 'DukaanOS API is operational');
  } catch (error: any) {
    return sendError(res, 'Database connection failed', 503, { details: error.message });
  }
});

// Mount modules
app.use('/api/v1/auth', authRouter);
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
app.use('/api/v1/reports', reportsRouter);

// 404 Fallback


app.use((req: Request, res: Response) => {
  return sendError(res, `Route not found: ${req.method} ${req.originalUrl}`, 404);
});

// Global Error Handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled Server Error:', err);
  const statusCode = err.status || 500;
  const message = err.message || 'Internal Server Error';
  return sendError(res, message, statusCode);
});
