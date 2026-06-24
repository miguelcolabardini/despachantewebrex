import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Users, Car, FileText, CreditCard,
  Settings, ChevronRight, Zap, BarChart3,
  ClipboardList, CalendarDays, FolderOpen, Search, Bell,
  ExternalLink, Globe, Plug, ShieldCheck, UserCircle
} from 'lucide-react';

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/app' },
  { icon: FileText, label: 'Processos', path: '/app/processos' },
  { icon: Users, label: 'Clientes', path: '/app/clientes' },
  { icon: Car, label: 'Veículos', path: '/app/veiculos' },
  { icon: CreditCard, label: 'Financeiro', path: '/app/financeiro' },
  { icon: ClipboardList, label: 'Orçamentos', path: '/app/orcamentos' },
  { icon: CalendarDays, label: 'Agendamentos', path: '/app/agendamentos' },
  { icon: FolderOpen, label: 'Documentos', path: '/app/documentos' },
  { icon: Search, label: 'Consulta Veículo', path: '/app/consulta-veiculo' },
  { icon: BarChart3, label: 'Relatórios', path: '/app/relatorios' },
  { icon: Bell, label: 'Notificações', path: '/app/notificacoes' },
  { icon: Globe, label: 'Portal', path: '/app/portal' },
  { icon: Plug, label: 'Integrações', path: '/app/integracoes' },
  { icon: Zap, label: 'Automações', path: '/app/automacoes' },
  { icon: Settings, label: 'Configurações', path: '/app/configuracoes' },
  { icon: ShieldCheck, label: 'Admin SaaS', path: '/app/admin-saas' },
];

export default function Sidebar({ collapsed, onToggle }) {
  const location = useLocation();

  return (
    <aside className={cn(
      'flex flex-col h-full bg-sidebar text-sidebar-foreground transition-all duration-300',
      collapsed ? 'w-16' : 'w-60'
    )}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-sidebar-border">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
          <Zap className="w-4 h-4 text-white" />
        </div>
        {!collapsed && (
          <div>
            <span className="font-bold text-white text-sm">Despachante</span>
            <span className="font-bold text-primary text-sm">Pro</span>
          </div>
        )}
        <button
          onClick={onToggle}
          className={cn(
            'ml-auto w-5 h-5 text-sidebar-foreground/50 hover:text-sidebar-foreground transition-colors',
            collapsed && 'ml-0 mx-auto'
          )}
        >
          <ChevronRight className={cn('w-4 h-4 transition-transform', collapsed ? '' : 'rotate-180')} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1 scrollbar-thin">
        {navItems.map(({ icon: Icon, label, path }) => {
          const active = location.pathname === path || (path !== '/app' && location.pathname.startsWith(path));
          return (
            <Link
              key={path}
              to={path}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
                active
                  ? 'bg-sidebar-accent text-white'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
              )}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Portal do Cliente link + Minha Conta */}
      <div className="px-2 pb-2 space-y-1 border-t border-sidebar-border pt-3">
        <Link
          to="/app/minha-conta"
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
            location.pathname === '/app/minha-conta'
              ? 'bg-sidebar-accent text-white'
              : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
          )}
        >
          <UserCircle className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>Minha Conta</span>}
        </Link>
        <a
          href="/portal"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-400/70 hover:bg-emerald-500/10 hover:text-emerald-400 transition-all"
        >
          <ExternalLink className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>Portal do Cliente</span>}
        </a>
      </div>

      {/* Bottom */}
      {!collapsed && (
        <div className="p-4 border-t border-sidebar-border">
          <p className="text-xs text-sidebar-foreground/40">DespachantesPro v1.0</p>
        </div>
      )}
    </aside>
  );
}