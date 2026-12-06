import { Router } from 'express';
import User from '../models/User.js';
import Payment from '../models/Payment.js';
import { protect, allow } from '../middleware/auth.js';
import { wrap, httpError } from '../middleware/error.js';
const router = Router();
router.use(protect, allow('customer'));

router.get('/', wrap(async (req, res) => {
  const payments = await Payment.find({ customer: req.user._id, status: { $in: ['success', 'refunded'] } })
    .populate('booking', 'trackingNo serviceName').sort({ createdAt: -1 }).limit(30);
  res.json({ balance: req.user.walletBalance, payments });
}));

// Simulated top-up (no real money)
router.post('/topup', wrap(async (req, res) => {
  const amount = Number(req.body.amount);
  if (!Number.isInteger(amount) || amount < 100 || amount > 50000) throw httpError(400, 'Top-up must be a whole number between 100 and 50,000');
  const u = await User.findByIdAndUpdate(req.user._id, { $inc: { walletBalance: amount } }, { new: true });
  res.json({ balance: u.walletBalance });
}));
export default router;
