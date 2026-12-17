import mongoose from 'mongoose';

// Atomic per-society running numbers (receipts, vouchers, member codes).
const counterSchema = new mongoose.Schema({
  societyId: { type: mongoose.Schema.Types.ObjectId, required: true },
  key: { type: String, required: true },
  seq: { type: Number, default: 0 },
});
counterSchema.index({ societyId: 1, key: 1 }, { unique: true });

export const Counter = mongoose.model('Counter', counterSchema);

// Reserves `count` numbers and returns the first one.
export async function nextSeq(societyId, key, count = 1) {
  const doc = await Counter.findOneAndUpdate(
    { societyId, key },
    { $inc: { seq: count } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return doc.seq - count + 1;
}
