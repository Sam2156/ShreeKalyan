import mongoose from 'mongoose';

const billSchema = new mongoose.Schema(
  {
    societyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Society', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    // Snapshot so old bills stay readable even if the member record changes later.
    unit: { type: String, required: true },
    memberName: { type: String, required: true },
    period: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ }, // YYYY-MM
    billNo: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' },
    // Filled when paid, cleared if the payment is reversed (the Payment record itself is kept forever).
    paidAt: { type: Date },
    receiptNo: { type: String },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    receivedByName: { type: String },
  },
  { timestamps: true },
);

// One bill per member per month, enforced by the database.
billSchema.index({ societyId: 1, memberId: 1, period: 1 }, { unique: true });
billSchema.index({ societyId: 1, period: 1, status: 1 });
billSchema.index({ societyId: 1, billNo: 1 }, { unique: true });

export const Bill = mongoose.model('Bill', billSchema);
