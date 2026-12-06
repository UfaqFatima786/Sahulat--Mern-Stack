import axios from 'axios';
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const api = axios.create({ baseURL: `${API_URL}/api` });
api.interceptors.request.use((c) => {
  const t = localStorage.getItem('token');
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});
api.interceptors.response.use(
  (r) => r,
  (e) => {
    const isLogin = e.config?.url?.includes('/auth/login');
    if (e.response?.status === 401 && localStorage.getItem('token') && !isLogin) {
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(e);
  }
);
export const errMsg = (e) => e.response?.data?.msg || e.message || 'Something went wrong';
export default api;
