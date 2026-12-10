import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { isPlatformOwner } from '@/components/AdminGuard';
import ConfirmandoPagamento from '@/components/conta/ConfirmandoPagamento';
import Dashboard from '@/pages/Dashboard';

export default function DashboardEntry() {
  const { user } = useAuth();
  const [params] = useSearchParams();

  if (isPlatformOwner(user)) {
    return <Navigate to="/platform" replace />;
  }

  if (params.get('checkout') === 'sucesso') {
    return <ConfirmandoPagamento />;
  }

  return <Dashboard />;
}