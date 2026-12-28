import mongoose from 'mongoose';
import { randomUUID } from 'crypto';

export function uuidv4(): string {
  return typeof randomUUID === 'function'
    ? randomUUID()
    : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

let isConnected = false;
let supportsTransactions = false;

export async function connectDB(uri?: string): Promise<typeof mongoose> {
  const mongoUri =
    uri ||
    process.env.MONGODB_URI ||
    'mongodb://127.0.0.1:27017/dukaanos?replicaSet=rs0&directConnection=true';

  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose;
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      maxPoolSize: Math.max(5, Number(process.env.MONGO_MAX_POOL_SIZE) || 50),
      minPoolSize: Math.max(0, Number(process.env.MONGO_MIN_POOL_SIZE) || 5),
      maxIdleTimeMS: 30000,
      socketTimeoutMS: 45000,
      serverSelectionTimeoutMS: 8000,
      autoIndex: process.env.NODE_ENV !== 'production',
    });

    isConnected = true;

    // Register connection state lifecycle listeners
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
      console.error('❌ MongoDB connection error:', err);
    });

    // Detect if connected cluster supports multi-document transactions (replica set or sharded)
    try {
      const adminDb = mongoose.connection.db?.admin();
      if (adminDb) {
        const buildInfo = await adminDb.command({ isMaster: 1 });
        supportsTransactions = Boolean(buildInfo.setName || buildInfo.msg === 'isdbgrid');
      }
    } catch {
      supportsTransactions = false;
    }

    if (process.env.NODE_ENV !== 'test') {
      console.log(`🍃 Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}`);
      console.log(`🔒 Multi-document transactions: ${supportsTransactions ? 'ENABLED (ReplicaSet / Atlas)' : 'STANDALONE (Single Session Fallback)'}`);
    }

    return conn;
  } catch (error) {
    console.error('❌ Failed to connect to MongoDB:', error);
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

export function toDecimal128(val: number | string | mongoose.Types.Decimal128 | null | undefined): mongoose.Types.Decimal128 {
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
