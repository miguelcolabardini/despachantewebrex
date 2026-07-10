import { Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { isPlatformOwner } from '@/components/AdminGuard';
import Dashboard from '@/pages/Dashboard';

export default function DashboardEntry() {
  const { user } = useAuth();

  if (isPlatformOwner(user)) {
    return <Navigate to="/app/admin-saas" replace />;
  }

  return <Dashboard />;
}