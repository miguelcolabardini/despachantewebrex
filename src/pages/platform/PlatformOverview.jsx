import { useState, useMemo, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, FileText, Brain, Zap, AlertTriangle, TrendingUp, RefreshCw, Crown, CheckCircle2, XCircle, Activity, Sparkles, UserPlus, Clock, Heart, DollarSign, Users, Radio } from 'lucide-react';
import { PLANOS_INFO, TIPOS_IA, safeFormat, aggregateUsageByCompany, buildDailySeries, buildCumulativeSeries, calculateHealthScore, getEngagementStats, getRevenueProjection, getChurnRiskCompanies } from '@/utils/platformData';
import PlatformKpiCard from '@/components/platform/PlatformKpiCard';
import PlatformSectionCard from '@/components/platform/PlatformSectionCard';
import CreditEvolutionChart from '@/components/platform/CreditEvolutionChart';
import PlanDistributionChart from '@/components/platform/PlanDistributionChart';
import CompanyGrowthChart from '@/components/platform/CompanyGrowthChart';
import HealthScoreCard from '@/components/platform/HealthScoreCard';
import ChurnRiskCard from '@/components/platform/ChurnRiskCard';
import PlatformCompanyTracking from '@/components/platform/PlatformCompanyTracking';

const RT_KEYS = ['uso_ia_platform', 'planos_platform', 'processos_platform', 'logs_platform', 'usuarios_platform', 'convites_platform', 'convites_beta_platform', 'cobrancas_platform', 'documentos_platform'];

export default function PlatformOverview() {
  const [refreshing, setRefreshing] = useState(false);
  const [livePulse, setLivePulse] = useState(false);
  const queryClient = useQueryClient();

  const { data: usoIA = [], refetch } = useQuery({
    queryKey: ['uso_ia_platform'],
    queryFn: () => base44.entities.UsoIA.list('-created_date', 500),
    refetchInterval: 30000,
  });
  const { data: planos = [] } = useQuery({
    queryKey: ['planos_platform'],
    queryFn: () => base44.entities.PlanoEmpresa.list(),
    refetchInterval: 30000,
  });
  const { data: processos = [] } = useQuery({
    queryKey: ['processos_platform'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
    refetchInterval: 30000,
  });
  const { data: logsIntegracao = [] } = useQuery({
    queryKey: ['logs_platform'],
    queryFn: () => base44.entities.LogIntegracao.list('-created_date', 100),
    refetchInterval: 30000,
  });
  const { data: usuarios = [] } = useQuery({
    queryKey: ['usuarios_platform'],
    queryFn: () => base44.entities.User.list(),
    refetchInterval: 60000,
  });
  const { data: convites = [] } = useQuery({
    queryKey: ['convites_platform'],
    queryFn: () => base44.entities.ConviteEquipe.list('-created_date', 100),
    refetchInterval: 30000,
  });
  const { data: convitesBeta = [] } = useQuery({
    queryKey: ['convites_beta_platform'],
    queryFn: () => base44.entities.ConviteBeta.list('-created_date', 200),
    refetchInterval: 30000,
  });

  // Subscriptions em tempo real — invalida cache instantaneamente em mudanças
  useEffect(() => {
    const invalidateAll = () => {
      setLivePulse(true);
      setTimeout(() => setLivePulse(false), 1500);
      RT_KEYS.forEach(k => queryClient.invalidateQueries({ queryKey: [k] }));
    };
    const subs = [
      base44.entities.UsoIA.subscribe(invalidateAll),
      base44.entities.Processo.subscribe(invalidateAll),
      base44.entities.PlanoEmpresa.subscribe(invalidateAll),
      base44.entities.Cobranca.subscribe(invalidateAll),
      base44.entities.Documento.subscribe(invalidateAll),
      base44.entities.LogIntegracao.subscribe(invalidateAll),
    ];
    return () => subs.forEach(fn => fn && fn());
  }, [queryClient]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetch()]);
    RT_KEYS.forEach(k => queryClient.invalidateQueries({ queryKey: [k] }));
    setRefreshing(false);
  };

  const consumoPorEmpresa = useMemo(() => aggregateUsageByCompany(usoIA), [usoIA]);
  const rankingEmpresas = useMemo(() => Object.values(consumoPorEmpresa).sort((a, b) => b.creditos - a.creditos), [consumoPorEmpresa]);
  const totalCreditos = useMemo(() => usoIA.reduce((acc, u) => acc + (u.creditos_estimados || 0), 0), [usoIA]);
  const totalCacheHits = useMemo(() => usoIA.filter(u => u.usou_cache).length, [usoIA]);
  const economiaCreditos = totalCacheHits * 3;

  const empresasProximasLimite = useMemo(() => planos.map(plano => {
    const consumo = consumoPorEmpresa[plano.empresa_id] || { creditos: 0 };
    const limiteCreditos = plano.creditos_ia_limite ?? 0;
    const totalUsado = consumo.creditos || 0;
    const percentual = limiteCreditos > 0 ? Math.round((totalUsado / limiteCreditos) * 100) : 0;
    return { ...plano, totalUsado, totalLimite: limiteCreditos, percentual };
  }).filter(p => p.totalLimite > 0 && p.percentual >= 80), [planos, consumoPorEmpresa]);

  const creditSeries = useMemo(() => buildDailySeries(usoIA, 'created_date', dayRecords => dayRecords.reduce((s, r) => s + (r.creditos_estimados || 0), 0), 30), [usoIA]);
  const growthSeries = useMemo(() => buildCumulativeSeries(planos, 'created_date', 30), [planos]);
  const planDistribution = useMemo(() => {
    const dist = { start: 0, pro: 0, premium: 0 };
    planos.forEach(p => { if (dist[p.plano] !== undefined) dist[p.plano]++; });
    return dist;
  }, [planos]);

  const engagement = useMemo(() => getEngagementStats(planos, usoIA, processos), [planos, usoIA, processos]);
  const revenue = useMemo(() => getRevenueProjection(planos), [planos]);
  const churnRisk = useMemo(() => getChurnRiskCompanies(planos, usoIA, processos, consumoPorEmpresa), [planos, usoIA, processos, consumoPorEmpresa]);

  const companiesWithHealth = useMemo(() => planos.map(plano => {
    const owner = usuarios.find(u => u.id === plano.empresa_id);
    const health = calculateHealthScore(plano.empresa_id, { planos, usoIA, processos, consumoPorEmpresa });
    return { plano, ownerName: owner?.full_name || owner?.email || '—', health };
  }), [planos, usuarios, usoIA, processos, consumoPorEmpresa]);

  const avgHealthScore = useMemo(() => {
    if (companiesWithHealth.length === 0) return 0;
    return Math.round(companiesWithHealth.reduce((s, c) => s + c.health.score, 0) / companiesWithHealth.length);
  }, [companiesWithHealth]);

  const activityFeed = useMemo(() => {
    const events = [];
    planos.forEach(p => {
      const owner = usuarios.find(u => u.id === p.empresa_id);
      events.push({ date: p.created_date, icon: Building2, color: 'text-emerald-400', title: 'Nova empresa cadastrada', desc: owner?.full_name || owner?.email || '—' });
    });
    usoIA.slice(0, 30).forEach(u => {
      events.push({ date: u.created_date, icon: Brain, color: 'text-purple-400', title: TIPOS_IA[u.tipo]?.label || 'IA executada', desc: `${u.creditos_estimados || 0} créditos consumidos` });
    });
    convites.forEach(c => {
      events.push({ date: c.created_date || c.criado_em, icon: UserPlus, color: 'text-cyan-400', title: 'Convite de equipe enviado', desc: c.email });
    });
    convitesBeta.forEach(c => {
      if (c.status === 'aceito') events.push({ date: c.aceito_em || c.created_date, icon: CheckCircle2, color: 'text-emerald-400', title: 'Convite Beta aceito', desc: c.email });
    });
    return events.filter(e => e.date).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 15);
  }, [planos, usuarios, usoIA, convites, convitesBeta]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Visão Geral da Plataforma</h1>
            <span className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full transition-all ${livePulse ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-500/10 text-emerald-400'}`}>
              <Radio className={`w-3 h-3 ${livePulse ? 'animate-pulse' : ''}`} /> Ao Vivo
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-0.5">Saúde, consumo e crescimento do negócio · atualização automática a cada 30s</p>
        </div>
        <button onClick={handleRefresh} disabled={refreshing} className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-medium transition-colors self-start sm:self-auto">
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <PlatformKpiCard icon={Building2} label="Participantes Beta" value={convitesBeta.filter(c => c.status === 'aceito').length} sub={`${convitesBeta.filter(c => c.status === 'pendente').length} pendentes`} color="bg-emerald-500/10 text-emerald-400" />
        <PlatformKpiCard icon={FileText} label="Processos totais" value={processos.length} sub={`${processos.filter(p => p.status !== 'cancelado' && p.status !== 'finalizado').length} ativos`} color="bg-blue-500/10 text-blue-400" />
        <PlatformKpiCard icon={Brain} label="Chamadas de IA" value={usoIA.length} sub={`${totalCacheHits} cache hits`} color="bg-purple-500/10 text-purple-400" />
        <PlatformKpiCard icon={Zap} label="Créditos consumidos" value={totalCreditos} sub={`-${economiaCreditos} poupados`} color="bg-orange-500/10 text-orange-400" />
      </div>

      {/* Nova linha de KPIs de negócio */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <PlatformKpiCard icon={DollarSign} label="MRR estimado" value={`R$ ${revenue.mrr.toLocaleString('pt-BR')}`} sub={`ARR: R$ ${(revenue.arr / 1000).toFixed(0)}k`} color="bg-emerald-500/10 text-emerald-400" />
        <PlatformKpiCard icon={Users} label="Taxa de engajamento" value={`${engagement.taxaEngajamento}%`} sub={`${engagement.ativas7d} de ${engagement.totalEmpresas} ativas (7d)`} color="bg-cyan-500/10 text-cyan-400" />
        <PlatformKpiCard icon={Heart} label="Health Score médio" value={avgHealthScore} sub={avgHealthScore >= 75 ? 'Plataforma saudável' : avgHealthScore >= 50 ? 'Saúde moderada' : 'Atenção necessária'} color="bg-pink-500/10 text-pink-400" />
        <PlatformKpiCard icon={AlertTriangle} label="Risco de churn" value={churnRisk.length} sub={`${churnRisk.filter(c => c.risco === 'alto').length} alto risco`} color="bg-red-500/10 text-red-400" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
            <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center"><Zap className="w-4 h-4 text-orange-400" /></div>
            <div><h3 className="text-sm font-semibold text-white">Evolução de Consumo de Créditos</h3><p className="text-xs text-slate-500">Últimos 30 dias</p></div>
          </div>
          <div className="p-4"><CreditEvolutionChart data={creditSeries} /></div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center"><Crown className="w-4 h-4 text-indigo-400" /></div>
            <div><h3 className="text-sm font-semibold text-white">Distribuição por Plano</h3><p className="text-xs text-slate-500">{planos.length} empresas</p></div>
          </div>
          <div className="p-4"><PlanDistributionChart data={planDistribution} /></div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden mb-6">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center"><TrendingUp className="w-4 h-4 text-emerald-400" /></div>
          <div><h3 className="text-sm font-semibold text-white">Crescimento de Empresas</h3><p className="text-xs text-slate-500">Total acumulado nos últimos 30 dias</p></div>
        </div>
        <div className="p-4"><CompanyGrowthChart data={growthSeries} /></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <HealthScoreCard companies={companiesWithHealth} usuarios={usuarios} />
        <ChurnRiskCard companies={churnRisk} usuarios={usuarios} />
      </div>

      {/* Receita por plano */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center"><DollarSign className="w-4 h-4 text-emerald-400" /></div>
          <div>
            <h3 className="text-sm font-semibold text-white">Receita Recorrente por Plano</h3>
            <p className="text-xs text-slate-500">MRR: R$ {revenue.mrr.toLocaleString('pt-BR')}/mês · ARPU: R$ {revenue.arpu}/empresa</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {Object.entries(PLANOS_INFO).map(([key, info]) => (
            <div key={key} className={`rounded-lg p-4 ${info.bg} border ${info.border}`}>
              <div className="flex items-center justify-between mb-2">
                <span className={`text-sm font-bold ${info.cor}`}>{info.nome}</span>
                <span className="text-xs text-slate-400">{revenue.empresasPorPlano[key] || 0} empresas</span>
              </div>
              <p className="text-xl font-bold text-white">R$ {(revenue.porPlano[key] || 0).toLocaleString('pt-BR')}<span className="text-xs font-normal text-slate-500">/mês</span></p>
              <div className="mt-2 w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${info.bg.replace('/10', '/60')}`} style={{ width: `${revenue.mrr > 0 ? ((revenue.porPlano[key] || 0) / revenue.mrr) * 100 : 0}%` }} />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">{revenue.mrr > 0 ? Math.round(((revenue.porPlano[key] || 0) / revenue.mrr) * 100) : 0}% do MRR total</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <PlatformSectionCard icon={Activity} title="Feed de Atividade Recente" subtitle="Últimos eventos da plataforma">
          {activityFeed.length > 0 ? (
            <div className="space-y-1.5 max-h-80 overflow-y-auto scrollbar-thin">
              {activityFeed.map((event, i) => {
                const Icon = event.icon;
                return (
                  <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                    <div className={`w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center flex-shrink-0 mt-0.5`}>
                      <Icon className={`w-3.5 h-3.5 ${event.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200">{event.title}</p>
                      <p className="text-xs text-slate-500 truncate">{event.desc}</p>
                    </div>
                    {event.date && (
                      <span className="text-[11px] text-slate-600 whitespace-nowrap flex items-center gap-1 flex-shrink-0">
                        <Clock className="w-3 h-3" />{safeFormat(event.date, "dd/MM HH:mm")}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Sparkles className="w-8 h-8 text-slate-700" />
              <p className="text-sm text-slate-500">Nenhuma atividade registrada.</p>
            </div>
          )}
        </PlatformSectionCard>

        <PlatformSectionCard icon={Zap} title="Ranking de Consumo de IA" subtitle="Empresas que mais consomem créditos">
          {rankingEmpresas.length > 0 ? (
            <div className="space-y-1.5 max-h-80 overflow-y-auto scrollbar-thin">
              {rankingEmpresas.slice(0, 10).map((emp, i) => {
                const plano = planos.find(p => p.empresa_id === emp.empresa_id);
                const owner = usuarios.find(u => u.id === emp.empresa_id);
                return (
                  <div key={emp.empresa_id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                    <span className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${i < 3 ? 'bg-indigo-500/10 text-indigo-400' : 'text-slate-500'}`}>{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200 truncate">{owner?.full_name || owner?.email || emp.empresa_id?.slice(0, 12)}</p>
                      <p className="text-xs text-slate-500">{emp.total_execucoes} execuções · {emp.cache_hits} cache</p>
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
        </PlatformSectionCard>
      </div>

      <div className={`bg-slate-900 border rounded-xl p-5 ${empresasProximasLimite.length > 0 ? 'border-red-500/20' : 'border-slate-800'}`}>
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className={`w-4 h-4 ${empresasProximasLimite.length > 0 ? 'text-red-400' : 'text-slate-500'}`} />
          <h3 className="text-sm font-semibold text-white">Empresas Próximas do Limite de Créditos</h3>
        </div>
        {empresasProximasLimite.length > 0 ? (
          <div className="space-y-2">
            {empresasProximasLimite.map(p => {
              const owner = usuarios.find(u => u.id === p.empresa_id);
              return (
                <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-red-500/5">
                  <Crown className={`w-4 h-4 flex-shrink-0 ${PLANOS_INFO[p.plano]?.cor}`} />
                  <span className="text-sm font-medium text-slate-200 truncate flex-1">{owner?.full_name || owner?.email || p.empresa_id?.slice(0, 8)}</span>
                  <span className="text-xs text-slate-500">{p.totalUsado}/{p.totalLimite}</span>
                  <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${p.percentual >= 100 ? 'bg-red-500' : 'bg-orange-500'}`} style={{ width: `${Math.min(p.percentual, 100)}%` }} />
                  </div>
                  <span className={`text-xs font-bold ${p.percentual >= 100 ? 'text-red-400' : 'text-orange-400'}`}>{p.percentual}%</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-slate-500 py-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Todas as empresas dentro do limite.</span>
          </div>
        )}
      </div>

      <div className="mb-6">
        <PlatformCompanyTracking
          planos={planos}
          usuarios={usuarios}
          usoIA={usoIA}
          processos={processos}
          consumoPorEmpresa={consumoPorEmpresa}
        />
      </div>

      <div className="mt-6">
        <PlatformSectionCard icon={Activity} title="Histórico de Automações" subtitle="Últimas execuções de integrações">
          {logsIntegracao.length > 0 ? (
            <div className="space-y-1.5 max-h-64 overflow-y-auto scrollbar-thin">
              {logsIntegracao.slice(0, 15).map(log => (
                <div key={log.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-800/50">
                  {log.status === 'sucesso' ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" /> : <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">{log.acao}</p>
                    <p className="text-xs text-slate-500 capitalize">{log.integration_type?.replace(/_/g, ' ')}</p>
                  </div>
                  {log.data_evento && <span className="text-xs text-slate-500 whitespace-nowrap hidden sm:inline">{safeFormat(log.data_evento, "dd/MM 'às' HH:mm")}</span>}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Activity className="w-8 h-8 text-slate-700" />
              <p className="text-sm text-slate-500">Nenhuma automação executada.</p>
            </div>
          )}
        </PlatformSectionCard>
      </div>
    </div>
  );
}