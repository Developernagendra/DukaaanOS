import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/database.js';

async function check() {
  await connectDB();
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database handle is undefined');
  }

  const collections = await db.listCollections().toArray();
  console.log(`\n======================================================`);
  console.log(`📊 Active Collections in Database: "${mongoose.connection.name}"`);
  console.log(`🌐 Host: ${mongoose.connection.host}`);
  console.log(`======================================================`);
  
  for (const c of collections.sort((a, b) => a.name.localeCompare(b.name))) {
    const count = await db.collection(c.name).countDocuments();
    const indexes = await db.collection(c.name).indexes();
    console.log(`📁 ${c.name.padEnd(25)} : ${count.toString().padStart(4)} docs | ${indexes.length} indexes`);
  }
  console.log(`======================================================\n`);

  await disconnectDB();
}

check().catch((err) => {
  console.error('Check failed:', err);
  process.exit(1);
});
