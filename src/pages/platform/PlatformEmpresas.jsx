import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Building2, Search, Crown, Users, FileText, Zap, ChevronRight, Filter } from 'lucide-react';
import { PLANOS_INFO, safeFormat, aggregateUsageByCompany, getLastActivityByEmpresa } from '@/utils/platformData';

export default function PlatformEmpresas() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: planos = [] } = useQuery({ queryKey: ['planos_platform'], queryFn: () => base44.entities.PlanoEmpresa.list() });
  const { data: processos = [] } = useQuery({ queryKey: ['processos_platform'], queryFn: () => base44.entities.Processo.list('-created_date', 500) });
  const { data: usoIA = [] } = useQuery({ queryKey: ['uso_ia_platform'], queryFn: () => base44.entities.UsoIA.list('-created_date', 500) });
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios_platform'], queryFn: () => base44.entities.User.list() });
  const { data: logsIntegracao = [] } = useQuery({ queryKey: ['logs_platform'], queryFn: () => base44.entities.LogIntegracao.list('-created_date', 100) });

  const consumoPorEmpresa = useMemo(() => aggregateUsageByCompany(usoIA), [usoIA]);
  const lastActivity = useMemo(() => getLastActivityByEmpresa(usoIA, processos, logsIntegracao), [usoIA, processos, logsIntegracao]);

  const processosAtivosPorEmpresa = useMemo(() => {
    const result = {};
    processos.forEach(p => {
      if (p.status === 'cancelado' || p.status === 'finalizado') return;
      const eid = p.empresa_id || '—';
      result[eid] = (result[eid] || 0) + 1;
    });
    return result;
  }, [processos]);

  const usuariosPorEmpresa = useMemo(() => {
    const result = {};
    usuarios.forEach(u => {
      const eid = u.empresa_id || u.id;
      result[eid] = (result[eid] || 0) + 1;
    });
    return result;
  }, [usuarios]);

  const empresas = useMemo(() => planos.map(plano => {
    const owner = usuarios.find(u => u.id === plano.empresa_id);
    const consumo = consumoPorEmpresa[plano.empresa_id] || { creditos: 0 };
    return {
      ...plano,
      ownerName: owner?.full_name || owner?.email || '—',
      ownerEmail: owner?.email || '—',
      processosAtivos: processosAtivosPorEmpresa[plano.empresa_id] || 0,
      creditos: consumo.creditos || 0,
      limiteCreditos: plano.creditos_ia_limite ?? 0,
      usuarios: usuariosPorEmpresa[plano.empresa_id] || 0,
      lastActivity: lastActivity[plano.empresa_id] || null,
    };
  }), [planos, usuarios, consumoPorEmpresa, processosAtivosPorEmpresa, usuariosPorEmpresa, lastActivity]);

  const filtered = useMemo(() => empresas.filter(e => {
    if (search) {
      const s = search.toLowerCase();
      if (!e.ownerName?.toLowerCase().includes(s) && !e.ownerEmail?.toLowerCase().includes(s) && !e.empresa_id?.toLowerCase().includes(s)) return false;
    }
    if (planFilter !== 'all' && e.plano !== planFilter) return false;
    if (statusFilter === 'ativo' && !e.ativo) return false;
    if (statusFilter === 'inativo' && e.ativo) return false;
    return true;
  }), [empresas, search, planFilter, statusFilter]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white">Empresas Cadastradas</h1>
        <p className="text-sm text-slate-400 mt-0.5">{filtered.length} de {planos.length} empresas na plataforma</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nome, e-mail ou ID..."
            className="w-full h-10 pl-9 pr-4 rounded-lg bg-slate-900 border border-slate-800 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50" />
        </div>
        <div className="flex gap-2">
          <select value={planFilter} onChange={e => setPlanFilter(e.target.value)}
            className="h-10 px-3 rounded-lg bg-slate-900 border border-slate-800 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50">
            <option value="all">Todos os planos</option>
            <option value="start">Start</option>
            <option value="pro">Pro</option>
            <option value="premium">Premium</option>
          </select>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-lg bg-slate-900 border border-slate-800 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50">
            <option value="all">Todos status</option>
            <option value="ativo">Ativas</option>
            <option value="inativo">Suspensas</option>
          </select>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800 text-left">
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Empresa</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Plano</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider hidden md:table-cell">Cadastro</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Usuários</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Proc. Ativos</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Créditos IA</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider hidden lg:table-cell">Última atividade</th>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filtered.map(emp => {
                const info = PLANOS_INFO[emp.plano] || {};
                const pct = emp.limiteCreditos > 0 ? Math.min(100, Math.round((emp.creditos / emp.limiteCreditos) * 100)) : 0;
                return (
                  <tr key={emp.id} onClick={() => navigate(`/platform/empresas/${emp.empresa_id}`)}
                    className="hover:bg-slate-800/30 cursor-pointer transition-colors">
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
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-xs text-slate-400">{safeFormat(emp.created_date, 'dd/MM/yyyy')}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm text-slate-300 inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-slate-500" />{emp.usuarios}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm text-slate-300 inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5 text-slate-500" />{emp.processosAtivos}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-sm font-medium text-orange-400 inline-flex items-center gap-1"><Zap className="w-3.5 h-3.5" />{emp.creditos}</span>
                        {emp.limiteCreditos > 0 && (
                          <div className="w-16 h-1 bg-slate-800 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-orange-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <span className="text-xs text-slate-400">{emp.lastActivity ? safeFormat(emp.lastActivity, "dd/MM 'às' HH:mm") : '—'}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${emp.ativo ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                        {emp.ativo ? 'Ativa' : 'Suspensa'}
                      </span>
                    </td>
                    <td className="px-4 py-3"><ChevronRight className="w-4 h-4 text-slate-600" /></td>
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