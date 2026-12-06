import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { home } from './ProtectedRoute';
import api from '../api/axios';
import { logout, setUser, setNotifs, syncReadStatus, clearNotifs } from '../store';
import { rs, fmt } from '../constants';
import { usePolling } from '../hooks/usePolling';

const LINKS = {
  customer: [['/', 'Services'], ['/wallet', 'Wallet'], ['/profile', 'Profile']],
  provider: [['/provider/jobs', 'Jobs'], ['/provider/profile', 'Work profile'], ['/profile', 'Account']],
  admin: [['/admin', 'Dashboard'], ['/admin/providers', 'Providers'], ['/admin/bookings', 'Bookings'], ['/admin/services', 'Services'], ['/profile', 'Account']],
};

export default function Navbar({ theme, onToggleTheme }) {
  const { user } = useSelector((s) => s.auth);
  const { items, unread } = useSelector((s) => s.notifs);
  const dispatch = useDispatch();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const notificationErrorShown = useRef(false);
  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    const refresh = async () => {
      try {
        const [notifications, account] = await Promise.all([api.get('/notifications'), api.get('/auth/me')]);
        if (!active) return;
        dispatch(setNotifs(notifications.data));
        dispatch(setUser(account.data.user));
        notificationErrorShown.current = false;
      } catch {
        if (!notificationErrorShown.current) {
          showToast('Could not refresh notifications. Please check your connection.');
          notificationErrorShown.current = true;
        }
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user?.id, dispatch]);

  const out = () => { dispatch(logout()); dispatch(clearNotifs()); nav('/'); };
  const click = async (n) => {
    setOpen(false);
    if (!n.isRead) {
      try {
        const { data } = await api.patch(`/notifications/${n._id}/read`);
        dispatch(syncReadStatus({ notificationId: n._id, unread: data.unread }));
      } catch {
        showToast('Could not update notification status. Please try again.');
        return;
      }
    }
    if (n.booking) {
      nav(user.role === 'admin' ? '/admin/bookings' : user.role === 'provider' ? '/provider/jobs' : `/bookings/${n.booking}`);
    } else if (user.role === 'admin' && n.type === 'provider') {
      nav('/admin/providers');
    }
  };
  const markAll = async () => {
    try {
      const { data } = await api.patch('/notifications/read-all');
      dispatch(syncReadStatus({ all: true, unread: data.unread }));
    } catch {
      showToast('Could not mark notifications as read. Please try again.');
    }
  };
  const navItems = user ? LINKS[user.role] : [['/login', 'Login'], ['/register', 'Sign up']];

  return (
    <nav className="app-navbar sticky top-0 z-30 border-b border-slate-200 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link to={user ? home(user.role) : '/'} className="brand-wordmark shrink-0 text-xl font-extrabold">Sahulat</Link>
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {navItems.map(([to, label]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => `nav-link whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${isActive ? 'nav-link-active' : ''}`}>{label}</NavLink>
          ))}
        </div>
        <button
          type="button"
          className="theme-toggle shrink-0"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          aria-pressed={theme === 'dark'}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? (
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.5 15.5A8.5 8.5 0 018.5 3.5a8.6 8.6 0 1012 12z" /></svg>
          )}
        </button>
        {user?.role === 'customer' && <Link to="/wallet" className="balance-pill hidden text-sm font-bold sm:block">{rs(user.walletBalance)}</Link>}
        {user && (
          <div className="relative">
            <button aria-label="Notifications" onClick={() => setOpen(!open)} className="icon-button relative">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" /></svg>
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[11px] font-bold text-white">{unread}</span>}
            </button>
            {open && (
              <div className="notification-menu absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
                  <span className="text-sm font-bold">Notifications</span>
                  {unread > 0 && <button onClick={markAll} className="text-xs font-semibold text-brand cursor-pointer">Mark all as read</button>}
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {items.length === 0 && <p className="p-4 text-sm text-slate-500">Nothing yet. Marketplace updates will show here.</p>}
                  {items.map((n) => (
                    <button key={n._id} onClick={() => click(n)} className={`notification-item block w-full border-b border-slate-50 px-4 py-2.5 text-left cursor-pointer ${n.isRead ? 'is-read' : 'is-unread'}`}>
                      <p className="text-sm">{n.message}</p>
                      <p className="mt-1 flex items-center justify-between text-xs text-slate-500">
                        <span className={`notification-state ${n.isRead ? '' : 'notification-state-unread'}`}>{n.isRead ? 'Read' : 'Unread'}</span>
                        <span>{fmt(n.createdAt)}</span>
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {user && <Link className="nav-avatar" to="/profile" aria-label="Open your profile" title="Your profile">{user.imageUrl ? <img src={user.imageUrl} alt="" /> : <span>{user.name?.slice(0, 1).toUpperCase()}</span>}</Link>}
        {user && <button onClick={out} className="btn-ghost shrink-0">Log out</button>}
      </div>
      {toast && <div role="status" className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-lg">{toast}</div>}
    </nav>
  );
}
