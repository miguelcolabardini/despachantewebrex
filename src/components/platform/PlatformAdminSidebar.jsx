import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import {
  LayoutDashboard,
  Filter,
  Building2,
  ShieldCheck,
  Scale,
  Activity,
  LifeBuoy,
  ClipboardList,
  ClipboardCheck,
  Mail,
  Zap,
  Crown,
  Settings,
  LogOut,
  X,
} from 'lucide-react';

const GRUPOS = [
  {
    itens: [
      { label: 'Visão geral', path: '/platform', icon: LayoutDashboard, end: true },
      { label: 'Funil do acesso antecipado', path: '/platform/funil', icon: Filter },
      { label: 'Empresas', path: '/platform/empresas', icon: Building2 },
    ],
  },
  {
    titulo: 'Governança',
    itens: [
      { label: 'Segurança', path: '/platform/seguranca', icon: ShieldCheck },
      { label: 'LGPD', path: '/platform/lgpd', icon: Scale },
      { label: 'Pedidos LGPD', path: '/platform/pedidos-lgpd', icon: ClipboardCheck },
      { label: 'Modo suporte', path: '/platform/suporte', icon: LifeBuoy },
    ],
  },
  {
    titulo: 'Operação',
    itens: [
      { label: 'Operação', path: '/platform/operacao', icon: Activity },
      { label: 'Créditos e consumo', path: '/platform/creditos', icon: Zap },
      { label: 'Planos e assinaturas', path: '/platform/planos', icon: Crown },
    ],
  },
  {
    titulo: 'Captação',
    itens: [
      { label: 'Inscrições', path: '/platform/inscricoes', icon: ClipboardList },
      { label: 'Convites', path: '/platform/convites', icon: Mail },
    ],
  },
  {
    itens: [{ label: 'Minha conta', path: '/platform/conta', icon: Settings }],
  },
];

export default function PlatformAdminSidebar({ mobileOpen, onMobileClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-foreground/40 lg:hidden" onClick={onMobileClose} aria-hidden="true" />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground
          transition-transform duration-200 lg:static lg:translate-x-0
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className="flex h-16 flex-shrink-0 items-center justify-between border-b border-sidebar-border px-5">
          <div>
            <p className="text-sm font-semibold leading-tight text-sidebar-foreground">DespachanteWebrex</p>
            <p className="text-xs text-sidebar-foreground/60">Painel da plataforma</p>
          </div>
          <button
            onClick={onMobileClose}
            className="text-sidebar-foreground/60 hover:text-sidebar-foreground lg:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 scrollbar-thin">
          {GRUPOS.map((grupo, indice) => (
            <div key={grupo.titulo || `grupo-${indice}`}>
              {grupo.titulo && (
                <p className="px-3 pb-1.5 text-xs font-medium uppercase tracking-wide text-sidebar-foreground/50">
                  {grupo.titulo}
                </p>
              )}
              <div className="space-y-0.5">
                {grupo.itens.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      onClick={onMobileClose}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring ${
                          isActive
                            ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                            : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 flex-shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="flex-shrink-0 border-t border-sidebar-border p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-sidebar-accent">
              <span className="text-xs font-semibold text-sidebar-accent-foreground">
                {(user?.full_name || user?.email || '?').charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-sidebar-foreground">{user?.full_name || 'Administrador'}</p>
              <p className="truncate text-xs text-sidebar-foreground/60">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              title="Sair"
              aria-label="Sair"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}