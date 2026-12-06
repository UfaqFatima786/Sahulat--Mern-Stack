import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import api, { errMsg } from '../api/axios';
import { setAuth } from '../store';
import { home } from '../components/ProtectedRoute';

export default function Register() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ defaultValues: { role: 'customer' } });
  const [error, setError] = useState('');
  const [adminMode, setAdminMode] = useState(false);
  const dispatch = useDispatch();
  const nav = useNavigate();
  const onSubmit = async (d) => {
    setError('');
    try {
      const body = { ...d, role: adminMode ? 'admin' : d.role };
      if (!adminMode) delete body.inviteCode;
      const { data } = await api.post('/auth/register', body);
      localStorage.setItem('token', data.token);
      dispatch(setAuth(data));
      nav(home(data.user.role));
    } catch (e) { setError(errMsg(e)); }
  };
  const Field = ({ name, label, type = 'text', rules }) => (
    <div><label className="label">{label}</label><input className="input" type={type} {...register(name, rules)} />{errors[name] && <p className="err">{errors[name].message}</p>}</div>
  );
  return (
    <div className="auth-layout register-layout">
      <section className="auth-story">
        <span className="auth-eyebrow"><span className="status-pulse" /> A better kind of local</span>
        <h1 className="auth-title">More care.<br /><span>Less hassle.</span></h1>
        <p className="auth-copy">Join a community that brings trusted local services and the people who need them together.</p>
        <div className="register-perks">
          <div><span>01</span><p><b>Book with confidence</b><small>Connect with verified local professionals.</small></p></div>
          <div><span>02</span><p><b>Grow your business</b><small>Meet customers right in your neighbourhood.</small></p></div>
          <div><span>03</span><p><b>Stay in the loop</b><small>Follow every booking from start to finish.</small></p></div>
        </div>
      </section>
      <section className="auth-form-panel">
        <div className="auth-form-heading">
          <span className="auth-form-icon">✳</span>
          <p className="auth-kicker">GET STARTED</p>
          <h2>Create your account</h2>
          <p>It only takes a minute to join.</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="auth-form card space-y-4">
          <Field name="name" label="Full name" rules={{ required: 'Enter your name' }} />
          <Field name="email" label="Email address" type="email" rules={{ required: 'Enter your email' }} />
          <Field name="phone" label="Phone" />
          <Field name="password" label="Password" type="password" rules={{ required: 'Choose a password', minLength: { value: 6, message: 'Use at least 6 characters' } }} />
          {!adminMode && (
            <div><label className="label">I want to</label>
              <select className="input" {...register('role')}>
                <option value="customer">Book services (customer)</option>
                <option value="provider">Offer services (provider)</option>
              </select></div>
          )}
          <label className="admin-option"><input type="checkbox" checked={adminMode} onChange={(e) => setAdminMode(e.target.checked)} /> <span>I have an admin invite code</span></label>
          {adminMode && <Field name="inviteCode" label="Admin invite code" type="password" rules={{ required: 'Enter the invite code' }} />}
          {error && <p className="err" role="alert">{error}</p>}
          <button className="btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Create account'} <span aria-hidden="true">→</span></button>
          <p className="text-center text-sm">Already with us? <Link className="font-semibold text-brand" to="/login">Sign in</Link></p>
        </form>
      </section>
    </div>
  );
}
