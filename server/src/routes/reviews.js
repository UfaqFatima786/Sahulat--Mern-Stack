import { Router } from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Provider from '../models/Provider.js';
import Review from '../models/Review.js';
import { protect, allow } from '../middleware/auth.js';
import { wrap, httpError, str } from '../middleware/error.js';
import { notify, notifyRole } from '../utils/realtime.js';

const router = Router();

async function getRatingSummary(providerId) {
  const [summary] = await Review.aggregate([
    { $match: { provider: new mongoose.Types.ObjectId(String(providerId)) } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  return {
    ratingAverage: summary ? Math.round(summary.average * 10) / 10 : 0,
    ratingCount: summary?.count || 0,
  };
}

router.get('/providers/:providerId', wrap(async (req, res) => {
  const { providerId } = req.params;
  if (!mongoose.isValidObjectId(providerId)) throw httpError(400, 'Choose a valid provider');
  const provider = await Provider.findOne({ user: providerId, status: 'verified' }).select('user');
  if (!provider) throw httpError(404, 'Verified provider not found');

  const [summary, reviews] = await Promise.all([
    getRatingSummary(provider.user),
    Review.find({ provider: provider.user }).select('rating comment createdAt').sort({ createdAt: -1 }).limit(50),
  ]);
  res.json({ ...summary, reviews });
}));

router.use(protect);

router.post('/bookings/:bookingId', allow('customer'), wrap(async (req, res) => {
  const { bookingId } = req.params;
  if (!mongoose.isValidObjectId(bookingId)) throw httpError(400, 'Choose a valid booking');
  const booking = await Booking.findOne({ _id: bookingId, customer: req.user._id }).select('status provider serviceName');
  if (!booking) throw httpError(404, 'Booking not found');
  if (booking.status !== 'Completed') throw httpError(400, 'You can review a booking after it is completed');
  if (!booking.provider) throw httpError(400, 'This booking has no assigned provider to review');

  const rating = Number(req.body.rating);
  const comment = str(req.body.comment);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw httpError(400, 'Choose a rating from 1 to 5');
  if (comment.length > 500) throw httpError(400, 'Review comments must be 500 characters or fewer');

  let review;
  try {
    review = await Review.create({
      booking: booking._id,
      customer: req.user._id,
      provider: booking.provider,
      rating,
      comment,
    });
  } catch (error) {
    if (error.code === 11000) throw httpError(409, 'This booking has already been reviewed');
    throw error;
  }

  await notify(booking.provider, {
    type: 'review',
    message: `You received a ${rating}-star review for ${booking.serviceName}.`,
    booking: booking._id,
  });
  await notifyRole('admin', {
    type: 'review',
    message: `A ${rating}-star review was submitted for ${booking.serviceName}.`,
    booking: booking._id,
  });

  res.status(201).json({
    review: { rating: review.rating, comment: review.comment, createdAt: review.createdAt },
    ...await getRatingSummary(booking.provider),
  });
}));

export default router;
