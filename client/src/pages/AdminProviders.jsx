import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/axios';
import { Badge, Empty, PageTitle } from '../components/ui';

export default function AdminProviders() {
  const [status, setStatus] = useState('pending');
  const [list, setList] = useState([]);
  const [reason, setReason] = useState({});
  const [err, setErr] = useState('');
  const load = () => api.get(`/admin/providers?status=${status}`).then((r) => setList(r.data.providers));
  useEffect(() => { load(); }, [status]);
  const act = async (id, kind) => {
    setErr('');
    try { await api.patch(`/admin/providers/${id}/${kind}`, { reason: reason[id] }); load(); } catch (e) { setErr(errMsg(e)); }
  };
  return (
    <>
      <PageTitle sub="Check each document, then verify or reject.">Provider applications</PageTitle>
      <div className="mb-4 flex gap-2">{['pending', 'verified', 'rejected'].map((s) => <button key={s} onClick={() => setStatus(s)} className={`btn capitalize ${status === s ? 'bg-brand text-white' : 'border border-slate-300 bg-white'}`}>{s}</button>)}</div>
      {err && <p className="err mb-2" role="alert">{err}</p>}
      {list.length === 0 ? <Empty>No {status} providers.</Empty> : (
        <div className="space-y-3">{list.map((p) => (
          <div key={p._id} className="card space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{p.user?.name} <span className="text-sm font-normal text-slate-500">{p.user?.email}</span></p><Badge text={p.status} /></div>
            <p className="text-sm">{p.category} · {p.area}</p>{p.bio && <p className="text-sm text-slate-600">{p.bio}</p>}
            <p className="text-sm">Documents: {p.documents.length ? p.documents.map((d, i) => <a key={i} href={d.url} target="_blank" rel="noreferrer" className="mr-3 text-brand underline">{d.name}</a>) : 'none'}</p>
            {p.rejectionReason && <p className="text-sm text-rose-700">Reason: {p.rejectionReason}</p>}
            {p.status !== 'verified' && <div className="flex flex-wrap gap-2"><button className="btn-primary" onClick={() => act(p._id, 'verify')}>Verify</button>
              <input className="input max-w-xs" placeholder="Reason for rejecting" value={reason[p._id] || ''} onChange={(e) => setReason({ ...reason, [p._id]: e.target.value })} />
              {p.status === 'pending' && <button className="btn-danger" onClick={() => act(p._id, 'reject')}>Reject</button>}</div>}
          </div>))}</div>
      )}
    </>
  );
}
