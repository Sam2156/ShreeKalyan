import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { AuditLog } from '../models/AuditLog.js';
import { Society } from '../models/Society.js';
import { User } from '../models/User.js';
import { audit } from '../services/audit.js';
import { sendMail } from '../services/mailer.js';
import { notFound } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { hashPassword } from '../utils/password.js';
import { randomToken, sha256 } from '../utils/tokens.js';
import { validate } from '../utils/validate.js';

// Super Admin only: manage societies on the platform.
const router = Router();
router.use(requireAuth, requirePermission('platform:manage'));

router.get('/societies', asyncHandler(async (_req, res) => {
  const societies = await Society.find().sort({ createdAt: -1 }).limit(500);
  const counts = await User.aggregate([{ $match: { societyId: { $ne: null } } }, { $group: { _id: '$societyId', users: { $sum: 1 } } }]);
  const byId = new Map(counts.map((c) => [String(c._id), c.users]));
  res.json({ societies: societies.map((s) => ({ ...s.toJSON(), usersCount: byId.get(String(s._id)) ?? 0 })) });
}));

const createSchema = z.object({
  name: z.string().trim().min(3).max(150),
  regNo: z.string().trim().min(3).max(60),
  city: z.string().trim().max(80).optional(),
  address: z.string().trim().max(300).optional(),
  units: z.number().int().min(0).max(100000).optional(),
  admin: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(160),
    role: z.enum(['society_admin', 'treasurer']).default('society_admin'),
  }).strict(),
}).strict();

router.post('/societies', validate(createSchema), asyncHandler(async (req, res) => {
  const { admin, ...data } = req.body;
  const society = await Society.create({ ...data, status: 'active', createdBy: req.auth.userId });

  // The admin sets their own password through a one-time link.
  const token = randomToken(32);
  const adminUser = await User.create({
    societyId: society._id, name: admin.name, email: admin.email, role: admin.role,
    passwordHash: await hashPassword(randomToken(24)), mustChangePassword: true,
    resetTokenHash: sha256(token), resetTokenExpires: new Date(Date.now() + 48 * 60 * 60 * 1000),
  });
  await sendMail({
    to: admin.email,
    subject: `Your ${society.name} admin account`,
    text: `An admin account was created for ${society.name}.\nSet your password (valid 48 hours):\n${env.APP_URL}/?reset=${token}`,
  });
  await audit(req, { action: 'platform.society.created', societyId: society._id, entityType: 'Society', entityId: society._id, meta: { admin: adminUser.email } });
  res.status(201).json({ society, admin: { id: adminUser._id, email: adminUser.email } });
}));

const statusSchema = z.object({ status: z.enum(['active', 'suspended']) }).strict();

router.patch('/societies/:id/status', validate(statusSchema), asyncHandler(async (req, res) => {
  const society = await Society.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!society) throw notFound('Society not found');
  await audit(req, {
    action: `platform.society.${req.body.status}`, societyId: society._id, entityType: 'Society',
    entityId: society._id, severity: req.body.status === 'suspended' ? 'warning' : 'info',
  });
  res.json({ society });
}));

const settingsSchema = z.object({
  maintenanceAmount: z.number().min(0).max(1000000).optional(),
  dueDay: z.number().int().min(1).max(28).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, 'Nothing to update');

// Only the Super Admin sets the default monthly amount. It applies to bills created from now on;
// bills that already exist keep the amount they were made with.
router.patch('/societies/:id/settings', validate(settingsSchema), asyncHandler(async (req, res) => {
  const before = await Society.findById(req.params.id).select('maintenanceAmount dueDay');
  if (!before) throw notFound('Society not found');
  const society = await Society.findByIdAndUpdate(req.params.id, req.body, { new: true });
  await audit(req, {
    action: 'platform.society.settings_changed', societyId: society._id, entityType: 'Society', entityId: society._id,
    severity: 'warning',
    meta: { from: { maintenanceAmount: before.maintenanceAmount, dueDay: before.dueDay }, to: req.body },
  });
  res.json({ society });
}));

router.get('/audit-logs', requirePermission('platform:audit'), asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(limit);
  res.json({ logs });
}));

export default router;
