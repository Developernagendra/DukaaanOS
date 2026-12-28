import jwt from 'jsonwebtoken';

const DEV_JWT_FALLBACK = 'dukaanos_kirana_super_secret_jwt_key_2026_production_grade';
const envJwtSecret = process.env.JWT_SECRET;
if (
  process.env.NODE_ENV === 'production' &&
  (!envJwtSecret || envJwtSecret.length < 32 || envJwtSecret.includes('replace_with') || envJwtSecret === DEV_JWT_FALLBACK)
) {
  throw new Error('FATAL SECURITY ERROR: JWT_SECRET must be set to a strong secret (min 32 chars) in production.');
}
const JWT_SECRET = envJwtSecret || DEV_JWT_FALLBACK;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export type AuthScope = 'VERIFIED' | 'MOBILE_GUEST';

export interface TokenPayload {
  userId: string;
  isSuperAdmin: boolean;
  tokenVersion?: number;
  authScope?: AuthScope;
  guestSessionId?: string;
}

export function generateToken(payload: TokenPayload): string {
  return jwt.sign(
    {
      userId: payload.userId,
      isSuperAdmin: payload.isSuperAdmin,
      tokenVersion: payload.tokenVersion ?? 0,
      authScope: payload.authScope || 'VERIFIED',
      ...(payload.guestSessionId ? { guestSessionId: payload.guestSessionId } : {}),
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    }
  );
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, JWT_SECRET) as TokenPayload;
}
