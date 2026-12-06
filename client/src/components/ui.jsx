import { fmt } from '../constants';

const COLORS = {
  Requested: 'bg-amber-100 text-amber-800', Accepted: 'bg-sky-100 text-sky-800', 'On the way': 'bg-indigo-100 text-indigo-800',
  'In Progress': 'bg-violet-100 text-violet-800', Completed: 'bg-emerald-100 text-emerald-800', Cancelled: 'bg-rose-100 text-rose-800',
  pending: 'bg-amber-100 text-amber-800', verified: 'bg-emerald-100 text-emerald-800', rejected: 'bg-rose-100 text-rose-800',
  Paid: 'bg-emerald-100 text-emerald-800', Unpaid: 'bg-slate-100 text-slate-700', Refunded: 'bg-slate-200 text-slate-700',
};
export const Badge = ({ text }) => <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLORS[text] || 'bg-slate-100'}`}>{text}</span>;

export const Verified = () => (
  <span title="Verified by Sahulat" className="ml-1 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
    <svg width="11" height="11" viewBox="0 0 20 20" fill="currentColor"><path d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 111.4-1.4l3.8 3.8 6.8-6.8a1 1 0 011.4 0z" /></svg>
    Verified
  </span>
);

export const Timeline = ({ history }) => (
  <ol className="relative ml-2 border-l-2 border-brand/30 pl-5">
    {history.map((h, i) => (
      <li key={i} className="mb-4 last:mb-0">
        <span className={`absolute -left-[7px] mt-1 h-3 w-3 rounded-full ${i === history.length - 1 ? 'bg-brand ring-4 ring-brand/20' : 'bg-brand/50'}`} />
        <p className="text-sm font-semibold">{h.status}</p>
        <p className="text-xs text-slate-500">{fmt(h.at)}{h.byRole ? ` · by ${h.byRole}` : ''}{h.note ? ` · ${h.note}` : ''}</p>
      </li>
    ))}
  </ol>
);

export const Spinner = () => <p className="p-6 text-sm text-slate-500">Loading…</p>;
export const Empty = ({ children }) => <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500" data-reveal>{children}</p>;
export const PageTitle = ({ children, sub }) => (
  <div className="mb-6" data-reveal><h1 className="page-heading text-2xl font-extrabold">{children}</h1>{sub && <p className="text-sm text-slate-600">{sub}</p>}</div>
);
