import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Provider from '../models/Provider.js';
import Service from '../models/Service.js';
import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import Notification from '../models/Notification.js';
import Counter from '../models/Counter.js';
import { nextTrackingNo } from '../utils/tracking.js';

await connectDB();
await Promise.all([User, Provider, Service, Payment, Notification, Counter].map((m) => m.deleteMany({})));
// Booking blocks deleteMany on purpose, so wipe it with the raw driver for seeding only
await mongoose.connection.collection('bookings').deleteMany({});

const services = await Service.insertMany([
  { name: 'Plumber visit', category: 'Home Services', price: 1500, description: 'Leaks, taps, drains' },
  { name: 'Electrician visit', category: 'Home Services', price: 1200, description: 'Wiring, switches, fans' },
  { name: 'AC service', category: 'Home Services', price: 3000, description: 'Cleaning and gas check' },
  { name: 'Deep home cleaning', category: 'Home Services', price: 4500, description: 'Full house cleaning' },
  { name: 'Doctor home visit', category: 'Health', price: 2500, description: 'General physician at home' },
  { name: 'Lab sample collection', category: 'Health', price: 1800, description: 'Blood tests at your door' },
  { name: 'Physiotherapy session', category: 'Health', price: 3000, description: '60 minute session' },
  { name: 'Matric maths tutor (1 hr)', category: 'Tutoring', price: 1000, description: 'Home tuition' },
  { name: 'Quran tutor (1 hr)', category: 'Tutoring', price: 800, description: 'Nazra and tajweed' },
]);

const pw = 'Test@1234';
const admin = await User.create({ name: 'Sahulat Admin', email: 'admin@sahulat.pk', password: 'Admin@1234', role: 'admin' });
const c1 = await User.create({ name: 'Ayesha Khan', email: 'ayesha@sahulat.pk', password: pw, role: 'customer', phone: '0300-1111111', walletBalance: 10000 });
const c2 = await User.create({ name: 'Sara Ahmed', email: 'sara@sahulat.pk', password: pw, role: 'customer', phone: '0300-2222222', walletBalance: 5000 });
const p1 = await User.create({ name: 'Bilal Plumber', email: 'bilal@sahulat.pk', password: pw, role: 'provider', phone: '0301-3333333' });
const p2 = await User.create({ name: 'Dr Hina Raza', email: 'hina@sahulat.pk', password: pw, role: 'provider', phone: '0301-4444444' });
const p3 = await User.create({ name: 'Usman Tutor', email: 'usman@sahulat.pk', password: pw, role: 'provider', phone: '0301-5555555' });

const doc = { url: 'https://placehold.co/600x400/png?text=CNIC+(synthetic)', name: 'cnic.png', mime: 'image/png' };
await Provider.create([
  { user: p1._id, category: 'Home Services', area: 'Gulshan-e-Iqbal', bio: '8 years of plumbing experience', documents: [doc], status: 'verified', reviewedBy: admin._id, reviewedAt: new Date() },
  { user: p2._id, category: 'Health', area: 'DHA', bio: 'MBBS, home visits', documents: [doc], status: 'verified', reviewedBy: admin._id, reviewedAt: new Date() },
  { user: p3._id, category: 'Tutoring', area: 'PECHS', bio: 'Maths and Quran tutor', documents: [doc], status: 'pending' },
]);

const svc = (n) => services.find((s) => s.name === n);
async function mk(customer, serviceName, area, statuses, provider, paid) {
  const s = svc(serviceName);
  const history = statuses.map((status, i) => ({ status, by: i === 0 ? customer._id : provider?._id, byRole: i === 0 ? 'customer' : 'provider', at: new Date(Date.now() - (statuses.length - i) * 3600 * 1000) }));
  const b = await Booking.create({
    trackingNo: await nextTrackingNo(), customer: customer._id, provider: provider?._id || null,
    service: s._id, serviceName: s.name, category: s.category, price: s.price, area,
    address: 'House 12, Street 4', scheduledAt: new Date(Date.now() + 86400000),
    status: statuses.at(-1), statusHistory: history, paymentStatus: paid ? 'Paid' : 'Unpaid',
  });
  if (paid) await Payment.create({ booking: b._id, customer: customer._id, amount: s.price, idempotencyKey: `seed-${b.trackingNo}`, status: 'success', reference: 'PAY-SEED' + b.trackingNo.slice(-4) });
  return b;
}
await mk(c1, 'Plumber visit', 'Gulshan-e-Iqbal', ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'], p1, true);
await mk(c2, 'Doctor home visit', 'DHA', ['Requested', 'Accepted', 'Completed'].slice(0, 2), p2, false);
await mk(c1, 'AC service', 'Clifton', ['Requested'], null, false);
await mk(c2, 'Electrician visit', 'Malir', ['Requested', 'Cancelled'], null, false);
await mk(c2, 'Lab sample collection', 'DHA', ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'], p2, true);

console.log('Seeded. Logins: admin@sahulat.pk / Admin@1234 ; others use Test@1234');
await mongoose.disconnect();
