import { Router } from 'express';
import Booking from '../models/Booking.js';
import { wrap, httpError, str } from '../middleware/error.js';
const router = Router();

// Public tracking page (opened from the QR on the receipt): limited info only, no names/address/price.
router.get('/track/:trackingNo', wrap(async (req, res) => {
  const b = await Booking.findOne({ trackingNo: str(req.params.trackingNo).toUpperCase() });
  if (!b) throw httpError(404, 'Tracking number not found');
  res.json({
    trackingNo: b.trackingNo, serviceName: b.serviceName, category: b.category, area: b.area, status: b.status,
    scheduledAt: b.scheduledAt, hasProvider: !!b.provider,
    history: b.statusHistory.map((h) => ({ status: h.status, at: h.at })),
  });
}));
export default router;
