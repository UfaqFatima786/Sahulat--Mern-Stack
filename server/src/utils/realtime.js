import Notification from '../models/Notification.js';
import User from '../models/User.js';

// Notifications are stored in MongoDB and delivered to clients through polling.
export async function notify(userId, { type = 'info', message, booking }) {
  return Notification.create({ user: userId, type, message, booking });
}

export async function notifyRole(role, notification) {
  const users = await User.find({ role }).select('_id').lean();
  await Promise.all(users.map(({ _id }) => notify(_id, notification)));
}
