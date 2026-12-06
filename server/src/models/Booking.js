import mongoose from 'mongoose';
import { AREAS, CATEGORIES, STATUSES } from '../config/constants.js';

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byRole: String,
    note: { type: String, maxlength: 200 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    trackingNo: { type: String, unique: true, required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    serviceName: String,
    category: { type: String, enum: CATEGORIES, index: true },
    price: { type: Number, required: true },
    area: { type: String, enum: AREAS, index: true },
    address: { type: String, required: true, maxlength: 200 },
    scheduledAt: { type: Date, required: true },
    slotKey: { type: String, unique: true, sparse: true },
    notes: { type: String, maxlength: 300 },
    photos: [{ _id: false, url: String, name: String, mime: String }],
    status: { type: String, enum: STATUSES, default: 'Requested', index: true },
    statusHistory: { type: [historySchema], default: [] },
    paymentStatus: { type: String, enum: ['Unpaid', 'Paid', 'Refunded'], default: 'Unpaid' },
  },
  { timestamps: true }
);

// ---- Status history is append-only ----
// Updates may only $push to statusHistory. Any attempt to $set / $unset / $pull / $pop it is rejected.
const touchesHistory = (o) => o && Object.keys(o).some((k) => k.startsWith('statusHistory'));
bookingSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate'], function (next) {
  const u = this.getUpdate() || {};
  if (touchesHistory(u) || touchesHistory(u.$set) || touchesHistory(u.$unset) || touchesHistory(u.$pull) || touchesHistory(u.$pop) || touchesHistory(u.$setOnInsert)) {
    return next(new Error('statusHistory is append-only and cannot be edited'));
  }
  next();
});
bookingSchema.pre('save', function (next) {
  if (!this.isNew && this.isModified('statusHistory')) return next(new Error('statusHistory is append-only and cannot be edited'));
  next();
});
bookingSchema.pre(['deleteOne', 'deleteMany', 'findOneAndDelete'], function (next) {
  next(new Error('Bookings cannot be deleted'));
});

export default mongoose.model('Booking', bookingSchema);
