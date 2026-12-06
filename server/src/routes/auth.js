import { Router } from 'express';
import User from '../models/User.js';
import { protect, signToken } from '../middleware/auth.js';
import { wrap, httpError, str } from '../middleware/error.js';
import { imageUpload, storeFile } from '../utils/upload.js';
import { notifyRole } from '../utils/realtime.js';

const router = Router();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', wrap(async (req, res) => {
  const name = str(req.body.name), email = str(req.body.email).toLowerCase(), password = str(req.body.password);
  const phone = str(req.body.phone), role = str(req.body.role) || 'customer', inviteCode = str(req.body.inviteCode);
  if (!name || !EMAIL.test(email)) throw httpError(400, 'Valid name and email are required');
  if (password.length < 6) throw httpError(400, 'Password must be at least 6 characters');
  if (!['customer', 'provider', 'admin'].includes(role)) throw httpError(400, 'Invalid role');
  // Admin sign-up only with the secret invite code
  if (role === 'admin' && (!process.env.ADMIN_INVITE_CODE || inviteCode !== process.env.ADMIN_INVITE_CODE)) {
    throw httpError(403, 'Invalid admin invite code');
  }
  if (await User.findOne({ email })) throw httpError(409, 'Email already registered');
  const user = await User.create({ name, email, password, phone, role });
  if (role !== 'admin') {
    await notifyRole('admin', { type: 'user', message: `New ${role} account registered: ${name}.` });
  }
  res.status(201).json({ token: signToken(user._id), user: user.toPublic() });
}));

router.post('/login', wrap(async (req, res) => {
  const email = str(req.body.email).toLowerCase(), password = str(req.body.password);
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) throw httpError(401, 'Wrong email or password');
  res.json({ token: signToken(user._id), user: user.toPublic() });
}));

router.get('/me', protect, (req, res) => res.json({ user: req.user.toPublic() }));

router.patch('/profile', protect, imageUpload.single('image'), wrap(async (req, res) => {
  if (!req.file) throw httpError(400, 'Choose a profile image');
  req.user.imageUrl = await storeFile(req.file, '/sahulat/profiles');
  await req.user.save();
  res.json({ user: req.user.toPublic() });
}));

export default router;
