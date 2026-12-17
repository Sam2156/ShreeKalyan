import { Router } from 'express';
import { z } from 'zod';
import { hasPermissions } from '../config/permissions.js';
import { requireAuth, requirePermission, requireSociety, scoped } from '../middleware/auth.js';
import { Member } from '../models/Member.js';
import { nextSeq } from '../models/Counter.js';
import { User } from '../models/User.js';
import { audit } from '../services/audit.js';
import { sendMail } from '../services/mailer.js';
import { attachInvite } from '../services/invite.js';
import { forbidden, notFound } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { hashPassword } from '../utils/password.js';
import { randomToken } from '../utils/tokens.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(requireAuth, requireSociety);

const text = (max) => z.string().trim().max(max);
const memberFields = {
  name: z.string().trim().min(2).max(120),
  unit: z.string().trim().min(1).max(30),
  lane: text(40).optional(),
  occupancy: z.enum(['Owner Occupied', 'Tenant Occupied', 'Vacant']).optional(),
  plotAreaSqFt: z.number().min(0).max(1000000).optional(),
  parkingSlots: text(40).optional(),
  familyCount: z.number().int().min(0).max(50).optional(),
  vehicleNumber: text(40).optional(),
  phone: text(20).optional(),
  email: z.union([z.literal(''), z.string().trim().toLowerCase().email().max(160)]).optional(),
};

async function newMemberCode(societyId) {
  const n = await nextSeq(societyId, 'member');
  return `KBP-${new Date().getFullYear()}-${String(n).padStart(3, '0')}`;
}

// The logged-in member's own record.
router.get('/me', asyncHandler(async (req, res) => {
  const member = await Member.findOne(scoped(req, { userId: req.auth.userId }));
  if (!member) throw notFound('No bungalow is linked to your login yet. Please ask the Treasurer.');
  res.json({ member });
}));

router.get('/', requirePermission('members:read'), asyncHandler(async (req, res) => {
  const members = await Member.find(scoped(req)).sort({ unit: 1 }).limit(1000);
  res.json({ members });
}));

const createSchema = z.object({ ...memberFields, createLogin: z.boolean().optional() }).strict();

router.post('/', requirePermission('members:write'), validate(createSchema), asyncHandler(async (req, res) => {
  const { createLogin, ...data } = req.body;
  if (createLogin) {
    if (!data.email) throw forbidden('An email is needed to create a login');
    if (!hasPermissions(req.auth.role, ['users:create'])) throw forbidden('You cannot create logins');
  }
  const member = await Member.create({ ...data, societyId: req.societyId, memberCode: await newMemberCode(req.societyId) });

  let inviteLink;
  if (createLogin) {
    const user = new User({
      societyId: req.societyId, name: member.name, email: member.email, phone: member.phone, role: 'member',
      passwordHash: await hashPassword(randomToken(24)), mustChangePassword: true,
    });
    const link = attachInvite(user);
    await user.save();
    member.userId = user._id;
    await member.save();
    const emailSent = await sendMail({
      to: user.email,
      subject: 'Your Shree Kalyan Bungalows login',
      text: `Your member login was created. Set your password (valid 48 hours):\n${link}`,
    });
    if (!emailSent) inviteLink = link;
  }
  await audit(req, { action: 'members.created', entityType: 'Member', entityId: member._id, meta: { unit: member.unit } });
  res.status(201).json({ member, inviteLink });
}));

// Paste-import: many members at once (max 200). Rows with a duplicate unit are skipped, not overwritten.
const bulkSchema = z.object({
  rows: z.array(z.object({ unit: memberFields.unit, name: memberFields.name, phone: memberFields.phone, email: memberFields.email }).strict()).min(1).max(200),
}).strict();

router.post('/bulk', requirePermission('members:write'), validate(bulkSchema), asyncHandler(async (req, res) => {
  const existing = new Set((await Member.find(scoped(req)).select('unit')).map((m) => m.unit.toLowerCase()));
  const seen = new Set();
  const toCreate = [];
  const skipped = [];
  for (const row of req.body.rows) {
    const key = row.unit.toLowerCase();
    if (existing.has(key) || seen.has(key)) skipped.push(row.unit);
    else { seen.add(key); toCreate.push(row); }
  }
  let created = 0;
  if (toCreate.length) {
    const first = await nextSeq(req.societyId, 'member', toCreate.length);
    const year = new Date().getFullYear();
    const docs = toCreate.map((r, i) => ({
      ...r, societyId: req.societyId, memberCode: `KBP-${year}-${String(first + i).padStart(3, '0')}`,
    }));
    const inserted = await Member.insertMany(docs, { ordered: false }).catch((err) => {
      if (err.code === 11000 || err.writeErrors) return err.insertedDocs ?? [];
      throw err;
    });
    created = inserted.length;
  }
  await audit(req, { action: 'members.bulk_imported', entityType: 'Member', meta: { created, skipped: skipped.length } });
  res.status(201).json({ created, skipped });
}));

const updateSchema = z.object({
  ...Object.fromEntries(Object.entries(memberFields).map(([k, v]) => [k, v.optional()])),
  status: z.enum(['active', 'inactive']).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, 'Nothing to update');

router.patch('/:id', requirePermission('members:write'), validate(updateSchema), asyncHandler(async (req, res) => {
  const member = await Member.findOne(scoped(req, { _id: req.params.id }));
  if (!member) throw notFound('Member not found');
  Object.assign(member, req.body);
  await member.save();
  await audit(req, { action: 'members.updated', entityType: 'Member', entityId: member._id, meta: Object.keys(req.body) });
  res.json({ member });
}));

export default router;
