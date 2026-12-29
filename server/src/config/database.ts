import mongoose from 'mongoose';
import { randomUUID } from 'crypto';

export function uuidv4(): string {
  return typeof randomUUID === 'function'
    ? randomUUID()
    : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

let isConnected = false;
let listenersRegistered = false;
let supportsTransactions = false;

export const ALLOWED_DEV_DB = 'DukaanOS_dev';
export const ALLOWED_PROD_DB = 'DukaanOS';
export const ALLOWED_TEST_DBS = new Set(['DukaanOS_test', 'dukaanos_test']);

/**
 * Safely extracts the database name from a MongoDB URI without exposing credentials.
 */
export function extractDatabaseName(uri: string): string {
  if (!uri || typeof uri !== 'string') return '';
  try {
    const withoutQuery = uri.split('?')[0].replace(/\/+$/, '');
    const schemeEnd = withoutQuery.indexOf('://');
    if (schemeEnd === -1) return '';
    const afterScheme = withoutQuery.slice(schemeEnd + 3);
    const firstSlash = afterScheme.indexOf('/');
    if (firstSlash === -1) return '';
    return afterScheme.slice(firstSlash + 1).trim();
  } catch {
    return '';
  }
}

/**
 * Enforces strict environment-to-database separation:
 * - development: ONLY DukaanOS_dev
 * - production:  ONLY DukaanOS
 * - test:        ONLY DukaanOS_test or dukaanos_test
 * Never logs the URI or credentials.
 */
export function validateDatabaseTarget(
  uri: string | undefined,
  env: string = process.env.NODE_ENV || 'development'
): { dbName: string; env: string } {
  if (!uri || !uri.trim()) {
    throw new Error(
      `FATAL DB CONFIG ERROR: MONGODB_URI is missing for environment "${env}". Refusing to use any fallback database.`
    );
  }

  const trimmed = uri.trim();
  if (!trimmed.startsWith('mongodb://') && !trimmed.startsWith('mongodb+srv://')) {
    throw new Error('FATAL DB CONFIG ERROR: MongoDB URI must start with mongodb:// or mongodb+srv://.');
  }

  const dbName = extractDatabaseName(trimmed);
  if (!dbName) {
    throw new Error(
      `FATAL DB CONFIG ERROR: MongoDB URI for environment "${env}" must explicitly include a database name.`
    );
  }

  if (env === 'development' && dbName !== ALLOWED_DEV_DB) {
    throw new Error(
      `FATAL DB SAFETY ERROR: Development environment ONLY allows "${ALLOWED_DEV_DB}". Refusing to connect to "${dbName}".`
    );
  }

  if (env === 'production' && dbName !== ALLOWED_PROD_DB) {
    throw new Error(
      `FATAL DB SAFETY ERROR: Production environment ONLY allows "${ALLOWED_PROD_DB}". Refusing to connect to "${dbName}".`
    );
  }

  if (env === 'test' && !ALLOWED_TEST_DBS.has(dbName)) {
    throw new Error(
      `FATAL DB SAFETY ERROR: Test environment ONLY allows "DukaanOS_test" or "dukaanos_test". Refusing to connect to "${dbName}".`
    );
  }

  return { dbName, env };
}

function registerConnectionListeners(): void {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    if (process.env.NODE_ENV !== 'test') {
      console.warn('⚠️  MongoDB connection lost. Reconnecting...');
    }
  });

  mongoose.connection.on('reconnected', () => {
    isConnected = true;
    if (process.env.NODE_ENV !== 'test') {
      console.log('🔄 MongoDB reconnected successfully.');
    }
  });

  mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB connection error:', err?.message || 'Unknown error');
  });
}

export async function connectDB(uri?: string): Promise<typeof mongoose> {
  const env = process.env.NODE_ENV || 'development';
  const mongoUri = uri || (env === 'test' ? process.env.TEST_MONGODB_URI : process.env.MONGODB_URI);

  const { dbName } = validateDatabaseTarget(mongoUri, env);

  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose;
  }

  registerConnectionListeners();

  try {
    const conn = await mongoose.connect(mongoUri!, {
      maxPoolSize: Math.max(5, Number(process.env.MONGO_MAX_POOL_SIZE) || 50),
      minPoolSize: Math.max(0, Number(process.env.MONGO_MIN_POOL_SIZE) || 5),
      maxIdleTimeMS: 30000,
      socketTimeoutMS: 45000,
      serverSelectionTimeoutMS: 8000,
      autoIndex: env !== 'production',
    });

    isConnected = true;

    // Detect if connected cluster supports multi-document transactions using modern `hello` command
    try {
      const adminDb = mongoose.connection.db?.admin();
      if (adminDb) {
        const helloInfo = await adminDb.command({ hello: 1 });
        supportsTransactions = Boolean(helloInfo.setName || helloInfo.msg === 'isdbgrid');
      }
    } catch {
      supportsTransactions = false;
    }

    if (env !== 'test') {
      console.log(`🍃 Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name || dbName}`);
      console.log(
        `🔒 Multi-document transactions: ${supportsTransactions ? 'ENABLED (ReplicaSet / Atlas)' : 'STANDALONE (Single Session Fallback)'}`
      );
    }

    return conn;
  } catch (error: any) {
    console.error('❌ Failed to connect to MongoDB:', error?.message || 'Connection error');
    throw error;
  }
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}

/**
 * Execute a unit of work inside a MongoDB transaction if replica set is active,
 * or execute directly with atomic single-collection operations if standalone.
 */
export async function withTransaction<T>(
  callback: (session: mongoose.ClientSession | null) => Promise<T>
): Promise<T> {
  if (!supportsTransactions) {
    return callback(null);
  }

  const session = await mongoose.startSession();
  try {
    let result: T;
    await session.withTransaction(async () => {
      result = await callback(session);
    });
    return result!;
  } finally {
    await session.endSession();
  }
}

export function toDecimal128(
  val: number | string | mongoose.Types.Decimal128 | null | undefined
): mongoose.Types.Decimal128 {
  if (val == null || val === '') {
    return mongoose.Types.Decimal128.fromString('0.00');
  }
  if (val instanceof mongoose.Types.Decimal128) {
    return val;
  }
  const num = typeof val === 'number' ? val : parseFloat(val);
  const fixed = isNaN(num) ? '0.00' : num.toFixed(2);
  return mongoose.Types.Decimal128.fromString(fixed);
}

export function toNumber(val: any): number {
  if (val == null) return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (typeof val === 'object' && val !== null && '$numberDecimal' in val) {
    const parsed = parseFloat(val.$numberDecimal);
    return isNaN(parsed) ? 0 : parsed;
  }
  if (val instanceof mongoose.Types.Decimal128) {
    return parseFloat(val.toString());
  }
  const n = parseFloat(String(val));
  return isNaN(n) ? 0 : n;
}
