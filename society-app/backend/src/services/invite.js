import { env } from '../config/env.js';
import { randomToken, sha256 } from '../utils/tokens.js';

const HOURS_48 = 48 * 60 * 60 * 1000;

// Puts a fresh one-time "set your password" token on a user document (caller saves it) and returns the link.
export function attachInvite(user) {
  const token = randomToken(32);
  user.resetTokenHash = sha256(token);
  user.resetTokenExpires = new Date(Date.now() + HOURS_48);
  return `${env.APP_URL}/?reset=${token}`;
}

export const inviteFields = (token) => ({ resetTokenHash: sha256(token), resetTokenExpires: new Date(Date.now() + HOURS_48) });
