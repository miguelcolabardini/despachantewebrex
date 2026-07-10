import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Brain, MessageSquare, FileText, RefreshCw, BarChart3, TrendingUp, Database, ChevronRight, ArrowUpDown, Search, Clock } from 'lucide-react';
import { safeFormat, TIPOS_IA } from '@/utils/platformData';
import PlatformSectionCard from '@/components/platform/PlatformSectionCard';

const TIPOS_IA_ICONS = {
  mensagem: MessageSquare,
  resumo: FileText,
  followup: RefreshCw,
  priorizacao: BarChart3,
  insight_financeiro: TrendingUp,
  insight_executivo: Brain,
};

export default function ConsumoColaboradores({ usoIA, usuarios, planos }) {
  const navigate = useNavigate();
  const [sortField, setSortField] = useState('creditos');
  const [sortDir, setSortDir] = useState('desc');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedUser, setExpandedUser] = useState(null);

  // Agrupa consumo por usuário
  const consumoPorUsuario = useMemo(() => {
    const mapa = {};
    usoIA.forEach(u => {
      const uid = u.usuario_id || 'desconhecido';
      if (!mapa[uid]) {
        mapa[uid] = {
          usuario_id: uid,
          empresa_id: u.empresa_id,
          creditos: 0,
          execucoes: 0,
          cache_hits: 0,
          porTipo: {},
          ultimaAtividade: null,
          primeiraAtividade: null,
        };
      }
      mapa[uid].creditos += u.creditos_estimados || 0;
      mapa[uid].execucoes += 1;
      if (u.usou_cache) mapa[uid].cache_hits += 1;
      mapa[uid].porTipo[u.tipo] = (mapa[uid].porTipo[u.tipo] || 0) + 1;
      const data = u.created_date || u.data;
      if (data) {
        if (!mapa[uid].ultimaAtividade || data > mapa[uid].ultimaAtividade) mapa[uid].ultimaAtividade = data;
        if (!mapa[uid].primeiraAtividade || data < mapa[uid].primeiraAtividade) mapa[uid].primeiraAtividade = data;
      }
    });
    return mapa;
  }, [usoIA]);

  // Enriquece com dados do usuário
  const tabelaUsuarios = useMemo(() => {
    return Object.values(consumoPorUsuario).map(item => {
      const user = usuarios.find(u => u.id === item.usuario_id);
      const plano = planos.find(p => p.empresa_id === item.empresa_id);
      const owner = usuarios.find(u => u.id === item.empresa_id);
      return {
        ...item,
        nome: user?.full_name || user?.email || item.usuario_id,
        email: user?.email || '—',
        empresaNome: owner?.full_name || owner?.email || '—',
        plano: plano?.plano || '—',
        cache_economia: item.cache_hits * 3,
      };
    });
  }, [consumoPorUsuario, usuarios, planos]);

  const filtrados = useMemo(() => {
    if (!searchTerm.trim()) return tabelaUsuarios;
    const term = searchTerm.toLowerCase();
    return tabelaUsuarios.filter(u =>
      u.nome.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term) ||
      u.empresaNome.toLowerCase().includes(term)
    );
  }, [tabelaUsuarios, searchTerm]);

  const sorted = useMemo(() => {
    return [...filtrados].sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];
      if (typeof aVal === 'string') { aVal = aVal.toLowerCase(); bVal = bVal.toLowerCase(); }
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filtrados, sortField, sortDir]);

  const totals = useMemo(() => ({
    creditos: tabelaUsuarios.reduce((s, u) => s + u.creditos, 0),
    execucoes: tabelaUsuarios.reduce((s, u) => s + u.execucoes, 0),
    cache: tabelaUsuarios.reduce((s, u) => s + u.cache_hits, 0),
    usuarios: tabelaUsuarios.length,
  }), [tabelaUsuarios]);

  function toggleSort(field) {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  }

  const SortHeader = ({ field, children, className }) => (
    <th className={`px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-200 ${className || ''}`}
      onClick={() => toggleSort(field)}>
      <span className="inline-flex items-center gap-1">{children}<ArrowUpDown className={`w-3 h-3 ${sortField === field ? 'text-indigo-400' : 'text-slate-600'}`} /></span>
    </th>
  );

  if (usoIA.length === 0) {
    return (
      <PlatformSectionCard icon={Brain} title="Consumo por Colaborador" subtitle="Créditos gastos por cada membro da equipe">
        <div className="py-12 text-center text-slate-500">
          <Brain className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Nenhuma execução de IA registrada ainda.</p>
        </div>
      </PlatformSectionCard>
    );
  }

  return (
    <PlatformSectionCard icon={Brain} title="Consumo por Colaborador" subtitle="Detalhamento minucioso de créditos gastos por cada membro da equipe">
      {/* Resumo */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div className="rounded-lg bg-slate-800/40 p-3">
          <p className="text-xs text-slate-500">Colaboradores ativos</p>
          <p className="text-lg font-bold text-white">{totals.usuarios}</p>
        </div>
        <div className="rounded-lg bg-slate-800/40 p-3">
          <p className="text-xs text-slate-500">Créditos totais</p>
          <p className="text-lg font-bold text-orange-400">{totals.creditos}</p>
        </div>
        <div className="rounded-lg bg-slate-800/40 p-3">
          <p className="text-xs text-slate-500">Execuções</p>
          <p className="text-lg font-bold text-blue-400">{totals.execucoes}</p>
        </div>
        <div className="rounded-lg bg-slate-800/40 p-3">
          <p className="text-xs text-slate-500">Cache hits</p>
          <p className="text-lg font-bold text-emerald-400">{totals.cache}</p>
        </div>
      </div>

      {/* Busca */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          placeholder="Buscar por nome, e-mail ou empresa..."
          className="w-full h-9 pl-10 pr-3 rounded-md border border-slate-700 bg-slate-800/50 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
      </div>

      {/* Tabela */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-800 text-left">
              <SortHeader field="nome">Colaborador</SortHeader>
              <SortHeader field="empresaNome">Empresa</SortHeader>
              <SortHeader field="creditos" className="text-center">Créditos</SortHeader>
              <SortHeader field="execucoes" className="text-center">Execuções</SortHeader>
              <SortHeader field="cache_hits" className="text-center">Cache</SortHeader>
              <SortHeader field="ultimaAtividade" className="text-center">Última atividade</SortHeader>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {sorted.map(user => (
              <>
                <tr key={user.usuario_id} className="hover:bg-slate-800/30 cursor-pointer"
                  onClick={() => setExpandedUser(expandedUser === user.usuario_id ? null : user.usuario_id)}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-white">{(user.nome || '?')[0].toUpperCase()}</span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-200 truncate">{user.nome}</p>
                        <p className="text-xs text-slate-500 truncate">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs text-slate-400">{user.empresaNome}</span>
                  </td>
                  <td className="px-4 py-3 text-center"><span className="text-sm font-bold text-orange-400">{user.creditos}</span></td>
                  <td className="px-4 py-3 text-center"><span className="text-sm text-slate-300">{user.execucoes}</span></td>
                  <td className="px-4 py-3 text-center">
                    {user.cache_hits > 0 ? (
                      <span className="text-xs text-emerald-400">{user.cache_hits} <span className="text-slate-600">(-{user.cache_economia}cr)</span></span>
                    ) : <span className="text-xs text-slate-600">—</span>}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {user.ultimaAtividade ? (
                      <span className="text-xs text-slate-400">{safeFormat(user.ultimaAtividade, 'dd/MM HH:mm')}</span>
                    ) : <span className="text-xs text-slate-600">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <ChevronRight className={`w-4 h-4 text-slate-600 transition-transform ${expandedUser === user.usuario_id ? 'rotate-90' : ''}`} />
                  </td>
                </tr>
                {expandedUser === user.usuario_id && (
                  <tr key={`${user.usuario_id}-detail`} className="bg-slate-800/20">
                    <td colSpan={7} className="px-4 py-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Breakdown por tipo de IA */}
                        <div>
                          <p className="text-xs font-semibold text-slate-400 uppercase mb-2">Consumo por tipo de IA</p>
                          <div className="space-y-1.5">
                            {Object.entries(user.porTipo).sort((a, b) => b[1] - a[1]).map(([tipo, count]) => {
                              const info = TIPOS_IA[tipo] || { label: tipo, bg: 'bg-slate-500/10', text: 'text-slate-400' };
                              const Icon = TIPOS_IA_ICONS[tipo] || Brain;
                              const pct = Math.round((count / user.execucoes) * 100);
                              return (
                                <div key={tipo} className="flex items-center gap-2">
                                  <div className={`w-6 h-6 rounded ${info.bg} flex items-center justify-center flex-shrink-0`}>
                                    <Icon className={`w-3 h-3 ${info.text}`} />
                                  </div>
                                  <span className="text-xs text-slate-300 w-32">{info.label}</span>
                                  <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                                  </div>
                                  <span className="text-xs text-slate-400 w-16 text-right">{count}x</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        {/* Metadados */}
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-slate-400 uppercase mb-2">Detalhes</p>
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            <span>Primeira execução: {user.primeiraAtividade ? safeFormat(user.primeiraAtividade, 'dd/MM/yyyy') : '—'}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            <span>Última execução: {user.ultimaAtividade ? safeFormat(user.ultimaAtividade, 'dd/MM/yyyy HH:mm') : '—'}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <Zap className="w-3.5 h-3.5 text-orange-400" />
                            <span>Média por execução: {(user.creditos / user.execucoes).toFixed(1)} créditos</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <Database className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Economia com cache: {user.cache_economia} créditos poupados</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <Brain className="w-3.5 h-3.5 text-blue-400" />
                            <span>Taxa de cache: {user.execucoes > 0 ? Math.round((user.cache_hits / user.execucoes) * 100) : 0}%</span>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); navigate(`/platform/empresas/${user.empresa_id}`); }}
                            className="mt-3 text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                          >
                            Ver empresa completa →
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
      {sorted.length === 0 && (
        <div className="py-8 text-center text-slate-500">
          <p className="text-sm">Nenhum colaborador encontrado para a busca.</p>
        </div>
      )}
    </PlatformSectionCard>
  );
}