// DEVELOPMENT ONLY: creates demo data matching the UI's sample logins.
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { isProd } from '../config/env.js';
import { Society } from '../models/Society.js';
import { Member } from '../models/Member.js';
import { nextSeq } from '../models/Counter.js';
import { User } from '../models/User.js';
import { hashPassword } from '../utils/password.js';

if (isProd) {
  console.error('seed:dev is blocked in production.');
  process.exit(1);
}

await connectDB();
const passwordHash = await hashPassword('Kalyan@2026');

const society = await Society.findOneAndUpdate(
  { regNo: 'GJ/GDH/HSG/2026/001' },
  { name: 'Shree Kalyan Bungalows Co-op Housing Society', regNo: 'GJ/GDH/HSG/2026/001', city: 'Godhra', status: 'active', units: 64 },
  { upsert: true, new: true },
);
const other = await Society.findOneAndUpdate(
  { regNo: 'GJ/GDH/HSG/2026/002' },
  { name: 'Gokul Residency Co-op Society', regNo: 'GJ/GDH/HSG/2026/002', city: 'Godhra', status: 'active', units: 40 },
  { upsert: true, new: true },
);

const users = [
  { name: 'Platform Admin', email: 'platform.admin@kalyansocietyos.in', role: 'super_admin', societyId: null },
  { name: 'Society Secretary', email: 'secretary@kalyanparivar.org', role: 'society_admin', societyId: society._id },
  { name: 'Treasurer', email: 'treasurer@kalyanparivar.org', role: 'treasurer', societyId: society._id },
  { name: 'Rajesh Patel', email: 'rajesh.patel.b14@kalyanparivar.org', role: 'member', societyId: society._id },
  { name: 'Gokul Admin', email: 'admin@gokulresidency.org', role: 'society_admin', societyId: other._id },
];
for (const u of users) {
  await User.updateOne({ email: u.email }, { $set: { ...u, passwordHash, status: 'active' } }, { upsert: true });
}
const rajesh = await User.findOne({ email: 'rajesh.patel.b14@kalyanparivar.org' });
const demoMembers = [
  { unit: 'B-14', name: 'Rajeshbhai Patel', userId: rajesh._id, phone: '9825000014', email: rajesh.email },
  { unit: 'A-12', name: 'Ashokbhai Vora' },
  { unit: 'C-04', name: 'Meenaben Desai' },
  { unit: 'D-09', name: 'Sandeepbhai Parekh' },
  { unit: 'B-18', name: 'Harishbhai Modi' },
];
for (const m of demoMembers) {
  if (await Member.exists({ societyId: society._id, unit: m.unit })) continue;
  const n = await nextSeq(society._id, 'member');
  await Member.create({ ...m, societyId: society._id, memberCode: `KBP-${new Date().getFullYear()}-${String(n).padStart(3, '0')}` });
}
console.log('Seeded. Password for all demo users: Kalyan@2026\nTreasurer login: treasurer@kalyanparivar.org');
await mongoose.disconnect();
