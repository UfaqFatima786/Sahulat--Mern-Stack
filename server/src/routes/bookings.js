import { Router } from 'express';
import Booking from '../models/Booking.js';
import Service from '../models/Service.js';
import Provider from '../models/Provider.js';
import Payment from '../models/Payment.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import { protect, allow } from '../middleware/auth.js';
import { wrap, httpError, str } from '../middleware/error.js';
import { notify, notifyRole } from '../utils/realtime.js';
import { nextTrackingNo } from '../utils/tracking.js';
import { getBookingSlot, getBookingSlots } from '../utils/bookingSchedule.js';
import { AREAS, FLOW } from '../config/constants.js';
import { imageUpload, storeFile } from '../utils/upload.js';

const router = Router();
router.use(protect);
const POP = [
  { path: 'customer', select: 'name phone' },
  { path: 'provider', select: 'name phone' },
];

// Ownership rules (checked on the server for every booking route)
async function canView(user, b) {
  if (user.role === 'admin') return true;
  if (user.role === 'customer') return String(b.customer._id || b.customer) === String(user._id);
  if (user.role === 'provider') {
    if (b.provider) return String(b.provider._id || b.provider) === String(user._id);
    if (b.status === 'Requested') return !!(await Provider.exists({ user: user._id, status: 'verified', category: b.category }));
  }
  return false;
}
async function loadOwned(req) {
  const b = await Booking.findById(req.params.id);
  if (!b) throw httpError(404, 'Booking not found');
  if (!(await canView(req.user, b))) throw httpError(403, 'This booking is not yours');
  return b;
}

// ---- Customer creates a booking ----
router.post('/', allow('customer'), imageUpload.array('photos', 3), wrap(async (req, res) => {
  const { serviceId } = req.body;
  const area = str(req.body.area), address = str(req.body.address), notes = str(req.body.notes);
  const slot = getBookingSlot(str(req.body.date), str(req.body.time));
  const scheduledAt = slot?.scheduledAt;
  const service = typeof serviceId === 'string' ? await Service.findOne({ _id: serviceId, active: true }) : null;
  if (!service) throw httpError(400, 'Choose a valid service');
  if (!AREAS.includes(area)) throw httpError(400, 'Choose a valid area');
  if (!address) throw httpError(400, 'Address is required');
  if (!scheduledAt || scheduledAt <= new Date()) throw httpError(400, 'Choose an available hourly slot in the future');
  const slotKey = `${service._id}:${scheduledAt.getTime()}`;
  const alreadyBooked = await Booking.exists({ service: service._id, scheduledAt, status: { $ne: 'Cancelled' } });
  if (alreadyBooked) throw httpError(409, 'This service time slot has already been booked');

  const photos = [];
  for (const file of req.files || []) {
    photos.push({
      url: await storeFile(file, '/sahulat/booking-photos'),
      name: file.originalname.slice(0, 80),
      mime: file.mimetype,
    });
  }

  let booking;
  try {
    booking = await Booking.create({
      trackingNo: await nextTrackingNo(),
      customer: req.user._id,
      service: service._id, serviceName: service.name, category: service.category, price: service.price,
      area, address, scheduledAt, slotKey, notes, photos,
      statusHistory: [{ status: 'Requested', by: req.user._id, byRole: 'customer' }],
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.slotKey) throw httpError(409, 'This service time slot has already been booked');
    throw error;
  }

  await notify(req.user._id, {
    type: 'booking',
    message: `Your booking ${booking.trackingNo} for ${service.name} has been requested.`,
    booking: booking._id,
  });
  await notifyRole('admin', {
    type: 'booking',
    message: `New booking ${booking.trackingNo} for ${service.name} in ${area}.`,
    booking: booking._id,
  });

  // Notify verified providers of this category about the new job.
  const providers = await Provider.find({ status: 'verified', category: service.category }).select('user');
  await Promise.all(providers.map(async (p) => {
    await notify(p.user, { type: 'new-job', message: `New job ${booking.trackingNo}: ${service.name} in ${area}`, booking: booking._id });
  }));
  res.status(201).json({ booking });
}));

// ---- Available hourly service slots ----
router.get('/availability', wrap(async (req, res) => {
  const serviceId = typeof req.query.serviceId === 'string' ? req.query.serviceId : '';
  const date = typeof req.query.date === 'string' ? req.query.date : '';
  const service = await Service.findOne({ _id: serviceId, active: true }).select('_id');
  if (!service) throw httpError(400, 'Choose a valid service');
  const slots = getBookingSlots(date);
  if (!slots) throw httpError(400, 'Choose a valid date');

  const futureSlots = slots.filter(({ scheduledAt }) => scheduledAt > new Date());
  const bookings = await Booking.find({
    service: service._id,
    scheduledAt: { $in: futureSlots.map(({ scheduledAt }) => scheduledAt) },
    status: { $ne: 'Cancelled' },
  }).select('scheduledAt');
  const occupied = new Set(bookings.map((booking) => booking.scheduledAt.getTime()));
  res.json({ availableTimes: futureSlots.filter(({ scheduledAt }) => !occupied.has(scheduledAt.getTime())).map(({ time }) => time) });
}));

// ---- List ----
router.get('/', wrap(async (req, res) => {
  let filter = {};
  if (req.user.role === 'customer') filter = { customer: req.user._id };
  else if (req.user.role === 'provider') {
    if (req.query.scope === 'open') {
      const prof = await Provider.findOne({ user: req.user._id, status: 'verified' });
      if (!prof) return res.json({ bookings: [] });
      filter = { status: 'Requested', provider: null, category: prof.category };
    } else filter = { provider: req.user._id };
  }
  const bookings = await Booking.find(filter).populate(POP).sort({ createdAt: -1 }).limit(100);
  res.json({ bookings });
}));

router.get('/:id', wrap(async (req, res) => {
  const b = await loadOwned(req);
  await b.populate(POP);
  const review = await Review.findOne({ booking: b._id }).select('rating comment createdAt');
  res.json({ booking: b, review });
}));

// ---- Status change (state machine + atomic update + append-only history) ----
router.patch('/:id/status', wrap(async (req, res) => {
  const next = str(req.body.status), note = str(req.body.note).slice(0, 200);
  const rule = FLOW[next];
  if (!rule) throw httpError(400, 'Unknown status');
  if (!rule.roles.includes(req.user.role)) throw httpError(403, `A ${req.user.role} cannot set "${next}"`);
  const b = await loadOwned(req);

  const filter = { _id: b._id, status: { $in: rule.from } };
  const set = { status: next };
  const update = { $set: set, $push: { statusHistory: { status: next, by: req.user._id, byRole: req.user.role, note, at: new Date() } } };
  if (next === 'Cancelled') update.$unset = { slotKey: 1 };
  if (req.user.role === 'customer') filter.customer = req.user._id;
  if (next === 'Accepted') {
    const prof = await Provider.findOne({ user: req.user._id, status: 'verified', category: b.category });
    if (!prof) throw httpError(403, 'Only verified providers of this category can accept jobs');
    filter.provider = null; // first provider to accept wins (atomic)
    set.provider = req.user._id;
  } else if (req.user.role === 'provider') filter.provider = req.user._id;

  const updated = await Booking.findOneAndUpdate(
    filter,
    update,
    { new: true }
  );
  if (!updated) throw httpError(409, `Cannot move this booking from "${b.status}" to "${next}"`);

  if (next === 'Cancelled') {
    const p = await Payment.findOneAndUpdate({ booking: updated._id, status: 'success' }, { status: 'refunded', active: false });
    if (p) {
      await User.updateOne({ _id: updated.customer }, { $inc: { walletBalance: p.amount } });
      await Booking.updateOne({ _id: updated._id }, { paymentStatus: 'Refunded' });
      updated.paymentStatus = 'Refunded';
    }
  }

  // Store notifications for the customer, provider, and admin.
  const actorIsCustomer = String(req.user._id) === String(updated.customer);
  const actorIsProvider = updated.provider && String(req.user._id) === String(updated.provider);
  const statusLabel = next === 'Cancelled' ? 'cancelled' : `updated to "${next}"`;
  await notify(updated.customer, {
    type: 'status',
    message: actorIsCustomer
      ? `You cancelled booking ${updated.trackingNo}.`
      : next === 'Accepted'
        ? `Your booking ${updated.trackingNo} was accepted by a provider.`
        : `Booking ${updated.trackingNo} was ${statusLabel}.`,
    booking: updated._id,
  });
  if (updated.provider) {
    await notify(updated.provider, {
      type: 'status',
      message: actorIsProvider
        ? `You ${next === 'Cancelled' ? 'cancelled' : `updated`} booking ${updated.trackingNo}${next === 'Cancelled' ? '' : ` to "${next}"`}.`
        : `Booking ${updated.trackingNo} was ${statusLabel}.`,
      booking: updated._id,
    });
  }
  if (req.user.role !== 'admin') {
    await notifyRole('admin', {
      type: 'status',
      message: `Booking ${updated.trackingNo} was ${statusLabel}.`,
      booking: updated._id,
    });
  }

  if (next === 'Accepted' || (next === 'Cancelled' && !updated.provider)) {
    const eligibleProviders = await Provider.find({ status: 'verified', category: updated.category }).select('user');
    await Promise.all(eligibleProviders.map(async ({ user: providerId }) => {
      if (next === 'Cancelled' && !updated.provider) {
        await notify(providerId, {
          type: 'status',
          message: `Booking ${updated.trackingNo} was cancelled and is no longer available.`,
          booking: updated._id,
        });
      }
    }));
  }

  await updated.populate(POP);
  res.json({ booking: updated });
}));

// ---- Receipt ----
router.get('/:id/receipt', wrap(async (req, res) => {
  const b = await loadOwned(req);
  await b.populate(POP);
  const payment = await Payment.findOne({ booking: b._id, status: { $in: ['success', 'refunded'] } });
  res.json({ booking: b, payment });
}));
export default router;
