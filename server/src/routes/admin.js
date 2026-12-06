import { Router } from 'express';
import PDFDocument from 'pdfkit';
import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import Provider from '../models/Provider.js';
import User from '../models/User.js';
import Service from '../models/Service.js';
import { protect, allow } from '../middleware/auth.js';
import { wrap, httpError, str } from '../middleware/error.js';
import { notify } from '../utils/realtime.js';
import { CATEGORIES } from '../config/constants.js';
import { imageUpload, storeFile } from '../utils/upload.js';

const router = Router();
router.use(protect, allow('admin'));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PAKISTAN_OFFSET_MS = 5 * 60 * 60 * 1000;

function pakistanDayStart(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)) - PAKISTAN_OFFSET_MS);
}

function buildFilter(q) {
  const f = {};
  if (str(q.status)) f.status = str(q.status);
  if (str(q.category)) f.category = str(q.category);
  if (str(q.area)) f.area = str(q.area);
  if (str(q.q)) { const r = new RegExp(esc(str(q.q)), 'i'); f.$or = [{ trackingNo: r }, { serviceName: r }]; }
  const from = new Date(str(q.from)), to = new Date(str(q.to));
  if (!isNaN(from) || !isNaN(to)) {
    f.createdAt = {};
    if (!isNaN(from)) f.createdAt.$gte = from;
    if (!isNaN(to)) f.createdAt.$lte = new Date(to.getTime() + 24 * 3600 * 1000 - 1);
  }
  return f;
}

router.get('/stats', wrap(async (req, res) => {
  const paid = { $match: { status: 'success' } };
  const trendStart = new Date(pakistanDayStart().getTime() - 13 * 24 * 60 * 60 * 1000);
  const [byStatus, byCategory, byArea, revenue, revenueByCategory, users, pendingProviders, totalBookings, bookingsByDay, revenueByDay] = await Promise.all([
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Booking.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    Booking.aggregate([{ $group: { _id: '$area', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Payment.aggregate([paid, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    Payment.aggregate([paid, { $lookup: { from: 'bookings', localField: 'booking', foreignField: '_id', as: 'b' } }, { $unwind: '$b' }, { $group: { _id: '$b.category', total: { $sum: '$amount' } } }]),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Provider.countDocuments({ status: 'pending' }),
    Booking.countDocuments(),
    Booking.aggregate([
      { $match: { createdAt: { $gte: trendStart } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Karachi' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Payment.aggregate([
      { $match: { status: 'success', createdAt: { $gte: trendStart } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Karachi' } }, total: { $sum: '$amount' } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const bookingCounts = new Map(bookingsByDay.map((entry) => [entry._id, entry.count]));
  const revenueTotals = new Map(revenueByDay.map((entry) => [entry._id, entry.total]));
  const trend = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(trendStart.getTime() + index * 24 * 60 * 60 * 1000 + PAKISTAN_OFFSET_MS).toISOString().slice(0, 10);
    return { date, bookings: bookingCounts.get(date) || 0, revenue: revenueTotals.get(date) || 0 };
  });
  res.json({ totalBookings, byStatus, byCategory, byArea, revenue: revenue[0]?.total || 0, paidCount: revenue[0]?.count || 0, revenueByCategory, users, pendingProviders, trend });
}));

router.get('/bookings', wrap(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1), limit = 15;
  const f = buildFilter(req.query);
  const [items, total] = await Promise.all([
    Booking.find(f).populate('customer provider', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Booking.countDocuments(f),
  ]);
  res.json({ items, total, pages: Math.ceil(total / limit), page });
}));

// CSV export of the filtered bookings. Cells starting with = + - @ are prefixed to block spreadsheet formula injection.
router.get('/export/bookings', wrap(async (req, res) => {
  const rows = await Booking.find(buildFilter(req.query)).populate('customer provider', 'name').sort({ createdAt: -1 }).limit(5000);
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const head = ['Tracking', 'Service', 'Category', 'Area', 'Status', 'Payment', 'Price', 'Customer', 'Provider', 'Created'];
  const lines = rows.map((b) => [b.trackingNo, b.serviceName, b.category, b.area, b.status, b.paymentStatus, b.price, b.customer?.name, b.provider?.name, b.createdAt.toISOString()].map(cell).join(','));
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="sahulat-bookings.csv"');
  res.send([head.join(','), ...lines].join('\n'));
}));

router.get('/export/bookings.pdf', wrap(async (req, res) => {
  const rows = await Booking.find(buildFilter(req.query)).populate('customer provider', 'name').sort({ createdAt: -1 }).limit(5000);
  const paidRows = rows.filter((booking) => booking.paymentStatus === 'Paid');
  const paidTotal = paidRows.reduce((total, booking) => total + booking.price, 0);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="sahulat-bookings-report.pdf"');
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 28 });
  doc.pipe(res);

  const columns = [
    { title: 'Tracking', width: 75 },
    { title: 'Service', width: 115 },
    { title: 'Area', width: 80 },
    { title: 'Status', width: 72 },
    { title: 'Payment', width: 62 },
    { title: 'Amount', width: 55 },
    { title: 'Customer', width: 95 },
    { title: 'Provider', width: 95 },
    { title: 'Created', width: 100 },
  ];
  const rowHeight = 22;
  let y;

  const drawHeader = () => {
    let x = doc.page.margins.left;
    doc.font('Helvetica-Bold').fontSize(8);
    for (const column of columns) {
      doc.rect(x, y, column.width, rowHeight).fillAndStroke('#fce7eb', '#e7cbd2');
      doc.fillColor('#2c1721').text(column.title, x + 4, y + 7, { width: column.width - 8, lineBreak: false });
      x += column.width;
    }
    y += rowHeight;
  };
  const safeCell = (value) => String(value ?? '—')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7e]/g, '?')
    .slice(0, 40);

  doc.font('Helvetica-Bold').fontSize(18).fillColor('#2c1721').text('Sahulat bookings report');
  doc.font('Helvetica').fontSize(9).fillColor('#78636c')
    .text(`Generated ${new Date().toLocaleString('en-PK')} · ${rows.length} bookings · ${paidRows.length} paid · Rs ${paidTotal.toLocaleString('en-PK')} collected`);
  y = doc.y + 14;
  drawHeader();

  for (const booking of rows) {
    if (y + rowHeight > doc.page.height - doc.page.margins.bottom) {
      doc.addPage();
      y = doc.page.margins.top;
      drawHeader();
    }
    const values = [
      booking.trackingNo,
      booking.serviceName,
      booking.area,
      booking.status,
      booking.paymentStatus,
      `Rs ${booking.price}`,
      booking.customer?.name,
      booking.provider?.name || '—',
      new Date(booking.createdAt).toLocaleDateString('en-PK'),
    ];
    let x = doc.page.margins.left;
    doc.font('Helvetica').fontSize(7).fillColor('#2c1721');
    values.forEach((value, index) => {
      doc.rect(x, y, columns[index].width, rowHeight).strokeColor('#eadde1').stroke();
      const maxChars = Math.floor((columns[index].width - 8) / 3.5);
      doc.text(safeCell(value).slice(0, maxChars), x + 4, y + 7, { width: columns[index].width - 8, lineBreak: false });
      x += columns[index].width;
    });
    y += rowHeight;
  }
  doc.end();
}));

router.get('/providers', wrap(async (req, res) => {
  const f = ['pending', 'verified', 'rejected'].includes(str(req.query.status)) ? { status: str(req.query.status) } : {};
  res.json({ providers: await Provider.find(f).populate('user', 'name email phone').sort({ createdAt: -1 }) });
}));

async function review(req, res, status) {
  const reason = str(req.body.reason).slice(0, 200);
  if (status === 'rejected' && !reason) throw httpError(400, 'Give a reason for rejecting');
  const p = await Provider.findByIdAndUpdate(req.params.id, { status, rejectionReason: status === 'rejected' ? reason : null, reviewedBy: req.user._id, reviewedAt: new Date() }, { new: true }).populate('user', 'name email');
  if (!p) throw httpError(404, 'Provider not found');
  await notify(p.user._id, { type: 'provider', message: status === 'verified' ? 'Your provider profile is verified. You can now accept jobs.' : `Your provider application was rejected: ${reason}` });
  res.json({ provider: p });
}
router.patch('/providers/:id/verify', wrap((req, res) => review(req, res, 'verified')));
router.patch('/providers/:id/reject', wrap((req, res) => review(req, res, 'rejected')));

router.get('/services', wrap(async (req, res) => {
  res.json({ services: await Service.find().sort({ category: 1, price: 1 }) });
}));

router.post('/services', imageUpload.single('image'), wrap(async (req, res) => {
  const name = str(req.body.name).slice(0, 100);
  const category = str(req.body.category);
  const description = str(req.body.description).slice(0, 500);
  const price = Number(req.body.price);
  if (!name || !CATEGORIES.includes(category) || !Number.isFinite(price) || price < 1) {
    throw httpError(400, 'Enter a service name, valid category, and price of at least Rs 1');
  }
  const imageUrl = req.file ? await storeFile(req.file, '/sahulat/services') : undefined;
  const service = await Service.create({ name, category, description, price, ...(imageUrl ? { imageUrl } : {}) });
  res.status(201).json({ service });
}));

router.patch('/services/:id', imageUpload.single('image'), wrap(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) throw httpError(404, 'Service not found');
  const name = str(req.body.name).slice(0, 100);
  const category = str(req.body.category);
  const description = str(req.body.description).slice(0, 500);
  const price = Number(req.body.price);
  if (!name || !CATEGORIES.includes(category) || !Number.isFinite(price) || price < 1) {
    throw httpError(400, 'Enter a service name, valid category, and price of at least Rs 1');
  }
  service.name = name;
  service.category = category;
  service.description = description;
  service.price = price;
  if (req.file) service.imageUrl = await storeFile(req.file, '/sahulat/services');
  await service.save();
  res.json({ service });
}));

export default router;
