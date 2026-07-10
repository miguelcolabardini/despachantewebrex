import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Building2, Search, Crown, Users, FileText, Zap } from 'lucide-react';

const PLANOS_INFO = {
  start: { nome: 'Start', cor: 'text-blue-400', bg: 'bg-blue-500/10' },
  pro: { nome: 'Pro', cor: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  premium: { nome: 'Premium', cor: 'text-purple-400', bg: 'bg-purple-500/10' },
};

export default function PlatformEmpresas() {
  const [search, setSearch] = useState('');

  const { data: planos = [] } = useQuery({
    queryKey: ['planos_platform'],
    queryFn: () => base44.entities.PlanoEmpresa.list(),
  });

  const { data: processos = [] } = useQuery({
    queryKey: ['processos_platform'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
  });

  const { data: usoIA = [] } = useQuery({
    queryKey: ['uso_ia_platform'],
    queryFn: () => base44.entities.UsoIA.list('-created_date', 500),
  });

  const { data: usuarios = [] } = useQuery({
    queryKey: ['usuarios_platform'],
    queryFn: () => base44.entities.User.list(),
  });

  const consumoPorEmpresa = usoIA.reduce((acc, u) => {
    const eid = u.empresa_id || '—';
    acc[eid] = (acc[eid] || 0) + (u.creditos_estimados || 0);
    return acc;
  }, {});

  const processosPorEmpresa = processos.reduce((acc, p) => {
    const eid = p.empresa_id || '—';
    acc[eid] = (acc[eid] || 0) + 1;
    return acc;
  }, {});

  const usuariosPorEmpresa = usuarios.reduce((acc, u) => {
    const eid = u.empresa_id || u.id;
    acc[eid] = (acc[eid] || 0) + 1;
    return acc;
  }, {});

  const empresas = planos.map(plano => {
    const owner = usuarios.find(u => u.id === plano.empresa_id);
    return {
      ...plano,
      ownerName: owner?.full_name || owner?.email || '—',
      ownerEmail: owner?.email || '—',
      processos: processosPorEmpresa[plano.empresa_id] || 0,
      creditos: consumoPorEmpresa[plano.empresa_id] || 0,
      usuarios: usuariosPorEmpresa[plano.empresa_id] || 0,
    };
  });

  const filtered = empresas.filter(e => {
    if (!search) return true;
    const s = search.toLowerCase();
    return e.ownerName?.toLowerCase().includes(s) ||
      e.ownerEmail?.toLowerCase().includes(s) ||
      e.empresa_id?.toLowerCase().includes(s);
  });

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white">Empresas Cadastradas</h1>
        <p className="text-sm text-slate-400 mt-0.5">{filtered.length} empresas na plataforma</p>
      </div>

      <div className="relative mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Buscar por nome, e-mail ou ID..."
          className="w-full h-10 pl-9 pr-4 rounded-lg bg-slate-900 border border-slate-800 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
        />
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800 text-left">
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Empresa</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Plano</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Usuários</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Processos</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Créditos IA</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filtered.map(emp => {
                const info = PLANOS_INFO[emp.plano] || {};
                return (
                  <tr key={emp.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center flex-shrink-0">
                          <Building2 className="w-4 h-4 text-slate-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-200 truncate">{emp.ownerName}</p>
                          <p className="text-xs text-slate-500 truncate">{emp.ownerEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${info.bg} ${info.cor}`}>
                        <Crown className="w-3 h-3 inline mr-1" />{info.nome}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm text-slate-300 inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-500" />{emp.usuarios}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm text-slate-300 inline-flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-slate-500" />{emp.processos}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm font-medium text-orange-400 inline-flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5" />{emp.creditos}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${emp.ativo ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                        {emp.ativo ? 'Ativa' : 'Suspensa'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-slate-500">
            <Building2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">Nenhuma empresa encontrada</p>
          </div>
        )}
      </div>
    </div>
  );
}