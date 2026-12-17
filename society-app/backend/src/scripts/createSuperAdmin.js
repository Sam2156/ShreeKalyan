// Creates the first platform owner. Run once on a new database:
//   SUPERADMIN_EMAIL=you@example.com SUPERADMIN_PASSWORD='Strong@Pass123' npm run create:superadmin
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { hashPassword, passwordSchema } from '../utils/password.js';

const email = (process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.SUPERADMIN_PASSWORD || '';
if (!email || !password) {
  console.error('Set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD first.');
  process.exit(1);
}
const check = passwordSchema.safeParse(password);
if (!check.success) {
  console.error(check.error.issues[0].message);
  process.exit(1);
}

await connectDB();
if (await User.findOne({ email })) {
  console.log('That user already exists.');
} else {
  await User.create({
    name: process.env.SUPERADMIN_NAME || 'Platform Admin', email, role: 'super_admin',
    passwordHash: await hashPassword(password), passwordChangedAt: new Date(),
  });
  console.log(`Super admin created: ${email}`);
}
await mongoose.disconnect();
