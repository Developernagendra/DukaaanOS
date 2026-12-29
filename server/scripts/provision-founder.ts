import dotenv from 'dotenv';
dotenv.config();

import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB, uuidv4, extractDatabaseName, ALLOWED_DEV_DB } from '../src/config/database.js';
import { UserModel } from '../src/models/index.js';
import { ensureDefaultPlansAndSettings } from '../src/modules/founder/founder.service.js';

async function main() {
  const phone = process.argv[2] || process.env.FOUNDER_PHONE;
  const email = process.argv[3] || process.env.FOUNDER_EMAIL;
  const name = process.argv[4] || process.env.FOUNDER_NAME || 'Platform Founder';
  const password = process.argv[5] || process.env.FOUNDER_PASSWORD;

  if (!phone || !email || !password) {
    console.error('❌ Error: Missing required founder credentials.');
    console.error('Usage: npx tsx scripts/provision-founder.ts <phone> <email> <name> <password>');
    console.error('Or set environment variables: FOUNDER_PHONE, FOUNDER_EMAIL, FOUNDER_NAME, FOUNDER_PASSWORD');
    process.exit(1);
  }

  const env = process.env.NODE_ENV || 'development';
  const dbName = extractDatabaseName(process.env.MONGODB_URI || '');
  if ((env === 'production' || dbName !== ALLOWED_DEV_DB) && process.env.ALLOW_PROD_PROVISION !== 'YES') {
    console.error(`❌ SAFETY BLOCK: Refusing to run provision-founder.ts against "${dbName || '(unknown)'}" (${env}) without ALLOW_PROD_PROVISION=YES.`);
    process.exit(1);
  }

  console.log('==> Connecting to database...');
  await connectDB();

  console.log(`==> Checking user for phone: ${phone} / email: ${email}...`);
  let user = await UserModel.findOne({
    $or: [{ phone }, { email: email.toLowerCase() }],
  });

  const passwordHash = await bcrypt.hash(password, 10);

  if (user) {
    console.log(`==> Promoting existing user '${user.name}' to Platform SuperAdmin...`);
    user.isSuperAdmin = true;
    user.passwordHash = passwordHash;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
  } else {
    console.log(`==> Creating new Platform SuperAdmin user '${name}'...`);
    user = await UserModel.create({
      _id: uuidv4(),
      name,
      phone,
      email: email.toLowerCase(),
      passwordHash,
      isSuperAdmin: true,
      tokenVersion: 0,
    });
  }

  console.log('==> Ensuring default subscription plans and global platform settings...');
  await ensureDefaultPlansAndSettings();

  console.log('====================================================');
  console.log('✅ Platform Founder Super Admin Provisioned Successfully');
  console.log(`Phone:      ${user.phone}`);
  console.log(`Email:      ${user.email}`);
  console.log(`Password:   [REDACTED]`);
  console.log(`SuperAdmin: ${user.isSuperAdmin}`);
  console.log('====================================================');

  await disconnectDB();
}

main().catch((err) => {
  console.error('Failed to provision founder:', err);
  process.exit(1);
});
