import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const STAFF_ROLES = ['ADMIN', 'MANAGER', 'BARISTA', 'STAFF'];

export default function ProtectedRoute({ children, requireAdmin = false, requireStaff = false }) {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container page-shell">
        <div className="skeleton" style={{ height: 44, width: 240, marginBottom: 20 }} />
        <div className="skeleton" style={{ height: 220, width: '100%' }} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  if (requireStaff && !STAFF_ROLES.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
