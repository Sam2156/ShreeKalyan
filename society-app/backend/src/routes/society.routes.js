import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requirePermission, requireSociety } from '../middleware/auth.js';
import { Society } from '../models/Society.js';
import { audit } from '../services/audit.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(requireAuth, requireSociety);

router.get('/', requirePermission('society:read'), asyncHandler(async (req, res) => {
  const society = await Society.findById(req.societyId);
  res.json({ society });
}));

const openingSchema = z.object({
  amount: z.number().min(-100000000).max(100000000),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
}).strict();

// Cash in hand at the start of a month. The Balance sheet in the Excel export starts from here.
router.patch('/opening-balance', requirePermission('accounts:write'), validate(openingSchema), asyncHandler(async (req, res) => {
  const society = await Society.findByIdAndUpdate(
    req.societyId, { openingBalance: req.body.amount, openingBalanceMonth: req.body.month }, { new: true },
  );
  await audit(req, { action: 'society.opening_balance_set', entityType: 'Society', entityId: society._id, severity: 'warning', meta: req.body });
  res.json({ society });
}));

export default router;
