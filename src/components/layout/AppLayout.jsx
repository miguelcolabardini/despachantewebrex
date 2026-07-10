import { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { Menu, Zap } from 'lucide-react';
import Sidebar from './Sidebar';
import ProfileGuard from '@/components/ProfileGuard';
import AssistenteIA from '@/components/AssistenteIA';
import PushNotifications from '@/components/PushNotifications';
import { useAuth } from '@/lib/AuthContext';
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
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile header */}
        <div className="lg:hidden flex items-center gap-3 px-4 h-14 border-b border-border bg-card flex-shrink-0">
          <button
            onClick={() => setMobileOpen(true)}
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-muted transition-colors"
          >
            <Menu className="w-5 h-5 text-foreground" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-highlight flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-sm text-foreground">Despacha Flow Pro</span>
          </div>
        </div>

        <main className="flex-1 overflow-y-auto">
          <ProfileGuard>
            <Outlet />
          </ProfileGuard>
        </main>
      </div>

      <AssistenteIA />
      <PushNotifications />
    </div>
  );
}