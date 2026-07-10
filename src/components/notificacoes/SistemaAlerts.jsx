import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Clock, CreditCard, FileX, PenLine, CheckCircle2, ArrowRight,
  AlertTriangle, MessageSquare, RefreshCw, ExternalLink
} from 'lucide-react';
import { format, parseISO, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { openWhatsApp, STATUS_LABELS } from '@/utils/whatsappHelpers';
import { toast } from 'sonner';

const ALERT_CONFIG = {
  prazos: {
    icon: Clock,
    label: 'Prazos vencendo',
    desc: 'Processos com prazo nos próximos 7 dias ou vencidos',
    path: '/app/processos',
    color: 'warning',
  },
  cobrancas: {
    icon: CreditCard,
    label: 'Cobranças vencidas',
    desc: 'Cobranças com vencimento passado e status pendente',
    path: '/app/financeiro',
    color: 'danger',
  },
  docsPendentes: {
    icon: FileX,
    label: 'Documentos pendentes',
    desc: 'Documentos aguardando envio ou validação',
    path: '/app/documentos',
    color: 'warning',
  },
  docsRejeitados: {
    icon: AlertTriangle,
    label: 'Documentos rejeitados',
    desc: 'Documentos rejeitados que precisam de reenvio',
    path: '/app/documentos',
    color: 'danger',
  },
  assinaturas: {
    icon: PenLine,
    label: 'Assinaturas pendentes',
    desc: 'Documentos aguardando assinatura do cliente',
    path: '/app/processos',
    color: 'purple',
  },
};

const colorMap = {
  danger: 'text-destructive bg-destructive/5 border-destructive/20',
  warning: 'text-warning bg-warning/5 border-warning/20',
  purple: 'text-purple-500 bg-purple-500/5 border-purple-500/20',
};

export default function SistemaAlerts({
  processos, cobrancas, documentos, assinaturas, clientes, notificacoes,
}) {
  const qc = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.HistoricoNotificacao.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries(['historico_notificacoes']);
      toast.success('Notificação atualizada!');
    },
  });

  const clienteMap = useMemo(
    () => Object.fromEntries((clientes || []).map(c => [c.id, c])),
    [clientes]
  );

  const alerts = useMemo(() => {
    const hoje = new Date();
    const prazos = (processos || []).filter(p => {
      if (['finalizado', 'cancelado'].includes(p.status) || !p.prazo_estimado) return false;
      const diff = differenceInDays(parseISO(p.prazo_estimado), hoje);
      return diff <= 7;
    });
    const cobrancasVencidas = (cobrancas || []).filter(c =>
      c.status === 'pendente' && c.vencimento && new Date(c.vencimento) < hoje
    );
    const docsPend = (documentos || []).filter(d => d.status === 'pendente' || !d.status);
    const docsRej = (documentos || []).filter(d => d.status === 'rejeitado');
    const assinaturasPend = (assinaturas || []).filter(a => a.status === 'pendente');
    return { prazos, cobrancasVencidas, docsPend, docsRej, assinaturasPend };
  }, [processos, cobrancas, documentos, assinaturas]);

  const alertList = [
    { key: 'prazos', items: alerts.prazos, ...ALERT_CONFIG.prazos },
    { key: 'cobrancas', items: alerts.cobrancasVencidas, ...ALERT_CONFIG.cobrancas },
    { key: 'docsPendentes', items: alerts.docsPend, ...ALERT_CONFIG.docsPendentes },
    { key: 'docsRejeitados', items: alerts.docsRej, ...ALERT_CONFIG.docsRejeitados },
    { key: 'assinaturas', items: alerts.assinaturasPend, ...ALERT_CONFIG.assinaturas },
  ].filter(a => a.items.length > 0);

  const hasAlerts = alertList.length > 0;

  // Mensagens enviadas (preservar histórico existente)
  const mensagens = useMemo(() => {
    return [...(notificacoes || [])]
      .sort((a, b) => (b.data_envio || b.created_date || '').localeCompare(a.data_envio || a.created_date || ''))
      .slice(0, 15);
  }, [notificacoes]);

  function handleReenviar(notif) {
    const cliente = clienteMap[notif.cliente_id];
    if (!cliente?.telefone) {
      toast.error('Cliente sem telefone cadastrado.');
      return;
    }
    openWhatsApp(cliente.telefone, notif.mensagem_enviada);
    updateMutation.mutate({
      id: notif.id,
      data: { status_envio: 'enviado', data_envio: new Date().toISOString() },
    });
  }

  return (
    <div className="space-y-6">
      {/* Alert cards */}
      {hasAlerts ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {alertList.map(a => {
            const Icon = a.icon;
            return (
              <Link
                key={a.key}
                to={a.path}
                className={`flex items-center gap-3 p-4 rounded-xl border ${colorMap[a.color]} hover:shadow-md transition-all group`}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${colorMap[a.color].split(' ')[1]}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{a.label}</p>
                  <p className="text-xs text-muted-foreground truncate">{a.desc}</p>
                </div>
                <span className="text-2xl font-bold text-foreground">{a.items.length}</span>
                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </Link>
            );
          })}
        </div>
      ) : (
        <Card className="p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-success mx-auto mb-3" />
          <p className="text-sm font-semibold text-foreground">Tudo em ordem!</p>
          <p className="text-xs text-muted-foreground mt-1">Nenhum alerta pendente no momento.</p>
        </Card>
      )}

      {/* Detalhe: Prazos vencendo */}
      {alerts.prazos.length > 0 && (
        <Card className="shadow-premium">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-border">
            <Clock className="w-4 h-4 text-warning" />
            <h3 className="text-sm font-semibold">Prazos Próximos</h3>
            <span className="text-xs text-muted-foreground">({alerts.prazos.length})</span>
          </div>
          <div className="divide-y divide-border">
            {alerts.prazos.slice(0, 8).map(p => {
              const cliente = clienteMap[p.cliente_id];
              const diff = p.prazo_estimado ? differenceInDays(parseISO(p.prazo_estimado), new Date()) : 0;
              return (
                <Link key={p.id} to={`/app/processos/${p.id}`} className="flex items-center justify-between px-5 py-3 hover:bg-muted/30 transition-colors">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {cliente?.nome || '—'} • {p.numero || p.id.slice(-6).toUpperCase()}
                    </p>
                    <p className="text-xs text-muted-foreground">{STATUS_LABELS[p.status] || p.status}</p>
                  </div>
                  <div className="text-right flex-shrink-0 ml-3">
                    <p className={`text-sm font-bold ${diff < 0 ? 'text-destructive' : 'text-warning'}`}>
                      {diff < 0 ? `${Math.abs(diff)} dia(s) atrasado` : `${diff} dia(s)`}
                    </p>
                    <p className="text-xs text-muted-foreground">{format(parseISO(p.prazo_estimado), 'dd/MM/yyyy', { locale: ptBR })}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>
      )}

      {/* Detalhe: Cobranças vencidas */}
      {alerts.cobrancasVencidas.length > 0 && (
        <Card className="shadow-premium">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-border">
            <CreditCard className="w-4 h-4 text-destructive" />
            <h3 className="text-sm font-semibold">Cobranças Vencidas</h3>
            <span className="text-xs text-muted-foreground">({alerts.cobrancasVencidas.length})</span>
          </div>
          <div className="divide-y divide-border">
            {alerts.cobrancasVencidas.slice(0, 8).map(c => {
              const cliente = clienteMap[c.cliente_id];
              return (
                <div key={c.id} className="flex items-center justify-between px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{cliente?.nome || '—'}</p>
                    <p className="text-xs text-muted-foreground truncate">{c.descricao || 'Cobrança'}</p>
                  </div>
                  <div className="text-right flex-shrink-0 ml-3">
                    <p className="text-sm font-bold text-destructive">
                      R$ {(c.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-muted-foreground">Venc: {format(parseISO(c.vencimento), 'dd/MM/yyyy')}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Histórico de mensagens enviadas */}
      <Card className="shadow-premium">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-border">
          <MessageSquare className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold">Mensagens Enviadas</h3>
          <span className="text-xs text-muted-foreground">({(notificacoes || []).length})</span>
        </div>
        {mensagens.length === 0 ? (
          <div className="py-10 text-center text-muted-foreground">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Nenhuma mensagem registrada.</p>
          </div>
        ) : (
          <div className="divide-y divide-border max-h-96 overflow-y-auto scrollbar-thin">
            {mensagens.map(n => {
              const cliente = clienteMap[n.cliente_id];
              return (
                <div key={n.id} className="px-5 py-3 hover:bg-muted/30 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-sm font-medium text-foreground">{cliente?.nome || '—'}</span>
                        {n.enviado_por && (
                          <span className="text-xs text-muted-foreground">• {n.enviado_por}</span>
                        )}
                        {n.status_processo && (
                          <span className="text-xs text-primary/70">
                            • {STATUS_LABELS[n.status_processo] || n.status_processo}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-2">{n.mensagem_enviada}</p>
                      {n.data_envio && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {format(parseISO(n.data_envio), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                        </p>
                      )}
                    </div>
                    {cliente?.telefone && n.mensagem_enviada && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1 flex-shrink-0"
                        onClick={() => handleReenviar(n)}
                      >
                        <RefreshCw className="w-3 h-3" /> Reenviar
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}