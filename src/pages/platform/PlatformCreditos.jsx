import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Zap, TrendingUp, Brain, MessageSquare, FileText, RefreshCw, BarChart3, ArrowUpDown, AlertTriangle, ChevronRight, Database, Radio } from 'lucide-react';
import { PLANOS_INFO, TIPOS_IA, safeFormat, aggregateUsageByCompany, projectLimitReach, calculateTrend, getDailyAvg } from '@/utils/platformData';
import PlatformKpiCard from '@/components/platform/PlatformKpiCard';
import PlatformSectionCard from '@/components/platform/PlatformSectionCard';
import ConsumoColaboradores from '@/components/platform/ConsumoColaboradores';
import ConsumoDespachanteChart from '@/components/platform/ConsumoDespachanteChart';

const TIPOS_IA_ICONS = {
  mensagem: MessageSquare,
  resumo: FileText,
  followup: RefreshCw,
  priorizacao: BarChart3,
  insight_financeiro: TrendingUp,
  insight_executivo: Brain,
};

const RT_KEYS = ['uso_ia_platform', 'planos_platform', 'usuarios_platform'];

export default function PlatformCreditos() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sortField, setSortField] = useState('creditos');
  const [sortDir, setSortDir] = useState('desc');
  const [livePulse, setLivePulse] = useState(false);

  const { data: usoIA = [] } = useQuery({ queryKey: ['uso_ia_platform'], queryFn: () => base44.entities.UsoIA.list('-created_date', 500), refetchInterval: 30000 });
  const { data: planos = [] } = useQuery({ queryKey: ['planos_platform'], queryFn: () => base44.entities.PlanoEmpresa.list(), refetchInterval: 30000 });
  const { data: usuarios = [] } = useQuery({ queryKey: ['usuarios_platform'], queryFn: () => base44.entities.User.list(), refetchInterval: 60000 });

  useEffect(() => {
    const invalidateAll = () => {
      setLivePulse(true);
      setTimeout(() => setLivePulse(false), 1500);
      RT_KEYS.forEach(k => queryClient.invalidateQueries({ queryKey: [k] }));
    };
    const subs = [
      base44.entities.UsoIA.subscribe(invalidateAll),
      base44.entities.PlanoEmpresa.subscribe(invalidateAll),
    ];
    return () => subs.forEach(fn => fn && fn());
  }, [queryClient]);

  const consumoPorEmpresa = useMemo(() => aggregateUsageByCompany(usoIA), [usoIA]);
  const totalCreditos = useMemo(() => usoIA.reduce((s, u) => s + (u.creditos_estimados || 0), 0), [usoIA]);
  const totalCache = useMemo(() => usoIA.filter(u => u.usou_cache).length, [usoIA]);

  const porTipo = useMemo(() => {
    const result = {};
    usoIA.forEach(u => { result[u.tipo] = (result[u.tipo] || 0) + 1; });
    return result;
  }, [usoIA]);

  const tabelaEmpresas = useMemo(() => {
    return planos.map(plano => {
      const consumo = consumoPorEmpresa[plano.empresa_id] || { creditos: 0, cache_hits: 0, total_execucoes: 0 };
      const limite = plano.creditos_ia_limite ?? 0;
      const pct = limite > 0 ? Math.round((consumo.creditos / limite) * 100) : 0;
      const dailyAvg = getDailyAvg(usoIA, plano.empresa_id, 30);
      const projection = projectLimitReach(consumo.creditos, limite, dailyAvg);
      const trend = calculateTrend(usoIA, plano.empresa_id);
      const owner = usuarios.find(u => u.id === plano.empresa_id);
      return {
        empresaId: plano.empresa_id,
        ownerName: owner?.full_name || owner?.email || '—',
        plano: plano.plano,
        creditos: consumo.creditos,
        limite,
        pct,
        trend,
        cache_hits: consumo.cache_hits,
        cache_economia: consumo.cache_hits * 3,
        total_execucoes: consumo.total_execucoes,
        projection,
        ativo: plano.ativo,
      };
    });
  }, [planos, consumoPorEmpresa, usoIA, usuarios]);

  const sortedEmpresas = useMemo(() => {
    const sorted = [...tabelaEmpresas].sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];
      if (typeof aVal === 'string') { aVal = aVal.toLowerCase(); bVal = bVal.toLowerCase(); }
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [tabelaEmpresas, sortField, sortDir]);

  const comparisonData = useMemo(() => {
    return [...tabelaEmpresas].sort((a, b) => b.creditos - a.creditos).slice(0, 10).map(e => ({
      name: (e.ownerName || '—').slice(0, 15),
      creditos: e.creditos,
      cor: PLANOS_INFO[e.plano]?.hex || '#64748b',
    }));
  }, [tabelaEmpresas]);

  const alertas = useMemo(() => tabelaEmpresas.filter(e => e.limite > 0 && e.pct >= 80).sort((a, b) => b.pct - a.pct), [tabelaEmpresas]);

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

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-white">Créditos & Consumo</h1>
          <span className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full transition-all ${livePulse ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-500/10 text-emerald-400'}`}>
            <Radio className={`w-3 h-3 ${livePulse ? 'animate-pulse' : ''}`} /> Ao Vivo
          </span>
        </div>
        <p className="text-sm text-slate-400 mt-0.5">Consumo de IA por empresa, tendências e projeções · atualização automática a cada 30s</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <PlatformKpiCard icon={Zap} label="Total consumido" value={totalCreditos} sub="créditos" color="bg-orange-500/10 text-orange-400" />
        <PlatformKpiCard icon={Brain} label="Execuções totais" value={usoIA.length} color="bg-blue-500/10 text-blue-400" />
        <PlatformKpiCard icon={TrendingUp} label="Cache hits" value={totalCache} sub={`${totalCache * 3} poupados`} color="bg-emerald-500/10 text-emerald-400" />
        <PlatformKpiCard icon={BarChart3} label="Empresas ativas" value={Object.keys(consumoPorEmpresa).length} color="bg-purple-500/10 text-purple-400" />
      </div>

      <PlatformSectionCard icon={BarChart3} title="Comparativo de Consumo entre Empresas" subtitle="Top 10 por créditos consumidos" className="mb-6">
        {comparisonData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={comparisonData} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
              <XAxis type="number" stroke="#64748b" fontSize={11} />
              <YAxis type="category" dataKey="name" stroke="#64748b" fontSize={11} width={100} />
              <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="creditos" radius={[0, 4, 4, 0]} name="Créditos">
                {comparisonData.map((entry, i) => <Cell key={i} fill={entry.cor} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : <p className="text-sm text-slate-500 text-center py-8">Nenhum consumo registrado.</p>}
      </PlatformSectionCard>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden mb-6">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center"><Zap className="w-4 h-4 text-indigo-400" /></div>
          <h3 className="text-sm font-semibold text-white">Consumo Detalhado por Empresa</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800 text-left">
                <SortHeader field="ownerName">Empresa</SortHeader>
                <SortHeader field="creditos" className="text-center">Créditos</SortHeader>
                <SortHeader field="limite" className="text-center">Limite</SortHeader>
                <SortHeader field="pct" className="text-center">% Uso</SortHeader>
                <SortHeader field="trend" className="text-center">Tendência</SortHeader>
                <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">Projeção</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {sortedEmpresas.map(emp => (
                <tr key={emp.empresaId} className="hover:bg-slate-800/30 cursor-pointer" onClick={() => navigate(`/platform/empresas/${emp.empresaId}`)}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${PLANOS_INFO[emp.plano]?.hex ? '' : 'bg-slate-600'}`} style={{ background: PLANOS_INFO[emp.plano]?.hex }} />
                      <span className="text-sm font-medium text-slate-200 truncate">{emp.ownerName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center"><span className="text-sm font-bold text-orange-400">{emp.creditos}</span></td>
                  <td className="px-4 py-3 text-center"><span className="text-sm text-slate-300">{emp.limite > 0 ? emp.limite : '∞'}</span></td>
                  <td className="px-4 py-3 text-center">
                    {emp.limite > 0 ? (
                      <div className="flex items-center gap-2 justify-center">
                        <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${emp.pct >= 100 ? 'bg-red-500' : emp.pct >= 80 ? 'bg-orange-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(emp.pct, 100)}%` }} />
                        </div>
                        <span className={`text-xs font-bold ${emp.pct >= 100 ? 'text-red-400' : emp.pct >= 80 ? 'text-orange-400' : 'text-emerald-400'}`}>{emp.pct}%</span>
                      </div>
                    ) : <span className="text-xs text-slate-600">—</span>}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {emp.trend > 0 ? <span className="text-xs text-red-400">↑ {emp.trend}%</span> : emp.trend < 0 ? <span className="text-xs text-emerald-400">↓ {Math.abs(emp.trend)}%</span> : <span className="text-xs text-slate-500">—</span>}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {emp.projection && !emp.projection.exceeded ? (
                      <span className="text-xs text-slate-400">{emp.projection.daysToLimit}d ({safeFormat(emp.projection.projectedDate, 'dd/MM')})</span>
                    ) : emp.projection?.exceeded ? (
                      <span className="text-xs text-red-400 font-medium">Estourou</span>
                    ) : <span className="text-xs text-slate-600">—</span>}
                  </td>
                  <td className="px-4 py-3"><ChevronRight className="w-4 h-4 text-slate-600" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {sortedEmpresas.length === 0 && <div className="py-12 text-center text-slate-500"><Zap className="w-10 h-10 mx-auto mb-3 opacity-30" /><p className="text-sm">Nenhum consumo registrado.</p></div>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <PlatformSectionCard icon={AlertTriangle} title="Alertas de Limite" subtitle="Empresas perto ou acima do limite" className={alertas.length > 0 ? 'border-red-500/20' : ''}>
          {alertas.length > 0 ? (
            <div className="space-y-2">
              {alertas.map(emp => (
                <div key={emp.empresaId} className="p-3 rounded-lg bg-red-500/5 border border-red-500/10">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-medium text-slate-200 truncate">{emp.ownerName}</span>
                    <span className={`text-xs font-bold ${emp.pct >= 100 ? 'text-red-400' : 'text-orange-400'}`}>{emp.pct}%</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span>{emp.creditos}/{emp.limite} créditos</span>
                    {emp.projection && !emp.projection.exceeded && (
                      <span className="text-orange-400">Faltam {emp.projection.remaining} cr · ~{emp.projection.daysToLimit}d para esgotar</span>
                    )}
                    {emp.projection?.exceeded && <span className="text-red-400">Limite excedido!</span>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-slate-500 py-4"><TrendingUp className="w-4 h-4 text-emerald-400" /><span>Nenhuma empresa perto do limite.</span></div>
          )}
        </PlatformSectionCard>

        <PlatformSectionCard icon={Database} title="Economia com Cache por Empresa" subtitle="Créditos poupados por cache hits">
          {tabelaEmpresas.filter(e => e.cache_hits > 0).length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-thin">
              {tabelaEmpresas.filter(e => e.cache_hits > 0).sort((a, b) => b.cache_economia - a.cache_economia).map(emp => (
                <div key={emp.empresaId} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0"><Database className="w-4 h-4 text-emerald-400" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">{emp.ownerName}</p>
                    <p className="text-xs text-slate-500">{emp.cache_hits} cache hits</p>
                  </div>
                  <span className="text-sm font-bold text-emerald-400">-{emp.cache_economia}<span className="text-xs font-normal text-slate-500 ml-0.5">cr</span></span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500 text-center py-8">Nenhum cache hit registrado.</p>}
        </PlatformSectionCard>
      </div>

      <ConsumoDespachanteChart usoIA={usoIA} planos={planos} usuarios={usuarios} consumoPorEmpresa={consumoPorEmpresa} />

      <ConsumoColaboradores usoIA={usoIA} usuarios={usuarios} planos={planos} />

      <PlatformSectionCard icon={Brain} title="Consumo por Tipo de IA" subtitle="Distribuição das execuções">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {Object.entries(TIPOS_IA).map(([key, info]) => {
            const count = porTipo[key] || 0;
            const Icon = TIPOS_IA_ICONS[key] || Brain;
            return (
              <div key={key} className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/30">
                <div className={`w-8 h-8 rounded-lg ${info.bg} flex items-center justify-center`}><Icon className={`w-4 h-4 ${info.text}`} /></div>
                <div><p className="text-sm font-bold text-slate-200">{count}</p><p className="text-xs text-slate-500">{info.label}</p></div>
              </div>
            );
          })}
        </div>
      </PlatformSectionCard>
    </div>
  );
}