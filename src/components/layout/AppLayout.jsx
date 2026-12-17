import { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import MarcaWebrex from '@/components/shared/MarcaWebrex';
import Sidebar from './Sidebar';
import ProfileGuard from '@/components/ProfileGuard';
import AssistenteIA from '@/components/AssistenteIA';
import PushNotifications from '@/components/PushNotifications';
import { useAuth } from '@/lib/AuthContext';
import TrialGuard from '@/components/TrialGuard';
import AcessoEncerrado from '@/components/AcessoEncerrado';
import ThemeToggle from '@/components/shared/ThemeToggle';
import { isPlatformOwner } from '@/components/AdminGuard';

export default function AppLayout() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Aguarda resolução completa do auth antes de qualquer decisão
  if (isLoadingAuth) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">
        <MarcaWebrex altura="h-12" />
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

  // Desligado da empresa: nenhuma página do app é liberada, nem o menu.
  if (String(user.empresa_id || '').startsWith('desligado:')) {
    return <AcessoEncerrado />;
  }

  return (
    <TrialGuard>
      <div className="flex h-full overflow-hidden bg-background">
        <Sidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed(!collapsed)}
          mobileOpen={mobileOpen}
          onMobileClose={() => setMobileOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Topbar mobile */}
          <div className="lg:hidden flex items-center justify-between h-14 px-4 border-b border-border bg-card flex-shrink-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="w-11 h-11 -ml-1 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-muted transition-colors"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 font-bold text-foreground min-w-0">
              <MarcaWebrex altura="h-7" />
              <span className="truncate text-sm sm:text-base">DespachanteWebrex</span>
            </div>
            <ThemeToggle className="shrink-0 text-muted-foreground hover:bg-muted" />
          </div>

          <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden pb-24 lg:pb-0">
            <ProfileGuard>
              <Outlet />
            </ProfileGuard>
          </main>
        </div>

        <AssistenteIA />
        <PushNotifications />
      </div>
    </TrialGuard>
  );
}