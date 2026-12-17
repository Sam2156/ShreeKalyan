import mongoose from 'mongoose';

// One document per refresh token. "familyId" links a rotation chain so that
// re-use of an old token can revoke the whole chain (token theft detection).
const sessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    societyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Society', default: null },
    familyId: { type: String, required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String },
    replacedByHash: { type: String },
    ip: { type: String },
    userAgent: { type: String, maxlength: 300 },
  },
  { timestamps: true },
);

// Keep expired sessions for 90 days as login history, then remove automatically.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

export const LoginSession = mongoose.model('LoginSession', sessionSchema);
