import { configureStore, createSlice } from '@reduxjs/toolkit';

const saved = (() => { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } })();

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: saved, token: localStorage.getItem('token') },
  reducers: {
    setAuth(s, { payload }) {
      s.user = payload.user; s.token = payload.token;
      localStorage.setItem('token', payload.token);
      localStorage.setItem('user', JSON.stringify(payload.user));
    },
    setUser(s, { payload }) { s.user = payload; localStorage.setItem('user', JSON.stringify(payload)); },
    setBalance(s, { payload }) { if (s.user) { s.user.walletBalance = payload; localStorage.setItem('user', JSON.stringify(s.user)); } },
    logout(s) { s.user = null; s.token = null; localStorage.clear(); },
  },
});

const notifSlice = createSlice({
  name: 'notifs',
  initialState: { items: [], unread: 0 },
  reducers: {
    setNotifs(s, { payload }) { s.items = payload.items; s.unread = payload.unread; },
    addNotif(s, { payload }) {
      if (s.items.some((n) => n._id === payload._id)) return;
      s.items.unshift(payload); s.items = s.items.slice(0, 50); s.unread += 1;
    },
    syncReadStatus(s, { payload }) {
      if (payload.all) s.items.forEach((n) => { n.isRead = true; });
      else {
        const n = s.items.find((item) => item._id === payload.notificationId);
        if (n) n.isRead = true;
      }
      s.unread = payload.unread;
    },
    clearNotifs(s) { s.items = []; s.unread = 0; },
  },
});

export const { setAuth, setUser, setBalance, logout } = authSlice.actions;
export const { setNotifs, addNotif, syncReadStatus, clearNotifs } = notifSlice.actions;
export default configureStore({ reducer: { auth: authSlice.reducer, notifs: notifSlice.reducer } });
