import { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { isPlatformOwner } from '@/components/AdminGuard';
import { Menu, Building2 } from 'lucide-react';
import PlatformAdminSidebar from './PlatformAdminSidebar';

export default function PlatformAdminLayout() {
  const { user, isLoadingAuth } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (isLoadingAuth) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-950">
        <div className="w-8 h-8 border-4 border-slate-700 border-t-indigo-500 rounded-full animate-spin" />
      </div>
    );
  }

  // Non-owners redirected to despachante app
  if (!isPlatformOwner(user)) {
    return <Navigate to="/app" replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950">
      <PlatformAdminSidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile header */}
        <div className="lg:hidden flex items-center gap-3 px-4 h-14 border-b border-slate-800 bg-slate-900 flex-shrink-0">
          <button
            onClick={() => setMobileOpen(true)}
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-slate-800 transition-colors"
          >
            <Menu className="w-5 h-5 text-slate-300" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-sm text-white">Webexprex Control</span>
          </div>
        </div>

        <main className="flex-1 overflow-y-auto bg-slate-950 scrollbar-thin">
          <Outlet />
        </main>
      </div>
    </div>
  );
}