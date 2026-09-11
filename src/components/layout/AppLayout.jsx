import { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { Menu, Zap } from 'lucide-react';
import Sidebar from './Sidebar';
import ProfileGuard from '@/components/ProfileGuard';
import AssistenteIA from '@/components/AssistenteIA';
import PushNotifications from '@/components/PushNotifications';
import { useAuth } from '@/lib/AuthContext';
import TrialGuard from '@/components/TrialGuard';
import { isPlatformOwner } from '@/components/AdminGuard';

export default function AppLayout() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Aguarda resolução completa do auth antes de qualquer decisão
  if (isLoadingAuth) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  // Guarda explícita: se não autenticado, redireciona para login
  // Isso corrige o bug onde o Dashboard renderizava com user=null
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (isPlatformOwner(user)) {
    return <Navigate to="/platform" replace />;
  }

  return (
    <TrialGuard>
    <div className="flex h-full overflow-hidden bg-background">
...
      <AssistenteIA />
      <PushNotifications />
    </div>
    </TrialGuard>
  );
}