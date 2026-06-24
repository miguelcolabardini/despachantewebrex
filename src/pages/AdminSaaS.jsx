import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import PageHeader from '@/components/shared/PageHeader';
import {
  Building2, FileText, Brain, Zap, Activity, AlertTriangle,
  TrendingUp, Users, RefreshCw, Crown, CheckCircle2, XCircle
} from 'lucide-react';

const PLANOS_INFO = {
  start: { nome: 'Start', cor: 'text-blue-400', bg: 'bg-blue-500/10', limites: { mensagens_ia: 0, resumos: 0, followups: 0 } },
  pro: { nome: 'Pro', cor: 'text-emerald-400', bg: 'bg-emerald-500/10', limites: { mensagens_ia: 30, resumos: 20, followups: 20 } },
  premium: { nome: 'Premium', cor: 'text-purple-400', bg: 'bg-purple-500/10', limites: { mensagens_ia: 100, resumos: 50, followups: 50 } },
};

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
    <div className="space-y-6">
      <PageHeader
        title="Dashboard de Saúde do SaaS"
        subtitle="Monitoramento de consumo, custos e capacidade multiempresa"
      >
        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing}>
          <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} /> Atualizar
        </Button>
      </PageHeader>

      {/* KPIs Gerais */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{planos.length}</p>
              <p className="text-xs text-muted-foreground">Empresas ativas</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <FileText className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{processos.length}</p>
              <p className="text-xs text-muted-foreground">Processos totais</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
              <Brain className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{usoIA.length}</p>
              <p className="text-xs text-muted-foreground">Chamadas IA</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-orange-500/10 flex items-center justify-center">
              <Zap className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{totalCreditos}</p>
              <p className="text-xs text-muted-foreground">Créditos consumidos</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Economia com Cache */}
      <Card className="p-5 border-emerald-500/20 bg-emerald-500/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-sm">Economia com Cache de IA</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {totalCacheHits} cache hits economizaram ~{economiaCreditos} créditos
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-emerald-400">-{economiaCreditos}</p>
            <p className="text-xs text-muted-foreground">créditos poupados</p>
          </div>
        </div>
      </Card>

      {/* Empresas Próximas do Limite */}
      {empresasProximasLimite.length > 0 && (
        <Card className="p-5 border-red-500/20 bg-red-500/5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <h3 className="font-semibold text-sm">Empresas Próximas do Limite</h3>
          </div>
          <div className="space-y-2">
            {empresasProximasLimite.map((p) => (
              <div key={p.id} className="flex items-center justify-between p-2 rounded-lg bg-red-500/5">
                <div className="flex items-center gap-2">
                  <Crown className={`w-4 h-4 ${PLANOS_INFO[p.plano]?.cor}`} />
                  <span className="text-sm font-medium">{p.empresa_id?.slice(0, 8) || '—'}</span>
                  <Badge variant="outline" className="text-xs">{PLANOS_INFO[p.plano]?.nome}</Badge>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">{p.totalUsado}/{p.totalLimite} IA</span>
                  <div className="w-20 h-2 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full ${p.percentual >= 100 ? 'bg-red-500' : 'bg-orange-500'}`} style={{ width: `${Math.min(p.percentual, 100)}%` }} />
                  </div>
                  <span className={`text-xs font-bold ${p.percentual >= 100 ? 'text-red-500' : 'text-orange-500'}`}>{p.percentual}%</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Ranking de Consumo */}
      <Card className="p-5">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <Activity className="w-4 h-4" /> Empresas que Mais Consomem IA
        </h3>
        {rankingEmpresas.length > 0 ? (
          <div className="space-y-2">
            {rankingEmpresas.slice(0, 10).map((emp, i) => {
              const plano = planos.find(p => p.empresa_id === emp.empresa_id);
              return (
                <div key={emp.empresa_id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/30">
                  <span className="text-sm font-bold text-muted-foreground w-6">#{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{emp.empresa_id?.slice(0, 12) || '—'}</p>
                    <p className="text-xs text-muted-foreground">
                      {emp.mensagens} msgs · {emp.resumos} resumos · {emp.followups} followups
                      {emp.cache_hits > 0 && ` · ${emp.cache_hits} cache hits`}
                    </p>
                  </div>
                  {plano && <Badge variant="outline" className="text-xs">{PLANOS_INFO[plano.plano]?.nome || plano.plano}</Badge>}
                  <span className="text-sm font-bold text-orange-400 w-16 text-right">{emp.creditos} cr</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-6">Nenhum consumo de IA registrado ainda.</p>
        )}
      </Card>

      {/* Integrações Ativas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Zap className="w-4 h-4" /> Integrações Ativas
          </h3>
          {integracoes.length > 0 ? (
            <div className="space-y-2">
              {integracoes.filter(i => i.ativo).map((integ) => (
                <div key={integ.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                  <span className="text-sm font-medium">{integ.integration_type}</span>
                  <Badge variant="outline" className="text-xs">{integ.frequencia_sincronizacao || 'manual'}</Badge>
                </div>
              ))}
              {integracoes.filter(i => i.ativo).length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhuma integração ativa.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhuma integração configurada.</p>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Activity className="w-4 h-4" /> Automações Executadas (logs)
          </h3>
          {logsIntegracao.length > 0 ? (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {logsIntegracao.slice(0, 10).map((log) => (
                <div key={log.id} className="flex items-center gap-2 p-2 rounded-lg bg-muted/30">
                  {log.status === 'sucesso' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}
                  <span className="text-xs font-medium truncate flex-1">{log.acao}</span>
                  <span className="text-xs text-muted-foreground">{log.integration_type}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhuma automação executada.</p>
          )}
        </Card>
      </div>
    </div>
  );
}