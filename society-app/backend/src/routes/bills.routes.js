import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requirePermission, requireSociety, scoped } from '../middleware/auth.js';
import { Bill } from '../models/Bill.js';
import { nextSeq } from '../models/Counter.js';
import { Member } from '../models/Member.js';
import { Payment } from '../models/Payment.js';
import { Society } from '../models/Society.js';
import { audit } from '../services/audit.js';
import { currentPeriod, dueDateFor, periodIndex, periodLabel } from '../services/dates.js';
import { AppError, badRequest, conflict, notFound } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(requireAuth, requireSociety);

// 'unpaid' becomes 'overdue' after the due date (no late fee is ever added).
const present = (bill) => {
  const o = bill.toJSON();
  o.displayStatus = bill.status === 'paid' ? 'paid' : bill.dueDate < new Date() ? 'overdue' : 'unpaid';
  o.periodLabel = periodLabel(bill.period);
  return o;
};

router.get('/', requirePermission('maintenance:read'), asyncHandler(async (req, res) => {
  const filter = scoped(req);
  if (req.query.period) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(req.query.period))) throw badRequest('Invalid period');
    filter.period = String(req.query.period);
  }
  const bills = await Bill.find(filter).sort({ period: -1, unit: 1 }).limit(2000);
  res.json({ bills: bills.map(present) });
}));

// A member's own bills and receipts.
router.get('/mine', requirePermission('maintenance:read:own'), asyncHandler(async (req, res) => {
  const member = await Member.findOne(scoped(req, { userId: req.auth.userId }));
  if (!member) return res.json({ bills: [] });
  const bills = await Bill.find(scoped(req, { memberId: member._id })).sort({ period: -1 }).limit(60);
  res.json({ bills: bills.map(present) });
}));

const generateSchema = z.object({ period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }).strict();

router.post('/generate', requirePermission('maintenance:generate'), validate(generateSchema), asyncHandler(async (req, res) => {
  const { period } = req.body;
  // Allow the current month and the next one; anything older/further is almost certainly a typo.
  const diff = periodIndex(period) - periodIndex(currentPeriod());
  if (diff > 1 || diff < -12) throw badRequest('Choose the current month or the next month');

  const society = await Society.findById(req.societyId).select('maintenanceAmount dueDay');
  const members = await Member.find(scoped(req, { status: 'active' })).sort({ unit: 1 });
  const have = new Set((await Bill.find(scoped(req, { period })).select('memberId')).map((b) => String(b.memberId)));
  const missing = members.filter((m) => !have.has(String(m._id)));

  let created = 0;
  if (missing.length) {
    const first = await nextSeq(req.societyId, `bill-${period}`, missing.length);
    const dueDate = dueDateFor(period, society.dueDay);
    const docs = missing.map((m, i) => ({
      societyId: req.societyId, memberId: m._id, unit: m.unit, memberName: m.name, period,
      billNo: `BIL-${period.replace('-', '')}-${String(first + i).padStart(3, '0')}`,
      amount: society.maintenanceAmount, dueDate,
    }));
    // The unique index protects against a second click or a race creating duplicates.
    const inserted = await Bill.insertMany(docs, { ordered: false }).catch((err) => {
      if (err.code === 11000 || err.writeErrors) return err.insertedDocs ?? [];
      throw err;
    });
    created = inserted.length;
  }
  await audit(req, { action: 'maintenance.generated', entityType: 'Bill', meta: { period, created, already: have.size, amount: society.maintenanceAmount } });
  res.status(201).json({ created, alreadyExisted: have.size, period });
}));

const paySchema = z.object({ note: z.string().trim().max(200).optional() }).strict();

// Only the Treasurer (payments:record). Always the full bill amount, cash only.
router.post('/:id/pay', requirePermission('payments:record'), validate(paySchema), asyncHandler(async (req, res) => {
  const now = new Date();
  // Atomic claim: only one request can flip unpaid -> paid. A double click or a race gets a clean 409.
  const bill = await Bill.findOneAndUpdate(
    scoped(req, { _id: req.params.id, status: 'unpaid' }),
    { $set: { status: 'paid', paidAt: now, receivedByName: req.user.name } },
    { new: true },
  );
  if (!bill) {
    const exists = await Bill.exists(scoped(req, { _id: req.params.id }));
    if (!exists) throw notFound('Bill not found');
    throw conflict('This bill is already paid');
  }
  try {
    const n = await nextSeq(req.societyId, `receipt-${now.getFullYear()}`);
    const receiptNo = `RCP-${now.getFullYear()}-${String(n).padStart(4, '0')}`;
    const payment = await Payment.create({
      societyId: req.societyId, billId: bill._id, activeKey: String(bill._id), memberId: bill.memberId, receiptNo, amount: bill.amount,
      receivedBy: req.auth.userId, receivedByName: req.user.name, paidAt: now, note: req.body.note,
    });
    bill.receiptNo = receiptNo;
    bill.paymentId = payment._id;
    await bill.save();
    await audit(req, { action: 'payments.cash_recorded', entityType: 'Payment', entityId: payment._id, meta: { receiptNo, unit: bill.unit, period: bill.period, amount: bill.amount } });
    res.status(201).json({ bill: present(bill), payment });
  } catch (err) {
    // Put the bill back so money is never marked paid without a receipt.
    await Bill.updateOne({ _id: bill._id }, { $set: { status: 'unpaid' }, $unset: { paidAt: 1, receivedByName: 1 } });
    throw err;
  }
}));

const reverseSchema = z.object({ reason: z.string().trim().min(5).max(300) }).strict();

// Fixes a wrong entry. The receipt stays in the books as "reversed"; nothing is deleted.
router.post('/:id/reverse', requirePermission('payments:refund'), validate(reverseSchema), asyncHandler(async (req, res) => {
  const bill = await Bill.findOne(scoped(req, { _id: req.params.id, status: 'paid' }));
  if (!bill) throw new AppError(404, 'No paid bill found', 'NOT_FOUND');
  const payment = await Payment.findOneAndUpdate(
    scoped(req, { _id: bill.paymentId, status: 'received' }),
    { $set: { status: 'reversed', reversedAt: new Date(), reversedBy: req.auth.userId, reverseReason: req.body.reason }, $unset: { activeKey: 1 } },
    { new: true },
  );
  if (!payment) throw conflict('This payment was already reversed');
  await Bill.updateOne({ _id: bill._id }, {
    $set: { status: 'unpaid' }, $unset: { paidAt: 1, receiptNo: 1, paymentId: 1, receivedByName: 1 },
  });
  await audit(req, { action: 'payments.reversed', entityType: 'Payment', entityId: payment._id, severity: 'warning', meta: { receiptNo: payment.receiptNo, reason: req.body.reason } });
  res.json({ ok: true });
}));

export default router;
