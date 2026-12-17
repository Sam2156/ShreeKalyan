import mongoose from 'mongoose';

const auditSchema = new mongoose.Schema(
  {
    societyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Society', default: null, index: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorEmail: { type: String },
    action: { type: String, required: true, index: true },
    entityType: { type: String },
    entityId: { type: String },
    severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
    ip: { type: String },
    userAgent: { type: String, maxlength: 300 },
    meta: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditSchema.index({ createdAt: -1 });

// Append-only: block every kind of update or delete.
const blocked = [
  'updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndReplace', 'replaceOne',
  'deleteOne', 'deleteMany', 'findOneAndDelete', 'findOneAndRemove',
];
for (const op of blocked) {
  auditSchema.pre(op, function () {
    throw new Error('Audit logs are immutable');
  });
}
auditSchema.pre('save', function () {
  if (!this.isNew) throw new Error('Audit logs are immutable');
});
auditSchema.pre('deleteOne', { document: true, query: false }, function () {
  throw new Error('Audit logs are immutable');
});

export const AuditLog = mongoose.model('AuditLog', auditSchema);
