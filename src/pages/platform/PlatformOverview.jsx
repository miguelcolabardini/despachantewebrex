import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Building2, FileText, Brain, Zap, AlertTriangle, TrendingUp, RefreshCw, Crown, CheckCircle2, XCircle, Activity, Sparkles } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const PLANOS_INFO = {
  start: { nome: 'Start', cor: 'text-blue-400', bg: 'bg-blue-500/10' },
  pro: { nome: 'Pro', cor: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  premium: { nome: 'Premium', cor: 'text-purple-400', bg: 'bg-purple-500/10' },
};

function KpiCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl ${color} flex items-center justify-center flex-shrink-0`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-2xl sm:text-3xl font-bold text-white leading-tight">{value}</p>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">{label}</p>
          {sub && <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>}
        </div>
      </div>
    </div>
  );
}

function SectionCard({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
        <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
          <Icon className="w-4 h-4 text-indigo-400" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

export default function PlatformOverview() {
  const [refreshing, setRefreshing] = useState(false);

  const { data: usoIA = [], refetch } = useQuery({
    queryKey: ['uso_ia_platform'],
    queryFn: () => base44.entities.UsoIA.list('-created_date', 500),
  });

  const { data: planos = [] } = useQuery({
    queryKey: ['planos_platform'],
    queryFn: () => base44.entities.PlanoEmpresa.list(),
  });

  const { data: processos = [] } = useQuery({
    queryKey: ['processos_platform'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
  });

  const { data: logsIntegracao = [] } = useQuery({
    queryKey: ['logs_platform'],
    queryFn: () => base44.entities.LogIntegracao.list('-created_date', 100),
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const consumoPorEmpresa = usoIA.reduce((acc, uso) => {
    const eid = uso.empresa_id || '—';
    if (!acc[eid]) acc[eid] = { empresa_id: eid, mensagens: 0, resumos: 0, followups: 0, creditos: 0, cache_hits: 0 };
    if (uso.tipo === 'mensagem') acc[eid].mensagens++;
    if (uso.tipo === 'resumo') acc[eid].resumos++;
    if (uso.tipo === 'followup') acc[eid].followups++;
    acc[eid].creditos += uso.creditos_estimados || 0;
    if (uso.usou_cache) acc[eid].cache_hits++;
    return acc;
  }, {});

  const rankingEmpresas = Object.values(consumoPorEmpresa).sort((a, b) => b.creditos - a.creditos);
  const totalCreditos = usoIA.reduce((acc, u) => acc + (u.creditos_estimados || 0), 0);
  const totalCacheHits = usoIA.filter(u => u.usou_cache).length;
  const economiaCreditos = totalCacheHits * 3;

  const empresasProximasLimite = planos.map(plano => {
    const consumo = consumoPorEmpresa[plano.empresa_id] || { creditos: 0 };
    const limiteCreditos = plano.creditos_ia_limite ?? 0;
    const totalUsado = consumo.creditos || 0;
    const percentual = limiteCreditos > 0 ? Math.round((totalUsado / limiteCreditos) * 100) : 0;
    return { ...plano, totalUsado, totalLimite: limiteCreditos, percentual };
  }).filter(p => p.totalLimite > 0 && p.percentual >= 80);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Visão Geral da Plataforma</h1>
          <p className="text-sm text-slate-400 mt-0.5">Monitoramento de consumo, empresas e capacidade</p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-medium transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <KpiCard icon={Building2} label="Empresas ativas" value={planos.length} color="bg-emerald-500/10 text-emerald-400" />
        <KpiCard icon={FileText} label="Processos totais" value={processos.length} color="bg-blue-500/10 text-blue-400" />
        <KpiCard icon={Brain} label="Chamadas de IA" value={usoIA.length} color="bg-purple-500/10 text-purple-400" />
        <KpiCard icon={Zap} label="Créditos consumidos" value={totalCreditos} color="bg-orange-500/10 text-orange-400" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-900 border border-emerald-500/20 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Economia com Cache</h3>
              <p className="text-xs text-slate-500">{totalCacheHits} cache hits</p>
            </div>
          </div>
          <div className="flex items-baseline gap-1.5 mt-3">
            <span className="text-3xl font-bold text-emerald-400">-{economiaCreditos}</span>
            <span className="text-xs text-slate-500">créditos poupados</span>
          </div>
        </div>

        <div className={`bg-slate-900 border rounded-xl p-5 lg:col-span-2 ${empresasProximasLimite.length > 0 ? 'border-red-500/20' : 'border-slate-800'}`}>
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className={`w-4 h-4 ${empresasProximasLimite.length > 0 ? 'text-red-400' : 'text-slate-500'}`} />
            <h3 className="text-sm font-semibold text-white">Empresas Próximas do Limite</h3>
          </div>
          {empresasProximasLimite.length > 0 ? (
            <div className="space-y-2">
              {empresasProximasLimite.map(p => (
                <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-red-500/5">
                  <Crown className={`w-4 h-4 flex-shrink-0 ${PLANOS_INFO[p.plano]?.cor}`} />
                  <span className="text-sm font-medium text-slate-200 truncate flex-1">{p.empresa_id?.slice(0, 8) || '—'}</span>
                  <span className="text-xs text-slate-500">{p.totalUsado}/{p.totalLimite}</span>
                  <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${p.percentual >= 100 ? 'bg-red-500' : 'bg-orange-500'}`} style={{ width: `${Math.min(p.percentual, 100)}%` }} />
                  </div>
                  <span className={`text-xs font-bold ${p.percentual >= 100 ? 'text-red-400' : 'text-orange-400'}`}>{p.percentual}%</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-slate-500 py-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Todas as empresas dentro do limite.</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <SectionCard icon={Activity} title="Ranking de Consumo de IA" subtitle="Empresas que mais consomem créditos">
          {rankingEmpresas.length > 0 ? (
            <div className="space-y-1.5">
              {rankingEmpresas.slice(0, 10).map((emp, i) => {
                const plano = planos.find(p => p.empresa_id === emp.empresa_id);
                return (
                  <div key={emp.empresa_id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                    <span className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${i < 3 ? 'bg-indigo-500/10 text-indigo-400' : 'text-slate-500'}`}>
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200 truncate">{emp.empresa_id?.slice(0, 12) || '—'}</p>
                      <p className="text-xs text-slate-500">{emp.mensagens} msgs · {emp.resumos} resumos · {emp.followups} followups</p>
                    </div>
                    {plano && <span className={`text-xs px-2 py-0.5 rounded-full ${PLANOS_INFO[plano.plano]?.bg} ${PLANOS_INFO[plano.plano]?.cor}`}>{PLANOS_INFO[plano.plano]?.nome}</span>}
                    <span className="text-sm font-bold text-orange-400 whitespace-nowrap">{emp.creditos}<span className="text-xs font-normal text-slate-500 ml-0.5">cr</span></span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Sparkles className="w-8 h-8 text-slate-700" />
              <p className="text-sm text-slate-500">Nenhum consumo de IA registrado.</p>
            </div>
          )}
        </SectionCard>

        <SectionCard icon={Activity} title="Histórico de Automações" subtitle="Últimas execuções de integrações">
          {logsIntegracao.length > 0 ? (
            <div className="space-y-1.5 max-h-64 overflow-y-auto scrollbar-thin">
              {logsIntegracao.slice(0, 15).map(log => (
                <div key={log.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                  {log.status === 'sucesso' ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" /> : <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">{log.acao}</p>
                    <p className="text-xs text-slate-500 capitalize">{log.integration_type?.replace(/_/g, ' ')}</p>
                  </div>
                  {log.data_evento && (
                    <span className="text-xs text-slate-500 whitespace-nowrap hidden sm:inline">
                      {format(parseISO(log.data_evento), "dd/MM 'às' HH:mm", { locale: ptBR })}
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Activity className="w-8 h-8 text-slate-700" />
              <p className="text-sm text-slate-500">Nenhuma automação executada.</p>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}