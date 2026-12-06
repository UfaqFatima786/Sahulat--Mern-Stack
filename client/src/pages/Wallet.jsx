import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import api, { errMsg } from '../api/axios';
import { setBalance } from '../store';
import { Empty, PageTitle } from '../components/ui';
import { fmt, rs } from '../constants';

export default function Wallet() {
  const [data, setData] = useState({ balance: 0, payments: [] });
  const [amount, setAmount] = useState(1000);
  const [msg, setMsg] = useState('');
  const dispatch = useDispatch();
  const load = () => api.get('/wallet').then((r) => { setData(r.data); dispatch(setBalance(r.data.balance)); });
  useEffect(() => { load(); }, []);
  const topup = async (e) => {
    e.preventDefault(); setMsg('');
    try { await api.post('/wallet/topup', { amount: Number(amount) }); setMsg('Wallet topped up.'); load(); } catch (er) { setMsg(errMsg(er)); }
  };
  return (
    <>
      <PageTitle sub="Simulated balance. No real money is used.">Sahulat Wallet</PageTitle>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card"><p className="text-sm text-slate-600">Current balance</p><p className="text-4xl font-extrabold text-brand">{rs(data.balance)}</p>
          <form onSubmit={topup} className="mt-4 flex gap-2"><input className="input" type="number" min="100" max="50000" value={amount} onChange={(e) => setAmount(e.target.value)} /><button className="btn-primary whitespace-nowrap">Add money</button></form>
          {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}</div>
        <div className="card"><h2 className="mb-2 font-bold">Payments</h2>
          {data.payments.length === 0 ? <Empty>No payments yet.</Empty> : data.payments.map((p) => (
            <div key={p._id} className="flex justify-between border-b border-slate-100 py-2 text-sm last:border-0"><span>{p.booking?.trackingNo} · {p.booking?.serviceName}<br /><span className="text-xs text-slate-500">{fmt(p.createdAt)} · {p.status}</span></span><b>{rs(p.amount)}</b></div>))}</div>
      </div>
    </>
  );
}
