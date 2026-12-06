import 'dotenv/config';
import http from 'http';
import { connectDB } from './src/config/db.js';
import app from './src/app.js';
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => server.listen(PORT, () => console.log(`Sahulat API on :${PORT}`)))
  .catch((e) => { console.error('DB connection failed', e.message); process.exit(1); });
