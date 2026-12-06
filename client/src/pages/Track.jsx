import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { errMsg } from '../api/axios';
import { Badge, Spinner, Timeline } from '../components/ui';
import { fmt } from '../constants';

// Public page (no login). Shows limited info only.
export default function Track() {
  const { trackingNo } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.get(`/public/track/${trackingNo}`).then((r) => setD(r.data)).catch((e) => setErr(errMsg(e))); }, [trackingNo]);
  if (err) return <p className="err mx-auto max-w-md">{err}</p>;
  if (!d) return <Spinner />;
  return (
    <div className="mx-auto max-w-md">
      <div className="card space-y-2">
        <h1 className="text-xl font-extrabold text-brand">Track {d.trackingNo}</h1>
        <p className="text-sm">{d.serviceName} · {d.category} · {d.area}</p>
        <p className="text-sm">Scheduled: {fmt(d.scheduledAt)}</p>
        <Badge text={d.status} />
        <div className="pt-3"><Timeline history={d.history} /></div>
      </div>
    </div>
  );
}
