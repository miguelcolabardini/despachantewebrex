import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import PageHeader from '@/components/shared/PageHeader';
import {
  Zap, FileText, Users, CheckCircle2, CreditCard, FolderOpen,
  ArrowRight, Sparkles, Bell, Clock
} from 'lucide-react';

const AUTOMACOES_EXEMPLOS = [
  {
    id: 1,
    gatilho: 'Processo criado',
    acao: 'Gerar pasta no OneDrive',
    icon: FolderOpen,
    cor: 'text-sky-400',
    bgCor: 'bg-sky-500/10',
    descricao: 'Cria automaticamente uma pasta no OneDrive para organizar documentos do novo processo.',
    ativa: false,
  },
  {
    id: 2,
    gatilho: 'Cliente criado',
    acao: 'Criar registro no Airtable',
    icon: Users,
    cor: 'text-orange-400',
    bgCor: 'bg-orange-500/10',
    descricao: 'Sincroniza o novo cliente com a base Airtable para gestão centralizada.',
    ativa: false,
  },
  {
    id: 3,
    gatilho: 'Processo finalizado',
    acao: 'Gerar contrato final no Google Docs',
    icon: FileText,
    cor: 'text-blue-400',
    bgCor: 'bg-blue-500/10',
    descricao: 'Gera automaticamente o contrato final a partir do modelo no Google Docs.',
    ativa: false,
  },
  {
    id: 4,
    gatilho: 'Pagamento recebido',
    acao: 'Atualizar Google Sheets',
    icon: CreditCard,
    cor: 'text-emerald-400',
    bgCor: 'bg-emerald-500/10',
    descricao: 'Registra o recebimento na planilha financeira do Google Sheets.',
    ativa: false,
  },
  {
    id: 5,
    gatilho: 'Documento aprovado',
    acao: 'Registrar evento na automação',
    icon: CheckCircle2,
    cor: 'text-purple-400',
    bgCor: 'bg-purple-500/10',
    descricao: 'Registra a aprovação do documento no log de auditoria do sistema.',
    ativa: true,
  },
  {
    id: 6,
    gatilho: 'Cobrança vencida (diário)',
    acao: 'Notificar administradores',
    icon: Bell,
    cor: 'text-red-400',
    bgCor: 'bg-red-500/10',
    descricao: 'Envia e-mail diário aos administradores com resumo de cobranças pendentes e vencidas.',
    ativa: true,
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

  const ativas = AUTOMACOES_EXEMPLOS.filter(a => a.ativa).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Central de Automações"
        subtitle="Configure regras automáticas para reduzir tarefas manuais"
      />

      {/* Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <Zap className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{ativas}</p>
              <p className="text-xs text-muted-foreground">Automações ativas</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{AUTOMACOES_EXEMPLOS.length}</p>
              <p className="text-xs text-muted-foreground">Regras disponíveis</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">IA</p>
              <p className="text-xs text-muted-foreground">Pronta para futuras regras</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Lista de Automações */}
      <div className="space-y-3">
        <h3 className="font-semibold text-lg">Regras de Automação</h3>
        {AUTOMACOES_EXEMPLOS.map((auto) => {
          const Icon = auto.icon;
          return (
            <Card key={auto.id} className="p-4">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-lg ${auto.bgCor} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-5 h-5 ${auto.cor}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">{auto.gatilho}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">{auto.acao}</span>
                    {auto.ativa && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> Ativa
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{auto.descricao}</p>
                </div>
                <Button size="sm" variant={auto.ativa ? 'outline' : 'default'} disabled>
                  {auto.ativa ? 'Ativa' : 'Solicitar ativação'}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Nota sobre IA */}
      <Card className="p-5 border-purple-500/20 bg-purple-500/5">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-purple-400 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold text-sm mb-1">IA Operacional — Arquitetura Preparada</h4>
            <p className="text-xs text-muted-foreground">
              A arquitetura do sistema está preparada para futuras integrações de IA que permitirão:
              gerar contratos automaticamente, criar documentos em lote, gerar relatórios financeiros,
              resumir planilhas e organizar arquivos automaticamente. Estas funcionalidades serão
              ativadas progressivamente conforme as integrações forem conectadas.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}