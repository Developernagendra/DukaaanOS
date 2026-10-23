import { z } from 'zod';

export const reportPeriodQuerySchema = z.object({
  period: z
    .enum(['today', 'yesterday', 'last7days', 'last30days', 'thisMonth', 'lastMonth', 'custom'])
    .optional()
    .default('today'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  groupBy: z.enum(['day', 'week', 'month']).optional().default('day'),
});

export const inventoryReportQuerySchema = z.object({
  status: z.enum(['all', 'low_stock', 'out_of_stock', 'dead_stock']).optional().default('all'),
  search: z.string().optional(),
  categoryId: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(50),
  page: z.coerce.number().min(1).optional().default(1),
});

export const productReportQuerySchema = z.object({
  period: z
    .enum(['today', 'yesterday', 'last7days', 'last30days', 'thisMonth', 'lastMonth', 'custom'])
    .optional()
    .default('thisMonth'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(20),
  sortBy: z.enum(['revenue', 'quantity', 'profit']).optional().default('revenue'),
});
