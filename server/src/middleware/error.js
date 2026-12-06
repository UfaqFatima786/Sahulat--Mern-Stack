export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
export const notFound = (req, res) => res.status(404).json({ msg: 'Route not found' });
export const errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  if (err.name === 'CastError') status = 400;
  if (err.name === 'ValidationError' || err.name === 'MulterError') status = 400;
  if (status === 500) console.error(err);
  const msg = err.name === 'CastError' ? 'Invalid id' : status === 500 ? 'Server error' : err.message;
  res.status(status).json({ msg });
};
export const httpError = (status, message) => Object.assign(new Error(message), { status });
export const str = (v) => (typeof v === 'string' ? v.trim() : ''); // blocks NoSQL operator injection
