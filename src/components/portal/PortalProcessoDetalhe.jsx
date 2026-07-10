import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Clock, CheckCircle, FileText, DollarSign, Car, XCircle, Paperclip, Upload, PenLine, Download, AlertCircle } from 'lucide-react';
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

const TIPOS_PERMITIDOS = 'application/pdf,image/jpeg,image/jpg,image/png';
const TAMANHO_MAXIMO = 10 * 1024 * 1024;

function calcularTimeline(status, cobrancas, documentos) {
  const statusIndex = STATUS_ORDER.indexOf(status);
  return STATUS_TIMELINE.map((step, i) => {
    let concluido = false, atual = false;
    if (status === 'cancelado') { concluido = i === 0; }
    else if (i === 0) { concluido = true; }
    else if (i === 1) {
      const docsOk = documentos?.every(d => d.status === 'aprovado') && documentos?.length > 0;
      concluido = statusIndex >= 1 && docsOk;
      atual = statusIndex <= 1;
    } else if (i === 2) {
      const taxasPagas = cobrancas?.every(c => c.status === 'pago') && cobrancas?.length > 0;
      concluido = statusIndex >= 2 && taxasPagas;
      atual = status === 'aguardando_taxas';
    } else if (i === 3) { concluido = statusIndex >= 2; atual = status === 'em_andamento'; }
    else if (i === 4) { concluido = status === 'finalizado'; }
    return { ...step, concluido, atual };
  });
}

function InfoItem({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-500 mb-0.5">{label}</p>
      <p className="text-sm text-white font-medium">{value || '—'}</p>
    </div>
  );
}

export default function PortalProcessoDetalhe({ processo, portalToken, onReload }) {
  const [uploadingDocId, setUploadingDocId] = useState(null);
  const [assinandoId, setAssinandoId] = useState(null);
  const [formAssinatura, setFormAssinatura] = useState({ nome: '', cpf: '' });
  const fileInputRef = useRef(null);

  const cobrancas = processo.cobrancas || [];
  const documentos = processo.documentos || [];
  const assinaturas = processo.assinaturas || [];
  const veiculo = processo.veiculo;
  const timeline = calcularTimeline(processo.status, cobrancas, documentos);

  const docsAprovados = documentos.filter(d => d.status === 'aprovado');
  const docsPendentes = documentos.filter(d => d.status === 'pendente');
  const docsEnviados = documentos.filter(d => d.status === 'enviado');
  const docsRejeitados = documentos.filter(d => d.status === 'rejeitado');
  const docsTotal = documentos.length;
  const docsConcluido = docsTotal > 0 ? Math.round((docsAprovados.length / docsTotal) * 100) : 0;

  const assinaturasPendentes = assinaturas.filter(a => a.status === 'pendente' || a.status === 'visualizado');
  const assinaturasAssinadas = assinaturas.filter(a => a.status === 'assinado');

  async function handleUpload(doc) {
    const input = fileInputRef.current;
    if (!input) return;
    input.value = '';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > TAMANHO_MAXIMO) { toast.error('Arquivo excede o limite de 10MB.'); return; }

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
          portal_token: portalToken,
          file_data: base64,
          file_name: file.name,
          file_type: file.type,
        });

        if (res.data?.error) toast.error(res.data.error);
        else { toast.success('Documento enviado!'); onReload(); }
      } catch { toast.error('Erro ao enviar documento.'); }
      finally { setUploadingDocId(null); }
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
        portal_token: portalToken,
        nome: formAssinatura.nome.trim(),
        cpf: formAssinatura.cpf.trim(),
      });
      if (res.data?.error) toast.error(res.data.error);
      else { toast.success('Documento assinado!'); setAssinandoId(null); setFormAssinatura({ nome: '', cpf: '' }); onReload(); }
    } catch { toast.error('Erro ao assinar documento.'); }
  }

  return (
    <>
      <input ref={fileInputRef} type="file" accept={TIPOS_PERMITIDOS} className="hidden" />

      {/* Status Banner */}
      <div className={`rounded-xl p-5 border ${
        processo.status === 'finalizado' ? 'bg-emerald-500/10 border-emerald-500/20' :
        processo.status === 'cancelado' ? 'bg-red-500/10 border-red-500/20' :
        'bg-blue-500/10 border-blue-500/20'}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Processo</p>
            <h2 className="text-lg font-bold text-white">{processo.numero}</h2>
            <p className="text-sm text-slate-300">{processo.tipo_servico?.nome || 'Serviço'}</p>
          </div>
          <span className={`px-3 py-1.5 rounded-full text-sm font-semibold ${
            processo.status === 'finalizado' ? 'bg-emerald-500/20 text-emerald-300' :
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
                <div className={`w-7 h-7 rounded-full flex items-center justify-center ${
                  step.concluido ? 'bg-emerald-500 text-white' :
                  step.atual ? 'bg-blue-500 text-white' : 'bg-white/10 text-slate-500'}`}>
                  {step.concluido ? <CheckCircle className="w-4 h-4" /> : <step.icon className="w-4 h-4" />}
                </div>
                {i < timeline.length - 1 && <div className={`w-0.5 flex-1 min-h-[20px] ${step.concluido ? 'bg-emerald-500' : 'bg-white/10'}`} />}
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
          <FileText className="w-4 h-4 text-blue-400" /> Informações
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <InfoItem label="Abertura" value={processo.created_date ? format(parseISO(processo.created_date), 'dd/MM/yyyy') : '—'} />
          <InfoItem label="Atualização" value={processo.updated_date ? format(parseISO(processo.updated_date), 'dd/MM/yyyy') : '—'} />
          <InfoItem label="Responsável" value={processo.responsavel?.full_name || '—'} />
          {processo.prazo_estimado && <InfoItem label="Prazo" value={format(parseISO(processo.prazo_estimado), 'dd/MM/yyyy')} />}
          {processo.valor_cobrado !== undefined && <InfoItem label="Valor" value={`R$ ${Number(processo.valor_cobrado).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} />}
        </div>
      </div>

      {/* Veículo */}
      {veiculo && (
        <div className="bg-white/5 rounded-xl border border-white/10 p-5">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <Car className="w-4 h-4 text-blue-400" /> Veículo
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <InfoItem label="Placa" value={veiculo.placa} />
            <InfoItem label="Marca" value={veiculo.marca} />
            <InfoItem label="Modelo" value={veiculo.modelo} />
            <InfoItem label="Ano" value={veiculo.ano} />
          </div>
        </div>
      )}

      {/* Documentos */}
      <div className="bg-white/5 rounded-xl border border-white/10 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold text-sm flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-400" /> Documentos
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
        {docsTotal === 0 ? <p className="text-slate-500 text-sm">Nenhum documento registrado.</p> : (
          <div className="space-y-3">
            {docsAprovados.length > 0 && (
              <div>
                <p className="text-xs font-medium text-emerald-400 mb-2">✓ Aprovados ({docsAprovados.length})</p>
                {docsAprovados.map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-slate-300 mb-1">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> {doc.nome}
                    {doc.file_url && <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="ml-auto text-xs text-blue-400 hover:underline flex items-center gap-1"><Download className="w-3 h-3" /> Ver</a>}
                  </div>
                ))}
              </div>
            )}
            {docsEnviados.length > 0 && (
              <div>
                <p className="text-xs font-medium text-blue-400 mb-2">📎 Enviados ({docsEnviados.length})</p>
                {docsEnviados.map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-slate-300 mb-1">
                    <Paperclip className="w-3.5 h-3.5 text-blue-400" /> {doc.nome}
                  </div>
                ))}
              </div>
            )}
            {docsPendentes.length > 0 && (
              <div>
                <p className="text-xs font-medium text-orange-400 mb-2">⏳ Pendentes ({docsPendentes.length})</p>
                {docsPendentes.map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-slate-400 p-2 rounded-lg bg-orange-500/5 border border-orange-500/10 mb-1">
                    <Clock className="w-3.5 h-3.5 text-orange-400 flex-shrink-0" />
                    <span className="flex-1">{doc.nome}</span>
                    {doc.obrigatorio && <span className="text-[10px] text-orange-500 font-medium">(obrigatório)</span>}
                    {doc.id && (
                      <button onClick={() => handleUpload(doc)} disabled={uploadingDocId === doc.id}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors disabled:opacity-50">
                        {uploadingDocId === doc.id ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Upload className="w-3 h-3" />} Enviar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {docsRejeitados.length > 0 && (
              <div>
                <p className="text-xs font-medium text-red-400 mb-2">❌ Rejeitados ({docsRejeitados.length})</p>
                {docsRejeitados.map((doc, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-red-500/5 border border-red-500/10 mb-1">
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                      <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
                      <span className="flex-1">{doc.nome}</span>
                      {doc.id && (
                        <button onClick={() => handleUpload(doc)} disabled={uploadingDocId === doc.id}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors disabled:opacity-50">
                          {uploadingDocId === doc.id ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Upload className="w-3 h-3" />} Reenviar
                        </button>
                      )}
                    </div>
                    {doc.motivo_rejeicao && <p className="text-xs text-red-400/70 mt-1.5 ml-5">Motivo: {doc.motivo_rejeicao}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Assinaturas */}
      {assinaturas.length > 0 && (
        <div className="bg-white/5 rounded-xl border border-white/10 p-5">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <PenLine className="w-4 h-4 text-purple-400" /> Assinaturas
          </h3>
          <div className="space-y-3">
            {assinaturasPendentes.map(a => (
              <div key={a.id} className="p-3 rounded-lg bg-purple-500/5 border border-purple-500/10">
                <div className="flex items-center gap-2 mb-1">
                  <PenLine className="w-4 h-4 text-purple-400" />
                  <span className="text-sm font-medium text-white">{a.documento_nome}</span>
                  <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full">Pendente</span>
                </div>
                {a.file_url && (
                  <a href={a.file_url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-400 hover:underline flex items-center gap-1 mb-2">
                    <Download className="w-3 h-3" /> Visualizar documento
                  </a>
                )}
                {assinandoId === a.id ? (
                  <div className="mt-3 space-y-2">
                    <input className="w-full h-9 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white placeholder:text-slate-500" placeholder="Nome completo" value={formAssinatura.nome}
                      onChange={e => setFormAssinatura(prev => ({ ...prev, nome: e.target.value }))} />
                    <input className="w-full h-9 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white placeholder:text-slate-500" placeholder="CPF (somente números)" value={formAssinatura.cpf}
                      onChange={e => setFormAssinatura(prev => ({ ...prev, cpf: e.target.value }))} />
                    <p className="text-xs text-slate-400 italic">Declaro que estou de acordo com este documento.</p>
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => handleAssinar(a.id)} className="flex-1 px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors">✍ Assinar Documento</button>
                      <button onClick={() => { setAssinandoId(null); setFormAssinatura({ nome: '', cpf: '' }); }} className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 text-sm transition-colors">Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setAssinandoId(a.id)} className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium transition-colors">
                    <PenLine className="w-3 h-3" /> Assinar
                  </button>
                )}
              </div>
            ))}
            {assinaturasAssinadas.map(a => (
              <div key={a.id} className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span className="text-sm text-slate-300">{a.documento_nome}</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full ml-auto">Assinado</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cobranças */}
      <div className="bg-white/5 rounded-xl border border-white/10 p-5">
        <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-blue-400" /> Taxas e Pagamentos
        </h3>
        {cobrancas.length === 0 ? <p className="text-slate-500 text-sm">Nenhuma cobrança registrada.</p> : (
          <div className="space-y-2">
            {cobrancas.map((c, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-white/5">
                <div>
                  <p className="text-sm text-white font-medium">{c.descricao || `Cobrança #${i + 1}`}</p>
                  {c.vencimento && <p className="text-xs text-slate-400">Vencimento: {format(parseISO(c.vencimento), 'dd/MM/yyyy')}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-white">R$ {Number(c.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    c.status === 'pago' ? 'bg-emerald-500/20 text-emerald-300' :
                    c.status === 'vencido' ? 'bg-red-500/20 text-red-300' :
                    c.status === 'cancelado' ? 'bg-slate-500/20 text-slate-400' : 'bg-yellow-500/20 text-yellow-300'}`}>
                    {c.status === 'pago' ? 'Pago' : c.status === 'vencido' ? 'Vencido' : c.status === 'cancelado' ? 'Cancelado' : 'Pendente'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}