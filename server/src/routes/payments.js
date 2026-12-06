import { Router } from 'express';
import crypto from 'crypto';
import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import { protect, allow } from '../middleware/auth.js';
import { wrap, httpError, str } from '../middleware/error.js';
import { notify, notifyRole } from '../utils/realtime.js';
import Provider from '../models/Provider.js';

const router = Router();
router.use(protect, allow('customer'));

/*
 * POST /api/payments/pay   body: { bookingId }   header: Idempotency-Key
 * - Same key again  -> returns the stored result, never charges twice.
 * - Unique index on idempotencyKey stops two parallel requests with the same key.
 * - Partial unique index on booking stops two different keys paying the same booking.
 * - Wallet is debited with one atomic update that also checks the balance.
 */
router.post('/pay', wrap(async (req, res) => {
  const key = str(req.header('Idempotency-Key'));
  if (key.length < 8 || key.length > 100) throw httpError(400, 'Idempotency-Key header (8-100 chars) is required');
  const bookingId = str(req.body.bookingId);

  const replay = async (p) => {
    const me = await User.findById(req.user._id);
    return res.status(p.status === 'failed' ? 402 : 200).json({ payment: p, replayed: true, balance: me.walletBalance, msg: p.failReason });
  };

  const existing = await Payment.findOne({ idempotencyKey: key });
  if (existing) {
    if (String(existing.customer) !== String(req.user._id) || String(existing.booking) !== bookingId) throw httpError(422, 'This Idempotency-Key was used for a different request');
    return replay(existing);
  }

  const booking = await Booking.findOne({ _id: bookingId, customer: req.user._id });
  if (!booking) throw httpError(404, 'Booking not found');
  if (booking.status === 'Cancelled') throw httpError(400, 'Cancelled bookings cannot be paid');
  if (booking.paymentStatus === 'Paid') throw httpError(409, 'Already paid');

  let payment;
  try {
    payment = await Payment.create({ booking: booking._id, customer: req.user._id, amount: booking.price, idempotencyKey: key });
  } catch (e) {
    if (e.code === 11000) {
      const again = await Payment.findOne({ idempotencyKey: key });
      if (again) return replay(again); // parallel retry with same key
      throw httpError(409, 'This booking is already being paid');
    }
    throw e;
  }

  const debited = await User.findOneAndUpdate(
    { _id: req.user._id, walletBalance: { $gte: booking.price } },
    { $inc: { walletBalance: -booking.price } },
    { new: true }
  );
  if (!debited) {
    payment.status = 'failed'; payment.active = false; payment.failReason = 'Insufficient wallet balance';
    await payment.save();
    await notify(req.user._id, {
      type: 'payment',
      message: `Payment for ${booking.trackingNo} failed: insufficient wallet balance.`,
      booking: booking._id,
    });
    await notifyRole('admin', {
      type: 'payment',
      message: `Payment for ${booking.trackingNo} failed: insufficient wallet balance.`,
      booking: booking._id,
    });
    return replay(payment);
  }

  payment.status = 'success';
  payment.reference = 'PAY-' + crypto.randomBytes(5).toString('hex').toUpperCase();
  await payment.save();
  await Booking.updateOne({ _id: booking._id }, { paymentStatus: 'Paid' });
  await notifyRole('admin', {
    type: 'payment',
    message: `Payment of Rs ${booking.price} received for ${booking.trackingNo}.`,
    booking: booking._id,
  });
  await notify(req.user._id, { type: 'payment', message: `Payment of Rs ${booking.price} received for ${booking.trackingNo}`, booking: booking._id });
  if (booking.provider) {
    await notify(booking.provider, { type: 'payment', message: `${booking.trackingNo} has been paid by the customer`, booking: booking._id });
  } else {
    const providers = await Provider.find({ status: 'verified', category: booking.category }).select('user');
    await Promise.all(providers.map(async ({ user }) => {
      await notify(user, { type: 'payment', message: `${booking.trackingNo} has been paid by the customer`, booking: booking._id });
    }));
  }
  res.status(201).json({ payment, balance: debited.walletBalance, replayed: false });
}));
export default router;
