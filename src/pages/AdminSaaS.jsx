import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Building2, FileText, Brain, Zap, AlertTriangle,
  TrendingUp, RefreshCw, Crown, CheckCircle2, XCircle,
  Activity, Layers, Sparkles
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const PLANOS_INFO = {
  start: { nome: 'Start', cor: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20', limites: { mensagens_ia: 0, resumos: 0, followups: 0 } },
  pro: { nome: 'Pro', cor: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', limites: { mensagens_ia: 30, resumos: 20, followups: 20 } },
  premium: { nome: 'Premium', cor: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20', limites: { mensagens_ia: 100, resumos: 50, followups: 50 } },
};

function KpiCard({ icon: Icon, label, value, sub, color }) {
  return (
    <Card className="p-4 sm:p-5 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl ${color} flex items-center justify-center flex-shrink-0`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-2xl sm:text-3xl font-bold text-foreground leading-tight">{value}</p>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{label}</p>
          {sub && <p className="text-[11px] text-muted-foreground/70 mt-0.5">{sub}</p>}
        </div>
      </div>
    </Card>
  );
}

function SectionCard({ icon: Icon, title, subtitle, children, accent }) {
  return (
    <Card className="overflow-hidden">
      <div className={`flex items-center gap-2.5 px-5 py-4 border-b border-border ${accent || ''}`}>
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Icon className="w-4 h-4 text-primary" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </Card>
  );
}

export default function AdminSaaS() {
  const [refreshing, setRefreshing] = useState(false);

  const { data: usoIA = [], refetch } = useQuery({
    queryKey: ['uso_ia_admin'],
    queryFn: () => base44.entities.UsoIA.list('-created_date', 500),
  });

  const { data: planos = [] } = useQuery({
    queryKey: ['planos_empresa_admin'],
    queryFn: () => base44.entities.PlanoEmpresa.list(),
  });

  const { data: processos = [] } = useQuery({
    queryKey: ['processos_admin'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
  });

  const { data: integracoes = [] } = useQuery({
    queryKey: ['integracoes_admin'],
    queryFn: () => base44.entities.IntegracaoConfig.list(),
  });

  const { data: logsIntegracao = [] } = useQuery({
    queryKey: ['logs_integracao_admin'],
    queryFn: () => base44.entities.LogIntegracao.list('-created_date', 100),
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  // Agregar consumo por empresa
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
  const integracoesAtivas = integracoes.filter(i => i.ativo);

  // Empresas próximas do limite
  const empresasProximasLimite = planos.map(plano => {
    const consumo = consumoPorEmpresa[plano.empresa_id] || { mensagens: 0, resumos: 0, followups: 0 };
    const limites = PLANOS_INFO[plano.plano]?.limites || {};
    const totalUsado = consumo.mensagens + consumo.resumos + consumo.followups;
    const totalLimite = (limites.mensagens_ia || 0) + (limites.resumos || 0) + (limites.followups || 0);
    const percentual = totalLimite > 0 ? Math.round((totalUsado / totalLimite) * 100) : 0;
    return { ...plano, totalUsado, totalLimite, percentual };
  }).filter(p => p.percentual >= 80);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Layers className="w-5 h-5 text-primary" />
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">Administração SaaS</h1>
          </div>
          <p className="text-sm text-muted-foreground">Monitoramento de consumo, custos e capacidade multiempresa</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing} className="gap-2 self-start sm:self-auto">
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Atualizar
        </Button>
      </div>

      {/* KPIs Gerais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <KpiCard icon={Building2} label="Empresas ativas" value={planos.length} color="bg-emerald-500/10 text-emerald-500" />
        <KpiCard icon={FileText} label="Processos totais" value={processos.length} color="bg-blue-500/10 text-blue-500" />
        <KpiCard icon={Brain} label="Chamadas de IA" value={usoIA.length} color="bg-purple-500/10 text-purple-500" />
        <KpiCard icon={Zap} label="Créditos consumidos" value={totalCreditos} color="bg-orange-500/10 text-orange-500" />
      </div>

      {/* Alertas + Economia */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Economia com Cache */}
        <Card className="p-5 border-emerald-500/20 bg-emerald-500/5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-500" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Economia com Cache</h3>
              <p className="text-xs text-muted-foreground">{totalCacheHits} cache hits</p>
            </div>
          </div>
          <div className="flex items-baseline gap-1.5 mt-3">
            <span className="text-3xl font-bold text-emerald-500">-{economiaCreditos}</span>
            <span className="text-xs text-muted-foreground">créditos poupados</span>
          </div>
        </Card>

        {/* Empresas Próximas do Limite */}
        <Card className={`p-5 lg:col-span-2 ${empresasProximasLimite.length > 0 ? 'border-red-500/20 bg-red-500/5' : ''}`}>
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className={`w-4 h-4 ${empresasProximasLimite.length > 0 ? 'text-red-500' : 'text-muted-foreground'}`} />
            <h3 className="text-sm font-semibold text-foreground">Empresas Próximas do Limite</h3>
            {empresasProximasLimite.length > 0 && (
              <Badge variant="outline" className="text-xs border-red-500/30 text-red-500">{empresasProximasLimite.length}</Badge>
            )}
          </div>
          {empresasProximasLimite.length > 0 ? (
            <div className="space-y-2">
              {empresasProximasLimite.map((p) => (
                <div key={p.id} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-2.5 rounded-lg bg-red-500/5">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Crown className={`w-4 h-4 flex-shrink-0 ${PLANOS_INFO[p.plano]?.cor}`} />
                    <span className="text-sm font-medium text-foreground truncate">{p.empresa_id?.slice(0, 8) || '—'}</span>
                    <Badge variant="outline" className="text-xs flex-shrink-0">{PLANOS_INFO[p.plano]?.nome}</Badge>
                  </div>
                  <div className="flex items-center gap-2.5 sm:gap-3 pl-6 sm:pl-0">
                    <span className="text-xs text-muted-foreground whitespace-nowrap">{p.totalUsado}/{p.totalLimite}</span>
                    <div className="flex-1 sm:w-20 h-2 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${p.percentual >= 100 ? 'bg-red-500' : 'bg-orange-500'}`} style={{ width: `${Math.min(p.percentual, 100)}%` }} />
                    </div>
                    <span className={`text-xs font-bold whitespace-nowrap ${p.percentual >= 100 ? 'text-red-500' : 'text-orange-500'}`}>{p.percentual}%</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span>Todas as empresas dentro do limite.</span>
            </div>
          )}
        </Card>
      </div>

      {/* Ranking + Integrações */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Ranking de Consumo */}
        <SectionCard icon={Activity} title="Ranking de Consumo de IA" subtitle="Empresas que mais consomem créditos">
          {rankingEmpresas.length > 0 ? (
            <div className="space-y-1.5">
              {rankingEmpresas.slice(0, 10).map((emp, i) => {
                const plano = planos.find(p => p.empresa_id === emp.empresa_id);
                return (
                  <div key={emp.empresa_id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/40 transition-colors">
                    <span className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${i < 3 ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}>
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{emp.empresa_id?.slice(0, 12) || '—'}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {emp.mensagens} msgs · {emp.resumos} resumos · {emp.followups} followups
                        {emp.cache_hits > 0 && ` · ${emp.cache_hits} cache`}
                      </p>
                    </div>
                    {plano && <Badge variant="outline" className="text-xs flex-shrink-0 hidden sm:inline-flex">{PLANOS_INFO[plano.plano]?.nome || plano.plano}</Badge>}
                    <span className="text-sm font-bold text-orange-500 whitespace-nowrap">{emp.creditos}<span className="text-xs font-normal text-muted-foreground ml-0.5">cr</span></span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Sparkles className="w-8 h-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">Nenhum consumo de IA registrado ainda.</p>
            </div>
          )}
        </SectionCard>

        {/* Integrações Ativas */}
        <SectionCard icon={Zap} title="Integrações Ativas" subtitle={`${integracoesAtivas.length} de ${integracoes.length} configuradas`}>
          {integracoesAtivas.length > 0 ? (
            <div className="space-y-1.5">
              {integracoesAtivas.map((integ) => (
                <div key={integ.id} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/30">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                    <span className="text-sm font-medium text-foreground capitalize">{integ.integration_type?.replace(/_/g, ' ')}</span>
                  </div>
                  <Badge variant="outline" className="text-xs">{integ.frequencia_sincronizacao || 'manual'}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Zap className="w-8 h-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">Nenhuma integração ativa.</p>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Logs de Automações */}
      <SectionCard icon={Activity} title="Histórico de Automações" subtitle="Últimas execuções de integrações">
        {logsIntegracao.length > 0 ? (
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {logsIntegracao.slice(0, 15).map((log) => (
              <div key={log.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/30 transition-colors">
                {log.status === 'sucesso' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{log.acao}</p>
                  <p className="text-xs text-muted-foreground capitalize">{log.integration_type?.replace(/_/g, ' ')}</p>
                </div>
                {log.data_evento && (
                  <span className="text-xs text-muted-foreground whitespace-nowrap hidden sm:inline">
                    {format(parseISO(log.data_evento), "dd/MM 'às' HH:mm", { locale: ptBR })}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Activity className="w-8 h-8 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">Nenhuma automação executada ainda.</p>
          </div>
        )}
      </SectionCard>
    </div>
  );
}