import { useState, useEffect } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { isPlatformOwner } from '@/components/AdminGuard';
import { Menu, AlertTriangle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import PlatformAdminSidebar from './PlatformAdminSidebar';

export default function PlatformAdminLayout() {
  const { user, isLoadingAuth } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modoTeste, setModoTeste] = useState(false);

  useEffect(() => {
    base44.functions
      .invoke('stripeModoAtual', {})
      .then((res) => setModoTeste(res?.data?.modo === 'test'))
      .catch(() => setModoTeste(false));
  }, []);

  if (isLoadingAuth) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
      </div>
    );
  }

  if (!isPlatformOwner(user)) {
    return <Navigate to="/app" replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <PlatformAdminSidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex h-14 flex-shrink-0 items-center gap-3 border-b border-border bg-card px-4 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-foreground">Plataforma</span>
        </div>

        {modoTeste && (
          <div className="sticky top-0 z-50 flex flex-shrink-0 items-center justify-center gap-2 bg-destructive px-4 py-2 text-center text-xs font-semibold text-destructive-foreground">
            <AlertTriangle className="h-3.5 w-3.5" />
            Stripe em MODO DE TESTE: pagamentos reais não serão registrados
          </div>
        )}

        <main className="flex-1 overflow-y-auto bg-background scrollbar-thin">
          <Outlet />
        </main>
      </div>
    </div>
  );
}