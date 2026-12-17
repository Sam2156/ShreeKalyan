import mongoose from 'mongoose';

// Cash receipts. Never deleted: a mistake is fixed by reversing (status 'reversed') with a reason.
const paymentSchema = new mongoose.Schema(
  {
    societyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Society', required: true },
    billId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    receiptNo: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    mode: { type: String, enum: ['Cash'], default: 'Cash' },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    receivedByName: { type: String },
    paidAt: { type: Date, required: true },
    note: { type: String, maxlength: 200 },
    // Set only while the receipt is active; removed on reversal. The unique+sparse index below then allows
    // exactly one active receipt per bill, even under concurrent requests.
    activeKey: { type: String },
    status: { type: String, enum: ['received', 'reversed'], default: 'received' },
    reversedAt: { type: Date },
    reversedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reverseReason: { type: String, maxlength: 300 },
  },
  { timestamps: true },
);

paymentSchema.index({ societyId: 1, receiptNo: 1 }, { unique: true });
// A bill can have only ONE active receipt: blocks duplicate payment even under concurrent requests.
paymentSchema.index({ activeKey: 1 }, { unique: true, sparse: true });

export const Payment = mongoose.model('Payment', paymentSchema);
