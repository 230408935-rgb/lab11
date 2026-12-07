import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';

const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_PASSWORD) {
  console.error('ADMIN_PASSWORD is missing. Set it in server/.env');
  process.exit(1);
}
if (!MONGODB_URI || !ADMIN_EMAIL) {
  console.error('MONGODB_URI and ADMIN_EMAIL must be set in server/.env');
  process.exit(1);
}
if (ADMIN_PASSWORD.length < 8 || Buffer.byteLength(ADMIN_PASSWORD, 'utf8') > 72) {
  console.error('ADMIN_PASSWORD must be 8 characters to 72 bytes');
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI);
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await User.findOneAndUpdate(
    { email: ADMIN_EMAIL.trim().toLowerCase() },
    { email: ADMIN_EMAIL.trim().toLowerCase(), passwordHash, role: 'admin' },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(`Administrator ${ADMIN_EMAIL} created/updated`);
} finally {
  await mongoose.disconnect();
}