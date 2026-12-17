import { env } from '../config/env.js';
import { LoginSession } from '../models/LoginSession.js';
import { randomToken, sha256, signAccessToken } from '../utils/tokens.js';

const DAY = 24 * 60 * 60 * 1000;

export const REFRESH_COOKIE = 'refresh_token';

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * DAY,
  };
}

export async function startSession(user, { ip, userAgent, familyId }) {
  const refreshToken = randomToken();
  const session = await LoginSession.create({
    userId: user._id,
    societyId: user.societyId ?? null,
    familyId: familyId ?? randomToken(16),
    refreshTokenHash: sha256(refreshToken),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY),
    ip,
    userAgent,
  });
  const accessToken = signAccessToken({
    userId: user._id, sessionId: session._id, role: user.role, societyId: user.societyId,
  });
  return { accessToken, refreshToken, session };
}

export async function revokeFamily(familyId, reason) {
  await LoginSession.updateMany({ familyId, revokedAt: null }, { revokedAt: new Date(), revokedReason: reason });
}

export async function revokeAllForUser(userId, reason) {
  await LoginSession.updateMany({ userId, revokedAt: null }, { revokedAt: new Date(), revokedReason: reason });
}
