import { z } from 'zod';

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid('Valid Product ID is required'),
  action: z.enum(['ADD', 'REDUCE', 'DAMAGED_EXPIRED', 'SET_COUNT']),
  quantity: z.number().positive('Quantity must be greater than zero'),
  reason: z.string().min(3, 'A reason of at least 3 characters is required for all stock adjustments').max(255).trim(),
});
