import mongoose from 'mongoose';

const societySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    regNo: { type: String, required: true, trim: true, unique: true, maxlength: 60 },
    city: { type: String, trim: true, maxlength: 80 },
    address: { type: String, trim: true, maxlength: 300 },
    contactEmail: { type: String, trim: true, lowercase: true, maxlength: 120 },
    contactPhone: { type: String, trim: true, maxlength: 20 },
    units: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: ['pending', 'active', 'suspended'], default: 'pending', index: true },
    maintenanceAmount: { type: Number, min: 0, default: 1500 },
    dueDay: { type: Number, min: 1, max: 28, default: 10 },
    openingBalance: { type: Number, default: 0 }, // cash in hand at the start of openingBalanceMonth
    openingBalanceMonth: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    financialYearStartMonth: { type: Number, min: 1, max: 12, default: 4 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Society = mongoose.model('Society', societySchema);
