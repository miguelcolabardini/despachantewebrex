import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { openWhatsApp } from '@/utils/whatsappHelpers';
import { STATUS_LABELS } from '@/utils/whatsappHelpers';
import {
  Bell, MessageSquare, Clock, TrendingUp, AlertCircle,
  Send, RefreshCw, ExternalLink, Search, X, ChevronDown
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

const STATUS_ENVIO_LABELS = {
  pendente: 'Pendente',
  aberto: 'Aberto',
  enviado: 'Enviado',
  cancelado: 'Cancelado',
};

const STATUS_ENVIO_COLORS = {
  pendente: 'bg-yellow-100 text-yellow-700',
  aberto: 'bg-blue-100 text-blue-700',
  enviado: 'bg-green-100 text-green-700',
  cancelado: 'bg-red-100 text-red-700',
};

export default function CentralNotificacoes() {
  const qc = useQueryClient();
  const [filtroCliente, setFiltroCliente] = useState('');
  const [filtroProcesso, setFiltroProcesso] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  const { data: notificacoes = [], isLoading } = useQuery({
    queryKey: ['historico_notificacoes'],
    queryFn: () => base44.entities.HistoricoNotificacao.list('-created_date', 500),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const { data: processos = [] } = useQuery({
    queryKey: ['processos'],
    queryFn: () => base44.entities.Processo.list(),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.HistoricoNotificacao.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries(['historico_notificacoes']);
      toast.success('Notificação atualizada!');
    },
  });

  // Filtragem
  const filtered = useMemo(() => {
    return notificacoes.filter(n => {
      if (filtroStatus !== 'todos' && n.status_envio !== filtroStatus) return false;
      if (filtroCliente) {
        const c = clientes.find(cl => cl.id === n.cliente_id);
        if (!c || !c.nome?.toLowerCase().includes(filtroCliente.toLowerCase())) return false;
      }
      if (filtroProcesso) {
        const p = processos.find(pr => pr.id === n.processo_id);
        const num = p?.numero || (n.processo_id || '').slice(-6).toUpperCase();
        if (!num.toLowerCase().includes(filtroProcesso.toLowerCase())) return false;
      }
      if (dataInicio && n.data_envio) {
        if (n.data_envio < dataInicio) return false;
      }
      if (dataFim && n.data_envio) {
        if (n.data_envio > dataFim + 'T23:59:59') return false;
      }
      return true;
    });
  }, [notificacoes, filtroStatus, filtroCliente, filtroProcesso, dataInicio, dataFim, clientes, processos]);

  // KPIs
  const kpis = useMemo(() => {
    const enviadas = notificacoes.filter(n => n.status_envio === 'enviado' || n.status_envio === 'aberto').length;
    const pendentes = notificacoes.filter(n => n.status_envio === 'pendente').length;
    
    const statusCount = {};
    notificacoes.forEach(n => {
      if (n.status_processo) {
        statusCount[n.status_processo] = (statusCount[n.status_processo] || 0) + 1;
      }
    });
    const statusMaisNotificado = Object.entries(statusCount).sort((a, b) => b[1] - a[1])[0];
    
    const ultima = [...notificacoes].sort((a, b) => {
      const da = a.data_envio || a.created_date || '';
      const db = b.data_envio || b.created_date || '';
      return db.localeCompare(da);
    })[0];

    return { enviadas, pendentes, statusMaisNotificado, ultima };
  }, [notificacoes]);

  function getClienteNome(clienteId) {
    return clientes.find(c => c.id === clienteId)?.nome || '—';
  }

  function getProcessoNumero(processoId) {
    const p = processos.find(pr => pr.id === processoId);
    return p?.numero || (processoId || '').slice(-6).toUpperCase();
  }

  function handleReenviar(notif) {
    const cliente = clientes.find(c => c.id === notif.cliente_id);
    if (!cliente?.telefone) {
      toast.error('Cliente sem telefone cadastrado.');
      return;
    }
    openWhatsApp(cliente.telefone, notif.mensagem_enviada);
    updateMutation.mutate({
      id: notif.id,
      data: {
        status_envio: 'aberto',
        data_envio: new Date().toISOString(),
      },
    });
  }

  function handleAbrirWhatsApp(notif) {
    const cliente = clientes.find(c => c.id === notif.cliente_id);
    if (!cliente?.telefone) {
      toast.error('Cliente sem telefone cadastrado.');
      return;
    }
    openWhatsApp(cliente.telefone, notif.mensagem_enviada);
  }

  function limparFiltros() {
    setFiltroCliente('');
    setFiltroProcesso('');
    setFiltroStatus('todos');
    setDataInicio('');
    setDataFim('');
  }

  const temFiltros = filtroStatus !== 'todos' || filtroCliente || filtroProcesso || dataInicio || dataFim;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <PageHeader title="Central de Notificações" subtitle="Gerencie e acompanhe todas as notificações WhatsApp" />

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
              <Send className="w-4 h-4 text-green-600" />
            </div>
            <p className="text-xs text-muted-foreground">Enviadas</p>
          </div>
          <p className="text-2xl font-bold">{kpis.enviadas}</p>
        </div>

        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-yellow-100 flex items-center justify-center">
              <Clock className="w-4 h-4 text-yellow-600" />
            </div>
            <p className="text-xs text-muted-foreground">Pendentes</p>
          </div>
          <p className="text-2xl font-bold">{kpis.pendentes}</p>
        </div>

        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-xs text-muted-foreground">Status + notificado</p>
          </div>
          <p className="text-sm font-bold truncate">
            {kpis.statusMaisNotificado ? STATUS_LABELS[kpis.statusMaisNotificado[0]] || kpis.statusMaisNotificado[0] : '—'}
          </p>
          {kpis.statusMaisNotificado && (
            <p className="text-xs text-muted-foreground">{kpis.statusMaisNotificado[1]} notificações</p>
          )}
        </div>

        <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
              <Bell className="w-4 h-4 text-purple-600" />
            </div>
            <p className="text-xs text-muted-foreground">Último envio</p>
          </div>
          {kpis.ultima ? (
            <>
              <p className="text-sm font-bold truncate">{getClienteNome(kpis.ultima.cliente_id)}</p>
              <p className="text-xs text-muted-foreground">
                {format(parseISO(kpis.ultima.data_envio || kpis.ultima.created_date), "dd/MM 'às' HH:mm", { locale: ptBR })}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhum envio</p>
          )}
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-card rounded-xl border border-border shadow-sm mb-6">
        <button
          onClick={() => setMostrarFiltros(!mostrarFiltros)}
          className="w-full flex items-center justify-between px-5 py-3 text-sm font-medium"
        >
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-muted-foreground" />
            Filtros
            {temFiltros && <span className="w-2 h-2 rounded-full bg-primary" />}
          </div>
          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${mostrarFiltros ? 'rotate-180' : ''}`} />
        </button>
        {mostrarFiltros && (
          <div className="px-5 pb-4 space-y-3 border-t border-border pt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Cliente</label>
                <Input
                  value={filtroCliente}
                  onChange={e => setFiltroCliente(e.target.value)}
                  placeholder="Nome do cliente..."
                  className="h-8 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Processo</label>
                <Input
                  value={filtroProcesso}
                  onChange={e => setFiltroProcesso(e.target.value)}
                  placeholder="Nº do processo..."
                  className="h-8 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Status do envio</label>
                <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="pendente">Pendente</SelectItem>
                    <SelectItem value="aberto">Aberto</SelectItem>
                    <SelectItem value="enviado">Enviado</SelectItem>
                    <SelectItem value="cancelado">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground mb-1 block">Data início</label>
                  <Input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} className="h-8 text-sm" />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground mb-1 block">Data fim</label>
                  <Input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} className="h-8 text-sm" />
                </div>
              </div>
            </div>
            {temFiltros && (
              <Button variant="ghost" size="sm" onClick={limparFiltros} className="text-xs gap-1.5 h-8">
                <X className="w-3 h-3" /> Limpar filtros
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Lista */}
      <div className="bg-card rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-border">
          <MessageSquare className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold">Histórico de Notificações</h2>
          <span className="text-xs text-muted-foreground">({filtered.length})</span>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <Bell className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">Nenhuma notificação encontrada</p>
            <p className="text-xs mt-1">
              {temFiltros ? 'Ajuste os filtros para ver mais resultados.' : 'As notificações aparecerão aqui conforme forem geradas.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map(n => {
              const clienteNome = getClienteNome(n.cliente_id);
              const processoNum = getProcessoNumero(n.processo_id);
              const statusColor = STATUS_ENVIO_COLORS[n.status_envio] || 'bg-gray-100 text-gray-700';
              const dataFormatada = n.data_envio
                ? format(parseISO(n.data_envio), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
                : '—';

              return (
                <div key={n.id} className="px-5 py-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{clienteNome}</span>
                        <span className="text-xs text-muted-foreground">• Proc. {processoNum}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor}`}>
                          {STATUS_ENVIO_LABELS[n.status_envio] || n.status_envio}
                        </span>
                        {n.modo_envio && (
                          <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                            {n.modo_envio === 'manual' ? 'Manual' : 'Assistido'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-2">{n.mensagem_enviada}</p>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                        <span>{dataFormatada}</span>
                        {n.enviado_por && <span>• {n.enviado_por}</span>}
                        {n.status_processo && (
                          <span className="text-primary/70">
                            • Status: {STATUS_LABELS[n.status_processo] || n.status_processo}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1.5"
                        onClick={() => handleAbrirWhatsApp(n)}
                      >
                        <ExternalLink className="w-3 h-3" /> WhatsApp
                      </Button>
                      {n.status_envio !== 'enviado' && (
                        <Button
                          size="sm"
                          variant="default"
                          className="h-8 text-xs gap-1.5"
                          onClick={() => handleReenviar(n)}
                          disabled={updateMutation.isPending}
                        >
                          <RefreshCw className="w-3 h-3" /> Reenviar
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}