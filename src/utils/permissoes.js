export const PERFIS = [
  { value: 'administrador', label: 'Administrador', desc: 'Acesso total ao sistema da empresa', color: 'bg-red-100 text-red-700' },
  { value: 'financeiro', label: 'Financeiro', desc: 'Gestão financeira, cobranças e relatórios', color: 'bg-orange-100 text-orange-700' },
  { value: 'atendimento', label: 'Atendimento', desc: 'Clientes, orçamentos e processos', color: 'bg-blue-100 text-blue-700' },
  { value: 'operacional', label: 'Operacional', desc: 'Processos, veículos e documentos', color: 'bg-purple-100 text-purple-700' },
  { value: 'funcionario', label: 'Funcionário', desc: 'Acesso básico a processos e agenda', color: 'bg-gray-100 text-gray-700' },
];

const PERMISSION_MATRIX = {
  administrador: ['*'],
  financeiro: ['/app', '/app/financeiro', '/app/relatorios', '/app/clientes', '/app/agendamentos', '/app/minha-conta'],
  atendimento: ['/app', '/app/clientes', '/app/orcamentos', '/app/processos', '/app/documentos', '/app/notificacoes', '/app/portal', '/app/agendamentos', '/app/minha-conta'],
  operacional: ['/app', '/app/processos', '/app/veiculos', '/app/documentos', '/app/clientes', '/app/notificacoes', '/app/portal', '/app/agendamentos', '/app/minha-conta'],
  funcionario: ['/app', '/app/processos', '/app/agendamentos', '/app/minha-conta'],
};

export function getPerfil(user) {
  if (!user) return null;
  if (user.role === 'super_admin') return 'administrador';
  return user.perfil_interno || (user.role === 'admin' ? 'administrador' : 'funcionario');
}

export function canAccessPath(user, path) {
  const perfil = getPerfil(user);
  if (!perfil) return false;
  const allowed = PERMISSION_MATRIX[perfil] || [];
  if (allowed.includes('*')) return true;
  return allowed.some(p => path === p || path.startsWith(p + '/'));
}

export function getPerfilLabel(value) {
  return PERFIS.find(p => p.value === value)?.label || value;
}

export function getPerfilDesc(value) {
  return PERFIS.find(p => p.value === value)?.desc || '';
}

export function getPerfilColor(value) {
  return PERFIS.find(p => p.value === value)?.color || 'bg-gray-100 text-gray-700';
}