import { z } from 'zod';
import { PaymentMethod } from '@prisma/client';

export const EXPENSE_CATEGORIES = [
  'Rent',
  'Electricity',
  'Staff salary',
  'Transport',
  'Packaging',
  'Repairs',
  'Internet/mobile',
  'Tea/Snacks',
  'Other',
] as const;

export const createExpenseSchema = z.object({
  title: z.string().min(2, 'Expense title must be at least 2 characters').max(100).trim(),
  category: z.string().min(2, 'Category is required').max(50).trim(),
  amount: z.coerce.number().positive('Expense amount must be greater than zero'),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  expenseDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional().nullable(),
  supplierId: z.string().uuid().optional().nullable(),
  payeeName: z.string().max(100).trim().optional().nullable(),
  referenceNumber: z.string().max(100).trim().optional().nullable(),
  receiptUrl: z.string().url().max(500).optional().nullable().or(z.literal('')),
  notes: z.string().max(500).optional().nullable(),
});

export const updateExpenseSchema = z.object({
  title: z.string().min(2, 'Expense title must be at least 2 characters').max(100).trim().optional(),
  category: z.string().min(2, 'Category is required').max(50).trim().optional(),
  amount: z.coerce.number().positive('Expense amount must be greater than zero').optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).optional(),
  expenseDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional().nullable(),
  supplierId: z.string().uuid().optional().nullable(),
  payeeName: z.string().max(100).trim().optional().nullable(),
  referenceNumber: z.string().max(100).trim().optional().nullable(),
  receiptUrl: z.string().url().max(500).optional().nullable().or(z.literal('')),
  notes: z.string().max(500).optional().nullable(),
});
