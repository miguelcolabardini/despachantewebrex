import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ChevronDown, ChevronRight, User, Globe, Clock, FileText, PenLine, Award,
  Copy, ExternalLink, Link2, AlertCircle, CheckCircle, XCircle, Eye, FileUp, Car
} from 'lucide-react';
import { format, parseISO, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import StatusBadge from '@/components/shared/StatusBadge';
import PortalValidadeCodigo from '@/components/portal/PortalValidadeCodigo';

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

  const docsPendentes = documentos.filter(d => d.status === 'pendente');
  const docsAprovados = documentos.filter(d => d.status === 'aprovado');
  const assinaturasPendentes = assinaturas.filter(a => a.status === 'pendente');
  const assinaturasOk = assinaturas.filter(a => a.status === 'assinado');

  async function gerarToken() {
    setGerando(true);
    try {
      const res = await base44.functions.invoke('portalGerarToken', { cliente_id: cliente.id });
      if (res.data?.error) { toast.error(res.data.error); return; }
      toast.success('Link do portal gerado e copiado!');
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

  const statusAtividade = !temToken ? 'inactive' : !ultimoAcesso ? 'pending' : diasSemAcesso > 15 ? 'stale' : 'active';
  const statusConfig = {
    active: { label: 'Ativo', color: 'text-emerald-600', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
    stale: { label: 'Inativo', color: 'text-amber-600', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
    pending: { label: 'Nunca acessou', color: 'text-orange-600', bg: 'bg-orange-500/10', border: 'border-orange-500/20' },
    inactive: { label: 'Sem portal', color: 'text-slate-500', bg: 'bg-slate-500/10', border: 'border-slate-500/20' },
  };
  const status = statusConfig[statusAtividade];

  return (
    <Card className={`shadow-premium overflow-hidden border-l-4 ${
      statusAtividade === 'active' ? 'border-l-emerald-500' :
      statusAtividade === 'stale' ? 'border-l-amber-500' :
      statusAtividade === 'pending' ? 'border-l-orange-500' : 'border-l-slate-300'
    }`}>
      {/* Header */}
      <button onClick={onToggle} className="w-full flex items-center gap-4 px-5 py-4 hover:bg-muted/30 transition-colors text-left">
        <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
          <User className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-foreground truncate">{cliente.nome}</p>
            {temToken && (
              <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                <Globe className="w-2.5 h-2.5" /> Portal ativo
              </span>
            )}
            <span className={`text-[10px] ${status.color} ${status.bg} px-2 py-0.5 rounded-full font-medium`}>
              {status.label}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
            <span>{processos.length} processo(s)</span>
            {docsPendentes.length > 0 && <span className="text-amber-600">{docsPendentes.length} doc(s) pend.</span>}
            {assinaturasPendentes.length > 0 && <span className="text-purple-600">{assinaturasPendentes.length} assinatura(s) pend.</span>}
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
        <div className="flex items-center gap-2 flex-shrink-0">
          {temToken && (
            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={(e) => { e.stopPropagation(); abrirPortal(); }}>
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          )}
          {expanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-border px-5 py-4 space-y-5 bg-muted/10">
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
                <PortalValidadeCodigo cliente={cliente} />
              </>
            ) : (
              <Button size="sm" className="h-8 text-xs gap-1.5" onClick={gerarToken} disabled={gerando}>
                <Link2 className="w-3.5 h-3.5" /> {gerando ? 'Gerando...' : 'Gerar Link do Portal'}
              </Button>
            )}
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-card rounded-lg p-3 text-center border border-border">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center mx-auto mb-1.5">
                <FileText className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-lg font-bold text-foreground">{processos.length}</p>
              <p className="text-xs text-muted-foreground">Processos</p>
            </div>
            <div className="bg-card rounded-lg p-3 text-center border border-border">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center mx-auto mb-1.5">
                <Clock className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-lg font-bold text-amber-600">{docsPendentes.length}</p>
              <p className="text-xs text-muted-foreground">Docs Pendentes</p>
            </div>
            <div className="bg-card rounded-lg p-3 text-center border border-border">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center mx-auto mb-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-lg font-bold text-emerald-600">{docsAprovados.length}</p>
              <p className="text-xs text-muted-foreground">Docs Aprovados</p>
            </div>
            <div className="bg-card rounded-lg p-3 text-center border border-border">
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center mx-auto mb-1.5">
                <PenLine className="w-4 h-4 text-purple-400" />
              </div>
              <p className="text-lg font-bold text-purple-600">{assinaturasPendentes.length}</p>
              <p className="text-xs text-muted-foreground">Assin. Pendentes</p>
            </div>
          </div>

          {/* Processos */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Processos</p>
            <div className="space-y-2">
              {processos.map(p => {
                const pDocs = documentos.filter(d => d.processo_id === p.id);
                const pAssinaturas = assinaturas.filter(a => a.processo_id === p.id);
                return (
                  <div key={p.id} className="p-3 rounded-lg bg-card border border-border hover:border-primary/30 transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-foreground">#{p.numero || p.id.slice(-6).toUpperCase()}</span>
                          <StatusBadge status={p.status} />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground flex-shrink-0">
                        {pDocs.length > 0 && <span className="flex items-center gap-0.5"><FileText className="w-3 h-3" />{pDocs.length}</span>}
                        {pAssinaturas.length > 0 && <span className="flex items-center gap-0.5"><PenLine className="w-3 h-3" />{pAssinaturas.length}</span>}
                        {p.valor_cobrado && <span className="font-medium text-foreground">R$ {p.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>}
                      </div>
                    </div>
                    {pAssinaturas.filter(a => a.status === 'pendente').map(a => (
                      <div key={a.id} className="mt-2 flex items-center gap-2 p-2 rounded bg-purple-500/5 border border-purple-500/20">
                        <PenLine className="w-3.5 h-3.5 text-purple-500 flex-shrink-0" />
                        <span className="text-xs text-purple-700 truncate flex-1">Assinatura pendente</span>
                        {temToken && (
                          <Button size="sm" variant="ghost" className="h-6 text-[10px] gap-1 text-purple-600" onClick={() => copiarLinkAssinatura(a.id)}>
                            <Copy className="w-3 h-3" /> Copiar link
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
                    <div key={a.id} className="flex items-center gap-2 text-xs px-2 py-1.5 rounded hover:bg-muted/30">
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
                {assinaturasOk.length > 0 && <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 gap-1"><CheckCircle className="w-3 h-3" /> {assinaturasOk.length} assinada(s)</Badge>}
                {assinaturasPendentes.length > 0 && <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200 gap-1"><PenLine className="w-3 h-3" /> {assinaturasPendentes.length} pendente(s)</Badge>}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}