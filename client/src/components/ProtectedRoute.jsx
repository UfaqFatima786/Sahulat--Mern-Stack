import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';

export const home = (role) => (role === 'provider' ? '/provider/jobs' : role === 'admin' ? '/admin' : '/');

// UI guard only. The real security is enforced by the API on every request.
export default function ProtectedRoute({ roles, children }) {
  const { user } = useSelector((s) => s.auth);
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={home(user.role)} replace />;
  return children;
}
