export const AREAS = ['Gulshan-e-Iqbal', 'DHA', 'Clifton', 'North Nazimabad', 'Korangi', 'Saddar', 'Malir', 'PECHS'];
export const CATEGORIES = ['Home Services', 'Health', 'Tutoring'];
export const STATUSES = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];

// Allowed transitions: target status -> which current statuses and which roles may do it
export const FLOW = {
  Accepted: { from: ['Requested'], roles: ['provider'] },
  'On the way': { from: ['Accepted'], roles: ['provider'] },
  'In Progress': { from: ['On the way'], roles: ['provider'] },
  Completed: { from: ['In Progress'], roles: ['provider'] },
  Cancelled: { from: ['Requested', 'Accepted', 'On the way'], roles: ['customer', 'provider', 'admin'] },
};
