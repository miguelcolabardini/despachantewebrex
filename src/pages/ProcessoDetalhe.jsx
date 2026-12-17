import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
// Escritas passam pela função salvarRegistro (validação de vínculos no servidor).
import StatusBadge from '@/components/shared/StatusBadge';
import NotificarCliente from '@/components/processos/NotificarCliente';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import {
  ArrowLeft, CheckSquare, Square, Clock, User,
  Car, FileText, CreditCard, ChevronRight,
  CheckCircle, XCircle, AlertTriangle, Upload,
  Paperclip, FolderOpen, PenLine, Globe, Copy, Trash2
} from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from '@/components/ui/alert-dialog';
import PortalActions from '@/components/processos/PortalActions';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { excluirDocumentosSeguro } from '@/utils/documentosDrive';
import { abrirArquivoSeguro } from '@/utils/arquivoSeguro';
import PagamentoDialog from '@/components/financeiro/PagamentoDialog';
import UltimaAlteracao from '@/components/shared/UltimaAlteracao';
import { useAuth } from '@/lib/AuthContext';
import { getPerfil } from '@/utils/permissoes';

const STATUS_FLOW = ['aguardando_docs', 'em_andamento', 'aguardando_taxas', 'finalizado'];
const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Docs',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

const MSG_APROVACAO = 'Somente o proprietário ou administrador pode aprovar documentos.';

function erroDeAprovacao(e) {
  const msg = e?.response?.data?.error || e?.data?.error || e?.message || '';
  return String(msg).includes('permissão para aprovar');
}

export default function ProcessoDetalhe() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  // Mesma regra do servidor: super_admin, dono da empresa ou perfil administrador.
  const podeAprovar = !!user && (getPerfil(user) === 'administrador' || !user.empresa_id || user.empresa_id === user.id);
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
  const { data: documentosEntidade = [] } = useQuery({
    queryKey: ['documentos', id],
    queryFn: () => base44.entities.Documento.filter({ processo_id: id }),
  });

  const { data: assinaturas = [] } = useQuery({
    queryKey: ['assinaturas', id],
    queryFn: () => base44.entities.AssinaturaDocumento.filter({ processo_id: id }),
  });

  const [motivoRejeicao, setMotivoRejeicao] = useState('');
  const [docRejeitando, setDocRejeitando] = useState(null);
  const [novoDocNome, setNovoDocNome] = useState('');
  const [novoDocTipo, setNovoDocTipo] = useState('outro');
  const [pagamento, setPagamento] = useState(null);

  const updateMutation = useMutation({
    mutationFn: async (data) => {
      const res = await base44.functions.invoke('salvarRegistro', { entidade: 'Processo', operacao: 'update', id, dados: data });
      return res.data.registro;
    },
    onSuccess: () => {
      qc.invalidateQueries(['processo', id]);
      qc.invalidateQueries(['processos']);
      toast.success('Processo atualizado!');
      setObs('');
      setNovoStatus('');
    },
    onError: () => { toast.error('Erro ao atualizar processo. Tente novamente.'); },
  });

  const cobrancaUpdateMutation = useMutation({
    mutationFn: async ({ cobId, data }) => {
      const res = await base44.functions.invoke('salvarRegistro', { entidade: 'Cobranca', operacao: 'update', id: cobId, dados: data });
      return res.data.registro;
    },
    onSuccess: () => { qc.invalidateQueries(['cobrancas']); toast.success('Cobrança atualizada!'); },
    onError: () => { toast.error('Erro ao atualizar cobrança.'); },
  });

  function registrarPagamento(c, valorPago, dataPagamento) {
    const total = Math.round(((c.valor_pago || 0) + valorPago) * 100) / 100;
    const quitada = total >= (c.valor || 0);
    cobrancaUpdateMutation.mutate({
      cobId: c.id,
      data: { valor_pago: total, data_pagamento: dataPagamento, status: quitada ? 'pago' : c.status },
    }, { onSuccess: () => setPagamento(null) });
  }

  const deleteMutation = useMutation({
    mutationFn: async () => {
      // Documentos primeiro: se algum link público não puder ser desativado, o processo é preservado.
      const docs = await excluirDocumentosSeguro('excluir_por_processo', { processo_id: id });
      if (!docs.ok) throw new Error(docs.mensagem);
      try { await base44.entities.Cobranca.deleteMany({ processo_id: id }); } catch (_) {}
      return base44.entities.Processo.delete(id);
    },
    onError: (e) => { toast.error(e.message || 'Erro ao excluir processo.'); },
    onSuccess: () => {
      qc.invalidateQueries(['processos']);
      qc.invalidateQueries(['cobrancas']);
      qc.invalidateQueries(['documentos']);
      toast.success('Processo excluído.');
      navigate('/app/processos');
    },
  });

  const docMutation = useMutation({
    mutationFn: async ({ docId, data }) => {
      const res = await base44.functions.invoke('salvarRegistro', { entidade: 'Documento', operacao: 'update', id: docId, dados: data });
      return res.data.registro;
    },
    onSuccess: () => { qc.invalidateQueries(['documentos', id]); toast.success('Documento atualizado!'); },
    onError: (e) => { toast.error(erroDeAprovacao(e) ? MSG_APROVACAO : 'Erro ao atualizar documento.'); },
  });

  const docCreateMutation = useMutation({
    mutationFn: async (data) => {
      const res = await base44.functions.invoke('salvarRegistro', { entidade: 'Documento', operacao: 'create', dados: data });
      return res.data.registro;
    },
    onSuccess: () => { qc.invalidateQueries(['documentos', id]); toast.success('Solicitação criada!'); setNovoDocNome(''); setNovoDocTipo('outro'); },
    onError: () => { toast.error('Erro ao criar solicitação de documento.'); },
  });

  function aprovarDoc(docId) {
    docMutation.mutate({
      docId,
      data: { status: 'aprovado' },
    });
  }

  function toggleChecklistDoc(index) {
    const docs = [...(processo.documentos || [])];
    docs[index] = { ...docs[index], recebido: !docs[index].recebido };
    updateMutation.mutate({ documentos: docs });
  }

  function rejeitarDoc(docId) {
    if (!motivoRejeicao) return;
    docMutation.mutate({
      docId,
      data: {
        status: 'rejeitado',
        motivo_rejeicao: motivoRejeicao,
      },
    });
    setMotivoRejeicao('');
    setDocRejeitando(null);
  }

  function solicitarDoc() {
    if (!novoDocNome.trim()) return;
    docCreateMutation.mutate({
      nome: novoDocNome.trim(),
      tipo: novoDocTipo,
      processo_id: id,
      cliente_id: processo.cliente_id,
      status: 'pendente',
      obrigatorio: true,
      solicitado_em: new Date().toISOString(),
    });
  }

  const [assinaturaDocId, setAssinaturaDocId] = useState('');

  const assinaturaCreateMutation = useMutation({
    mutationFn: async (data) => {
      const res = await base44.functions.invoke('salvarRegistro', { entidade: 'AssinaturaDocumento', operacao: 'create', dados: data });
      return res.data.registro;
    },
    onSuccess: () => {
      qc.invalidateQueries(['assinaturas', id]);
      toast.success('Solicitação de assinatura criada!');
      setAssinaturaDocId('');
    },
    onError: () => { toast.error('Erro ao solicitar assinatura.'); },
  });

  function solicitarAssinatura() {
    if (!assinaturaDocId) return;
    const doc = docsEntidade.find(d => d.id === assinaturaDocId);
    assinaturaCreateMutation.mutate({
      documento_id: assinaturaDocId,
      processo_id: id,
      cliente_id: processo.cliente_id,
    });
  }

  async function copiarLinkAssinatura(assinaturaId) {
    try {
      let token = cliente?.portal_token;
      if (!token && cliente?.id) {
        const res = await base44.functions.invoke('portalGerarToken', { cliente_id: cliente.id });
        if (res.data?.error) { toast.error(res.data.error); return; }
        token = res.data.portal_token;
      }
      if (!token) { toast.error('Não foi possível gerar o link.'); return; }
      const url = `${window.location.origin}/portal/assinatura/${token}?doc=${assinaturaId}`;
      await navigator.clipboard.writeText(url);
      toast.success('Link de assinatura restrita copiado!');
    } catch { toast.error('Erro ao copiar link.'); }
  }

  const docsEntidade = documentosEntidade || [];
  const docsAprovados = docsEntidade.filter(d => d.status === 'aprovado');
  const docsPendentes = docsEntidade.filter(d => d.status === 'pendente');
  const docsRejeitados = docsEntidade.filter(d => d.status === 'rejeitado');
  const docsEnviados = docsEntidade.filter(d => d.status === 'enviado');
  const pctConcluido = docsEntidade.length > 0 ? Math.round((docsAprovados.length / docsEntidade.length) * 100) : 0;

  if (isLoading) return (
    <div className="p-6"><div className="h-8 w-48 bg-muted animate-pulse rounded-lg mb-4" /><div className="h-64 bg-muted animate-pulse rounded-xl" /></div>
  );
  if (!processo) return <div className="p-6 text-center text-muted-foreground">Processo não encontrado.</div>;

  const cliente = clientes.find(c => c.id === processo.cliente_id);
  const veiculo = veiculos.find(v => v.id === processo.veiculo_id);
  const tipoServico = tiposServico.find(t => t.id === processo.tipo_servico_id);
  const idsServicos = processo.tipo_servico_ids?.length
    ? processo.tipo_servico_ids
    : (processo.tipo_servico_id ? [processo.tipo_servico_id] : []);
  const servicosNomes = idsServicos.map(sid => tiposServico.find(t => t.id === sid)?.nome).filter(Boolean);
  const cobrancasProcesso = cobrancas.filter(c => c.processo_id === id);

  function atualizarStatus() {
    if (!novoStatus) return;
    const statusAnterior = processo.status;
    const statusNovo = novoStatus;
    const historico = [...(processo.historico || []), {
      data: new Date().toISOString(),
      status_anterior: statusAnterior,
      status_novo: statusNovo,
      observacao: obs,
      usuario: 'Despachante',
    }];
    updateMutation.mutate(
      { status: statusNovo, historico, observacoes: processo.observacoes },
      {
        onSuccess: async () => {
          try {
            const res = await base44.functions.invoke('notificarStatusProcesso', {
              processo_id: id,
              status_anterior: statusAnterior,
              status_novo: statusNovo,
              observacao: obs,
            });
            // Abrir WhatsApp automaticamente se houver link
            if (res.data?.whatsapp_link) {
              window.open(res.data.whatsapp_link, '_blank');
              toast.success('WhatsApp aberto com mensagem pronta para envio!');
            } else if (res.data?.email_enviado) {
              toast.success('Cliente notificado por e-mail!');
            }
          } catch (e) {
            console.error('Erro ao notificar cliente:', e);
          }
        },
      }
    );
  }

  const currentStep = STATUS_FLOW.indexOf(processo.status);

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto w-full min-w-0">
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
              {servicosNomes.length > 0 && <span className="text-sm text-muted-foreground">• {servicosNomes.join(' + ')}</span>}
              <NotificarCliente
                processo={processo}
                cliente={cliente}
                veiculo={veiculo}
                tipoServico={tipoServico}
              />
              <PortalActions processo={processo} cliente={cliente} />
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" title="Excluir processo">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir processo?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação não pode ser desfeita. O processo, suas cobranças e documentos vinculados serão removidos permanentemente.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => deleteMutation.mutate()}
                    disabled={deleteMutation.isPending}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {deleteMutation.isPending ? 'Excluindo...' : 'Excluir'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            {processo.valor_cobrado && (
              <p className="text-xl font-bold text-foreground">R$ {processo.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
            )}
            {Number(processo.desconto) > 0 && (
              <p className="text-xs text-muted-foreground mt-0.5">
                Desconto aplicado: R$ {Number(processo.desconto).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            )}
            {processo.prazo_estimado && (
              <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1 justify-end">
                <Clock className="w-3.5 h-3.5" />
                Prazo: {format(parseISO(processo.prazo_estimado), 'dd/MM/yyyy')}
              </p>
            )}
          </div>
        </div>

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

        {processo.ultima_alteracao_em && (
          <div className="mt-4 pt-3 border-t border-border">
            <UltimaAlteracao registro={processo} />
          </div>
        )}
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

          {/* Documentos do Processo */}
          <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-blue-500" />
                Documentos do Processo
              </h2>
              {docsEntidade.length > 0 && (
                <div className="flex items-center gap-2">
                  <div className="w-20 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${pctConcluido}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-muted-foreground">{pctConcluido}%</span>
                </div>
              )}
            </div>

            {/* Resumo rápido */}
            {docsEntidade.length > 0 && (
              <div className="flex gap-2 mb-4 flex-wrap">
                {docsAprovados.length > 0 && (
                  <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> {docsAprovados.length} aprovado{docsAprovados.length > 1 ? 's' : ''}
                  </span>
                )}
                {docsEnviados.length > 0 && (
                  <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Paperclip className="w-3 h-3" /> {docsEnviados.length} enviado{docsEnviados.length > 1 ? 's' : ''}
                  </span>
                )}
                {docsPendentes.length > 0 && (
                  <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {docsPendentes.length} pendente{docsPendentes.length > 1 ? 's' : ''}
                  </span>
                )}
                {docsRejeitados.length > 0 && (
                  <span className="text-xs bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <XCircle className="w-3 h-3" /> {docsRejeitados.length} rejeitado{docsRejeitados.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            )}

            {/* Lista de documentos da entidade */}
            {docsEntidade.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <FolderOpen className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm mb-1">Nenhum documento solicitado</p>
                <p className="text-xs">Use o campo abaixo para solicitar documentos ao cliente.</p>
              </div>
            ) : (
              <div className="space-y-1.5 mb-4">
                {docsEntidade.map(doc => {
                  const statusIcon = doc.status === 'aprovado' ? <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    : doc.status === 'rejeitado' ? <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                    : doc.status === 'enviado' ? <Paperclip className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    : <Clock className="w-4 h-4 text-amber-500 flex-shrink-0" />;

                  return (
                    <div key={doc.id} className={`flex items-center gap-3 p-2.5 rounded-lg transition-colors ${
                      doc.status === 'rejeitado' ? 'bg-red-50 border border-red-100' :
                      doc.status === 'aprovado' ? 'bg-emerald-50/50 border border-emerald-100' :
                      doc.status === 'enviado' ? 'bg-blue-50/50 border border-blue-100' :
                      'bg-muted/30'
                    }`}>
                      {statusIcon}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-medium ${doc.status === 'aprovado' ? 'text-emerald-800' : doc.status === 'rejeitado' ? 'text-red-800' : 'text-foreground'}`}>
                            {doc.nome}
                          </span>
                          {doc.obrigatorio && (
                            <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-medium">Obrigatório</span>
                          )}
                        </div>
                        {doc.file_url && (
                          <button type="button" onClick={() => abrirArquivoSeguro(doc)} className="text-xs text-blue-600 hover:underline mt-0.5 inline-block">
                            <Paperclip className="w-3 h-3 inline mr-0.5" /> Ver arquivo
                          </button>
                        )}
                        {doc.motivo_rejeicao && (
                          <p className="text-xs text-red-600 mt-0.5">Motivo: {doc.motivo_rejeicao}</p>
                        )}
                        <UltimaAlteracao registro={doc} className="mt-1" />
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {podeAprovar && doc.status !== 'aprovado' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs text-emerald-600 hover:bg-emerald-50"
                            disabled={docMutation.isPending}
                            onClick={() => aprovarDoc(doc.id)}
                            title={doc.status === 'pendente' ? 'Aprovar (sem arquivo enviado)' : 'Aprovar documento'}
                          >
                            <CheckCircle className="w-3.5 h-3.5 mr-1" /> Aprovar
                          </Button>
                        )}
                        {podeAprovar && doc.status !== 'rejeitado' && (
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500 hover:bg-red-50" onClick={() => setDocRejeitando(doc.id)}>
                            <XCircle className="w-3.5 h-3.5 mr-1" /> Rejeitar
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Modal de rejeição */}
            {docRejeitando && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-xs font-semibold text-red-800 mb-2">Motivo da rejeição:</p>
                <div className="flex gap-2">
                  <select
                    className="flex-1 h-8 text-xs border border-red-500/30 rounded px-2 bg-background text-foreground"
                    value={motivoRejeicao}
                    onChange={e => setMotivoRejeicao(e.target.value)}
                  >
                    <option value="">Selecione...</option>
                    <option value="Documento ilegível">Documento ilegível</option>
                    <option value="Documento vencido">Documento vencido</option>
                    <option value="Documento incorreto">Documento incorreto</option>
                    <option value="Documento incompleto">Documento incompleto</option>
                    <option value="Foto de baixa qualidade">Foto de baixa qualidade</option>
                  </select>
                  <Button size="sm" className="h-8 text-xs bg-red-600 hover:bg-red-700" onClick={() => rejeitarDoc(docRejeitando)} disabled={!motivoRejeicao}>
                    Confirmar
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { setDocRejeitando(null); setMotivoRejeicao(''); }}>
                    Cancelar
                  </Button>
                </div>
              </div>
            )}

            {/* Solicitar novo documento */}
            <div className="border-t border-border pt-4 mt-2">
              <p className="text-xs font-semibold text-muted-foreground mb-2">Solicitar documento ao cliente</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  className="w-full min-w-0 flex-1 h-11 sm:h-9 text-base sm:text-sm border border-border rounded-lg px-3 bg-background text-foreground"
                  placeholder="Nome do documento..."
                  value={novoDocNome}
                  onChange={e => setNovoDocNome(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && solicitarDoc()}
                />
                <Select value={novoDocTipo} onValueChange={setNovoDocTipo}>
                  <SelectTrigger className="w-full sm:w-36 h-11 sm:h-9 text-sm sm:text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cnh">CNH</SelectItem>
                    <SelectItem value="crlv">CRLV</SelectItem>
                    <SelectItem value="crv">CRV / DUT</SelectItem>
                    <SelectItem value="comprovante_residencia">Comprovante</SelectItem>
                    <SelectItem value="nota_fiscal">Nota Fiscal</SelectItem>
                    <SelectItem value="contrato">Contrato</SelectItem>
                    <SelectItem value="procuracao">Procuração</SelectItem>
                    <SelectItem value="outro">Outro</SelectItem>
                  </SelectContent>
                </Select>
                <Button size="sm" className="h-11 sm:h-9 w-full sm:w-auto gap-1" onClick={solicitarDoc} disabled={!novoDocNome.trim() || docCreateMutation.isPending}>
                  <Upload className="w-3.5 h-3.5" /> Solicitar
                </Button>
              </div>
            </div>
          </div>

          {/* Checklist de Documentos (boletim) */}
          {processo.documentos && processo.documentos.length > 0 && (
            <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
              <h2 className="text-sm font-semibold flex items-center gap-2 mb-3">
                <CheckSquare className="w-4 h-4 text-primary" /> Checklist de Documentos
              </h2>
              <p className="text-xs text-muted-foreground mb-3">Marque conforme o cliente for enviando cada documento.</p>
              <div className="space-y-1">
                {processo.documentos.map((d, i) => (
                  <button
                    key={i}
                    onClick={() => toggleChecklistDoc(i)}
                    className="flex items-center gap-3 w-full p-2.5 rounded-lg hover:bg-muted/40 transition-colors text-left"
                  >
                    {d.recebido
                      ? <CheckSquare className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                      : <Square className="w-5 h-5 text-muted-foreground flex-shrink-0" />}
                    <span className={`text-sm flex-1 ${d.recebido ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{d.nome}</span>
                    {d.recebido && <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-medium">Recebido</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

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
            ) : (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-full bg-amber-50 flex items-center justify-center">
                    <User className="w-4 h-4 text-amber-500" />
                  </div>
                  <p className="text-sm font-semibold">{processo.nome_cliente || 'Sem cliente vinculado'}</p>
                </div>
                <p className="text-xs text-muted-foreground">ID sem vínculo: {processo.cliente_id?.slice(-8) || '—'}</p>
              </div>
            )}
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
                {cobrancasProcesso.map(c => {
                  const pago = c.valor_pago || 0;
                  const falta = Math.max(0, Math.round(((c.valor || 0) - pago) * 100) / 100);
                  return (
                  <div key={c.id} className="p-3 rounded-lg bg-muted/50">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">R$ {c.valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      <StatusBadge status={c.status} />
                    </div>
                    {pago > 0 && (
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Pago: R$ {pago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        {falta > 0 && ` • Falta: R$ ${falta.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                      </p>
                    )}
                    {(c.status === 'pendente' || c.status === 'vencido') && (
                      <div className="mt-2 flex items-center gap-3">
                        <button
                          onClick={() => cobrancaUpdateMutation.mutate({ cobId: c.id, data: { status: 'pago', valor_pago: c.valor, data_pagamento: format(new Date(), 'yyyy-MM-dd') } })}
                          className="text-xs text-green-600 hover:underline font-medium"
                        >
                          Marcar como pago
                        </button>
                        <button
                          onClick={() => setPagamento(c)}
                          className="text-xs text-primary hover:underline font-medium"
                        >
                          Pagamento parcial
                        </button>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          {pagamento && (
            <PagamentoDialog
              cobranca={pagamento}
              saving={cobrancaUpdateMutation.isPending}
              onClose={() => setPagamento(null)}
              onConfirm={(valorPago, dataPagamento) => registrarPagamento(pagamento, valorPago, dataPagamento)}
            />
          )}

          {/* Assinaturas */}
          <div className="bg-card rounded-xl border border-border p-4 shadow-sm">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
              <PenLine className="w-3.5 h-3.5 text-purple-500" /> Assinaturas
            </h2>

            {/* Stats */}
            {assinaturas.length > 0 && (
              <div className="flex gap-1.5 mb-3">
                {assinaturas.filter(a => a.status === 'pendente').length > 0 && (
                  <span className="text-[10px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">{assinaturas.filter(a => a.status === 'pendente').length} pend.</span>
                )}
                {assinaturas.filter(a => a.status === 'assinado').length > 0 && (
                  <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">{assinaturas.filter(a => a.status === 'assinado').length} ok</span>
                )}
                {assinaturas.filter(a => a.status === 'recusado').length > 0 && (
                  <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full">{assinaturas.filter(a => a.status === 'recusado').length} rec.</span>
                )}
              </div>
            )}

            {/* Lista */}
            {assinaturas.length > 0 && (
              <div className="space-y-1.5 mb-3">
                {assinaturas.map(a => {
                  const doc = docsEntidade.find(d => d.id === a.documento_id);
                  return (
                    <div key={a.id} className={`text-xs p-2 rounded-lg ${
                      a.status === 'assinado' ? 'bg-emerald-50 border border-emerald-100 text-emerald-800' :
                      a.status === 'recusado' ? 'bg-red-50 border border-red-100 text-red-800' :
                      'bg-purple-50 border border-purple-100 text-purple-800'
                    }`}>
                      <div className="flex items-center gap-1.5">
                        {a.status === 'assinado' ? <CheckCircle className="w-3 h-3 text-emerald-500" /> :
                         a.status === 'recusado' ? <XCircle className="w-3 h-3 text-red-500" /> :
                         <PenLine className="w-3 h-3 text-purple-500" />}
                        <span className="font-medium truncate">{doc?.nome || 'Documento'}</span>
                      </div>
                      {a.status === 'assinado' && a.assinado_em && (
                        <p className="text-[10px] opacity-60 mt-0.5">{format(parseISO(a.assinado_em), 'dd/MM/yyyy HH:mm')}</p>
                      )}
                      {a.status === 'assinado' && a.nome_assinante && (
                        <p className="text-[10px] opacity-60">{a.nome_assinante}</p>
                      )}
                      {a.status === 'pendente' && (
                        <button
                          onClick={() => copiarLinkAssinatura(a.id)}
                          className="flex items-center gap-1 mt-1 text-[10px] text-purple-600 hover:text-purple-700 font-medium"
                        >
                          <Copy className="w-2.5 h-2.5" /> Copiar link de assinatura
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Solicitar */}
            <div className="border-t border-border pt-3">
              <p className="text-[11px] text-muted-foreground mb-2">Solicitar assinatura de documento:</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Select value={assinaturaDocId} onValueChange={setAssinaturaDocId}>
                  <SelectTrigger className="w-full sm:flex-1 h-11 sm:h-8 text-sm sm:text-xs">
                    <SelectValue placeholder="Selecionar documento..." />
                  </SelectTrigger>
                  <SelectContent>
                    {docsEntidade.filter(d => d.status === 'aprovado' || d.status === 'enviado').map(d => (
                      <SelectItem key={d.id} value={d.id}>{d.nome}</SelectItem>
                    ))}
                    {docsEntidade.filter(d => d.status === 'aprovado' || d.status === 'enviado').length === 0 && (
                      <p className="text-xs text-muted-foreground px-2 py-1">Nenhum documento disponível</p>
                    )}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  className="h-11 sm:h-8 w-full sm:w-auto text-sm sm:text-xs gap-1"
                  onClick={solicitarAssinatura}
                  disabled={!assinaturaDocId || assinaturaCreateMutation.isPending}
                >
                  <PenLine className="w-3 h-3" /> Solicitar
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}