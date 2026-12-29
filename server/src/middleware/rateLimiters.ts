import rateLimit from 'express-rate-limit';

const isTest = () => process.env.NODE_ENV === 'test';

/**
 * Authentication Rate Limiter (Brute force & credential stuffing prevention)
 * 30 attempts per 15 minutes per IP
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTest,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again after 15 minutes.',
  },
});

/**
 * Checkout & Sale Creation Rate Limiter
 * 60 checkouts per minute per IP
 */
export const checkoutLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTest,
  message: {
    success: false,
    message: 'Transaction rate limit exceeded. Please wait a moment before trying again.',
  },
});

/**
 * Inventory Stock Adjustment Rate Limiter
 * 60 adjustments per minute per IP
 */
export const inventoryAdjustLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTest,
  message: {
    success: false,
    message: 'Stock adjustment rate limit exceeded. Please wait a moment before trying again.',
  },
});

/**
 * Support Ticket Attachment Upload Rate Limiter
 * 15 uploads per 15 minutes per IP
 */
export const supportUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTest,
  message: {
    success: false,
    message: 'Too many attachment uploads. Please wait a few minutes before trying again.',
  },
});

/**
 * Large Dataset / CSV Export Rate Limiter (Denial of Service prevention)
 * 20 export requests per 15 minutes per IP
 */
export const exportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTest,
  message: {
    success: false,
    message: 'Report export limit reached. Please wait before generating additional exports.',
  },
});
