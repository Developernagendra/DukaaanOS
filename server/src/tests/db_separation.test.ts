import { describe, it, expect, vi, afterEach } from 'vitest';
import mongoose from 'mongoose';
import {
  extractDatabaseName,
  validateDatabaseTarget,
  connectDB,
  ALLOWED_DEV_DB,
  ALLOWED_PROD_DB,
} from '../config/database.js';

describe('Strict Development / Production Database Separation (Mocked — Zero Live Connections)', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('extracts database name safely without exposing credentials', () => {
    expect(extractDatabaseName('mongodb+srv://user:secret@cluster.mongodb.net/DukaanOS_dev?retryWrites=true')).toBe(
      'DukaanOS_dev'
    );
    expect(extractDatabaseName('mongodb+srv://user:secret@cluster.mongodb.net/DukaanOS?retryWrites=true')).toBe(
      'DukaanOS'
    );
    expect(extractDatabaseName('mongodb://127.0.0.1:27017/DukaanOS_test/')).toBe('DukaanOS_test');
    expect(extractDatabaseName('mongodb://127.0.0.1:27017')).toBe('');
  });

  it('development ONLY accepts DukaanOS_dev', () => {
    const res = validateDatabaseTarget(
      `mongodb+srv://u:p@cluster.mongodb.net/${ALLOWED_DEV_DB}?retryWrites=true`,
      'development'
    );
    expect(res).toEqual({ dbName: 'DukaanOS_dev', env: 'development' });
  });

  it('development REJECTS production DukaanOS and any other database', () => {
    expect(() =>
      validateDatabaseTarget('mongodb+srv://u:p@cluster.mongodb.net/DukaanOS?retryWrites=true', 'development')
    ).toThrow(/ONLY allows "DukaanOS_dev"/);
    expect(() =>
      validateDatabaseTarget('mongodb://127.0.0.1:27017/dukaanos', 'development')
    ).toThrow(/ONLY allows "DukaanOS_dev"/);
  });

  it('production ONLY accepts DukaanOS', () => {
    const res = validateDatabaseTarget(
      `mongodb+srv://u:p@cluster.mongodb.net/${ALLOWED_PROD_DB}?retryWrites=true`,
      'production'
    );
    expect(res).toEqual({ dbName: 'DukaanOS', env: 'production' });
  });

  it('production REJECTS DukaanOS_dev and any test database', () => {
    expect(() =>
      validateDatabaseTarget('mongodb+srv://u:p@cluster.mongodb.net/DukaanOS_dev?retryWrites=true', 'production')
    ).toThrow(/ONLY allows "DukaanOS"/);
    expect(() =>
      validateDatabaseTarget('mongodb+srv://u:p@cluster.mongodb.net/DukaanOS_test?retryWrites=true', 'production')
    ).toThrow(/ONLY allows "DukaanOS"/);
  });

  it('test ONLY accepts DukaanOS_test or dukaanos_test', () => {
    expect(validateDatabaseTarget('mongodb://127.0.0.1:27017/DukaanOS_test', 'test').dbName).toBe('DukaanOS_test');
    expect(validateDatabaseTarget('mongodb://127.0.0.1:27017/dukaanos_test', 'test').dbName).toBe('dukaanos_test');
    expect(() => validateDatabaseTarget('mongodb+srv://u:p@c.mongodb.net/DukaanOS', 'test')).toThrow(
      /ONLY allows "DukaanOS_test"/
    );
  });

  it('rejects missing or invalid MongoDB URI with no localhost fallback', () => {
    expect(() => validateDatabaseTarget(undefined, 'development')).toThrow(/missing/i);
    expect(() => validateDatabaseTarget('', 'production')).toThrow(/missing/i);
    expect(() => validateDatabaseTarget('http://not-mongo', 'development')).toThrow(/mongodb:\/\//i);
    expect(() => validateDatabaseTarget('mongodb+srv://u:p@cluster.mongodb.net', 'production')).toThrow(
      /explicitly include a database name/i
    );
  });

  it('connectDB uses modern hello command and disables autoIndex in production (mocked)', async () => {
    process.env.NODE_ENV = 'production';
    const connectSpy = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose as any);
    const adminCmdSpy = vi.fn().mockResolvedValue({ setName: 'atlas-rs0' });
    Object.defineProperty(mongoose.connection, 'db', {
      configurable: true,
      value: { admin: () => ({ command: adminCmdSpy }) },
    });

    await connectDB('mongodb+srv://u:p@cluster.mongodb.net/DukaanOS?retryWrites=true');

    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(connectSpy.mock.calls[0][1]).toMatchObject({ autoIndex: false });
    expect(adminCmdSpy).toHaveBeenCalledWith({ hello: 1 });
  });

  it('connectDB refuses to connect to DukaanOS in development BEFORE calling mongoose.connect', async () => {
    process.env.NODE_ENV = 'development';
    const connectSpy = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose as any);

    await expect(
      connectDB('mongodb+srv://u:p@cluster.mongodb.net/DukaanOS?retryWrites=true')
    ).rejects.toThrow(/ONLY allows "DukaanOS_dev"/);

    expect(connectSpy).not.toHaveBeenCalled();
  });
});
