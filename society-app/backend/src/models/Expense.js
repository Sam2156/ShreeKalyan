import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
    societyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Society', required: true },
    voucherNo: { type: String, required: true },
    date: { type: Date, required: true },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    vendor: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 1000 }, // the society's explanation
    amount: { type: Number, required: true, min: 0.01 },
    ledgerAccount: { type: String, trim: true, maxlength: 80, default: '' },
    approvedBy: { type: String, trim: true, maxlength: 120 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    attachment: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: 'Attachment' },
      filename: String,
      mime: String,
      size: Number,
    },
    status: { type: String, enum: ['posted', 'reversed'], default: 'posted' },
    reversedAt: Date,
    reversedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reverseReason: { type: String, maxlength: 300 },
  },
  { timestamps: true },
);
expenseSchema.index({ societyId: 1, voucherNo: 1 }, { unique: true });
expenseSchema.index({ societyId: 1, date: -1 });

export const Expense = mongoose.model('Expense', expenseSchema);
