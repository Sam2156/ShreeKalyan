import { LoginSession } from '../models/LoginSession.js';
import { Society } from '../models/Society.js';
import { User } from '../models/User.js';
import { hasPermissions } from '../config/permissions.js';
import { forbidden, unauthorized } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';

// Verifies the access token, then re-checks the DB so that deactivated users,
// suspended societies and revoked sessions are blocked immediately.
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized();

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw unauthorized('Session expired', 'TOKEN_EXPIRED');
  }

  const [user, session] = await Promise.all([
    User.findById(payload.sub),
    LoginSession.findOne({ _id: payload.sid, userId: payload.sub, revokedAt: null }).select('_id'),
  ]);
  if (!user || !session) throw unauthorized('Session is no longer valid', 'SESSION_REVOKED');
  if (user.status !== 'active') throw forbidden('Your account is not active', 'ACCOUNT_INACTIVE');

  if (user.societyId) {
    const society = await Society.findById(user.societyId).select('status');
    if (!society || society.status !== 'active') throw forbidden('Your society is not active', 'SOCIETY_INACTIVE');
  }

  // Role and society come from the database, never from the client or stale tokens.
  req.user = user;
  req.auth = { userId: user._id, role: user.role, societyId: user.societyId, sessionId: session._id };
  next();
});

export const requirePermission = (...required) => (req, _res, next) => {
  if (!req.auth) return next(unauthorized());
  if (!hasPermissions(req.auth.role, required)) return next(forbidden());
  next();
};

// Passes if the role has at least ONE of the listed permissions.
export const requireAnyPermission = (...options) => (req, _res, next) => {
  if (!req.auth) return next(unauthorized());
  if (!options.some((p) => hasPermissions(req.auth.role, [p]))) return next(forbidden());
  next();
};

// For society routes: guarantees a society context and exposes it as req.societyId.
export const requireSociety = (req, _res, next) => {
  if (!req.auth?.societyId) return next(forbidden('This action needs a society account'));
  req.societyId = req.auth.societyId;
  next();
};

// Always scope queries with this so cross-society reads are impossible.
export const scoped = (req, filter = {}) => ({ ...filter, societyId: req.societyId });
