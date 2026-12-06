import { Router } from 'express';
import Service from '../models/Service.js';
import { wrap } from '../middleware/error.js';
const router = Router();
router.get('/', wrap(async (req, res) => {
  res.json({ services: await Service.find({ active: true }).sort({ category: 1, price: 1 }) });
}));
export default router;
