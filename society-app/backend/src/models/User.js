import mongoose from 'mongoose';
import { ROLES } from '../config/permissions.js';

const userSchema = new mongoose.Schema(
  {
    // null only for super_admin. Always taken from the DB, never from the request.
    societyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Society', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 160 },
    phone: { type: String, trim: true, maxlength: 20 },
    role: { type: String, enum: ROLES, required: true },
    status: { type: String, enum: ['active', 'inactive', 'suspended'], default: 'active' },

    passwordHash: { type: String, required: true, select: false },
    passwordChangedAt: { type: Date },
    mustChangePassword: { type: Boolean, default: false },

    failedLoginCount: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    lastLoginAt: { type: Date },

    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
  },
  { timestamps: true },
);

userSchema.index({ societyId: 1, role: 1 });

// Never leak secrets even if a document is serialised by mistake.
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.resetTokenHash;
    delete ret.resetTokenExpires;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
