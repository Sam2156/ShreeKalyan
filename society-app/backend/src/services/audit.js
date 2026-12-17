import { AuditLog } from '../models/AuditLog.js';

export const clientInfo = (req) => ({ ip: req.ip, userAgent: (req.get('user-agent') || '').slice(0, 300) });

// Audit must never break the main request.
export async function audit(req, { action, societyId, actorId, actorEmail, entityType, entityId, severity = 'info', meta }) {
  try {
    await AuditLog.create({
      action,
      societyId: societyId ?? req.auth?.societyId ?? null,
      actorId: actorId ?? req.auth?.userId ?? null,
      actorEmail: actorEmail ?? req.user?.email,
      entityType,
      entityId: entityId ? String(entityId) : undefined,
      severity,
      meta,
      ...clientInfo(req),
    });
  } catch (err) {
    console.error('Audit write failed:', err.message);
  }
}
