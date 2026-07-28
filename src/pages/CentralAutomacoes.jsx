import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import PageHeader from '@/components/shared/PageHeader';
import {
  Zap, Bell, CheckCircle2, ArrowRight, Sparkles, ShieldCheck,
  AlertCircle, Clock, XCircle, Bot, MessageSquare, FileStack,
  TrendingUp, Settings, RefreshCw, Loader2
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const AUTOMACOES_ATIVAS = [
  {
    id: 1,
    gatilho: 'Cobrança vencida',
    acao: 'Notificar administradores',
    icon: Bell,
    cor: 'text-red-400',
    bgCor: 'bg-red-500/10',
    borderCor: 'border-red-500/20',
    descricao: 'Envia e-mail diário aos administradores com resumo de cobranças pendentes e vencidas.',
    custo: '~1 crédito/dia',
    frequencia: 'Diário',
    ativa: true,
  },
  {
    id: 2,
    gatilho: 'Status do processo alterado',
    acao: 'Notificar cliente (WhatsApp + Email)',
    icon: MessageSquare,
    cor: 'text-blue-400',
    bgCor: 'bg-blue-500/10',
    borderCor: 'border-blue-500/20',
    descricao: 'Quando o despachante altera o status, o cliente recebe notificação push no portal, e-mail e link de WhatsApp.',
    custo: '0 créditos',
    frequencia: 'Em tempo real',
    ativa: true,
  },
];

const AUTOMACOES_DESATIVADAS = [
  {
    gatilho: 'Processo criado',
    acao: 'Gerar pasta no OneDrive',
    descricao: 'Use o botão manual na página do processo.',
    icon: FileStack,
  },
  {
    gatilho: 'Cliente criado',
    acao: 'Criar registro no Airtable',
    descricao: 'Use o botão "Sincronizar" na página de Integrações.',
    icon: FileStack,
  },
  {
    gatilho: 'Processo finalizado',
    acao: 'Gerar contrato no Google Docs',
    descricao: 'Use o botão "Gerar Documento" na página do processo.',
    icon: FileStack,
  },
  {
    gatilho: 'Pagamento recebido',
    acao: 'Atualizar Google Sheets',
    descricao: 'Use o botão "Sincronizar Planilha" na página de Integrações.',
    icon: FileStack,
  },
];

const IA_RECURSOS = [
  { titulo: 'Gerar Mensagem', descricao: 'Cria mensagens personalizadas para o cliente', icon: MessageSquare },
  { titulo: 'Follow-up', descricao: 'Gera lembretes inteligentes de cobrança', icon: Bell },
  { titulo: 'Resumo de Processo', descricao: 'Sintetiza o histórico do processo', icon: FileStack },
  { titulo: 'Priorização', descricao: 'Classifica processos por urgência (regras locais)', icon: TrendingUp },
  { titulo: 'Insight Financeiro', descricao: 'Análise de receita e inadimplência (regras locais)', icon: TrendingUp },
  { titulo: 'Insight Executivo', descricao: 'Visão geral operacional (regras locais)', icon: Settings },
];

export default function CentralAutomacoes() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await base44.functions.invoke('verificarIntegracoes', {});
        setLogs(res.data?.logsRecentes || []);
      } catch (_) {}
      setLoading(false);
    };
    fetchLogs();
  }, []);

  async function refreshLogs() {
    setRefreshing(true);
    try {
      const res = await base44.functions.invoke('verificarIntegracoes', {});
      setLogs(res.data?.logsRecentes || []);
    } catch (_) {}
    setRefreshing(false);
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Central de Automações"
        subtitle="Gerencie integrações automáticas e otimize o uso de créditos"
        action={
          <Button variant="outline" size="sm" className="gap-2" onClick={refreshLogs} disabled={refreshing}>
            {refreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Atualizar
          </Button>
        }
      />

      {/* Aviso de Otimização */}
      <Card className="p-5 border-emerald-500/20 bg-gradient-to-r from-emerald-500/5 to-transparent">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-sm mb-1">Estratégia de Otimização de Créditos</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Sincronizações automáticas foram desativadas para reduzir consumo de créditos.
              Todas as integrações (Google Docs, Sheets, Airtable, OneDrive) operam em
              <strong> modo manual</strong> — execute-as através de botões na interface quando necessário.
              Apenas notificações críticas permanecem automatizadas.
            </p>
          </div>
        </div>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 border-emerald-500/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <Zap className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{AUTOMACOES_ATIVAS.length}</p>
              <p className="text-xs text-muted-foreground">Ativas</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-500/10 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-slate-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{AUTOMACOES_DESATIVADAS.length}</p>
              <p className="text-xs text-muted-foreground">Modo manual</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <Bot className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{IA_RECURSOS.length}</p>
              <p className="text-xs text-muted-foreground">Recursos de IA</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{logs.length}</p>
              <p className="text-xs text-muted-foreground">Execuções</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Automações Ativas */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-1.5 h-6 rounded-full bg-emerald-500" />
          <h3 className="font-bold text-lg text-foreground">Automações Ativas</h3>
          <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-500/30">{AUTOMACOES_ATIVAS.length} ativas</Badge>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {AUTOMACOES_ATIVAS.map((auto) => {
            const Icon = auto.icon;
            return (
              <Card key={auto.id} className={`p-5 border ${auto.borderCor} hover:shadow-premium-lg transition-all`}>
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-xl ${auto.bgCor} flex items-center justify-center flex-shrink-0`}>
                    <Icon className={`w-6 h-6 ${auto.cor}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-semibold text-sm text-foreground">{auto.gatilho}</h4>
                      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-sm font-medium text-foreground">{auto.acao}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed mb-3">{auto.descricao}</p>
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Ativa
                      </span>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {auto.frequencia}
                      </span>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <Zap className="w-3 h-3" /> {auto.custo}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* IA Operacional */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-1.5 h-6 rounded-full bg-purple-500" />
          <h3 className="font-bold text-lg text-foreground">IA Operacional — Execução Sob Demanda</h3>
        </div>
        <Card className="p-5 border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-transparent">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-1">Recursos de IA disponíveis</h4>
              <p className="text-xs text-muted-foreground">
                Executam <strong>apenas quando o usuário clica</strong>. Prioridades, Insights Financeiros e
                Insights Executivos utilizam regras de negócio locais (zero créditos). Sistema de cache ativo evita chamadas repetidas.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {IA_RECURSOS.map((recurso, i) => {
              const Icon = recurso.icon;
              return (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-card border border-border hover:border-purple-500/30 transition-colors">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{recurso.titulo}</p>
                    <p className="text-xs text-muted-foreground">{recurso.descricao}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Automações Desativadas */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-1.5 h-6 rounded-full bg-slate-400" />
          <h3 className="font-bold text-lg text-foreground">Automações em Modo Manual</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {AUTOMACOES_DESATIVADAS.map((auto, i) => (
            <Card key={i} className="p-4 opacity-70">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center flex-shrink-0">
                  <XCircle className="w-5 h-5 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground line-through">{auto.gatilho}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium text-foreground line-through">{auto.acao}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{auto.descricao}</p>
                </div>
                <Badge variant="outline" className="text-xs flex-shrink-0">Manual</Badge>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Logs de Execução */}
      {logs.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1.5 h-6 rounded-full bg-blue-500" />
            <h3 className="font-bold text-lg text-foreground">Execuções Recentes</h3>
          </div>
          <Card className="overflow-hidden">
            <div className="divide-y divide-border max-h-80 overflow-y-auto scrollbar-thin">
              {logs.slice(0, 20).map((log, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    log.status === 'sucesso' ? 'bg-emerald-500' : log.status === 'erro' ? 'bg-red-500' : 'bg-amber-500'
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{log.acao || log.detalhes || 'Execução'}</p>
                    <p className="text-xs text-muted-foreground">{log.integration_type} · {log.entidade || '—'}</p>
                  </div>
                  <span className="text-xs text-muted-foreground flex-shrink-0">
                    {log.data_evento ? format(parseISO(log.data_evento), "dd/MM HH:mm", { locale: ptBR }) : ''}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}