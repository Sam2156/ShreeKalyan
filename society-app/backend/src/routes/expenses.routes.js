import { Router } from 'express';
import { z } from 'zod';
import { requireAnyPermission, requireAuth, requirePermission, requireSociety, scoped } from '../middleware/auth.js';
import { Attachment } from '../models/Attachment.js';
import { nextSeq } from '../models/Counter.js';
import { Expense } from '../models/Expense.js';
import { audit } from '../services/audit.js';
import { conflict, notFound } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { readUpload } from '../utils/files.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(requireAuth, requireSociety);

// Admins (expenses:read) and every member (expenses:view) can see expenses and open the bills.
const canView = requireAnyPermission('expenses:read', 'expenses:view');

router.get('/', canView, asyncHandler(async (req, res) => {
  const expenses = await Expense.find(scoped(req)).sort({ date: -1, createdAt: -1 }).limit(1000);
  res.json({ expenses });
}));

const createSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().trim().min(2).max(60),
  vendor: z.string().trim().min(2).max(120),
  description: z.string().trim().min(3).max(1000),
  amount: z.number().positive().max(100000000),
  ledgerAccount: z.string().trim().max(80).optional(),
  attachment: z.object({
    filename: z.string().max(200),
    dataBase64: z.string().max(5 * 1024 * 1024),
  }).strict().optional(),
}).strict();

router.post('/', requirePermission('expenses:write'), validate(createSchema), asyncHandler(async (req, res) => {
  const { attachment, date, ...data } = req.body;
  const when = new Date(`${date}T00:00:00+05:30`);
  if (Number.isNaN(when.getTime()) || when > new Date(Date.now() + 24 * 60 * 60 * 1000)) {
    throw conflict('Date is not valid');
  }

  let attachmentInfo;
  let attachmentDoc;
  if (attachment) {
    const file = readUpload(attachment);
    attachmentDoc = await Attachment.create({
      societyId: req.societyId, filename: file.filename, mime: file.mime, size: file.size,
      data: file.buffer, uploadedBy: req.auth.userId,
    });
    attachmentInfo = { id: attachmentDoc._id, filename: file.filename, mime: file.mime, size: file.size };
  }

  try {
    const year = when.getFullYear();
    const n = await nextSeq(req.societyId, `voucher-${year}`);
    const expense = await Expense.create({
      ...data, date: when, societyId: req.societyId, voucherNo: `VCH-${year}-${String(n).padStart(4, '0')}`,
      approvedBy: req.user.name, createdBy: req.auth.userId, attachment: attachmentInfo,
    });
    await audit(req, { action: 'expenses.posted', entityType: 'Expense', entityId: expense._id, meta: { voucherNo: expense.voucherNo, amount: expense.amount, hasBill: !!attachmentInfo } });
    res.status(201).json({ expense });
  } catch (err) {
    if (attachmentDoc) await Attachment.deleteOne({ _id: attachmentDoc._id });
    throw err;
  }
}));

// Same society only; the file is streamed with the type decided on upload.
router.get('/:id/attachment', canView, asyncHandler(async (req, res) => {
  const expense = await Expense.findOne(scoped(req, { _id: req.params.id }));
  if (!expense?.attachment?.id) throw notFound('No bill attached');
  const file = await Attachment.findOne(scoped(req, { _id: expense.attachment.id })).select('+data');
  if (!file) throw notFound('File not found');
  res.set({
    'Content-Type': file.mime,
    'Content-Disposition': `inline; filename="${file.filename}"`,
    'Content-Length': file.size,
    'Cache-Control': 'private, no-store',
    'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
  });
  res.send(file.data);
}));

const reverseSchema = z.object({ reason: z.string().trim().min(5).max(300) }).strict();

router.post('/:id/reverse', requirePermission('expenses:approve'), validate(reverseSchema), asyncHandler(async (req, res) => {
  const expense = await Expense.findOneAndUpdate(
    scoped(req, { _id: req.params.id, status: 'posted' }),
    { $set: { status: 'reversed', reversedAt: new Date(), reversedBy: req.auth.userId, reverseReason: req.body.reason } },
    { new: true },
  );
  if (!expense) throw notFound('Expense not found or already reversed');
  await audit(req, { action: 'expenses.reversed', entityType: 'Expense', entityId: expense._id, severity: 'warning', meta: { voucherNo: expense.voucherNo, reason: req.body.reason } });
  res.json({ expense });
}));

export default router;
