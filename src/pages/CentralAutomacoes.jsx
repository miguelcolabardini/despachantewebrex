import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import PageHeader from '@/components/shared/PageHeader';
import {
  Zap, Bell, CheckCircle2, ArrowRight, Sparkles,
  ShieldCheck, AlertCircle, Clock, XCircle
} from 'lucide-react';

// Apenas automações críticas — as demais foram desativadas para otimizar créditos
const AUTOMACOES_ATIVAS = [
  {
    id: 1,
    gatilho: 'Cobrança vencida (diário)',
    acao: 'Notificar administradores',
    icon: Bell,
    cor: 'text-red-400',
    bgCor: 'bg-red-500/10',
    descricao: 'Envia e-mail diário aos administradores com resumo de cobranças pendentes e vencidas. Custo: ~1 crédito/dia.',
    ativa: true,
    critica: true,
  },
];

const AUTOMACOES_DESATIVADAS = [
  {
    gatilho: 'Processo criado',
    acao: 'Gerar pasta no OneDrive',
    descricao: 'Desativada — use o botão manual na página do processo.',
  },
  {
    gatilho: 'Cliente criado',
    acao: 'Criar registro no Airtable',
    descricao: 'Desativada — use o botão "Sincronizar" na página de Integrações.',
  },
  {
    gatilho: 'Processo finalizado',
    acao: 'Gerar contrato no Google Docs',
    descricao: 'Desativada — use o botão "Gerar Documento" na página do processo.',
  },
  {
    gatilho: 'Pagamento recebido',
    acao: 'Atualizar Google Sheets',
    descricao: 'Desativada — use o botão "Sincronizar Planilha" na página de Integrações.',
  },
];

export default function CentralAutomacoes() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Central de Automações"
        subtitle="Apenas automações críticas estão ativas para otimizar créditos"
      />

      {/* Aviso de Otimização */}
      <Card className="p-5 border-emerald-500/20 bg-emerald-500/5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold text-sm mb-1">Estratégia de Otimização de Créditos</h4>
            <p className="text-xs text-muted-foreground">
              Sincronizações automáticas foram desativadas para reduzir consumo de créditos.
              Todas as integrações (Google Docs, Sheets, Airtable, OneDrive) agora operam em
              <strong> modo manual</strong> — execute-as através de botões na interface quando necessário.
              Apenas notificações críticas de cobrança permanecem automatizadas.
            </p>
          </div>
        </div>
      </Card>

      {/* Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <Zap className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{AUTOMACOES_ATIVAS.length}</p>
              <p className="text-xs text-muted-foreground">Automações ativas</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{AUTOMACOES_DESATIVADAS.length}</p>
              <p className="text-xs text-muted-foreground">Desativadas (manual)</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{logs.length}</p>
              <p className="text-xs text-muted-foreground">Execuções registradas</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Automações Ativas */}
      <div className="space-y-3">
        <h3 className="font-semibold text-lg flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" /> Automações Críticas Ativas
        </h3>
        {AUTOMACOES_ATIVAS.map((auto) => {
          const Icon = auto.icon;
          return (
            <Card key={auto.id} className="p-4 border-emerald-500/20">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-lg ${auto.bgCor} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-5 h-5 ${auto.cor}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">{auto.gatilho}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">{auto.acao}</span>
                    <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-500/30">Ativa</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{auto.descricao}</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Automações Desativadas */}
      <div className="space-y-3">
        <h3 className="font-semibold text-lg flex items-center gap-2">
          <XCircle className="w-5 h-5 text-red-400" /> Automações Desativadas (Modo Manual)
        </h3>
        {AUTOMACOES_DESATIVADAS.map((auto, i) => (
          <Card key={i} className="p-4 opacity-60">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                <XCircle className="w-5 h-5 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium line-through">{auto.gatilho}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-sm font-medium line-through">{auto.acao}</span>
                  <Badge variant="outline" className="text-xs">Manual</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{auto.descricao}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Nota sobre IA */}
      <Card className="p-5 border-purple-500/20 bg-purple-500/5">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-purple-400 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold text-sm mb-1">IA Operacional — Execução Sob Demanda</h4>
            <p className="text-xs text-muted-foreground">
              As funcionalidades de IA (Gerar Mensagem, Follow-up, Resumo de Processo) executam
              <strong> apenas quando o usuário clica</strong>. Prioridades, Insights Financeiros e
              Insights Executivos agora utilizam regras de negócio (zero créditos). Sistema de cache
              ativo evita chamadas repetidas à IA.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}