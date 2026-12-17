import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema(
  {
    societyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Society', required: true },
    memberCode: { type: String, required: true },
    unit: { type: String, required: true, trim: true, maxlength: 30 }, // bungalow number
    name: { type: String, required: true, trim: true, maxlength: 120 },
    lane: { type: String, trim: true, maxlength: 40, default: '' },
    occupancy: { type: String, enum: ['Owner Occupied', 'Tenant Occupied', 'Vacant'], default: 'Owner Occupied' },
    plotAreaSqFt: { type: Number, min: 0, default: 0 },
    parkingSlots: { type: String, trim: true, maxlength: 40, default: '' },
    familyCount: { type: Number, min: 0, max: 50, default: 1 },
    vehicleNumber: { type: String, trim: true, maxlength: 40, default: '' },
    phone: { type: String, trim: true, maxlength: 20, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 160, default: '' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    verified: { type: Boolean, default: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

memberSchema.index({ societyId: 1, unit: 1 }, { unique: true });
memberSchema.index({ societyId: 1, memberCode: 1 }, { unique: true });
memberSchema.index({ societyId: 1, userId: 1 });

export const Member = mongoose.model('Member', memberSchema);
