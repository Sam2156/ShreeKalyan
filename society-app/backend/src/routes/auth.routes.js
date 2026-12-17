import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { permissionsFor, portalForRole, ROLE_LABELS } from '../config/permissions.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter, requireCsrfHeader } from '../middleware/security.js';
import { LoginSession } from '../models/LoginSession.js';
import { Society } from '../models/Society.js';
import { User } from '../models/User.js';
import { audit, clientInfo } from '../services/audit.js';
import { sendMail } from '../services/mailer.js';
import {
  cookieOptions, REFRESH_COOKIE, revokeAllForUser, revokeFamily, startSession,
} from '../services/session.js';
import { AppError, badRequest, forbidden, unauthorized } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { DUMMY_HASH, hashPassword, passwordSchema, verifyPassword } from '../utils/password.js';
import { randomToken, sha256 } from '../utils/tokens.js';
import { validate } from '../utils/validate.js';

const router = Router();
const GENERIC_LOGIN_ERROR = 'Invalid email or password';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(1).max(128),
  portal: z.enum(['Society Admin', 'Member', 'Super Admin']).optional(),
}).strict();

const lockMinutes = (failures) => {
  if (failures < 5 || failures % 5 !== 0) return 0;
  return Math.min(15 * 2 ** (failures / 5 - 1), 24 * 60);
};

async function publicUser(user) {
  const society = user.societyId ? await Society.findById(user.societyId).select('name regNo city') : null;
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleLabel: ROLE_LABELS[user.role],
    portal: portalForRole(user.role),
    permissions: permissionsFor(user.role),
    mustChangePassword: user.mustChangePassword,
    society: society ? { id: society._id, name: society.name, regNo: society.regNo, city: society.city } : null,
  };
}

router.post('/login', authLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password, portal } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  // Same work and same message whether or not the account exists.
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

  if (user && user.lockUntil && user.lockUntil > new Date()) {
    await audit(req, { action: 'auth.login.locked', actorId: user._id, actorEmail: email, societyId: user.societyId, severity: 'warning' });
    throw new AppError(429, 'Account temporarily locked. Try again later.', 'LOCKED');
  }

  if (!user || !passwordOk) {
    if (user) {
      user.failedLoginCount += 1;
      const mins = lockMinutes(user.failedLoginCount);
      if (mins) user.lockUntil = new Date(Date.now() + mins * 60 * 1000);
      await user.save();
    }
    await audit(req, { action: 'auth.login.failed', actorId: user?._id, actorEmail: email, societyId: user?.societyId, severity: 'warning' });
    throw unauthorized(GENERIC_LOGIN_ERROR, 'BAD_CREDENTIALS');
  }

  if (user.status !== 'active') throw forbidden('Your account is not active. Contact your society admin.', 'ACCOUNT_INACTIVE');
  if (user.societyId) {
    const society = await Society.findById(user.societyId).select('status');
    if (!society || society.status !== 'active') throw forbidden('Your society is not active.', 'SOCIETY_INACTIVE');
  }

  const userPortal = portalForRole(user.role);
  if (!userPortal) throw forbidden('Your role does not have a screen in this version yet.', 'NO_PORTAL');
  if (portal && portal !== userPortal) throw unauthorized(GENERIC_LOGIN_ERROR, 'BAD_CREDENTIALS');

  user.failedLoginCount = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  const { accessToken, refreshToken } = await startSession(user, clientInfo(req));
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions());
  req.user = user;
  await audit(req, { action: 'auth.login.success', actorId: user._id, societyId: user.societyId });
  res.json({ accessToken, user: await publicUser(user) });
}));

router.post('/refresh', authLimiter, requireCsrfHeader, asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw unauthorized('No session', 'NO_SESSION');

  const hash = sha256(token);
  const session = await LoginSession.findOne({ refreshTokenHash: hash });
  if (!session) throw unauthorized('Invalid session', 'NO_SESSION');

  if (session.revokedAt) {
    // A rotated/revoked token was presented again: treat as theft and kill the whole chain.
    await revokeFamily(session.familyId, 'reuse-detected');
    await audit(req, { action: 'auth.refresh.reuse_detected', actorId: session.userId, societyId: session.societyId, severity: 'critical' });
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
    throw unauthorized('Session is no longer valid', 'SESSION_REVOKED');
  }
  if (session.expiresAt < new Date()) throw unauthorized('Session expired', 'SESSION_EXPIRED');

  const user = await User.findById(session.userId);
  if (!user || user.status !== 'active') throw unauthorized('Session is no longer valid', 'SESSION_REVOKED');
  if (user.societyId) {
    const society = await Society.findById(user.societyId).select('status');
    if (!society || society.status !== 'active') throw forbidden('Your society is not active.', 'SOCIETY_INACTIVE');
  }

  // Rotate: old token dies, a new one is issued in the same family.
  const next = await startSession(user, { ...clientInfo(req), familyId: session.familyId });
  session.revokedAt = new Date();
  session.revokedReason = 'rotated';
  session.replacedByHash = sha256(next.refreshToken);
  await session.save();

  res.cookie(REFRESH_COOKIE, next.refreshToken, cookieOptions());
  res.json({ accessToken: next.accessToken, user: await publicUser(user) });
}));

router.post('/logout', requireCsrfHeader, asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (token) {
    const session = await LoginSession.findOne({ refreshTokenHash: sha256(token) });
    if (session) {
      await revokeFamily(session.familyId, 'logout');
      await audit(req, { action: 'auth.logout', actorId: session.userId, societyId: session.societyId });
    }
  }
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
  res.json({ ok: true });
}));

router.post('/logout-all', requireAuth, asyncHandler(async (req, res) => {
  await revokeAllForUser(req.auth.userId, 'logout-all');
  await audit(req, { action: 'auth.logout_all' });
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
  res.json({ ok: true });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  res.json({ user: await publicUser(req.user) });
}));

// Login history (own sessions only).
router.get('/sessions', requireAuth, asyncHandler(async (req, res) => {
  const sessions = await LoginSession.find({ userId: req.auth.userId })
    .sort({ createdAt: -1 }).limit(20)
    .select('createdAt ip userAgent revokedAt revokedReason expiresAt');
  res.json({ sessions });
}));

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
}).strict();

router.post('/change-password', requireAuth, validate(changePasswordSchema), asyncHandler(async (req, res) => {
  const user = await User.findById(req.auth.userId).select('+passwordHash');
  if (!(await verifyPassword(req.body.currentPassword, user.passwordHash))) {
    throw badRequest('Current password is incorrect', 'BAD_PASSWORD');
  }
  if (req.body.currentPassword === req.body.newPassword) throw badRequest('Choose a different password');
  user.passwordHash = await hashPassword(req.body.newPassword);
  user.passwordChangedAt = new Date();
  user.mustChangePassword = false;
  await user.save();
  await revokeAllForUser(user._id, 'password-changed');
  await audit(req, { action: 'auth.password.changed', severity: 'warning' });
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
  res.json({ ok: true, message: 'Password changed. Please sign in again.' });
}));

const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email().max(160) }).strict();

router.post('/forgot-password', authLimiter, validate(forgotSchema), asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && user.status === 'active') {
    const token = randomToken(32);
    user.resetTokenHash = sha256(token);
    user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    await sendMail({
      to: user.email,
      subject: 'Reset your Kalyan SocietyOS password',
      text: `Use this link within 30 minutes to reset your password:\n${env.APP_URL}/?reset=${token}\n\nIf you did not ask for this, ignore this email.`,
    });
    await audit(req, { action: 'auth.password.reset_requested', actorId: user._id, actorEmail: user.email, societyId: user.societyId });
  }
  // Same answer whether or not the email exists.
  res.json({ ok: true, message: 'If this email is registered, a reset link has been sent.' });
}));

const resetSchema = z.object({ token: z.string().min(20).max(200), newPassword: passwordSchema }).strict();

router.post('/reset-password', authLimiter, validate(resetSchema), asyncHandler(async (req, res) => {
  const user = await User.findOne({
    resetTokenHash: sha256(req.body.token),
    resetTokenExpires: { $gt: new Date() },
  }).select('+resetTokenHash +resetTokenExpires +passwordHash');
  if (!user) throw badRequest('This reset link is invalid or has expired', 'BAD_TOKEN');

  user.passwordHash = await hashPassword(req.body.newPassword);
  user.passwordChangedAt = new Date();
  user.mustChangePassword = false;
  user.failedLoginCount = 0;
  user.lockUntil = null;
  user.resetTokenHash = undefined; // single use
  user.resetTokenExpires = undefined;
  await user.save();
  await revokeAllForUser(user._id, 'password-reset');
  await audit(req, { action: 'auth.password.reset_done', actorId: user._id, actorEmail: user.email, societyId: user.societyId, severity: 'warning' });
  res.json({ ok: true, message: 'Password updated. You can sign in now.' });
}));

export default router;
