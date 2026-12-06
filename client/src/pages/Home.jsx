import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../api/axios';
import { usePolling } from '../hooks/usePolling';
import { AREAS, CATEGORIES, fmt, rs } from '../constants';
import { Badge, Empty, PageTitle, Verified } from '../components/ui';
import UploadField from '../components/UploadField';

const pakistanToday = () => {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const formatSlot = (time) => {
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}:00 ${hour < 12 ? 'AM' : 'PM'}`;
};

function BookModal({ service, onClose }) {
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { date: pakistanToday(), time: '' },
  });
  const [error, setError] = useState('');
  const [availabilityError, setAvailabilityError] = useState('');
  const [availableTimes, setAvailableTimes] = useState([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [photos, setPhotos] = useState([]);
  const nav = useNavigate();
  const date = watch('date');

  useEffect(() => {
    if (!date) {
      setAvailableTimes([]);
      setAvailabilityLoading(false);
      return undefined;
    }

    let active = true;
    setAvailabilityLoading(true);
    setAvailabilityError('');
    setValue('time', '');
    api.get('/bookings/availability', { params: { serviceId: service._id, date } })
      .then(({ data }) => {
        if (active) setAvailableTimes(data.availableTimes);
      })
      .catch((e) => {
        if (active) {
          setAvailableTimes([]);
          setAvailabilityError(errMsg(e));
        }
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });

    return () => { active = false; };
  }, [date, service._id, setValue]);

  const onSubmit = async (d) => {
    setError('');
    try {
      const formData = new FormData();
      formData.append('serviceId', service._id);
      formData.append('area', d.area);
      formData.append('address', d.address);
      formData.append('notes', d.notes || '');
      formData.append('date', d.date);
      formData.append('time', d.time);
      photos.forEach((photo) => formData.append('photos', photo));
      const { data } = await api.post('/bookings', formData);
      nav(`/bookings/${data.booking._id}`);
    } catch (e) { setError(errMsg(e)); }
  };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <form onSubmit={handleSubmit(onSubmit)} className="card max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto">
        <h2 className="text-lg font-bold">{service.name} · {rs(service.price)}</h2>
        <div><label className="label">Area</label>
          <select className="input" {...register('area', { required: 'Choose your area' })}><option value="">Select…</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
          {errors.area && <p className="err">{errors.area.message}</p>}</div>
        <div><label className="label">Full address</label><input className="input" {...register('address', { required: 'Enter your address' })} />{errors.address && <p className="err">{errors.address.message}</p>}</div>
        <div><label className="label">Date</label><input className="input" type="date" min={pakistanToday()} {...register('date', { required: 'Choose a date' })} />{errors.date && <p className="err">{errors.date.message}</p>}</div>
        <div><label className="label">Available time (1-hour slot)</label>
          <select className="input" disabled={availabilityLoading || !availableTimes.length} {...register('time', { required: 'Choose an available time' })}>
            <option value="">{availabilityLoading ? 'Checking availability…' : availableTimes.length ? 'Select a time' : 'No times available for this date'}</option>
            {availableTimes.map((time) => <option key={time} value={time}>{formatSlot(time)}</option>)}
          </select>
          {errors.time && <p className="err">{errors.time.message}</p>}
          {availabilityError && <p className="err" role="alert">{availabilityError}</p>}
          <p className="mt-1 text-xs text-slate-500">Daily slots: 9:00 AM–9:00 PM · Pakistan time</p>
        </div>
        <div><label className="label">Notes (optional)</label><textarea className="input" rows="2" {...register('notes')} /></div>
        <UploadField label="Add photos (optional)" description="Show the provider what needs attention. Up to 3 photos, 1 MB each." multiple maxFiles={3} files={photos} onChange={setPhotos} />
        {error && <p className="err" role="alert">{error}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Close</button><button className="btn-primary" disabled={isSubmitting || availabilityLoading || availableTimes.length === 0}>Request booking</button></div>
      </form>
    </div>
  );
}

export default function Home() {
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [providers, setProviders] = useState([]);
  const [sel, setSel] = useState(null);
  const [reviewProvider, setReviewProvider] = useState(null);
  const [reviewData, setReviewData] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [loadError, setLoadError] = useState('');
  const load = () => api.get('/bookings').then((r) => {
    setBookings(r.data.bookings);
    setLoadError('');
  }).catch((e) => setLoadError(errMsg(e)));
  useEffect(() => {
    api.get('/services').then((r) => setServices(r.data.services));
    api.get('/providers/verified').then((r) => setProviders(r.data.providers));
    load();
  }, []);
  useEffect(() => {
    if (!reviewProvider) return undefined;
    let active = true;
    setReviewData(null);
    setReviewError('');
    setReviewLoading(true);
    api.get(`/reviews/providers/${reviewProvider.userId}`)
      .then(({ data }) => { if (active) setReviewData(data); })
      .catch((e) => { if (active) setReviewError(errMsg(e)); })
      .finally(() => { if (active) setReviewLoading(false); });
    return () => { active = false; };
  }, [reviewProvider]);
  usePolling(load, 15000);

  return (
    <>
      <section className="home-hero">
        <div className="hero-copy">
          <span className="hero-eyebrow"><span className="status-pulse" /> LOCAL HELP, MADE SIMPLE</span>
          <h1>Life gets busy.<br /><span>We make help easy.</span></h1>
          <p>From a quick fix at home to care for your family, book trusted local professionals without the hassle.</p>
          <a href="#services" className="hero-cta">Explore services <span aria-hidden="true">↓</span></a>
          <div className="hero-proof"><span className="proof-avatars"><i>H</i><i>✚</i><i>✦</i></span><span><b>Good people, close by.</b><small>Home · Health · Tutoring</small></span></div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-glow" />
          <div className="hero-ring ring-a" /><div className="hero-ring ring-b" />
          <div className="hero-center"><span>✳</span><b>SAHULAT</b><small>Here when you need us</small></div>
          <div className="hero-float float-top"><span className="float-icon icon-coral">⌂</span><span><b>Home services</b><small>Ready when you are</small></span><i>✓</i></div>
          <div className="hero-float float-bottom"><span className="float-icon icon-orange">✚</span><span><b>Health & wellness</b><small>Care comes to you</small></span></div>
          <span className="art-spark art-spark-a">✦</span><span className="art-spark art-spark-b">✳</span>
        </div>
        <div className="hero-footer"><span><b>{services.length.toString().padStart(2, '0')}</b> ways to make life easier</span><span><b>01</b> simple place to get started</span><span><b>♡</b> built around your neighbourhood</span></div>
      </section>
      <PageTitle sub="Pick a service, we send it to verified providers near you.">What do you need today?</PageTitle>
      {loadError && <p className="err mb-4" role="alert">Could not refresh bookings: {loadError}</p>}
      <div id="services" className="services-section">
      {CATEGORIES.map((cat, categoryIndex) => (
        <section key={cat} className="category-section" data-reveal>
          <div className="section-heading">
            <span className={`category-mark category-mark-${categoryIndex + 1}`}>{categoryIndex === 0 ? '⌂' : categoryIndex === 1 ? '✚' : '✦'}</span>
            <div><span className="section-kicker">EXPLORE SAHULAT</span><h2 className="section-title">{cat}</h2></div>
            <span className="section-count">{services.filter((s) => s.category === cat).length} services</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.filter((s) => s.category === cat).map((s) => (
              <div key={s._id} className={`card service-card service-card-${categoryIndex + 1} flex flex-col justify-between gap-4`}>
                <div className="service-card-top">{s.imageUrl ? <img className="service-image" src={s.imageUrl} alt="" loading="lazy" /> : <span className="service-icon">{categoryIndex === 0 ? '⌂' : categoryIndex === 1 ? '✚' : '✦'}</span>}<span className="service-arrow" aria-hidden="true">↗</span></div>
                <div><p className="font-bold">{s.name}</p><p className="mt-1 text-sm text-slate-600">{s.description}</p></div>
                <div className="service-card-bottom"><span className="service-price">{rs(s.price)}<small> / visit</small></span><button className="btn-primary" onClick={() => setSel(s)}>Book now <span aria-hidden="true">→</span></button></div>
              </div>
            ))}
          </div>
        </section>
      ))}
      </div>
      {providers.length > 0 && (
        <section className="providers-section mb-6" data-reveal><div className="section-heading"><span className="category-mark category-mark-2">✓</span><div><span className="section-kicker">THE PEOPLE BEHIND THE CARE</span><h2 className="section-title">Verified providers</h2></div></div>
          <div className="flex flex-wrap gap-2">{providers.map((p) => <button key={p.id} type="button" className="provider-chip cursor-pointer text-left" onClick={() => setReviewProvider(p)} aria-label={`Read reviews for ${p.name}`}>
            {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : <span className="provider-chip-initial">{p.name.slice(0, 1)}</span>}
            <span><b>{p.name}</b><Verified /><small>{p.category} · {p.area}</small><small>{p.ratingCount ? `★ ${Number(p.ratingAverage).toFixed(1)} · ${p.ratingCount} reviews` : 'New provider · no reviews yet'}</small></span>
          </button>)}</div></section>
      )}
      {reviewProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={`${reviewProvider.name} reviews`}>
          <div className="card max-h-[85vh] w-full max-w-lg space-y-4 overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div><h2 className="text-xl font-bold">{reviewProvider.name} · Reviews</h2><p className="text-sm text-slate-500">{reviewProvider.category} · {reviewProvider.area}</p></div>
              <button type="button" className="btn-ghost" onClick={() => setReviewProvider(null)}>Close</button>
            </div>
            {reviewLoading ? <p className="text-sm text-slate-500">Loading reviews…</p>
              : reviewError ? <p className="err" role="alert">{reviewError}</p>
                : reviewData && <>
                  <p className="review-summary rounded-lg px-3 py-2 text-sm font-semibold">
                    ★ {Number(reviewData.ratingAverage).toFixed(1)} / 5 · {reviewData.ratingCount} {reviewData.ratingCount === 1 ? 'review' : 'reviews'}
                  </p>
                  {reviewData.reviews.length === 0 ? <p className="text-sm text-slate-500">No reviews yet.</p> : (
                    <div className="space-y-2">{reviewData.reviews.map((review) => (
                      <article key={review._id} className="rounded-xl border border-slate-200 p-3">
                        <div className="flex justify-between gap-2"><b className="text-amber-600">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</b><time className="text-xs text-slate-500">{fmt(review.createdAt)}</time></div>
                        {review.comment && <p className="mt-2 text-sm">{review.comment}</p>}
                      </article>
                    ))}</div>
                  )}
                </>}
          </div>
        </div>
      )}
      <section className="bookings-section" data-reveal><div className="section-heading"><span className="category-mark category-mark-3">↗</span><div><span className="section-kicker">YOUR SAHULAT ACTIVITY</span><h2 className="section-title">My bookings</h2></div></div>
      {bookings.length === 0 ? <Empty>No bookings yet. Choose a service above to make your first booking.</Empty> : (
        <div className="space-y-2">{bookings.map((b) => (
          <Link key={b._id} to={`/bookings/${b._id}`} className="card flex flex-wrap items-center justify-between gap-2 hover:border-brand">
            <div><p className="font-semibold">{b.serviceName} <span className="text-sm font-normal text-slate-500">{b.trackingNo}</span></p><p className="text-xs text-slate-500">{fmt(b.scheduledAt)} · {b.area}</p></div>
            <div className="flex gap-2"><Badge text={b.paymentStatus} /><Badge text={b.status} /></div>
          </Link>))}</div>
      )}
      </section>
      {sel && <BookModal service={sel} onClose={() => setSel(null)} />}
    </>
  );
}
