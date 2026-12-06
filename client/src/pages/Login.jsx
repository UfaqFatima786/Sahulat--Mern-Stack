import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import api, { errMsg } from '../api/axios';
import { setAuth } from '../store';
import { home } from '../components/ProtectedRoute';
import ParticlesBackground from '../components/ParticlesBackground';

export default function Login({ theme }) {
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm();
  const [error, setError] = useState('');
  const dispatch = useDispatch();
  const nav = useNavigate();
  const onSubmit = async (d) => {
    setError('');
    try {
      const { data } = await api.post('/auth/login', d);
      localStorage.setItem('token', data.token);
      dispatch(setAuth(data));
      nav(home(data.user.role));
    } catch (e) { setError(errMsg(e)); }
  };
  const demo = (email, pw) => { setValue('email', email); setValue('password', pw); };
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <ParticlesBackground theme={theme} embedded />
        <span className="auth-eyebrow"><span className="status-pulse" /> Your city, taken care of</span>
        <h1 className="auth-title">Good help.<br /><span>Right at home.</span></h1>
        <p className="auth-copy">Book trusted home, health and tutoring professionals in a few easy steps. Local care, made simple.</p>
        <div className="auth-visual" aria-hidden="true">
          <div className="visual-orbit orbit-one" />
          <div className="visual-orbit orbit-two" />
          <div className="floating-service service-home"><span>⌂</span><div><b>Home services</b><small>Reliable help, nearby</small></div><i>✓</i></div>
          <div className="floating-service service-health"><span>✚</span><div><b>Health & wellness</b><small>Care that comes to you</small></div></div>
          <div className="visual-spark spark-one">✦</div>
          <div className="visual-spark spark-two">✳</div>
        </div>
        <div className="auth-trust"><span>01 <b>Verified professionals</b></span><span>02 <b>Bookings made easy</b></span></div>
      </section>
      <section className="auth-form-panel">
        <div className="auth-form-heading">
          <span className="auth-form-icon">↗</span>
          <p className="auth-kicker">WELCOME BACK</p>
          <h2>Sign in to Sahulat</h2>
          <p>Pick up right where you left off.</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="auth-form card space-y-4">
          <div><label className="label">Email address</label><input className="input" type="email" placeholder="you@example.com" autoComplete="email" {...register('email', { required: 'Enter your email' })} />{errors.email && <p className="err">{errors.email.message}</p>}</div>
          <div><label className="label">Password</label><input className="input" type="password" placeholder="Enter your password" autoComplete="current-password" {...register('password', { required: 'Enter your password' })} />{errors.password && <p className="err">{errors.password.message}</p>}</div>
          {error && <p className="err" role="alert">{error}</p>}
          <button className="btn-primary w-full" disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Sign in'} <span aria-hidden="true">→</span></button>
          <p className="text-center text-sm">New to Sahulat? <Link className="font-semibold text-brand" to="/register">Create an account</Link></p>
        </form>
        <div className="demo-panel">
          <div><b>Just exploring?</b><p>Try a demo account</p></div>
          <div className="demo-actions">
            <button type="button" className="demo-chip" onClick={() => demo('ayesha@sahulat.pk', 'Test@1234')}><span>◎</span> Customer</button>
            <button type="button" className="demo-chip" onClick={() => demo('bilal@sahulat.pk', 'Test@1234')}><span>✦</span> Provider</button>
            <button type="button" className="demo-chip" onClick={() => demo('admin@sahulat.pk', 'Admin@1234')}><span>◇</span> Admin</button>
          </div>
        </div>
      </section>
    </div>
  );
}
