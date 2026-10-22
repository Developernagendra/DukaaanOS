import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').max(100).trim(),
  description: z.string().max(255).optional().nullable(),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').max(100).trim().optional(),
  description: z.string().max(255).optional().nullable(),
});
