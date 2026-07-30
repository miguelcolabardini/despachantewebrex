import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Clock, CheckCircle, FileText, DollarSign, Car, XCircle, Paperclip, Upload, PenLine, Download, AlertCircle, ChevronRight } from 'lucide-react';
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

const STATUS_DESCRICAO = {
  aguardando_docs: 'Estamos aguardando você enviar os documentos necessários para dar continuidade.',
  em_andamento: 'Seu processo está sendo tramitado junto ao órgão competente.',
  aguardando_taxas: 'Existem taxas a serem pagas para prosseguir com o atendimento.',
  finalizado: 'Seu processo foi concluído! O documento está pronto para retirada.',
  cancelado: 'Este processo foi cancelado. Entre em contato para mais informações.',
};

const STATUS_STYLE = {
  aguardando_docs: { bg: 'bg-orange-500', text: 'text-orange-400', bgLight: 'bg-orange-500/10', border: 'border-orange-500/30', glow: 'shadow-orange-500/20' },
  em_andamento: { bg: 'bg-blue-500', text: 'text-blue-400', bgLight: 'bg-blue-500/10', border: 'border-blue-500/30', glow: 'shadow-blue-500/20' },
  aguardando_taxas: { bg: 'bg-amber-500', text: 'text-amber-400', bgLight: 'bg-amber-500/10', border: 'border-amber-500/30', glow: 'shadow-amber-500/20' },
  finalizado: { bg: 'bg-emerald-500', text: 'text-emerald-400', bgLight: 'bg-emerald-500/10', border: 'border-emerald-500/30', glow: 'shadow-emerald-500/20' },
  cancelado: { bg: 'bg-red-500', text: 'text-red-400', bgLight: 'bg-red-500/10', border: 'border-red-500/30', glow: 'shadow-red-500/20' },
};

const STATUS_TIMELINE = [
  { key: 'criado', label: 'Processo Criado', short: 'Criado' },
  { key: 'aguardando_docs', label: 'Documentação', short: 'Documentos' },
  { key: 'aguardando_taxas', label: 'Pagamento de Taxas', short: 'Taxas' },
  { key: 'em_andamento', label: 'Em Andamento', short: 'Andamento' },
  { key: 'finalizado', label: 'Finalizado', short: 'Concluído' },
];

const STATUS_ORDER = ['aguardando_docs', 'aguardando_taxas', 'em_andamento', 'finalizado'];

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

function calcularProgresso(status, cobrancas, documentos) {
  if (status === 'finalizado') return 100;
  if (status === 'cancelado') return 0;
  const idx = STATUS_ORDER.indexOf(status);
  let base = idx === -1 ? 10 : (idx / STATUS_ORDER.length) * 100;
  if (status === 'aguardando_docs' && documentos?.length > 0) {
    const aprov = documentos.filter(d => d.status === 'aprovado').length;
    base += (aprov / documentos.length) * 15;
  }
  if (status === 'aguardando_taxas' && cobrancas?.length > 0) {
    const pagas = cobrancas.filter(c => c.status === 'pago').length;
    base += (pagas / cobrancas.length) * 15;
  }
  return Math.min(Math.round(base), 95);
}

function InfoItem({ label, value, icon: Icon }) {
  return (
    <div className="flex items-start gap-2.5">
      {Icon && <Icon className="w-4 h-4 text-slate-500 mt-0.5 flex-shrink-0" />}
      <div className="min-w-0">
        <p className="text-xs text-slate-500 mb-0.5">{label}</p>
        <p className="text-sm text-white font-semibold truncate">{value || '—'}</p>
      </div>
    </div>
  );
}

export default function PortalProcessoDetalhe({ processo, portalToken, onReload }) {
  const [uploadDocId, setUploadDocId] = useState(null);
  const [arquivo, setArquivo] = useState(null);
  const [enviandoId, setEnviandoId] = useState(null);
  const [assinandoId, setAssinandoId] = useState(null);
  const [formAssinatura, setFormAssinatura] = useState({ nome: '', cpf: '' });

  const cobrancas = processo.cobrancas || [];
  const documentos = processo.documentos || [];
  const assinaturas = processo.assinaturas || [];
  const veiculo = processo.veiculo;
  const timeline = calcularTimeline(processo.status, cobrancas, documentos);
  const progresso = calcularProgresso(processo.status, cobrancas, documentos);
  const style = STATUS_STYLE[processo.status] || STATUS_STYLE.em_andamento;
  const currentStepIndex = timeline.findIndex(s => s.atual);

  const docsAprovados = documentos.filter(d => d.status === 'aprovado');
  const docsPendentes = documentos.filter(d => d.status === 'pendente');
  const docsEnviados = documentos.filter(d => d.status === 'enviado');
  const docsRejeitados = documentos.filter(d => d.status === 'rejeitado');
  const docsTotal = documentos.length;
  const docsConcluido = docsTotal > 0 ? Math.round((docsAprovados.length / docsTotal) * 100) : 0;

  const assinaturasPendentes = assinaturas.filter(a => a.status === 'pendente' || a.status === 'visualizado');
  const assinaturasAssinadas = assinaturas.filter(a => a.status === 'assinado');

  function selecionarArquivo(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    const permitidos = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!permitidos.includes(f.type)) { toast.error('Formato não permitido. Use PDF, JPG ou PNG.'); return; }
    if (f.size > 10 * 1024 * 1024) { toast.error('Arquivo excede o limite de 10MB.'); return; }
    setArquivo(f);
  }

  function fileParaBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        resolve(result.split(',')[1]);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handleEnviarArquivo(doc) {
    if (!arquivo) { toast.error('Selecione um arquivo.'); return; }
    setEnviandoId(doc.id);
    try {
      const base64 = await fileParaBase64(arquivo);
      const res = await base44.functions.invoke('portalUploadDocumento', {
        documento_id: doc.id,
        processo_id: processo.id,
        portal_token: portalToken,
        file_data: base64,
        file_name: arquivo.name,
        file_type: arquivo.type,
      });
      if (res.data?.error) toast.error(res.data.error);
      else { toast.success('Documento enviado!'); setUploadDocId(null); setArquivo(null); onReload(); }
    } catch { toast.error('Erro ao enviar arquivo.'); }
    finally { setEnviandoId(null); }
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
      {/* === STATUS HERO — grande e impossível de ignorar === */}
      <div className={`relative overflow-hidden rounded-2xl border ${style.border} ${style.bgLight} p-6 sm:p-8`}>
        <div className={`absolute -top-12 -right-12 w-40 h-40 rounded-full ${style.bg} opacity-10 blur-2xl`} />

        <div className="relative flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
          {/* Ícone grande */}
          <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl ${style.bg} flex items-center justify-center shadow-lg ${style.glow} flex-shrink-0`}>
            {processo.status === 'finalizado' ? <CheckCircle className="w-9 h-9 sm:w-10 sm:h-10 text-white" /> :
             processo.status === 'cancelado' ? <XCircle className="w-9 h-9 sm:w-10 sm:h-10 text-white" /> :
             processo.status === 'aguardando_docs' ? <FileText className="w-9 h-9 sm:w-10 sm:h-10 text-white" /> :
             processo.status === 'aguardando_taxas' ? <DollarSign className="w-9 h-9 sm:w-10 sm:h-10 text-white" /> :
             <Clock className="w-9 h-9 sm:w-10 sm:h-10 text-white" />}
          </div>

          {/* Texto do status */}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-1">
              Status Atual
            </p>
            <h2 className={`text-2xl sm:text-3xl font-extrabold ${style.text} leading-tight mb-1`}>
              {STATUS_LABELS[processo.status] || processo.status}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {STATUS_DESCRICAO[processo.status]}
            </p>
          </div>
        </div>

        {/* Barra de progresso */}
        {processo.status !== 'cancelado' && (
          <div className="relative mt-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Progresso geral</span>
              <span className={`text-2xl font-extrabold ${style.text}`}>{progresso}%</span>
            </div>
            <div className="h-3 bg-white/10 rounded-full overflow-hidden">
              <div className={`h-full ${style.bg} rounded-full transition-all duration-700 ease-out shadow-lg ${style.glow}`}
                   style={{ width: `${progresso}%` }} />
            </div>
          </div>
        )}
      </div>

      {/* === TIMELINE HORIZONTAL (desktop) / VERTICAL (mobile) === */}
      <div className="bg-white/5 rounded-2xl border border-white/10 p-5 sm:p-6">
        <h3 className="text-white font-bold text-base mb-5 flex items-center gap-2">
          <Clock className="w-5 h-5 text-blue-400" /> Etapas do Processo
        </h3>

        {/* Desktop: timeline horizontal */}
        <div className="hidden sm:block">
          <div className="flex items-start justify-between relative">
            {/* Linha de fundo */}
            <div className="absolute top-4 left-4 right-4 h-0.5 bg-white/10 rounded-full" />
            {/* Linha de progresso */}
            <div className="absolute top-4 left-4 h-0.5 bg-emerald-500 rounded-full transition-all duration-700"
                 style={{ width: `calc(${(currentStepIndex >= 0 ? currentStepIndex : 0) / (timeline.length - 1) * 100}% - ${currentStepIndex >= 0 ? '16px' : '0px'})` }} />

            {timeline.map((step, i) => (
              <div key={i} className="flex flex-col items-center relative z-10" style={{ width: `${100 / timeline.length}%` }}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 ${
                  step.concluido ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30' :
                  step.atual ? `${style.bg} text-white shadow-lg ${style.glow} ring-4 ring-white/10` :
                  'bg-white/10 text-slate-500'
                }`}>
                  {step.concluido ? <CheckCircle className="w-4 h-4" /> : <div className="w-2 h-2 rounded-full bg-current" />}
                </div>
                <p className={`text-xs font-medium mt-2 text-center ${step.concluido || step.atual ? 'text-white' : 'text-slate-500'}`}>
                  {step.short}
                </p>
                {step.atual && (
                  <p className="text-[10px] text-blue-400 font-bold mt-0.5 uppercase tracking-wide">Atual</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Mobile: timeline vertical */}
        <div className="sm:hidden space-y-0">
          {timeline.map((step, i) => (
            <div key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                  step.concluido ? 'bg-emerald-500 text-white' :
                  step.atual ? `${style.bg} text-white ring-4 ring-white/10` :
                  'bg-white/10 text-slate-500'
                }`}>
                  {step.concluido ? <CheckCircle className="w-4 h-4" /> : <div className="w-2 h-2 rounded-full bg-current" />}
                </div>
                {i < timeline.length - 1 && <div className={`w-0.5 flex-1 min-h-[24px] ${step.concluido ? 'bg-emerald-500' : 'bg-white/10'}`} />}
              </div>
              <div className={`pb-4 ${step.concluido || step.atual ? '' : 'opacity-50'}`}>
                <p className={`text-sm font-semibold ${step.concluido || step.atual ? 'text-white' : 'text-slate-400'}`}>{step.label}</p>
                {step.atual && <p className="text-xs text-blue-400 font-bold mt-0.5">⚡ Etapa atual</p>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* === INFORMAÇÕES RÁPIDAS === */}
      <div className="bg-white/5 rounded-2xl border border-white/10 p-5 sm:p-6">
        <h3 className="text-white font-bold text-base mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-400" /> Informações do Processo
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <InfoItem label="Protocolo" value={`#${processo.numero || processo.id.slice(-6).toUpperCase()}`} />
          <InfoItem label="Serviço" value={processo.tipo_servico?.nome || '—'} />
          <InfoItem label="Abertura" value={processo.created_date ? format(parseISO(processo.created_date), 'dd/MM/yyyy') : '—'} />
          <InfoItem label="Última atualização" value={processo.updated_date ? format(parseISO(processo.updated_date), 'dd/MM/yyyy') : '—'} />
          {processo.prazo_estimado && <InfoItem label="Prazo estimado" value={format(parseISO(processo.prazo_estimado), 'dd/MM/yyyy')} icon={Clock} />}
          {processo.valor_cobrado !== undefined && processo.valor_cobrado !== null && (
            <InfoItem label="Valor" value={`R$ ${Number(processo.valor_cobrado).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} icon={DollarSign} />
          )}
          <InfoItem label="Responsável" value={processo.responsavel?.full_name || '—'} />
        </div>
      </div>

      {/* === VEÍCULO === */}
      {veiculo && (
        <div className="bg-white/5 rounded-2xl border border-white/10 p-5 sm:p-6">
          <h3 className="text-white font-bold text-base mb-4 flex items-center gap-2">
            <Car className="w-5 h-5 text-blue-400" /> Veículo
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <InfoItem label="Placa" value={veiculo.placa} />
            <InfoItem label="Marca" value={veiculo.marca} />
            <InfoItem label="Modelo" value={veiculo.modelo} />
            <InfoItem label="Ano" value={veiculo.ano} />
          </div>
        </div>
      )}

      {/* === DOCUMENTOS === */}
      <div className="bg-white/5 rounded-2xl border border-white/10 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-bold text-base flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-400" /> Documentos
          </h3>
          {docsTotal > 0 && (
            <div className="flex items-center gap-3">
              <div className="w-24 h-2.5 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${docsConcluido}%` }} />
              </div>
              <span className="text-sm font-bold text-white">{docsConcluido}%</span>
            </div>
          )}
        </div>
        {docsTotal === 0 ? (
          <p className="text-slate-500 text-sm">Nenhum documento registrado.</p>
        ) : (
          <div className="space-y-4">
            {docsAprovados.length > 0 && (
              <div>
                <p className="text-xs font-bold text-emerald-400 mb-2 flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5" /> APROVADOS ({docsAprovados.length})</p>
                {docsAprovados.map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-slate-300 mb-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" /> {doc.nome}
                    {doc.file_url && <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="ml-auto text-xs text-blue-400 hover:underline flex items-center gap-1"><Download className="w-3 h-3" /> Ver</a>}
                  </div>
                ))}
              </div>
            )}
            {docsEnviados.length > 0 && (
              <div>
                <p className="text-xs font-bold text-blue-400 mb-2 flex items-center gap-1.5"><Paperclip className="w-3.5 h-3.5" /> ENVIADOS — EM ANÁLISE ({docsEnviados.length})</p>
                {docsEnviados.map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-slate-300 mb-1.5">
                    <Paperclip className="w-4 h-4 text-blue-400 flex-shrink-0" /> {doc.nome}
                  </div>
                ))}
              </div>
            )}
            {docsPendentes.length > 0 && (
              <div>
                <p className="text-xs font-bold text-orange-400 mb-2 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> PENDENTES — ENVIE SEUS DOCUMENTOS ({docsPendentes.length})</p>
                {docsPendentes.map((doc, i) => (
                  <div key={i} className="p-3 rounded-xl bg-orange-500/5 border border-orange-500/15 mb-1.5">
                    <div className="flex items-center gap-2 text-sm text-slate-300">
                      <Clock className="w-4 h-4 text-orange-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-white truncate">{doc.nome}</p>
                        {doc.obrigatorio && <span className="text-[10px] text-orange-500 font-bold">OBRIGATÓRIO</span>}
                      </div>
                      {doc.id && (
                        <button onClick={() => { setUploadDocId(uploadDocId === doc.id ? null : doc.id); setArquivo(null); }}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex-shrink-0">
                          <Upload className="w-3.5 h-3.5" /> {uploadDocId === doc.id ? 'Cancelar' : 'Enviar arquivo'}
                        </button>
                      )}
                    </div>
                    {uploadDocId === doc.id && (
                      <div className="mt-2.5 space-y-2">
                        <label className="flex flex-col items-center justify-center gap-1.5 p-4 border-2 border-dashed border-white/15 rounded-xl cursor-pointer hover:border-blue-400/50 transition-colors">
                          <Upload className="w-5 h-5 text-slate-400" />
                          <span className="text-xs text-slate-300">{arquivo ? arquivo.name : 'Clique para selecionar — PDF, JPG ou PNG (máx. 10MB)'}</span>
                          <input type="file" accept="application/pdf,image/jpeg,image/png" onChange={selecionarArquivo} className="hidden" />
                        </label>
                        <button onClick={() => handleEnviarArquivo(doc)} disabled={enviandoId === doc.id || !arquivo} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors disabled:opacity-50">
                          {enviandoId === doc.id ? <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />} Confirmar envio
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {docsRejeitados.length > 0 && (
              <div>
                <p className="text-xs font-bold text-red-400 mb-2 flex items-center gap-1.5"><XCircle className="w-3.5 h-3.5" /> REJEITADOS — REENVIE ({docsRejeitados.length})</p>
                {docsRejeitados.map((doc, i) => (
                  <div key={i} className="p-3 rounded-xl bg-red-500/5 border border-red-500/15 mb-1.5">
                    <div className="flex items-center gap-2 text-sm text-slate-300">
                      <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                      <span className="flex-1 font-medium text-white">{doc.nome}</span>
                      {doc.id && (
                        <button onClick={() => { setUploadDocId(uploadDocId === doc.id ? null : doc.id); setArquivo(null); }}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex-shrink-0">
                          <Upload className="w-3.5 h-3.5" /> {uploadDocId === doc.id ? 'Cancelar' : 'Reenviar arquivo'}
                        </button>
                      )}
                    </div>
                    {doc.motivo_rejeicao && <p className="text-xs text-red-400/80 mt-1.5 ml-6">Motivo: {doc.motivo_rejeicao}</p>}
                    {uploadDocId === doc.id && (
                      <div className="mt-2.5 space-y-2">
                        <label className="flex flex-col items-center justify-center gap-1.5 p-4 border-2 border-dashed border-white/15 rounded-xl cursor-pointer hover:border-blue-400/50 transition-colors">
                          <Upload className="w-5 h-5 text-slate-400" />
                          <span className="text-xs text-slate-300">{arquivo ? arquivo.name : 'Clique para selecionar — PDF, JPG ou PNG (máx. 10MB)'}</span>
                          <input type="file" accept="application/pdf,image/jpeg,image/png" onChange={selecionarArquivo} className="hidden" />
                        </label>
                        <button onClick={() => handleEnviarArquivo(doc)} disabled={enviandoId === doc.id || !arquivo} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors disabled:opacity-50">
                          {enviandoId === doc.id ? <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />} Confirmar envio
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* === ASSINATURAS === */}
      {assinaturas.length > 0 && (
        <div className="bg-white/5 rounded-2xl border border-white/10 p-5 sm:p-6">
          <h3 className="text-white font-bold text-base mb-4 flex items-center gap-2">
            <PenLine className="w-5 h-5 text-purple-400" /> Assinaturas Pendentes
          </h3>
          <div className="space-y-3">
            {assinaturasPendentes.map(a => (
              <div key={a.id} className="p-4 rounded-xl bg-purple-500/5 border border-purple-500/20">
                <div className="flex items-center gap-2 mb-1">
                  <PenLine className="w-4 h-4 text-purple-400 flex-shrink-0" />
                  <span className="text-sm font-semibold text-white flex-1">{a.documento_nome}</span>
                  <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-1 rounded-full font-bold uppercase tracking-wide">Pendente</span>
                </div>
                {a.file_url && (
                  <a href={a.file_url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-400 hover:underline flex items-center gap-1 mb-3">
                    <Download className="w-3 h-3" /> Visualizar documento antes de assinar
                  </a>
                )}
                {assinandoId === a.id ? (
                  <div className="mt-3 space-y-2">
                    <input className="w-full h-10 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="Nome completo" value={formAssinatura.nome}
                      onChange={e => setFormAssinatura(prev => ({ ...prev, nome: e.target.value }))} />
                    <input className="w-full h-10 text-sm border border-white/10 rounded-lg px-3 bg-white/5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="CPF (somente números)" value={formAssinatura.cpf}
                      onChange={e => setFormAssinatura(prev => ({ ...prev, cpf: e.target.value }))} />
                    <p className="text-xs text-slate-400 italic">Declaro que estou de acordo com este documento.</p>
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => handleAssinar(a.id)} className="flex-1 px-3 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-bold transition-colors">✍ Assinar Documento</button>
                      <button onClick={() => { setAssinandoId(null); setFormAssinatura({ nome: '', cpf: '' }); }} className="px-3 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 text-sm font-medium transition-colors">Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setAssinandoId(a.id)} className="mt-2 flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-colors">
                    <PenLine className="w-3.5 h-3.5" /> Assinar agora
                  </button>
                )}
              </div>
            ))}
            {assinaturasAssinadas.map(a => (
              <div key={a.id} className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
                <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span className="text-sm text-slate-300">{a.documento_nome}</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-bold uppercase tracking-wide ml-auto">Assinado</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === COBRANÇAS === */}
      <div className="bg-white/5 rounded-2xl border border-white/10 p-5 sm:p-6">
        <h3 className="text-white font-bold text-base mb-4 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-blue-400" /> Taxas e Pagamentos
        </h3>
        {cobrancas.length === 0 ? (
          <p className="text-slate-500 text-sm">Nenhuma cobrança registrada.</p>
        ) : (
          <div className="space-y-3">
            {cobrancas.map((c, i) => (
              <div key={i} className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{c.descricao || `Cobrança #${i + 1}`}</p>
                  {c.vencimento && <p className="text-xs text-slate-400 mt-0.5">Vencimento: {format(parseISO(c.vencimento), 'dd/MM/yyyy')}</p>}
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-right">
                    <p className="text-lg font-extrabold text-white">R$ {Number(c.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                    <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide mt-1 ${
                      c.status === 'pago' ? 'bg-emerald-500/20 text-emerald-300' :
                      c.status === 'vencido' ? 'bg-red-500/20 text-red-300' :
                      c.status === 'cancelado' ? 'bg-slate-500/20 text-slate-400' : 'bg-yellow-500/20 text-yellow-300'}`}>
                      {c.status === 'pago' ? 'Pago' : c.status === 'vencido' ? 'Vencido' : c.status === 'cancelado' ? 'Cancelado' : 'Pendente'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}