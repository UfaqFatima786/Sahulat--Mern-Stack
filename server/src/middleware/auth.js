import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });

// 1) Authentication: valid JWT -> req.user
export const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ msg: 'Not logged in' });
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id);
    if (!user) return res.status(401).json({ msg: 'User no longer exists' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ msg: 'Invalid or expired token' });
  }
};

// 2) Authorization by role
export const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ msg: 'You do not have permission for this action' });
