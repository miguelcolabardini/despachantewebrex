import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  ChevronDown, ChevronRight, User, Globe, Clock, FileText, PenLine, Award,
  Copy, ExternalLink, Link2, AlertCircle, CheckCircle, XCircle, Eye, FileUp
} from 'lucide-react';
import { format, parseISO, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Docs',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

const ACAO_LABELS = {
  visualizacao_portal: 'Acesso ao portal',
  download_documento: 'Download de documento',
  upload_documento: 'Enviou documento',
  assinatura_visualizada: 'Visualizou assinatura',
  assinatura_realizada: 'Assinou documento',
  acesso_assinatura: 'Acessou assinatura',
};

const ACAO_ICONS = {
  visualizacao_portal: Eye,
  download_documento: FileText,
  upload_documento: FileUp,
  assinatura_visualizada: PenLine,
  assinatura_realizada: Award,
  acesso_assinatura: PenLine,
};

export default function CentralPortalCliente({ data, expanded, onToggle }) {
  const [gerando, setGerando] = useState(false);
  const { cliente, processos, documentos, assinaturas, acessos, ultimoAcesso, diasSemAcesso, temToken } = data;

  const docsPendentes = documentos.filter(d => d.status === 'pendente').length;
  const docsAprovados = documentos.filter(d => d.status === 'aprovado').length;
  const assinaturasPendentes = assinaturas.filter(a => a.status === 'pendente').length;
  const assinaturasOk = assinaturas.filter(a => a.status === 'assinado').length;

  async function gerarToken() {
    setGerando(true);
    try {
      const res = await base44.functions.invoke('portalGerarToken', { cliente_id: cliente.id });
      if (res.data?.error) { toast.error(res.data.error); return; }
      toast.success('Link do portal gerado!');
      // Copy to clipboard
      const url = `${window.location.origin}/portal/consulta/${res.data.portal_token}`;
      await navigator.clipboard.writeText(url).catch(() => {});
    } catch { toast.error('Erro ao gerar link.'); }
    finally { setGerando(false); }
  }

  function copiarLink() {
    if (!cliente.portal_token) return;
    const url = `${window.location.origin}/portal/consulta/${cliente.portal_token}`;
    navigator.clipboard.writeText(url).then(() => toast.success('Link copiado!')).catch(() => {
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      toast.success('Link copiado!');
    });
  }

  function copiarLinkAssinatura(assinaturaId) {
    if (!cliente.portal_token) { toast.error('Gere o link do portal primeiro.'); return; }
    const url = `${window.location.origin}/portal/assinatura/${cliente.portal_token}?doc=${assinaturaId}`;
    navigator.clipboard.writeText(url).then(() => toast.success('Link de assinatura copiado!')).catch(() => toast.error('Erro ao copiar link.'));
  }

  function abrirPortal() {
    if (!cliente.portal_token) return;
    window.open(`${window.location.origin}/portal/consulta/${cliente.portal_token}`, '_blank');
  }

  return (
    <Card className="shadow-premium overflow-hidden">
      {/* Header */}
      <button onClick={onToggle} className="w-full flex items-center gap-3 px-5 py-4 hover:bg-muted/30 transition-colors text-left">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
          <User className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-foreground truncate">{cliente.nome}</p>
            {temToken && <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full font-medium">Portal ativo</span>}
          </div>
          <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground flex-wrap">
            <span>{processos.length} processo(s)</span>
            {docsPendentes > 0 && <span className="text-amber-600">{docsPendentes} doc(s) pend.</span>}
            {assinaturasPendentes > 0 && <span className="text-purple-600">{assinaturasPendentes} assinatura(s) pend.</span>}
            {ultimoAcesso ? (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {diasSemAcesso === 0 ? 'Acessou hoje' : diasSemAcesso === 1 ? 'Acessou ontem' : `${diasSemAcesso} dias sem acessar`}
              </span>
            ) : temToken ? (
              <span className="text-amber-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Nunca acessou</span>
            ) : null}
          </div>
        </div>
        {expanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-border px-5 py-4 space-y-4">
          {/* Portal actions */}
          <div className="flex items-center gap-2 flex-wrap">
            {temToken ? (
              <>
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={copiarLink}>
                  <Copy className="w-3.5 h-3.5" /> Copiar Link Portal
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={abrirPortal}>
                  <ExternalLink className="w-3.5 h-3.5" /> Abrir Portal
                </Button>
              </>
            ) : (
              <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={gerarToken} disabled={gerando}>
                <Link2 className="w-3.5 h-3.5" /> {gerando ? 'Gerando...' : 'Gerar Link do Portal'}
              </Button>
            )}
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-muted/30 rounded-lg p-3 text-center">
              <p className="text-lg font-bold text-foreground">{processos.length}</p>
              <p className="text-xs text-muted-foreground">Processos</p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3 text-center">
              <p className="text-lg font-bold text-amber-600">{docsPendentes}</p>
              <p className="text-xs text-muted-foreground">Docs Pendentes</p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3 text-center">
              <p className="text-lg font-bold text-emerald-600">{docsAprovados}</p>
              <p className="text-xs text-muted-foreground">Docs Aprovados</p>
            </div>
            <div className="bg-muted/30 rounded-lg p-3 text-center">
              <p className="text-lg font-bold text-purple-600">{assinaturasPendentes}</p>
              <p className="text-xs text-muted-foreground">Assin. Pendentes</p>
            </div>
          </div>

          {/* Processos */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Processos</p>
            <div className="space-y-1.5">
              {processos.map(p => {
                const pDocs = documentos.filter(d => d.processo_id === p.id);
                const pAssinaturas = assinaturas.filter(a => a.processo_id === p.id);
                return (
                  <div key={p.id} className="p-2.5 rounded-lg bg-muted/20 border border-border/50">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {p.numero || p.id.slice(-6).toUpperCase()} · {p.tipo_servico_id ? 'Serviço' : ''}
                        </p>
                        <p className="text-xs text-muted-foreground">{STATUS_LABELS[p.status] || p.status}</p>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground flex-shrink-0">
                        <span>{pDocs.length} docs</span>
                        <span>{pAssinaturas.length} assin.</span>
                      </div>
                    </div>
                    {/* Pending assinaturas with copy link */}
                    {pAssinaturas.filter(a => a.status === 'pendente').map(a => (
                      <div key={a.id} className="mt-2 flex items-center gap-2 p-2 rounded bg-purple-50 border border-purple-100">
                        <PenLine className="w-3.5 h-3.5 text-purple-500 flex-shrink-0" />
                        <span className="text-xs text-purple-800 truncate flex-1">{a.documento_id ? 'Assinatura pendente' : 'Assinatura'}</span>
                        {temToken && (
                          <Button size="sm" variant="ghost" className="h-6 text-[10px] gap-1 text-purple-600" onClick={() => copiarLinkAssinatura(a.id)}>
                            <Copy className="w-3 h-3" /> Link restrito
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}
              {processos.length === 0 && <p className="text-xs text-muted-foreground py-2">Nenhum processo vinculado.</p>}
            </div>
          </div>

          {/* Timeline de acessos */}
          {acessos.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Atividade no Portal</p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto scrollbar-thin">
                {acessos.slice(0, 15).map(a => {
                  const Icon = ACAO_ICONS[a.acao] || Eye;
                  return (
                    <div key={a.id} className="flex items-center gap-2 text-xs">
                      <Icon className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                      <span className="text-foreground">{ACAO_LABELS[a.acao] || a.acao}</span>
                      <span className="text-muted-foreground ml-auto">
                        {a.data_acesso ? format(parseISO(a.data_acesso), "dd/MM 'às' HH:mm", { locale: ptBR }) : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Assinaturas resumo */}
          {assinaturas.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Assinaturas</p>
              <div className="flex gap-2 flex-wrap">
                {assinaturasOk > 0 && <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full flex items-center gap-1"><CheckCircle className="w-3 h-3" /> {assinaturasOk} assinada(s)</span>}
                {assinaturasPendentes > 0 && <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full flex items-center gap-1"><PenLine className="w-3 h-3" /> {assinaturasPendentes} pendente(s)</span>}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}