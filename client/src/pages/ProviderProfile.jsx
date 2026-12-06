import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../api/axios';
import { AREAS, CATEGORIES } from '../constants';
import { Badge, PageTitle, Spinner } from '../components/ui';
import UploadField from '../components/UploadField';

export default function ProviderProfile() {
  const [p, setP] = useState(undefined);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [documents, setDocuments] = useState([]);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm();
  const load = () => api.get('/providers/me').then((r) => { setP(r.data.provider); if (r.data.provider) reset({ category: r.data.provider.category, area: r.data.provider.area, bio: r.data.provider.bio }); });
  useEffect(() => { load(); }, []);

  const onSubmit = async (d) => {
    setMsg({});
    const fd = new FormData();
    fd.append('category', d.category); fd.append('area', d.area); fd.append('bio', d.bio || '');
    documents.forEach((file) => fd.append('documents', file));
    try { await api.post('/providers/apply', fd); setMsg({ type: 'ok', text: 'Application sent. An admin will review your documents.' }); load(); }
    catch (e) { setMsg({ type: 'err', text: errMsg(e) }); }
  };
  if (p === undefined) return <Spinner />;
  const locked = p?.status === 'verified';
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle sub="Customers only see you after an admin verifies your documents.">Provider profile {p && <Badge text={p.status} />}</PageTitle>
      {p?.status === 'rejected' && <p className="mb-3 rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-700">Rejected: {p.rejectionReason}. Fix this and apply again.</p>}
      {p?.documents?.length > 0 && <p className="mb-3 text-sm">Uploaded: {p.documents.map((d, i) => <a key={i} className="mr-2 text-brand underline" href={d.url} target="_blank" rel="noreferrer">{d.name}</a>)}</p>}
      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4">
        <div><label className="label">Service category</label><select className="input" disabled={locked} {...register('category', { required: 'Choose a category' })}><option value="">Select…</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>{errors.category && <p className="err">{errors.category.message}</p>}</div>
        <div><label className="label">Main area</label><select className="input" disabled={locked} {...register('area', { required: 'Choose an area' })}><option value="">Select…</option>{AREAS.map((c) => <option key={c}>{c}</option>)}</select>{errors.area && <p className="err">{errors.area.message}</p>}</div>
        <div><label className="label">About you</label><textarea className="input" rows="3" maxLength="500" disabled={locked} {...register('bio')} /></div>
        <UploadField label="Verification documents" description="CNIC or certificates · JPG, PNG, WebP or PDF · max 1 MB each, up to 3. New uploads replace the current documents." fileTypesText="JPG, PNG, WebP or PDF · up to 1 MB each" accept=".jpg,.jpeg,.png,.webp,.pdf,application/pdf" multiple maxFiles={3} disabled={locked} files={documents} onChange={setDocuments} />
        {msg.text && <p role="status" className={`text-sm ${msg.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'}`}>{msg.text}</p>}
        {!locked && <button className="btn-primary w-full" disabled={isSubmitting}>{p ? 'Update and re-submit' : 'Apply as provider'}</button>}
      </form>
    </div>
  );
}
