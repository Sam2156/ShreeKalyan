// Single source of truth for roles and permissions (backend enforces; frontend only mirrors).
export const ROLES = [
  'super_admin', 'society_admin', 'chairman', 'secretary', 'treasurer',
  'accountant', 'member', 'security_guard', 'maintenance_staff', 'auditor',
];

export const ROLE_LABELS = {
  super_admin: 'Super Admin', society_admin: 'Society Admin', chairman: 'Society Chairman',
  secretary: 'Society Secretary', treasurer: 'Society Treasurer', accountant: 'Accountant',
  member: 'Society Member', security_guard: 'Security Guard',
  maintenance_staff: 'Maintenance Staff', auditor: 'Auditor',
};

// Which screen set of the UI each role opens. Roles without a screen yet are blocked from login.
export const ADMIN_PORTAL_ROLES = ['society_admin', 'chairman', 'secretary', 'treasurer', 'accountant', 'auditor'];
export function portalForRole(role) {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'member') return 'Member';
  if (ADMIN_PORTAL_ROLES.includes(role)) return 'Society Admin';
  return null;
}

const ALL_SOCIETY = [
  'society:read',
  'users:read', 'users:create', 'users:update',
  'members:read', 'members:write', 'members:approve',
  'flats:read', 'flats:write',
  'maintenance:read', 'maintenance:generate', 'maintenance:adjust',
  'payments:read', 'payments:record', 'payments:verify', 'payments:refund',
  'accounts:read', 'accounts:write',
  'expenses:read', 'expenses:write', 'expenses:approve',
  'complaints:read', 'complaints:write', 'complaints:assign',
  'notices:read', 'notices:write',
  'meetings:read', 'meetings:write',
  'elections:read', 'elections:manage',
  'staff:read', 'staff:write',
  'visitors:read', 'visitors:write',
  'documents:read', 'documents:write',
  'reports:read', 'audit:read',
];

const pick = (...list) => list;

// Society rule: only the Treasurer collects cash and issues receipts.
const NO_CASH = ALL_SOCIETY.filter((p) => p !== 'payments:record');

export const ROLE_PERMISSIONS = {
  super_admin: pick('platform:manage', 'platform:audit'),
  society_admin: NO_CASH,
  chairman: NO_CASH.filter((p) => !['users:create', 'users:update'].includes(p)),
  secretary: pick(
    'society:read', 'members:read', 'members:write', 'members:approve', 'flats:read', 'flats:write',
    'complaints:read', 'complaints:write', 'complaints:assign', 'notices:read', 'notices:write',
    'meetings:read', 'meetings:write', 'elections:read', 'elections:manage', 'visitors:read',
    'documents:read', 'documents:write', 'reports:read', 'maintenance:read', 'payments:read',
  ),
  treasurer: pick(
    'society:read', 'members:read', 'members:write', 'flats:read', 'maintenance:read', 'maintenance:generate',
    'maintenance:adjust', 'payments:read', 'payments:record', 'payments:verify', 'payments:refund',
    'users:read', 'users:create', 'users:update',
    'accounts:read', 'accounts:write', 'expenses:read', 'expenses:write', 'expenses:approve',
    'notices:read', 'meetings:read', 'documents:read', 'documents:write', 'reports:read',
  ),
  accountant: pick(
    'society:read', 'members:read', 'flats:read', 'maintenance:read', 'payments:read',
    'accounts:read', 'accounts:write', 'expenses:read', 'expenses:write', 'reports:read', 'notices:read',
  ),
  member: pick(
    'society:read', 'members:read:own', 'expenses:view', 'maintenance:read:own', 'payments:read:own', 'complaints:read:own', 'complaints:write:own',
    'notices:read', 'meetings:read', 'elections:vote', 'visitors:read:own', 'visitors:write:own',
    'documents:read:public',
  ),
  security_guard: pick('society:read', 'visitors:read', 'visitors:write', 'notices:read'),
  maintenance_staff: pick('society:read', 'complaints:read:assigned', 'complaints:update:assigned', 'notices:read'),
  auditor: pick(
    'society:read', 'members:read', 'flats:read', 'maintenance:read', 'payments:read', 'accounts:read',
    'expenses:read', 'reports:read', 'audit:read', 'documents:read', 'meetings:read',
  ),
};

export function permissionsFor(role) {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasPermissions(role, required) {
  const granted = permissionsFor(role);
  return required.every((p) => granted.includes(p));
}

// Roles a creator may assign. Nobody can create a super_admin through the society API.
export function assignableRoles(creatorRole) {
  if (creatorRole === 'society_admin') return ROLES.filter((r) => r !== 'super_admin');
  if (creatorRole === 'treasurer') return ['member'];
  return [];
}
