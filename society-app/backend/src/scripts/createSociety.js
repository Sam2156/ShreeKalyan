// Creates your real society and its Treasurer login, and prints a link to set the password.
//   SOCIETY_NAME="Shree Kalyan Bungalows" SOCIETY_REG_NO="GJ/..." SOCIETY_CITY="Godhra" \
//   TREASURER_NAME="Your Name" TREASURER_EMAIL=you@example.com npm run create:society
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Society } from '../models/Society.js';
import { User } from '../models/User.js';
import { hashPassword } from '../utils/password.js';
import { randomToken, sha256 } from '../utils/tokens.js';

const need = (k) => {
  const v = (process.env[k] || '').trim();
  if (!v) {
    console.error(`Please set ${k}`);
    process.exit(1);
  }
  return v;
};
const name = need('SOCIETY_NAME');
const regNo = need('SOCIETY_REG_NO');
const tName = need('TREASURER_NAME');
const tEmail = need('TREASURER_EMAIL').toLowerCase();
// Normally the Treasurer. Use FIRST_USER_ROLE=society_admin if the Society Admin should be created first
// (the Society Admin can then create the Treasurer inside the website).
const role = process.env.FIRST_USER_ROLE === 'society_admin' ? 'society_admin' : 'treasurer';

await connectDB();
if (await Society.exists({ regNo })) {
  console.error('A society with this registration number already exists.');
  process.exit(1);
}
const society = await Society.create({
  name, regNo, city: process.env.SOCIETY_CITY || '', status: 'active', maintenanceAmount: 1500, dueDay: 10,
});
const token = randomToken(32);
await User.create({
  societyId: society._id, name: tName, email: tEmail, role,
  passwordHash: await hashPassword(randomToken(24)), mustChangePassword: true,
  resetTokenHash: sha256(token), resetTokenExpires: new Date(Date.now() + 48 * 60 * 60 * 1000),
});
console.log(`Society created: ${name}`);
console.log(`${role === 'treasurer' ? 'Treasurer' : 'Society Admin'}: ${tEmail}`);
console.log(`Open this link within 48 hours to set the password:\n${env.APP_URL}/?reset=${token}`);
await mongoose.disconnect();
