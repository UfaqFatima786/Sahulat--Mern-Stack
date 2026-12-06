import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/axios';
import { Badge, Empty, PageTitle } from '../components/ui';
import { AREAS, CATEGORIES, STATUSES, fmt, rs } from '../constants';

export default function AdminBookings() {
  const [f, setF] = useState({ q: '', status: '', category: '', area: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const [d, setD] = useState({ items: [], total: 0, pages: 1 });
  const [err, setErr] = useState('');
  const qs = (extra = {}) => new URLSearchParams(Object.entries({ ...f, ...extra }).filter(([, v]) => v)).toString();
  const load = () => api.get(`/admin/bookings?${qs({ page })}`).then((r) => setD(r.data)).catch((e) => setErr(errMsg(e)));
  useEffect(() => { load(); }, [page, f.status, f.category, f.area, f.from, f.to]);
  const search = (e) => { e.preventDefault(); setPage(1); load(); };
  const exportReport = async (format) => {
    setErr('');
    try {
      const path = format === 'pdf' ? '/admin/export/bookings.pdf' : '/admin/export/bookings';
      const response = await api.get(`${path}?${qs()}`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sahulat-bookings-report.${format}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setErr(errMsg(e));
    }
  };
  const Sel = ({ k, label, opts }) => (
    <select aria-label={label} className="input" value={f[k]} onChange={(e) => { setPage(1); setF({ ...f, [k]: e.target.value }); }}><option value="">{label}</option>{opts.map((o) => <option key={o}>{o}</option>)}</select>
  );
  return (
    <>
      <PageTitle>All bookings</PageTitle>
      <form onSubmit={search} className="card mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <input className="input lg:col-span-2" placeholder="Search tracking no. or service" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <Sel k="status" label="Any status" opts={STATUSES} /><Sel k="category" label="Any category" opts={CATEGORIES} /><Sel k="area" label="Any area" opts={AREAS} />
        <div className="flex flex-wrap gap-2"><button className="btn-primary">Search</button><button type="button" className="btn-ghost" onClick={() => exportReport('csv')}>Export CSV</button><button type="button" className="btn-ghost" onClick={() => exportReport('pdf')}>Export PDF</button></div>
        <input aria-label="From date" className="input" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input aria-label="To date" className="input" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
      </form>
      {err && <p className="err">{err}</p>}
      {d.items.length === 0 ? <Empty>No bookings match these filters.</Empty> : (
        <div className="card overflow-x-auto p-0"><table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600"><tr>{['Tracking', 'Service', 'Area', 'Customer', 'Provider', 'Price', 'Status', 'Payment', 'Created'].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
          <tbody>{d.items.map((b) => (
            <tr key={b._id} className="border-t border-slate-100">
              <td className="px-3 py-2 font-semibold"><Link className="text-brand" to={`/bookings/${b._id}`}>{b.trackingNo}</Link></td><td className="px-3 py-2">{b.serviceName}</td><td className="px-3 py-2">{b.area}</td>
              <td className="px-3 py-2">{b.customer?.name}</td><td className="px-3 py-2">{b.provider?.name || '—'}</td><td className="px-3 py-2">{rs(b.price)}</td>
              <td className="px-3 py-2"><Badge text={b.status} /></td><td className="px-3 py-2"><Badge text={b.paymentStatus} /></td><td className="px-3 py-2 whitespace-nowrap">{fmt(b.createdAt)}</td>
            </tr>))}</tbody></table></div>
      )}
      <div className="mt-3 flex items-center justify-between text-sm"><span>{d.total} bookings</span>
        <div className="flex items-center gap-2"><button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {d.page || 1} of {d.pages || 1}</span><button className="btn-ghost" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</button></div></div>
    </>
  );
}
