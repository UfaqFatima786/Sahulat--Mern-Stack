import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/axios';
import { CATEGORIES } from '../constants';
import { PageTitle, Spinner } from '../components/ui';
import UploadField from '../components/UploadField';

const blankService = { name: '', category: CATEGORIES[0], description: '', price: '' };

export default function AdminServices() {
  const [services, setServices] = useState(null);
  const [form, setForm] = useState(blankService);
  const [image, setImage] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const response = await api.get('/admin/services');
      setServices(response.data.services);
      setLoadError('');
    } catch (error) {
      setLoadError(errMsg(error));
    }
  };
  useEffect(() => { load(); }, []);

  const edit = (service) => {
    setEditingId(service._id);
    setForm({ name: service.name, category: service.category, description: service.description || '', price: String(service.price) });
    setImage([]);
    setMessage({ type: '', text: '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reset = () => {
    setEditingId(null);
    setForm(blankService);
    setImage([]);
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });
    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => formData.append(key, value));
    if (image[0]) formData.append('image', image[0]);
    try {
      if (editingId) await api.patch(`/admin/services/${editingId}`, formData);
      else await api.post('/admin/services', formData);
      setMessage({ type: 'success', text: editingId ? 'Service updated.' : 'Service created.' });
      reset();
      await load();
    } catch (error) {
      setMessage({ type: 'error', text: errMsg(error) });
    } finally {
      setSaving(false);
    }
  };

  if (!services && !loadError) return <Spinner />;

  return (
    <div>
      <PageTitle sub="Add services and keep their photos up to date.">Manage services</PageTitle>
      {loadError && <p className="err mb-4" role="alert">{loadError} <button type="button" className="font-semibold underline" onClick={load}>Try again</button></p>}
      <form className="card service-admin-form space-y-4" onSubmit={save}>
        <h2 className="text-lg font-bold">{editingId ? 'Edit service' : 'Add a service'}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="service-name">Service name</label><input id="service-name" className="input" value={form.name} maxLength="100" onChange={(event) => setForm({ ...form, name: event.target.value })} required /></div>
          <div><label className="label" htmlFor="service-category">Category</label><select id="service-category" className="input" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></div>
          <div><label className="label" htmlFor="service-price">Price (Rs)</label><input id="service-price" className="input" type="number" min="1" step="1" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required /></div>
          <div><label className="label" htmlFor="service-description">Description</label><input id="service-description" className="input" maxLength="500" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></div>
        </div>
        <UploadField label="Service image" description="Optional; JPG, PNG or WebP, up to 1 MB." files={image} onChange={setImage} />
        {message.text && <p className={message.type === 'success' ? 'success-message' : 'err'} role="status">{message.text}</p>}
        <div className="flex flex-wrap gap-2"><button className="btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add service'}</button>{editingId && <button className="btn-ghost" type="button" onClick={reset}>Cancel</button>}</div>
      </form>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(services || []).map((service) => (
          <article className="card service-admin-card" key={service._id}>
            {service.imageUrl ? <img className="service-admin-image" src={service.imageUrl} alt="" loading="lazy" /> : <div className="service-admin-placeholder">No image yet</div>}
            <div className="service-admin-info"><div><p className="font-bold">{service.name}</p><p className="text-sm text-slate-500">{service.category} · Rs {service.price}</p></div><button className="btn-ghost" type="button" onClick={() => edit(service)}>Edit</button></div>
          </article>
        ))}
      </div>
    </div>
  );
}
