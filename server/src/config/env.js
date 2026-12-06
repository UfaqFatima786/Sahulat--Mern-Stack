if (process.env.VERCEL && !process.env.CLIENT_URL?.trim()) {
  throw new Error('CLIENT_URL must contain the deployed client origin on Vercel');
}

const configuredOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const localOrigins = process.env.NODE_ENV === 'production'
  ? []
  : ['http://localhost:5173', 'http://127.0.0.1:5173'];

export const origins = [...new Set([...configuredOrigins, ...localOrigins])];
