import Counter from '../models/Counter.js';
// Atomic counter -> SH-2026-0001, SH-2026-0002 ...
export async function nextTrackingNo() {
  const year = new Date().getFullYear();
  const c = await Counter.findOneAndUpdate({ _id: `booking-${year}` }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return `SH-${year}-${String(c.seq).padStart(4, '0')}`;
}
