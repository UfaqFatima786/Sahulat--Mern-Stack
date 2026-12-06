import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import api, { errMsg } from '../api/axios';
import { Badge, Spinner, Verified } from '../components/ui';
import { fmt, rs } from '../constants';

export default function Receipt() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.get(`/bookings/${id}/receipt`).then((r) => setD(r.data)).catch((e) => setErr(errMsg(e))); }, [id]);
  if (err) return <p className="err">{err}</p>;
  if (!d) return <Spinner />;
  const { booking: b, payment: p } = d;
  const Row = ({ k, v }) => <div className="flex justify-between border-b border-dashed border-slate-200 py-1.5 text-sm"><span className="text-slate-600">{k}</span><span className="text-right font-medium">{v}</span></div>;
  return (
    <div className="mx-auto max-w-lg">
      <div className="card">
        <div className="mb-3 flex items-center justify-between"><h1 className="text-xl font-extrabold text-brand">Sahulat receipt</h1><Badge text={b.paymentStatus} /></div>
        <Row k="Tracking no." v={b.trackingNo} /><Row k="Service" v={b.serviceName} /><Row k="Customer" v={b.customer?.name} />
        <Row k="Provider" v={b.provider ? <>{b.provider.name}<Verified /></> : '—'} /><Row k="Area" v={b.area} /><Row k="Scheduled" v={fmt(b.scheduledAt)} />
        <Row k="Booking status" v={b.status} />
        {p ? <><Row k="Payment reference" v={p.reference} /><Row k="Paid on" v={fmt(p.updatedAt)} /><Row k="Method" v="Sahulat Wallet (simulated)" /></> : <Row k="Payment" v="Not paid" />}
        <div className="flex justify-between pt-3 text-lg font-extrabold"><span>Total</span><span>{rs(b.price)}</span></div>
        <div className="mt-4 flex flex-col items-center gap-1"><QRCodeSVG value={`${window.location.origin}/track/${b.trackingNo}`} size={120} /><p className="text-xs text-slate-500">Scan to track this booking</p></div>
      </div>
      <button className="btn-ghost no-print mt-4" onClick={() => window.print()}>Print receipt</button>
    </div>
  );
}
