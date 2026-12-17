import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requirePermission, requireSociety } from '../middleware/auth.js';
import { Society } from '../models/Society.js';
import { audit } from '../services/audit.js';
import { currentPeriod } from '../services/dates.js';
import { buildWorkbook } from '../services/excelReport.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(requireAuth, requireSociety);

const querySchema = z.object({
  sheet: z.enum(['all', 'maintenance', 'payments', 'expenses', 'balance']).default('all'),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
}).strict();

const FILES = {
  all: 'society-report', maintenance: 'maintenance-collection', payments: 'payment-ledger',
  expenses: 'monthly-expense', balance: 'account-balance',
};

// Excel export: ?sheet=all|maintenance|payments|expenses|balance &year=2026 &month=2026-12
router.get('/export', requirePermission('reports:read'), validate(querySchema, 'query'), asyncHandler(async (req, res) => {
  const society = await Society.findById(req.societyId);
  const month = req.query.month ?? currentPeriod();
  const year = req.query.year ?? Number(month.slice(0, 4));
  const buffer = await buildWorkbook(society, { sheet: req.query.sheet, year, month });
  await audit(req, { action: 'reports.exported', entityType: 'Report', meta: { sheet: req.query.sheet, year, month } });
  const name = ['expenses', 'payments'].includes(req.query.sheet)
    ? `${FILES[req.query.sheet]}-${month}`
    : `${FILES[req.query.sheet]}-${year}`;
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="${name}.xlsx"`,
    'Cache-Control': 'private, no-store',
  });
  res.send(Buffer.from(buffer));
}));

export default router;
