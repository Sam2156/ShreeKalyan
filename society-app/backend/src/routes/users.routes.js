import { Router } from 'express';
import { z } from 'zod';
import { assignableRoles, ROLES } from '../config/permissions.js';
import { requireAuth, requirePermission, requireSociety, scoped } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { audit } from '../services/audit.js';
import { mailConfigured, sendMail } from '../services/mailer.js';
import { attachInvite } from '../services/invite.js';
import { revokeAllForUser } from '../services/session.js';
import { forbidden, notFound } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { hashPassword } from '../utils/password.js';
import { randomToken } from '../utils/tokens.js';
import { validate } from '../utils/validate.js';

// Society-level user management. Every query is scoped to the caller's own society.
const router = Router();
router.use(requireAuth, requireSociety);

router.get('/', requirePermission('users:read'), asyncHandler(async (req, res) => {
  // Callers who can only manage some roles see only those roles.
  const roles = assignableRoles(req.auth.role);
  const users = await User.find(scoped(req, { role: { $in: roles } })).sort({ createdAt: -1 }).limit(500);
  res.json({ users });
}));

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: z.string().trim().max(20).optional(),
  role: z.enum(ROLES),
}).strict();

router.post('/', requirePermission('users:create'), validate(createSchema), asyncHandler(async (req, res) => {
  // Privilege-escalation guard: the role must be one this caller may hand out.
  if (!assignableRoles(req.auth.role).includes(req.body.role)) throw forbidden('You cannot assign this role');

  const user = new User({
    ...req.body,
    societyId: req.societyId, // never from the request body
    passwordHash: await hashPassword(randomToken(24)),
    mustChangePassword: true,
  });
  const link = attachInvite(user);
  await user.save();
  const emailSent = await sendMail({
    to: user.email,
    subject: 'Your Kalyan SocietyOS account',
    text: `An account was created for you. Set your password (valid 48 hours):\n${link}`,
  });
  await audit(req, { action: 'users.created', entityType: 'User', entityId: user._id, meta: { role: user.role } });
  // When email is not set up, the creator gets the link to hand over personally.
  res.status(201).json({ user, emailSent, inviteLink: emailSent ? undefined : link });
}));

const updateSchema = z.object({
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
  role: z.enum(ROLES).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, 'Nothing to update');

router.patch('/:id', requirePermission('users:update'), validate(updateSchema), asyncHandler(async (req, res) => {
  // IDOR guard: the id AND the society must match.
  const user = await User.findOne(scoped(req, { _id: req.params.id }));
  if (!user) throw notFound('User not found');
  if (!assignableRoles(req.auth.role).includes(user.role)) throw forbidden('You cannot manage this user');
  if (String(user._id) === String(req.auth.userId)) throw forbidden('You cannot change your own role or status');

  if (req.body.role) {
    if (!assignableRoles(req.auth.role).includes(req.body.role)) throw forbidden('You cannot assign this role');
    user.role = req.body.role;
  }
  if (req.body.status) user.status = req.body.status;
  await user.save();
  if (req.body.status && req.body.status !== 'active') await revokeAllForUser(user._id, `status-${req.body.status}`);
  await audit(req, { action: 'users.updated', entityType: 'User', entityId: user._id, severity: 'warning', meta: req.body });
  res.json({ user });
}));

// New "set your password" link (for someone who lost the first one). Only for users this caller may manage.
router.post('/:id/invite', requirePermission('users:update'), asyncHandler(async (req, res) => {
  const user = await User.findOne(scoped(req, { _id: req.params.id }));
  if (!user) throw notFound('User not found');
  if (!assignableRoles(req.auth.role).includes(user.role)) throw forbidden('You cannot manage this user');
  if (user.status !== 'active') throw forbidden('Activate the user first');
  const link = attachInvite(user);
  await user.save();
  const emailSent = await sendMail({
    to: user.email,
    subject: 'Set your Kalyan SocietyOS password',
    text: `Use this link within 48 hours to set your password:\n${link}`,
  });
  await audit(req, { action: 'users.invite_resent', entityType: 'User', entityId: user._id, severity: 'warning' });
  res.json({ emailSent, inviteLink: emailSent ? undefined : link, mailConfigured });
}));

export default router;
