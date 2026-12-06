import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import api, { errMsg } from '../api/axios';
import { setUser } from '../store';
import { PageTitle } from '../components/ui';
import UploadField from '../components/UploadField';

export default function Profile() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const [image, setImage] = useState([]);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  const saveImage = async (event) => {
    event.preventDefault();
    if (!image.length) {
      setMessage({ type: 'error', text: 'Choose a photo first.' });
      return;
    }
    const formData = new FormData();
    formData.append('image', image[0]);
    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      const { data } = await api.patch('/auth/profile', formData);
      dispatch(setUser(data.user));
      setImage([]);
      setMessage({ type: 'success', text: 'Your profile photo has been updated.' });
    } catch (error) {
      setMessage({ type: 'error', text: errMsg(error) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle sub="Update your account photo.">Your profile</PageTitle>
      <section className="card profile-card">
        <div className="profile-summary">
          <div className="profile-avatar">
            {user?.imageUrl ? <img src={user.imageUrl} alt={`${user.name}'s profile`} /> : <span>{user?.name?.slice(0, 1).toUpperCase()}</span>}
          </div>
          <div><p className="profile-name">{user?.name}</p><p className="profile-meta">{user?.email}</p><span className="profile-role">{user?.role}</span></div>
        </div>
        <form onSubmit={saveImage} className="space-y-4">
          <UploadField label="Profile photo" description="A clear photo helps people recognize your account." files={image} onChange={setImage} />
          {message.text && <p className={message.type === 'success' ? 'success-message' : 'err'} role="status">{message.text}</p>}
          <button type="submit" className="btn-primary" disabled={saving || !image.length}>{saving ? 'Uploading…' : 'Save photo'}</button>
        </form>
      </section>
    </div>
  );
}
