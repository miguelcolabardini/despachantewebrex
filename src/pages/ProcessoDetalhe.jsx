import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import StatusBadge from '@/components/shared/StatusBadge';
import NotificarCliente from '@/components/processos/NotificarCliente';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import {
  ArrowLeft, CheckSquare, Square, Clock, User,
  Car, FileText, CreditCard, ChevronRight, Sparkles
} from 'lucide-react';
import { gerarResumoProcesso } from '@/utils/aiHelpers';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

const STATUS_FLOW = ['aguardando_docs', 'em_andamento', 'aguardando_taxas', 'finalizado'];
const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Docs',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

export default function ProcessoDetalhe() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [obs, setObs] = useState('');
  const [novoStatus, setNovoStatus] = useState('');

  const { data: processo, isLoading } = useQuery({
    queryKey: ['processo', id],
    queryFn: () => base44.entities.Processo.filter({ id }),
    select: d => d[0],
  });

  const { data: clientes = [] } = useQuery({ queryKey: ['clientes'], queryFn: () => base44.entities.Cliente.list() });
  const { data: veiculos = [] } = useQuery({ queryKey: ['veiculos'], queryFn: () => base44.entities.Veiculo.list() });
  const { data: tiposServico = [] } = useQuery({ queryKey: ['tipos_servico'], queryFn: () => base44.entities.TipoServico.list() });
  const { data: cobrancas = [] } = useQuery({ queryKey: ['cobrancas'], queryFn: () => base44.entities.Cobranca.list() });

  const [resumoIA, setResumoIA] = useState('');
  const [gerandoResumo, setGerandoResumo] = useState(false);

  async function gerarResumo() {
    setGerandoResumo(true);
    try {
      const resumo = await gerarResumoProcesso({ processo, cliente, veiculo, tipoServico, cobrancas: cobrancasProcesso });
      setResumoIA(resumo);
    } catch {
      setResumoIA('');
    } finally {
      setGerandoResumo(false);
    }
  }

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Processo.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries(['processo', id]);
      qc.invalidateQueries(['processos']);
      toast.success('Processo atualizado!');
      setObs('');
      setNovoStatus('');
    },
  });

  const cobrancaUpdateMutation = useMutation({
    mutationFn: ({ cobId, data }) => base44.entities.Cobranca.update(cobId, data),
    onSuccess: () => { qc.invalidateQueries(['cobrancas']); toast.success('Cobrança atualizada!'); },
  });

  if (isLoading) return (
    <div className="p-6"><div className="h-8 w-48 bg-muted animate-pulse rounded-lg mb-4" /><div className="h-64 bg-muted animate-pulse rounded-xl" /></div>
  );
  if (!processo) return <div className="p-6 text-center text-muted-foreground">Processo não encontrado.</div>;

  const cliente = clientes.find(c => c.id === processo.cliente_id);
  const veiculo = veiculos.find(v => v.id === processo.veiculo_id);
  const tipoServico = tiposServico.find(t => t.id === processo.tipo_servico_id);
  const cobrancasProcesso = cobrancas.filter(c => c.processo_id === id);

  function atualizarStatus() {
    if (!novoStatus) return;
    const historico = [...(processo.historico || []), {
      data: new Date().toISOString(),
      status_anterior: processo.status,
      status_novo: novoStatus,
      observacao: obs,
      usuario: 'Despachante',
    }];
    updateMutation.mutate({ status: novoStatus, historico, observacoes: processo.observacoes });
  }

  function toggleDoc(i) {
    const docs = [...(processo.documentos || [])];
    docs[i] = { ...docs[i], recebido: !docs[i].recebido };
    updateMutation.mutate({ documentos: docs });
  }

  const currentStep = STATUS_FLOW.indexOf(processo.status);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-5">
        <ArrowLeft className="w-4 h-4" /> Voltar
      </button>

      {/* Header */}
      <div className="bg-card rounded-xl border border-border p-5 shadow-sm mb-5">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Processo</p>
            <h1 className="text-2xl font-bold text-foreground">#{processo.numero || id.slice(-6).toUpperCase()}</h1>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <StatusBadge status={processo.status} />
              {tipoServico && <span className="text-sm text-muted-foreground">• {tipoServico.nome}</span>}
              <NotificarCliente
                processo={processo}
                cliente={cliente}
                veiculo={veiculo}
                tipoServico={tipoServico}
              />
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-purple-600 hover:bg-purple-50 h-8"
                onClick={gerarResumo}
                disabled={gerandoResumo}
              >
                {gerandoResumo ? (
                  <div className="w-3.5 h-3.5 border-2 border-purple-300 border-t-purple-600 rounded-full animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                Resumir Processo
              </Button>
            </div>
          </div>
          <div className="text-right">
            {processo.valor_cobrado && (
              <p className="text-xl font-bold text-foreground">R$ {processo.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            )}
            {processo.prazo_estimado && (
              <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1 justify-end">
                <Clock className="w-3.5 h-3.5" />
                Prazo: {format(parseISO(processo.prazo_estimado), 'dd/MM/yyyy')}
              </p>
            )}
          </div>
        </div>

        {/* Resumo IA */}
        {resumoIA && (
          <div className="mt-4 p-4 bg-purple-50 border border-purple-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <span className="text-xs font-semibold text-purple-700">Resumo gerado por IA</span>
            </div>
            <p className="text-sm text-purple-900 whitespace-pre-line">{resumoIA}</p>
          </div>
        )}

        {/* Pipeline */}
        <div className="mt-5 flex items-center gap-1 overflow-x-auto pb-1">
          {STATUS_FLOW.map((s, i) => (
            <div key={s} className="flex items-center gap-1 flex-shrink-0">
              <div className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                i <= currentStep ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}>
                {STATUS_LABELS[s]}
              </div>
              {i < STATUS_FLOW.length - 1 && <ChevronRight className="w-3 h-3 text-muted-foreground" />}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Coluna principal */}
        <div className="md:col-span-2 space-y-5">
          {/* Atualizar status */}
          {!['finalizado', 'cancelado'].includes(processo.status) && (
            <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
              <h2 className="text-sm font-semibold mb-4">Atualizar Status</h2>
              <div className="space-y-3">
                <div>
                  <Label className="text-xs">Novo status</Label>
                  <Select value={novoStatus} onValueChange={setNovoStatus}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Selecione o próximo status" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(STATUS_LABELS).map(([v, l]) => (
                        v !== processo.status && <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Observação (opcional)</Label>
                  <Textarea value={obs} onChange={e => setObs(e.target.value)} className="mt-1 h-20 resize-none text-sm" placeholder="Descreva o que foi feito..." />
                </div>
                <Button onClick={atualizarStatus} disabled={!novoStatus || updateMutation.isPending} className="w-full">
                  {updateMutation.isPending ? 'Atualizando...' : 'Atualizar Status'}
                </Button>
              </div>
            </div>
          )}

          {/* Documentos */}
          <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
            <h2 className="text-sm font-semibold mb-3">Checklist de Documentos</h2>
            {(!processo.documentos || processo.documentos.length === 0) ? (
              <p className="text-sm text-muted-foreground">Nenhum documento listado.</p>
            ) : (
              <div className="space-y-2">
                {processo.documentos.map((doc, i) => (
                  <button
                    key={i}
                    onClick={() => toggleDoc(i)}
                    className="flex items-center gap-3 w-full text-left p-2.5 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    {doc.recebido
                      ? <CheckSquare className="w-4 h-4 text-green-500 flex-shrink-0" />
                      : <Square className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    }
                    <span className={`text-sm ${doc.recebido ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                      {doc.nome}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Histórico */}
          <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
            <h2 className="text-sm font-semibold mb-3">Histórico</h2>
            {(!processo.historico || processo.historico.length === 0) ? (
              <p className="text-sm text-muted-foreground">Sem histórico registrado.</p>
            ) : (
              <div className="space-y-3">
                {[...processo.historico].reverse().map((h, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="w-2 h-2 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">{format(parseISO(h.data), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</p>
                      <p className="text-sm font-medium text-foreground">
                        {h.status_anterior ? `${STATUS_LABELS[h.status_anterior]} → ` : ''}{STATUS_LABELS[h.status_novo]}
                      </p>
                      {h.observacao && <p className="text-xs text-muted-foreground mt-0.5">{h.observacao}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Cliente */}
          <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Cliente</h2>
            {cliente ? (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-sm font-semibold">{cliente.nome}</p>
                </div>
                {cliente.telefone && <p className="text-xs text-muted-foreground">{cliente.telefone}</p>}
                {cliente.email && <p className="text-xs text-muted-foreground">{cliente.email}</p>}
              </div>
            ) : <p className="text-sm text-muted-foreground">Cliente não encontrado</p>}
          </div>

          {/* Veículo */}
          {veiculo && (
            <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Veículo</h2>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center">
                  <Car className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-bold">{veiculo.placa}</p>
                  <p className="text-xs text-muted-foreground">{veiculo.marca} {veiculo.modelo} {veiculo.ano}</p>
                </div>
              </div>
            </div>
          )}

          {/* Cobranças */}
          <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Cobranças</h2>
            {cobrancasProcesso.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma cobrança.</p>
            ) : (
              <div className="space-y-2">
                {cobrancasProcesso.map(c => (
                  <div key={c.id} className="p-3 rounded-lg bg-muted/50">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">R$ {c.valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      <StatusBadge status={c.status} />
                    </div>
                    {c.status === 'pendente' && (
                      <button
                        onClick={() => cobrancaUpdateMutation.mutate({ cobId: c.id, data: { status: 'pago', data_pagamento: format(new Date(), 'yyyy-MM-dd') } })}
                        className="mt-2 text-xs text-green-600 hover:underline font-medium"
                      >
                        ✓ Marcar como pago
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}