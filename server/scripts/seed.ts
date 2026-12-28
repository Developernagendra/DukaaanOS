import * as process from 'node:process';
import * as dotenv from 'dotenv';
dotenv.config();

import { connectDB, disconnectDB } from '../src/config/database.js';
import { ensureDefaultPlansAndSettings } from '../src/modules/founder/founder.service.js';

async function main() {
  console.log('🌱 DukaanOS Database Seeding');
  console.log('🔒 Zero-Demo-Account Policy Active:');
  console.log('   - No demo accounts, demo shops, or mock credentials are created.');
  console.log('   - Real merchants must register via the UI or POST /api/v1/auth/register.');
  console.log('   - Platform SuperAdmins must be provisioned via scripts/provision-founder.ts with real credentials.');

  try {
    console.log('==> Connecting to MongoDB...');
    await connectDB();
    console.log('==> Ensuring default subscription plans and global platform settings...');
    await ensureDefaultPlansAndSettings();
    console.log('✅ Default subscription plans and platform settings initialized successfully.');
  } catch (err: any) {
    console.warn('⚠️  Could not connect to MongoDB or initialize defaults:', err.message || err);
    console.log('ℹ️  Ensure MongoDB is running to populate initial platform configuration.');
  } finally {
    await disconnectDB();
  }

  console.log('✅ Seeding routine complete.');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  });

