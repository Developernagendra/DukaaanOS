import { z } from 'zod';
import { normalizePhone } from '../auth/auth.validation.js';

export const addStaffSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: z
    .string()
    .transform((val) => normalizePhone(val))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')),
  role: z.enum(['STAFF', 'CASHIER', 'MANAGER', 'INVENTORY_STAFF', 'REPORTS_VIEWER']).default('STAFF'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email address')
    .optional()
    .or(z.literal('')),
});

export const updateStaffRoleSchema = z.object({
  role: z.enum(['STAFF', 'CASHIER', 'MANAGER', 'INVENTORY_STAFF', 'REPORTS_VIEWER']),
});

export const updateStaffStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
});
