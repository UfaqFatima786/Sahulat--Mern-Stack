const SLOT_START_HOURS = Array.from({ length: 12 }, (_, index) => index + 9);
const PAKISTAN_OFFSET_MS = 5 * 60 * 60 * 1000;

export function getBookingSlots(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [year, month, day] = date.split('-').map(Number);
  const dateCheck = new Date(Date.UTC(year, month - 1, day));
  if (dateCheck.getUTCFullYear() !== year || dateCheck.getUTCMonth() !== month - 1 || dateCheck.getUTCDate() !== day) return null;

  return SLOT_START_HOURS.map((hour) => ({
    time: `${String(hour).padStart(2, '0')}:00`,
    scheduledAt: new Date(Date.UTC(year, month - 1, day, hour) - PAKISTAN_OFFSET_MS),
  }));
}

export function getBookingSlot(date, time) {
  const slots = getBookingSlots(date);
  return slots?.find((slot) => slot.time === time) || null;
}

