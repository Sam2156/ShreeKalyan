import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ISSUER = 'society-os';
const AUDIENCE = 'society-os-web';

export function signAccessToken({ userId, sessionId, role, societyId }) {
  return jwt.sign(
    { sid: sessionId, role, soc: societyId ? String(societyId) : null },
    env.JWT_ACCESS_SECRET,
    { subject: String(userId), issuer: ISSUER, audience: AUDIENCE, expiresIn: env.ACCESS_TOKEN_TTL, algorithm: 'HS256' },
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: ISSUER, audience: AUDIENCE, algorithms: ['HS256'] });
}

export const randomToken = (bytes = 48) => crypto.randomBytes(bytes).toString('base64url');
export const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
