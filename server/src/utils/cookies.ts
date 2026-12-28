import type { CookieOptions } from 'express';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Shared cookie options for DukaanOS session JWTs.
 * - Production (cross-site Vercel frontend <-> Render backend): HttpOnly, Secure, SameSite=None
 * - Development / Test (localhost): HttpOnly, SameSite=Lax
 * Set COOKIE_SAME_SITE=lax|none|strict to override explicitly when same-domain custom domains are used.
 */
export function getAuthCookieOptions(): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';
  const configuredSameSite = (process.env.COOKIE_SAME_SITE || '').trim().toLowerCase();
  const sameSite: CookieOptions['sameSite'] =
    configuredSameSite === 'strict' || configuredSameSite === 'lax' || configuredSameSite === 'none'
      ? configuredSameSite
      : isProd
      ? 'none'
      : 'lax';

  return {
    httpOnly: true,
    secure: isProd || sameSite === 'none',
    sameSite,
    path: '/',
    maxAge: SEVEN_DAYS_MS,
  };
}

export function getClearAuthCookieOptions(): CookieOptions {
  const { maxAge: _omit, ...rest } = getAuthCookieOptions();
  return rest;
}
