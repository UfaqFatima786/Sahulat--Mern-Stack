import { Router } from 'express';
import Notification from '../models/Notification.js';
import { protect } from '../middleware/auth.js';
import { wrap, httpError } from '../middleware/error.js';
const router = Router();
router.use(protect);

router.get('/', wrap(async (req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);
  res.json({ items, unread });
}));
router.patch('/read-all', wrap(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  res.json({ unread: 0 });
}));
router.patch('/:id/read', wrap(async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { isRead: true }, { new: true });
  if (!n) throw httpError(404, 'Notification not found');
  const unread = await Notification.countDocuments({ user: req.user._id, isRead: false });
  res.json({ notification: n, unread });
}));
export default router;
