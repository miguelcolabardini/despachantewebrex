import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { isPlatformOwner } from '@/components/AdminGuard';
import { canAccessPath } from '@/utils/permissoes';
import ThemeToggle from '@/components/shared/ThemeToggle';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Users, Car, FileText, CreditCard,
  Settings, ChevronRight, Zap, BarChart3,
  ClipboardList, CalendarDays, FolderOpen, Bell,
  ExternalLink, Globe, Plug, ShieldCheck, UserCircle, X,
  MessageCircle, Megaphone
} from 'lucide-react';

const navGroups = [
  {
    label: 'Visão Geral',
    items: [
      { icon: LayoutDashboard, label: 'Painel', path: '/app' },
      { icon: CalendarDays, label: 'Agendamentos', path: '/app/agendamentos' },
    ]
  },
  {
    label: 'Comercial',
    items: [
      { icon: Users, label: 'Clientes', path: '/app/clientes' },
      { icon: ClipboardList, label: 'Orçamentos', path: '/app/orcamentos' },
    ]
  },
  {
    label: 'Operações',
    items: [
      { icon: FileText, label: 'Processos', path: '/app/processos' },
      { icon: Car, label: 'Veículos', path: '/app/veiculos' },
      { icon: FolderOpen, label: 'Documentos', path: '/app/documentos' },
    ]
  },
  {
    label: 'Financeiro',
    items: [
      { icon: CreditCard, label: 'Financeiro', path: '/app/financeiro' },
      { icon: BarChart3, label: 'Relatórios', path: '/app/relatorios' },
    ]
  },
  {
    label: 'Comunicação',
    items: [
      { icon: Bell, label: 'Notificações', path: '/app/notificacoes' },
      { icon: Globe, label: 'Portal do Cliente', path: '/app/portal' },
      { icon: MessageCircle, label: 'Transmissão WhatsApp', path: '/app/transmissao-whatsapp' },
    ]
  },
  {
    label: 'Automação',
    items: [
      { icon: Zap, label: 'Automações', path: '/app/automacoes' },
      { icon: Megaphone, label: 'Campanhas sazonais', path: '/app/campanhas' },
    ]
  },
  {
    label: 'Administração',
    items: [
      { icon: Settings, label: 'Configurações', path: '/app/configuracoes' },
      { icon: Users, label: 'Equipe', path: '/app/equipe' },
    ]
  },
];

export default function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }) {
  const location = useLocation();
  const { user } = useAuth();

  const visibleGroups = navGroups.map(group => ({
    ...group,
    items: group.items.filter(item => canAccessPath(user, item.path)),
  })).filter(group => group.items.length > 0);

  const isActive = (path) => {
    if (path === '/app') return location.pathname === '/app';
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
          onClick={onMobileClose}
        />
      )}

      <aside className={cn(
        'flex flex-col h-full bg-sidebar text-sidebar-foreground transition-all duration-300 z-50',
        'fixed lg:relative inset-y-0 left-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        collapsed ? 'w-72 lg:w-20' : 'w-64'
      )}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-sidebar-border h-16">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-highlight flex items-center justify-center flex-shrink-0 shadow-lg shadow-primary/30">
            <Zap className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <div className="font-bold text-white text-[13px] leading-tight">
                DespachanteWebrex
              </div>
            </div>
          )}
          <button
            onClick={onToggle}
            className={cn(
              'hidden lg:flex w-6 h-6 items-center justify-center rounded-md text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors',
              collapsed && 'mx-auto'
            )}
          >
            <ChevronRight className={cn('w-4 h-4 transition-transform', collapsed ? '' : 'rotate-180')} />
          </button>
          {/* Mobile close */}
          <button
            onClick={onMobileClose}
            className="lg:hidden w-11 h-11 -mr-2 flex items-center justify-center rounded-lg text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 scrollbar-thin">
          {visibleGroups.map((group, gi) => (
            <div key={gi} className="mb-4">
              {(!collapsed || mobileOpen) && (
                <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
                  {group.label}
                </p>
              )}
              <div className="space-y-1 lg:space-y-0.5">
                {group.items.map(({ icon: Icon, label, path }) => {
                  const active = isActive(path);
                  return (
                    <Link
                      key={path}
                      to={path}
                      onClick={onMobileClose}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 min-h-12 lg:min-h-0 rounded-lg text-sm font-medium transition-all group',
                        active
                          ? 'bg-gradient-to-r from-primary to-primary/90 text-white shadow-md shadow-primary/20'
                          : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
                      )}
                    >
                      <Icon className={cn('w-[18px] h-[18px] flex-shrink-0 transition-colors', active ? 'text-white' : 'text-sidebar-foreground/50 group-hover:text-sidebar-foreground')} />
                      {(!collapsed || mobileOpen) && <span className="truncate">{label}</span>}
                      {active && !collapsed && (
                        <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white/80" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer links */}
        <div className="px-2 pb-3 space-y-0.5 border-t border-sidebar-border pt-3">
          <ThemeToggle
            comTexto={!collapsed}
            className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          />
          <Link
            to="/app/minha-conta"
            onClick={onMobileClose}
          className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
              isActive('/app/minha-conta')
                ? 'bg-sidebar-accent text-white'
                : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
            )}
          >
            <UserCircle className="w-[18px] h-[18px] flex-shrink-0" />
            {!collapsed && <span>Minha Conta</span>}
          </Link>
          <a
            href="/portal"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-highlight/80 hover:bg-highlight/10 hover:text-highlight transition-all"
          >
            <ExternalLink className="w-[18px] h-[18px] flex-shrink-0" />
            {!collapsed && <span>Portal público do cliente</span>}
          </a>
        </div>
      </aside>
    </>
  );
}