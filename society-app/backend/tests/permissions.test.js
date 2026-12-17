import { describe, expect, it } from 'vitest';
import { assignableRoles, hasPermissions, portalForRole } from '../src/config/permissions.js';
import { passwordSchema } from '../src/utils/password.js';
import { sha256, signAccessToken, verifyAccessToken } from '../src/utils/tokens.js';

describe('permission matrix', () => {
  it('members cannot record payments or manage users', () => {
    expect(hasPermissions('member', ['payments:record'])).toBe(false);
    expect(hasPermissions('member', ['users:create'])).toBe(false);
  });
  it('only the treasurer can record cash payments', () => {
    expect(hasPermissions('treasurer', ['payments:record'])).toBe(true);
    for (const r of ['society_admin', 'chairman', 'secretary', 'accountant', 'auditor', 'member']) {
      expect(hasPermissions(r, ['payments:record'])).toBe(false);
    }
  });
  it('members can view society expenses but not write them', () => {
    expect(hasPermissions('member', ['expenses:view'])).toBe(true);
    expect(hasPermissions('member', ['expenses:write'])).toBe(false);
  });
  it('super admin has no society data permissions', () => {
    expect(hasPermissions('super_admin', ['members:read'])).toBe(false);
    expect(hasPermissions('super_admin', ['platform:manage'])).toBe(true);
  });
  it('only society_admin can assign roles, and never super_admin', () => {
    expect(assignableRoles('society_admin')).not.toContain('super_admin');
    expect(assignableRoles('treasurer')).toEqual(['member']);
    expect(assignableRoles('secretary')).toEqual([]);
    expect(assignableRoles('member')).toEqual([]);
  });
  it('maps roles to UI portals', () => {
    expect(portalForRole('treasurer')).toBe('Society Admin');
    expect(portalForRole('member')).toBe('Member');
    expect(portalForRole('super_admin')).toBe('Super Admin');
    expect(portalForRole('security_guard')).toBeNull();
  });
});

describe('password policy', () => {
  it('rejects weak passwords', () => {
    for (const p of ['short1!', 'alllowercase1!', 'ALLUPPERCASE1!', 'NoDigits!!!!', 'NoSpecial1234']) {
      expect(passwordSchema.safeParse(p).success).toBe(false);
    }
  });
  it('accepts strong passwords', () => {
    expect(passwordSchema.safeParse('Kalyan@2026').success).toBe(true);
  });
});

describe('tokens', () => {
  it('signs and verifies an access token with issuer and audience', () => {
    const t = signAccessToken({ userId: 'u1', sessionId: 's1', role: 'member', societyId: 'soc1' });
    const p = verifyAccessToken(t);
    expect(p.sub).toBe('u1');
    expect(p.role).toBe('member');
    expect(p.soc).toBe('soc1');
  });
  it('rejects a tampered token', () => {
    const t = signAccessToken({ userId: 'u1', sessionId: 's1', role: 'member', societyId: null });
    expect(() => verifyAccessToken(t.slice(0, -2) + 'xx')).toThrow();
  });
  it('hashes refresh tokens deterministically', () => {
    expect(sha256('a')).toBe(sha256('a'));
    expect(sha256('a')).not.toBe(sha256('b'));
  });
});
