import mongoose from 'mongoose';
const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    status: { type: String, enum: ['pending', 'success', 'failed', 'refunded'], default: 'pending' },
    failReason: String,
    reference: String,
    // true while the payment is pending/success. Lets the DB guarantee one live payment per booking.
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);
paymentSchema.index({ booking: 1 }, { unique: true, partialFilterExpression: { active: true } });
export default mongoose.model('Payment', paymentSchema);
