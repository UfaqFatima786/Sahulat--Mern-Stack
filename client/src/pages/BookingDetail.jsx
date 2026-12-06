import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import api, { errMsg } from '../api/axios';
import { usePolling } from '../hooks/usePolling';
import { setBalance } from '../store';
import { Badge, PageTitle, Spinner, Timeline, Verified } from '../components/ui';
import { fmt, rs } from '../constants';

const NEXT = { Requested: 'Accepted', Accepted: 'On the way', 'On the way': 'In Progress', 'In Progress': 'Completed' };
const LABEL = { Accepted: 'Accept job', 'On the way': "I'm on the way", 'In Progress': 'Start work', Completed: 'Mark completed' };
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export default function BookingDetail() {
  const { id } = useParams();
  const { user } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const [b, setB] = useState(null);
  const [review, setReview] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const idemKey = useRef(uuid()); // same key for retries of the same attempt

  const load = useCallback(() => api.get(`/bookings/${id}`).then((r) => {
    setB(r.data.booking);
    setReview(r.data.review);
  }).catch((e) => setMsg({ type: 'err', text: errMsg(e) })), [id]);
  useEffect(() => { load(); }, [load]);
  usePolling(load, 12000);

  const setStatus = async (status) => {
    setBusy(true); setMsg({});
    try { const { data } = await api.patch(`/bookings/${id}/status`, { status }); setB(data.booking); }
    catch (e) { setMsg({ type: 'err', text: errMsg(e) }); load(); }
    setBusy(false);
  };
  const pay = async () => {
    setBusy(true); setMsg({});
    try {
      const { data } = await api.post('/payments/pay', { bookingId: id }, { headers: { 'Idempotency-Key': idemKey.current } });
      dispatch(setBalance(data.balance));
      setMsg({ type: 'ok', text: data.replayed ? 'This payment was already processed. You were not charged again.' : 'Payment successful.' });
      load();
    } catch (e) {
      setMsg({ type: 'err', text: errMsg(e) });
      if (e.response?.status === 402) idemKey.current = uuid(); // failed attempt is final, next click is a new attempt
    }
    setBusy(false);
  };
  const submitReview = async (e) => {
    e.preventDefault();
    setReviewBusy(true);
    setMsg({});
    try {
      const { data } = await api.post(`/reviews/bookings/${id}`, { rating: reviewRating, comment: reviewComment });
      setReview(data.review);
      setMsg({ type: 'ok', text: 'Thank you for reviewing your provider.' });
    } catch (e) {
      setMsg({ type: 'err', text: errMsg(e) });
    } finally {
      setReviewBusy(false);
    }
  };

  if (!b) return msg.text ? <p className="err">{msg.text}</p> : <Spinner />;
  const isCustomer = user.role === 'customer', isProvider = user.role === 'provider';
  const next = NEXT[b.status];
  const canCancel = ['Requested', 'Accepted', 'On the way'].includes(b.status) && user.role !== 'provider' || (isProvider && ['Accepted', 'On the way'].includes(b.status));

  return (
    <>
      <PageTitle sub={`Scheduled for ${fmt(b.scheduledAt)}`}>{b.serviceName} <span className="text-base font-normal text-slate-500">{b.trackingNo}</span></PageTitle>
      {msg.text && <p role="status" className={`mb-4 rounded-lg px-4 py-2 text-sm ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.text}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-2 text-sm">
          <div className="flex gap-2"><Badge text={b.status} /><Badge text={b.paymentStatus} /></div>
          <p><b>Category:</b> {b.category}</p><p><b>Area:</b> {b.area}</p><p><b>Address:</b> {b.address}</p>
          {b.notes && <p><b>Notes:</b> {b.notes}</p>}
          <p><b>Price:</b> {rs(b.price)}</p>
          <p><b>Customer:</b> {b.customer?.name}</p>
          <p><b>Provider:</b> {b.provider ? <>{b.provider.name}<Verified /></> : 'Waiting for a verified provider to accept'}</p>
          {b.photos?.length > 0 && <div className="booking-photos"><p className="font-semibold">Photos from customer</p><div className="booking-photo-grid">{b.photos.map((photo) => <a key={photo.url} href={photo.url} target="_blank" rel="noreferrer"><img src={photo.url} alt={photo.name} loading="lazy" /></a>)}</div></div>}
          <div className="flex flex-wrap gap-2 pt-2">
            {isCustomer && b.paymentStatus === 'Unpaid' && b.status !== 'Cancelled' && <button className="btn-primary" disabled={busy} onClick={pay}>Pay {rs(b.price)} from wallet</button>}
            {b.paymentStatus !== 'Unpaid' && <Link className="btn-ghost" to={`/receipt/${b._id}`}>View receipt</Link>}
            {isProvider && next && <button className="btn-primary" disabled={busy} onClick={() => setStatus(next)}>{LABEL[next]}</button>}
            {canCancel && <button className="btn-danger" disabled={busy} onClick={() => window.confirm('Cancel this booking?') && setStatus('Cancelled')}>Cancel booking</button>}
          </div>
        </div>
        <div className="card"><h2 className="mb-3 font-bold">Status history</h2><Timeline history={b.statusHistory} /></div>
      </div>
      {isCustomer && b.status === 'Completed' && (
        <section className="card mt-4 space-y-3">
          <h2 className="text-lg font-bold">Review your provider</h2>
          {!b.provider ? <p className="text-sm text-slate-500">A provider was not assigned to this booking.</p> : review ? (
            <div className="space-y-1">
              <p className="text-lg text-amber-600" aria-label={`${review.rating} out of 5 stars`}>
                {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)} <span className="text-sm text-slate-500">{review.rating}/5</span>
              </p>
              {review.comment && <p className="text-sm">{review.comment}</p>}
              <p className="text-xs text-slate-500">Review submitted {fmt(review.createdAt)}</p>
            </div>
          ) : (
            <form onSubmit={submitReview} className="space-y-3">
              <div><label htmlFor="review-rating" className="label">Rating</label>
                <select id="review-rating" className="input" value={reviewRating} onChange={(e) => setReviewRating(Number(e.target.value))}>
                  {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} {rating === 1 ? 'star' : 'stars'}</option>)}
                </select>
              </div>
              <div><label htmlFor="review-comment" className="label">Comment (optional)</label>
                <textarea id="review-comment" className="input" rows="3" maxLength={500} value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} placeholder="Share your experience with this provider" />
              </div>
              <button className="btn-primary" disabled={reviewBusy}>{reviewBusy ? 'Submitting…' : 'Submit review'}</button>
            </form>
          )}
        </section>
      )}
    </>
  );
}
