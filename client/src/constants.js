export const AREAS = ['Gulshan-e-Iqbal', 'DHA', 'Clifton', 'North Nazimabad', 'Korangi', 'Saddar', 'Malir', 'PECHS'];
export const CATEGORIES = ['Home Services', 'Health', 'Tutoring'];
export const STATUSES = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];
export const fmt = (d) => new Date(d).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });
export const rs = (n) => `Rs ${Number(n || 0).toLocaleString('en-PK')}`;
