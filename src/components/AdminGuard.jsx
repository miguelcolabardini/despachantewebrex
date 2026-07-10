import { Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';

const OWNER_EMAIL = import.meta.env.VITE_OWNER_EMAIL || '';
const PLATFORM_OWNER_EMAIL = 'webexprextechnology@gmail.com';

export function isPlatformOwner(user) {
  if (!user) return false;
  return (
    user.role === 'super_admin' ||
    (OWNER_EMAIL && user.email === OWNER_EMAIL) ||
    user.email === PLATFORM_OWNER_EMAIL
  );
}

export default function AdminGuard({ children }) {
  const { user, isLoadingAuth } = useAuth();

  if (isLoadingAuth) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!isPlatformOwner(user)) {
    return <Navigate to="/app" replace />;
  }

  return children;
}