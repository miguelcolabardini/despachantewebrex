import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { canAccessPath } from '@/utils/permissoes';

export default function ProfileGuard({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return children;

  if (!canAccessPath(user, location.pathname)) {
    return <Navigate to="/app" replace />;
  }

  return children;
}