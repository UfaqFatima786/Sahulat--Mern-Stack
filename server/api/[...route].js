import 'dotenv/config';
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';

export default async function handler(req, res) {
  try {
    const pathname = req.url?.split('?')[0] || '';
    if (!pathname.endsWith('/health')) await connectDB();
    return app(req, res);
  } catch (error) {
    console.error('API initialization failed', error);
    return res.status(503).json({ msg: 'API temporarily unavailable' });
  }
}
