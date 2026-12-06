import { Router } from 'express';
import Provider from '../models/Provider.js';
import Review from '../models/Review.js';
import { protect, allow } from '../middleware/auth.js';
import { wrap, httpError, str } from '../middleware/error.js';
import { upload, storeFile } from '../utils/upload.js';
import { notifyRole } from '../utils/realtime.js';
import { AREAS, CATEGORIES } from '../config/constants.js';

const router = Router();
router.use(protect);

// Provider applies (or re-applies after rejection) with documents
router.post('/apply', allow('provider'), upload.array('documents', 3), wrap(async (req, res) => {
  const category = str(req.body.category), area = str(req.body.area), bio = str(req.body.bio).slice(0, 500);
  if (!CATEGORIES.includes(category) || !AREAS.includes(area)) throw httpError(400, 'Choose a valid category and area');
  const existing = await Provider.findOne({ user: req.user._id });
  if (existing?.status === 'verified') throw httpError(400, 'You are already verified');
  if (!req.files?.length && !existing?.documents?.length) throw httpError(400, 'Upload at least one document (CNIC, certificate...)');

  const docs = [];
  for (const f of req.files || []) docs.push({ url: await storeFile(f, '/sahulat/provider-documents'), name: f.originalname.slice(0, 80), mime: f.mimetype });

  const profile = await Provider.findOneAndUpdate(
    { user: req.user._id },
    { category, area, bio, status: 'pending', rejectionReason: null, ...(docs.length ? { documents: docs } : {}) },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  await notifyRole('admin', { type: 'provider', message: `${req.user.name} applied as a provider (${category})` });
  res.status(201).json({ provider: profile });
}));

router.get('/me', allow('provider'), wrap(async (req, res) => {
  res.json({ provider: await Provider.findOne({ user: req.user._id }) });
}));

// Customers see only verified providers, with the verified badge
router.get('/verified', wrap(async (req, res) => {
  const list = await Provider.find({ status: 'verified' }).populate('user', 'name imageUrl').select('category area bio user');
  const ratings = await Review.aggregate([
    { $match: { provider: { $in: list.map((p) => p.user._id) } } },
    { $group: { _id: '$provider', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const ratingByProvider = new Map(ratings.map((rating) => [String(rating._id), rating]));
  res.json({
    providers: list.map((p) => {
      const rating = ratingByProvider.get(String(p.user._id));
      return {
        id: p._id,
        userId: p.user._id,
        name: p.user.name,
        imageUrl: p.user.imageUrl,
        category: p.category,
        area: p.area,
        bio: p.bio,
        verified: true,
        ratingAverage: rating ? Math.round(rating.average * 10) / 10 : 0,
        ratingCount: rating?.count || 0,
      };
    }),
  });
}));
export default router;
