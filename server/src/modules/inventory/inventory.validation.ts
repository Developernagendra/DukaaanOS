import { z } from 'zod';

export const stockAdjustmentSchema = z
  .object({
    productId: z.string().min(1, 'Product ID is required').trim(),
    action: z.enum(['ADD', 'REDUCE', 'DAMAGED_EXPIRED', 'SET_COUNT'], {
      errorMap: () => ({ message: 'Invalid adjustment type. Must be ADD, REDUCE, DAMAGED_EXPIRED, or SET_COUNT' }),
    }),
    quantity: z.coerce
      .number({ invalid_type_error: 'Quantity must be a valid number' })
      .refine((val) => !isNaN(val) && Number.isFinite(val), 'Quantity must be a finite number')
      .refine((val) => val >= 0, 'Quantity cannot be negative'),
    reason: z
      .string({ required_error: 'A reason of at least 3 characters is required for all stock adjustments' })
      .trim()
      .min(3, 'A reason of at least 3 characters is required for all stock adjustments')
      .max(255, 'Reason cannot exceed 255 characters'),
  })
  .refine(
    (data) => {
      if (data.action !== 'SET_COUNT') {
        return data.quantity > 0;
      }
      return data.quantity >= 0;
    },
    {
      message: 'Quantity must be greater than zero for stock additions or reductions',
      path: ['quantity'],
    }
  );

