import { z } from 'zod';

export const periodEnum = z.enum([
  'today',
  'yesterday',
  'last_7_days',
  'last_30_days',
  'this_month',
  'last_month',
]);

export const languageEnum = z.enum(['en', 'hi', 'hinglish']);

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(1000, 'Message is too long (max 1000 chars)'),
  conversationId: z.string().trim().max(120).optional().nullable(),
  language: languageEnum.optional(),
  period: periodEnum.optional(),
});

export const insightsQuerySchema = z.object({
  period: periodEnum.default('last_30_days'),
});
