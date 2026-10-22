import { z } from 'zod';

export const createShopSchema = z.object({
  name: z.string().min(2, 'Shop name must be at least 2 characters').max(100),
  legalName: z.string().max(150).optional(),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number'),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().max(255).optional(),
  gstNumber: z.string().max(20).optional().or(z.literal('')),
  language: z.enum(['en', 'hi']).default('hi'),
  invoicePrefix: z.string().min(1).max(10).default('INV-'),
});

export const updateShopSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  legalName: z.string().max(150).optional().nullable(),
  phone: z.string().regex(/^[6-9]\d{9}$/).optional(),
  email: z.string().email().optional().nullable(),
  address: z.string().max(255).optional().nullable(),
  gstNumber: z.string().max(20).optional().nullable(),
  language: z.enum(['en', 'hi']).optional(),
  invoicePrefix: z.string().min(1).max(10).optional(),
  lowStockAlertDefault: z.number().min(0).optional(),
});

export const addStaffSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  role: z.enum(['STAFF', 'CASHIER', 'MANAGER']).default('STAFF'),
  password: z.string().min(6),
});
