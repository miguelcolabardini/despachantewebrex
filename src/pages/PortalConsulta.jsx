import React, { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ArrowLeft, Shield, Clock, MessageCircle, CheckCircle, AlertCircle, FileText, DollarSign, Car, User, Calendar, Phone, Mail, MapPin, XCircle, Paperclip, Upload, PenLine, Download } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Documentos',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

const STATUS_TIMELINE = [
  { key: 'criado', label: 'Processo Criado', icon: CheckCircle },
  { key: 'aguardando_docs', label: 'Documentação Recebida', icon: CheckCircle },
  { key: 'aguardando_taxas', label: 'Taxas Pagas', icon: CheckCircle },
  { key: 'em_andamento', label: 'Em Andamento', icon: Clock },
  { key: 'finalizado', label: 'Finalizado', icon: CheckCircle },
];

const STATUS_ORDER = ['aguardando_docs', 'aguardando_taxas', 'em_andamento', 'finalizado'];

function calcularTimeline(status, cobrancas, documentos) {
  const statusIndex = STATUS_ORDER.indexOf(status);
  return STATUS_TIMELINE.map((step, i) => {
    let concluido = false;
    let atual = false;
    if (status === 'cancelado') { concluido = i === 0; atual = false; }
    else if (i === 0) { concluido = true; }
    else if (i === 1) {
      const docsTodosRecebidos = documentos?.every(d => d.status === 'aprovado') && documentos?.length > 0;
      concluido = statusIndex >= 1 && docsTodosRecebidos;
      atual = statusIndex <= 1 && statusIndex >= 0;
    } else if (i === 2) {
      const taxasPagas = cobrancas?.every(c => c.status === 'pago') && cobrancas?.length > 0;
      concluido = statusIndex >= 2 && taxasPagas;
      atual = status === 'aguardando_taxas';
    } else if (i === 3) {
      concluido = statusIndex >= 2;
      atual = status === 'em_andamento';
    } else if (i === 4) {
      concluido = status === 'finalizado';
      atual = false;
    }
    return { ...step, concluido, atual };
  });
}

const TIPOS_PERMITIDOS = 'application/pdf,image/jpeg,image/jpg,image/png';
const TAMANHO_MAXIMO = 10 * 1024 * 1024; // 10MB

export default function PortalConsulta() {
  const { codigo } = useParams();
  const [searchParams] = useSearchParams();
  const cpfParam = searchParams.get('cpf');

  const [empresa, setEmpresa] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [processo, setProcesso] = useState(null);
  const [cliente, setCliente] = useState(null);
  const [veiculo, setVeiculo] = useState(null);
  const [tipoServico, setTipoServico] = useState(null);
  const [cobrancas, setCobrancas] = useState([]);
  const [notificacoes, setNotificacoes] = useState([]);
  const [responsavel, setResponsavel] = useState(null);
  const [assinaturas, setAssinaturas] = useState([]);

  // Upload state
  const [uploadingDocId, setUploadingDocId] = useState(null);
  const fileInputRef = useRef(null);

  // Assinatura state
  const [assinandoId, setAssinandoId] = useState(null);
  const [formAssinatura, setFormAssinatura] = useState({ nome: '', cpf: '' });

  // CPF state for direct URL access without cpf param
  const [cpfState, setCpfState] = useState(cpfParam || '');
  const [needCpf, setNeedCpf] = useState(!cpfParam);

  useEffect(() => { if (!needCpf) carregarDados(); }, [codigo, needCpf]);

  async function carregarDados() {
    setLoading(true);
    setErro('');
    try {
      const payload = { portal_token: codigo, cpf: cpfState.replace(/\D/g, '') };
      const res = await base44.functions.invoke('portalConsulta', payload);

      if (res.data?.error) { setErro(res.data.error); setLoading(false); return; }

      const data = res.data;
      setProcesso(data.processo);
      setCliente(data.cliente);
      setVeiculo(data.veiculo);
      setTipoServico(data.tipoServico);
      setCobrancas(data.cobrancas || []);
      setNotificacoes(data.notificacoes || []);
      setResponsavel(data.responsavel);
      setEmpresa(data.empresa);
      setAssinaturas(data.assinaturas || []);
    } catch (e) {
      const errorMsg = e?.response?.data?.error || e?.data?.error || e?.message || 'Erro ao carregar dados do processo.';
      setErro(errorMsg);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(doc) {
    const input = fileInputRef.current;
    if (!input) return;
    input.value = '';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (file.size > TAMANHO_MAXIMO) {
        toast.error('Arquivo excede o limite de 10MB.');
        return;
      }

      setUploadingDocId(doc.id);
      try {
        const reader = new FileReader();
        const base64 = await new Promise((resolve, reject) => {
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const res = await base44.functions.invoke('portalUploadDocumento', {
          documento_id: doc.id,
          processo_id: processo.id,
          portal_token: codigo,
          file_data: base64,
          file_name: file.name,
          file_type: file.type,
        });

        if (res.data?.error) {
          toast.error(res.data.error);
        } else {
          toast.success('Documento enviado com sucesso!');
          carregarDados();
        }
      } catch {
        toast.error('Erro ao enviar documento.');
      } finally {
        setUploadingDocId(null);
      }
    };
    input.click();
  }

  async function handleAssinar(assinaturaId) {
    if (!formAssinatura.nome.trim() || !formAssinatura.cpf.trim()) {
      toast.error('Preencha nome e CPF para assinar.');
      return;
    }

    try {
      const res = await base44.functions.invoke('portalAssinarDocumento', {
        assinatura_id: assinaturaId,
        processo_id: processo.id,
        portal_token: codigo,
        nome: formAssinatura.nome.trim(),
        cpf: formAssinatura.cpf.trim(),
      });

      if (res.data?.error) {
        toast.error(res.data.error);
      } else {
        toast.success('Documento assinado com sucesso!');
        setAssinandoId(null);
        setFormAssinatura({ nome: '', cpf: '' });
        carregarDados();
      }
    } catch {
      toast.error('Erro ao assinar documento.');
    }
  }

  const timeline = processo ? calcularTimeline(processo.status, cobrancas, processo.documentos) : [];
  const docsAprovados = (processo?.documentos || []).filter(d => d.status === 'aprovado');
  const docsPendentes = (processo?.documentos || []).filter(d => d.status === 'pendente');
  const docsEnviados = (processo?.documentos || []).filter(d => d.status === 'enviado');
  const docsRejeitados = (processo?.documentos || []).filter(d => d.status === 'rejeitado');
  const docsTotal = processo?.documentos?.length || 0;
  const docsConcluido = docsTotal > 0 ? Math.round((docsAprovados.length / docsTotal) * 100) : 0;
  const ultimaNotificacao = notificacoes[0];
  const whatsappNumero = (empresa?.whatsapp_numero || empresa?.telefone || '').replace(/\D/g, '');

  const assinaturasPendentes = assinaturas.filter(a => a.status === 'pendente' || a.status === 'visualizado');
  const assinaturasAssinadas = assinaturas.filter(a => a.status === 'assinado');
  const assinaturasRecusadas = assinaturas.filter(a => a.status === 'recusado');

  if (needCpf) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4">
        <div className="text-center max-w-sm w-full">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-blue-400" />
          </div>
          <h2 className="text-white text-lg font-bold mb-2">Validação de Acesso</h2>
          <p className="text-slate-400 text-sm mb-6">Informe seu CPF para acessar os detalhes do processo.</p>
          <form
            onSubmit={(e) => { e.preventDefault(); if (cpfState.replace(/\D/g, '').length === 11) { setNeedCpf(false); } }}
            className="space-y-3"
          >
            <input
              className="w-full h-12 text-base border border-white/10 rounded-lg px-4 bg-white/5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="000.000.000-00"
              value={cpfState}
              onChange={(e) => {
                const nums = e.target.value.replace(/\D/g, '').slice(0, 11);
                let f = nums;
                if (nums.length > 3) f = `${nums.slice(0, 3)}.${nums.slice(3)}`;
                if (nums.length > 6) f = `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6)}`;
                if (nums.length > 9) f = `${nums.slice(0, 3)}.${nums.slice(3, 6)}.${nums.slice(6, 9)}-${nums.slice(9)}`;
                setCpfState(f);
              }}
            />
            <button
              type="submit"
              className="w-full h-12 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium transition-colors disabled:opacity-50"
              disabled={cpfState.replace(/\D/g, '').length !== 11}
            >
              Acessar Processo
            </button>
          </form>
          {erro && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm mt-3">
              {erro}
            </div>
          )}
          <Link to="/portal" className="inline-flex items-center gap-2 text-blue-400 hover:text-blue-300 text-sm mt-4">
            <ArrowLeft className="w-4 h-4" /> Voltar para consulta
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400 text-sm">Carregando processo...</p>
        </div>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-white text-lg font-bold mb-2">Não foi possível consultar</h2>
          <p className="text-slate-400 text-sm mb-6">{erro}</p>
          <Link to="/portal" className="inline-flex items-center gap-2 text-blue-400 hover:text-blue-300 text-sm">
            <ArrowLeft className="w-4 h-4" /> Voltar para consulta
          </Link>
        </div>
      </div>
    );
  }

  if (!processo) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <input ref={fileInputRef} type="file" accept={TIPOS_PERMITIDOS} className="hidden" />
      {/* Header */}
      <header className="border-b border-white/10 sticky top-0 z-10 bg-slate-900/80 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/portal" className="text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-2">
              {empresa?.logo_url ? (
                <img src={empresa.logo_url} alt="" className="h-8 w-8 rounded-lg object-cover" />
              ) : (
                <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center">
                  <Shield className="w-4 h-4 text-white" />
                </div>
              )}
              <span className="text-white font-semibold text-sm hidden sm:inline">{empresa?.nome_empresa || 'Portal'}</span>
            </div>
          </div>
          {whatsappNumero && (
            <a
              href={`https://wa.me/${whatsappNumero}?text=${encodeURIComponent(`Olá! Gostaria de informações sobre o processo ${processo.numero || codigo}.`)}`}
              target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white text-sm font-medium transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Falar com despachante</span>
              <span className="sm:hidden">WhatsApp</span>
            </a>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Status Banner */}
        <div className={`rounded-xl p-5 border ${processo.status === 'finalizado' ? 'bg-emerald-500/10 border-emerald-500/20' :
          processo.status === 'cancelado' ? 'bg-red-500/10 border-red-500/20' :
          'bg-blue-500/10 border-blue-500/20'}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Processo</p>
              <h1 className="text-xl sm:text-2xl font-bold text-white mb-1">{processo.numero || `#${codigo}`}</h1>
              <p className="text-sm text-slate-300">{tipoServico?.nome || 'Serviço'}</p>
            </div>
            <span className={`px-3 py-1.5 rounded-full text-sm font-semibold ${processo.status === 'finalizado' ? 'bg-emerald-500/20 text-emerald-300' :
              processo.status === 'cancelado' ? 'bg-red-500/20 text-red-300' :
              processo.status === 'em_andamento' ? 'bg-blue-500/20 text-blue-300' :
              processo.status === 'aguardando_taxas' ? 'bg-yellow-500/20 text-yellow-300' :
              'bg-orange-500/20 text-orange-300'}`}>
              {STATUS_LABELS[processo.status] || processo.status}
            </span>
          </div>
        </div>

        {/* Timeline */}
        <div className="bg-white/5 rounded-xl border border-white/10 p-5">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-400" /> Linha do Tempo
          </h3>
          <div className="space-y-0">
            {timeline.map((step, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center ${step.concluido ? 'bg-emerald-500 text-white' :
                    step.atual ? 'bg-blue-500 text-white' : 'bg-white/10 text-slate-500'}`}>
                    {step.concluido ? <CheckCircle className="w-4 h-4" /> : <step.icon className="w-4 h-4" />}
                  </div>
                  {i < timeline.length - 1 && (
                    <div className={`w-0.5 flex-1 min-h-[20px] ${step.concluido ? 'bg-emerald-500' : 'bg-white/10'}`} />
                  )}
                </div>
                <div className={`pb-5 ${step.concluido ? '' : 'opacity-60'}`}>
                  <p className={`text-sm font-medium ${step.concluido ? 'text-white' : 'text-slate-400'}`}>{step.label}</p>
                  {step.atual && !step.concluido && <p className="text-xs text-blue-400 mt-0.5">Etapa atual</p>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Informações Gerais */}
        <div className="bg-white/5 rounded-xl border border-white/10 p-5">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-400" /> Informações Gerais
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <InfoItem label="Abertura" value={processo.created_date ? format(parseISO(processo.created_date), 'dd/MM/yyyy') : '—'} />
            <InfoItem label="Última Atualização" value={processo.updated_date ? format(parseISO(processo.updated_date), 'dd/MM/yyyy') : '—'} />
            <InfoItem label="Responsável" value={responsavel?.full_name || '—'} />
            {processo.prazo_estimado && <InfoItem label="Prazo Estimado" value={format(parseISO(processo.prazo_estimado), 'dd/MM/yyyy')} />}
            {processo.valor_cobrado !== undefined && <InfoItem label="Valor Total" value={`R$ ${Number(processo.valor_cobrado).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} />}
          </div>
        </div>

        {/* Veículo */}
        {veiculo && (
          <div className="bg-white/5 rounded-xl border border-white/10 p-5">
            <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
              <Car className="w-4 h-4 text-blue-400" /> Dados do Veículo
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <InfoItem label="Placa" value={veiculo.placa} />
              <InfoItem label="Marca" value={veiculo.marca} />
              <InfoItem label="Modelo" value={veiculo.modelo} />
              <InfoItem label="Ano" value={veiculo.ano} />
            </div>
          </div>
        )}

        {/* 📁 Documentos */}
        <div className="bg-white/5 rounded-xl border border-white/10 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-semibold text-sm flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-400" /> Meus Documentos
            </h3>
            {docsTotal > 0 && (
              <div className="flex items-center gap-2">
                <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${docsConcluido}%` }} />
                </div>
                <span className="text-xs text-slate-400 font-medium">{docsConcluido}%</span>
              </div>
            )}
          </div>
          {docsTotal === 0 ? (
            <p className="text-slate-500 text-sm">Nenhum documento registrado.</p>
          ) : (
            <div className="space-y-3">
              {docsAprovados.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-emerald-400 mb-2">✓ Aprovados ({docsAprovados.length})</p>
                  <div className="space-y-1">
                    {docsAprovados.map((doc, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm text-slate-300">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                        {doc.nome}
                        {doc.file_url && (
                          <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="ml-auto text-xs text-blue-400 hover:underline flex items-center gap-1">
                            <Download className="w-3 h-3" /> Ver
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {docsEnviados.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-blue-400 mb-2">📎 Enviados — Aguardando Aprovação ({docsEnviados.length})</p>
                  <div className="space-y-1">
                    {docsEnviados.map((doc, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm text-slate-300">
                        <Paperclip className="w-3.5 h-3.5 text-blue-400" />
                        {doc.nome}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {docsPendentes.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-orange-400 mb-2">⏳ Pendentes ({docsPendentes.length})</p>
                  <div className="space-y-1">
                    {docsPendentes.map((doc, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm text-slate-400 p-2 rounded-lg bg-orange-500/5 border border-orange-500/10">
                        <Clock className="w-3.5 h-3.5 text-orange-400 flex-shrink-0" />
                        <span className="flex-1">{doc.nome}</span>
                        {doc.obrigatorio && <span className="text-[10px] text-orange-500 font-medium">(obrigatório)</span>}
                        {doc.id && (
                          <button
                            onClick={() => handleUpload(doc)}
                            disabled={uploadingDocId === doc.id}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors disabled:opacity-50"
                          >
                            {uploadingDocId === doc.id ? (
                              <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                              <Upload className="w-3 h-3" />
                            )}
                            Enviar
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {docsRejeitados.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-red-400 mb-2">❌ Rejeitados ({docsRejeitados.length})</p>
                  <div className="space-y-1">
                    {docsRejeitados.map((doc, i) => (
                      <div key={i} className="p-2.5 rounded-lg bg-red-500/5 border border-red-500/10">
                        <div className="flex items-center gap-2 text-sm text-slate-400">
                          <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                          <span className="flex-1">{doc.nome}</span>
                          {doc.id && (
                            <button
                              onClick={() => handleUpload(doc)}
                              disabled={uploadingDocId === doc.id}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors disabled:opacity-50"
                            >
                              {uploadingDocId === doc.id ? (
                                <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              ) : (
                                <Upload className="w-3 h-3" />
                              )}
                              Reenviar
                            </button>
                          )}
                        </div>
                        {doc.motivo_rejeicao && (
                          <p className="text-xs text-red-400/70 mt-1.5 ml-5.5">Motivo: {doc.motivo_rejeicao}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ✍ Assinaturas */}
        {assinaturas.length > 0 && (
          <div className="bg-white/5 rounded-xl border border-white/10 p-5">
            <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
              <PenLine className="w-4 h-4 text-purple-400" /> Assinaturas
            </h3>
            <div className="space-y-3">
              {assinaturasPendentes.map((a, i) => (
                <div key={i} className="p-3 rounded-lg bg-purple-500/5 border border-purple-500/10">
                  <div className="flex items-center gap-2 mb-1">
                    <PenLine className="w-4 h-4 text-purple-400" />
                    <span className="text-sm font-medium text-white">{a.documento_nome}</span>
                    <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full">Pendente</span>
                  </div>
                  {assinandoId === a.id ? (
                    <div className="mt-3 space-y-2">
                      <input
                        className="w-full h-9 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white placeholder:text-slate-500"
                        placeholder="Nome completo"
                        value={formAssinatura.nome}
                        onChange={e => setFormAssinatura(prev => ({ ...prev, nome: e.target.value }))}
                      />
                      <input
                        className="w-full h-9 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white placeholder:text-slate-500"
                        placeholder="CPF (somente números)"
                        value={formAssinatura.cpf}
                        onChange={e => setFormAssinatura(prev => ({ ...prev, cpf: e.target.value }))}
                      />
                      <p className="text-xs text-slate-400 italic">Declaro que estou de acordo com este documento.</p>
                      <div className="flex gap-2 mt-2">
                        <button
                          onClick={() => handleAssinar(a.id)}
                          className="flex-1 px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors"
                        >
                          ✍ Assinar Documento
                        </button>
                        <button
                          onClick={() => { setAssinandoId(null); setFormAssinatura({ nome: '', cpf: '' }); }}
                          className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 text-sm transition-colors"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setAssinandoId(a.id)}
                      className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium transition-colors"
                    >
                      <PenLine className="w-3 h-3" /> Assinar
                    </button>
                  )}
                </div>
              ))}
              {assinaturasAssinadas.map((a, i) => (
                <div key={i} className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                  <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span className="text-sm text-slate-300">{a.documento_nome}</span>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full ml-auto">Assinado</span>
                </div>
              ))}
              {assinaturasRecusadas.map((a, i) => (
                <div key={i} className="flex items-center gap-2 p-3 rounded-lg bg-red-500/5 border border-red-500/10">
                  <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                  <span className="text-sm text-slate-400">{a.documento_nome}</span>
                  <span className="text-[10px] bg-red-500/20 text-red-300 px-2 py-0.5 rounded-full ml-auto">Recusado</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Taxas e Pagamentos */}
        <div className="bg-white/5 rounded-xl border border-white/10 p-5">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-blue-400" /> Taxas e Pagamentos
          </h3>
          {cobrancas.length === 0 ? (
            <p className="text-slate-500 text-sm">Nenhuma cobrança registrada.</p>
          ) : (
            <div className="space-y-2">
              {cobrancas.map((c, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-white/5">
                  <div>
                    <p className="text-sm text-white font-medium">{c.descricao || `Cobrança #${i + 1}`}</p>
                    {c.vencimento && <p className="text-xs text-slate-400">Vencimento: {format(parseISO(c.vencimento), 'dd/MM/yyyy')}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-white">R$ {Number(c.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${c.status === 'pago' ? 'bg-emerald-500/20 text-emerald-300' :
                      c.status === 'vencido' ? 'bg-red-500/20 text-red-300' :
                      c.status === 'cancelado' ? 'bg-slate-500/20 text-slate-400' :
                      'bg-yellow-500/20 text-yellow-300'}`}>
                      {c.status === 'pago' ? 'Pago' : c.status === 'vencido' ? 'Vencido' : c.status === 'cancelado' ? 'Cancelado' : 'Pendente'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Comunicação */}
        {ultimaNotificacao && (
          <div className="bg-white/5 rounded-xl border border-white/10 p-5">
            <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-blue-400" /> Última Comunicação
            </h3>
            <div className="p-3 rounded-lg bg-blue-500/5 border border-blue-500/10">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs text-slate-400">{ultimaNotificacao.data_envio ? format(parseISO(ultimaNotificacao.data_envio), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : ''}</p>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-400 capitalize">{ultimaNotificacao.modo_envio || 'manual'}</span>
              </div>
              <p className="text-sm text-slate-300">{ultimaNotificacao.mensagem_enviada?.length > 200 ? ultimaNotificacao.mensagem_enviada.slice(0, 200) + '...' : ultimaNotificacao.mensagem_enviada}</p>
            </div>
          </div>
        )}

        {/* Contato */}
        <div className="bg-white/5 rounded-xl border border-white/10 p-5 text-center">
          <p className="text-slate-400 text-sm mb-4">Precisa de ajuda? Fale diretamente com seu despachante.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {whatsappNumero && (
              <a href={`https://wa.me/${whatsappNumero}?text=${encodeURIComponent(`Olá! Gostaria de informações sobre o processo ${processo.numero || codigo}.`)}`}
                target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white font-semibold transition-colors">
                <MessageCircle className="w-5 h-5" /> Falar com meu despachante
              </a>
            )}
            {empresa?.telefone && (
              <a href={`tel:${empresa.telefone.replace(/\D/g, '')}`}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors">
                <Phone className="w-5 h-5" /> Ligar
              </a>
            )}
          </div>
        </div>

        {/* Empresa Info */}
        {empresa && (
          <div className="bg-white/5 rounded-xl border border-white/10 p-5">
            <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
              {empresa.logo_url ? (
                <img src={empresa.logo_url} alt="" className="h-12 w-12 rounded-xl object-cover" />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-blue-600 flex items-center justify-center flex-shrink-0">
                  <Shield className="w-6 h-6 text-white" />
                </div>
              )}
              <div>
                <p className="text-white font-semibold">{empresa.nome_empresa || 'Despachante'}</p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-3 mt-1 text-xs text-slate-400">
                  {empresa.telefone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {empresa.telefone}</span>}
                  {empresa.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {empresa.email}</span>}
                  {empresa.endereco && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {empresa.endereco}</span>}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-white/5 py-4 text-center text-xs text-slate-600 mt-8">
        <Link to="/portal" className="hover:text-slate-400 transition-colors">Nova consulta</Link>
        {empresa?.nome_empresa && <span className="mx-2">—</span>}
        {empresa?.nome_empresa && <span>{empresa.nome_empresa}</span>}
      </footer>
    </div>
  );
}

function InfoItem({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-500 mb-0.5">{label}</p>
      <p className="text-sm text-white font-medium">{value || '—'}</p>
    </div>
  );
}