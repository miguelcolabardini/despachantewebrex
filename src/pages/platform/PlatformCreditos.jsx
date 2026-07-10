import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Zap, TrendingUp, Brain, MessageSquare, FileText, RefreshCw, BarChart3 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const TIPOS_IA = {
  mensagem: { label: 'Mensagens', icon: MessageSquare, cor: 'text-blue-400', bg: 'bg-blue-500/10' },
  resumo: { label: 'Resumos', icon: FileText, cor: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  followup: { label: 'Follow-ups', icon: RefreshCw, cor: 'text-purple-400', bg: 'bg-purple-500/10' },
  priorizacao: { label: 'Priorização', icon: BarChart3, cor: 'text-orange-400', bg: 'bg-orange-500/10' },
  insight_financeiro: { label: 'Insight Financeiro', icon: TrendingUp, cor: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  insight_executivo: { label: 'Insight Executivo', icon: Brain, cor: 'text-pink-400', bg: 'bg-pink-500/10' },
};

export default function PlatformCreditos() {
  const { data: usoIA = [] } = useQuery({
    queryKey: ['uso_ia_platform'],
    queryFn: () => base44.entities.UsoIA.list('-created_date', 500),
  });

  const { data: planos = [] } = useQuery({
    queryKey: ['planos_platform'],
    queryFn: () => base44.entities.PlanoEmpresa.list(),
  });

  const consumoPorEmpresa = usoIA.reduce((acc, uso) => {
    const eid = uso.empresa_id || '—';
    if (!acc[eid]) acc[eid] = { empresa_id: eid, creditos: 0, tipos: {}, cache_hits: 0 };
    acc[eid].creditos += uso.creditos_estimados || 0;
    if (!acc[eid].tipos[uso.tipo]) acc[eid].tipos[uso.tipo] = 0;
    acc[eid].tipos[uso.tipo]++;
    if (uso.usou_cache) acc[eid].cache_hits++;
    return acc;
  }, {});

  const ranking = Object.values(consumoPorEmpresa).sort((a, b) => b.creditos - a.creditos);
  const totalCreditos = usoIA.reduce((acc, u) => acc + (u.creditos_estimados || 0), 0);

  const porTipo = usoIA.reduce((acc, u) => {
    acc[u.tipo] = (acc[u.tipo] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-white">Créditos & Consumo</h1>
        <p className="text-sm text-slate-400 mt-0.5">Consumo de IA por empresa e por tipo</p>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center">
              <Zap className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{totalCreditos}</p>
              <p className="text-xs text-slate-400">Total consumido</p>
            </div>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <Brain className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{usoIA.length}</p>
              <p className="text-xs text-slate-400">Execuções totais</p>
            </div>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{usoIA.filter(u => u.usou_cache).length}</p>
              <p className="text-xs text-slate-400">Cache hits</p>
            </div>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{Object.keys(consumoPorEmpresa).length}</p>
              <p className="text-xs text-slate-400">Empresas ativas</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Consumo por empresa */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
              <Zap className="w-4 h-4 text-indigo-400" />
            </div>
            <h3 className="text-sm font-semibold text-white">Consumo por Empresa</h3>
          </div>
          <div className="p-4 space-y-2 max-h-80 overflow-y-auto scrollbar-thin">
            {ranking.map((emp, i) => {
              const plano = planos.find(p => p.empresa_id === emp.empresa_id);
              const limite = plano?.creditos_ia_limite || 0;
              const pct = limite > 0 ? Math.min(100, Math.round((emp.creditos / limite) * 100)) : 0;
              return (
                <div key={emp.empresa_id} className="p-3 rounded-lg bg-slate-800/30">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-medium text-slate-200">{emp.empresa_id?.slice(0, 10)}...</span>
                    <span className="text-sm font-bold text-orange-400">{emp.creditos} cr</span>
                  </div>
                  {limite > 0 && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-orange-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-slate-500">{emp.creditos}/{limite}</span>
                    </div>
                  )}
                </div>
              );
            })}
            {ranking.length === 0 && <p className="text-sm text-slate-500 text-center py-8">Nenhum consumo registrado.</p>}
          </div>
        </div>

        {/* Consumo por tipo */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
              <Brain className="w-4 h-4 text-indigo-400" />
            </div>
            <h3 className="text-sm font-semibold text-white">Consumo por Tipo</h3>
          </div>
          <div className="p-4 space-y-2">
            {Object.entries(TIPOS_IA).map(([key, info]) => {
              const count = porTipo[key] || 0;
              const Icon = info.icon;
              return (
                <div key={key} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/30">
                  <div className={`w-8 h-8 rounded-lg ${info.bg} flex items-center justify-center`}>
                    <Icon className={`w-4 h-4 ${info.cor}`} />
                  </div>
                  <span className="text-sm text-slate-300 flex-1">{info.label}</span>
                  <span className="text-sm font-bold text-slate-200">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Histórico recente */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
            <RefreshCw className="w-4 h-4 text-indigo-400" />
          </div>
          <h3 className="text-sm font-semibold text-white">Histórico Recente</h3>
        </div>
        <div className="p-4 space-y-1.5 max-h-64 overflow-y-auto scrollbar-thin">
          {usoIA.slice(0, 20).map(u => {
            const info = TIPOS_IA[u.tipo] || { label: u.tipo, cor: 'text-slate-400', bg: 'bg-slate-700' };
            return (
              <div key={u.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/30">
                <span className={`text-xs px-2 py-0.5 rounded-full ${info.bg} ${info.cor}`}>{info.label}</span>
                <span className="text-xs text-slate-500 flex-1 truncate">{u.empresa_id?.slice(0, 10)}...</span>
                <span className="text-xs text-orange-400 font-medium">{u.creditos_estimados} cr</span>
                {u.data && <span className="text-xs text-slate-600">{format(parseISO(u.data), 'dd/MM HH:mm', { locale: ptBR })}</span>}
              </div>
            );
          })}
          {usoIA.length === 0 && <p className="text-sm text-slate-500 text-center py-8">Nenhuma execução registrada.</p>}
        </div>
      </div>
    </div>
  );
}