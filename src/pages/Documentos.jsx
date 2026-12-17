import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
// Escritas passam pela função salvarRegistro (validação de vínculos no servidor).
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  Link2, Search, FileText, Trash2, Download, FolderOpen, Folder,
  CheckCircle, XCircle, Clock, Paperclip, ChevronDown, ChevronRight, User, Filter, CheckCheck
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import ImportDialog from '@/components/shared/ImportDialog';
import ClearAllButton from '@/components/shared/ClearAllButton';
import DriveUpload from '@/components/documentos/DriveUpload';
import LinkExternoBadge from '@/components/documentos/LinkExternoBadge';
import CompartilharDrive from '@/components/documentos/CompartilharDrive';
import LinksAtivos from '@/components/documentos/LinksAtivos';
import { acaoDrive, avisarAuditoria, excluirDocumentosSeguro } from '@/utils/documentosDrive';
import { abrirArquivoSeguro, ehArquivoPrivado } from '@/utils/arquivoSeguro';
import { useAuth } from '@/lib/AuthContext';
import { getPerfil } from '@/utils/permissoes';

const TIPOS_DOC = [
  { value: 'cnh', label: 'CNH' },
  { value: 'crlv', label: 'CRLV' },
  { value: 'crv', label: 'CRV / DUT' },
  { value: 'comprovante_residencia', label: 'Comprovante de Residência' },
  { value: 'nota_fiscal', label: 'Nota Fiscal' },
  { value: 'contrato', label: 'Contrato' },
  { value: 'procuracao', label: 'Procuração' },
  { value: 'outro', label: 'Outro' },
];

const STATUS_DOC = [
  { value: 'todos', label: 'Todos' },
  { value: 'pendente', label: 'Pendentes' },
  { value: 'enviado', label: 'Enviados' },
  { value: 'aprovado', label: 'Aprovados' },
  { value: 'rejeitado', label: 'Rejeitados' },
];

const STATUS_ICONS = {
  pendente: { icon: Clock, color: 'text-amber-500', bg: 'bg-amber-50', label: 'Pendente' },
  enviado: { icon: Paperclip, color: 'text-blue-500', bg: 'bg-blue-50', label: 'Enviado' },
  aprovado: { icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50', label: 'Aprovado' },
  rejeitado: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50', label: 'Rejeitado' },
};

const tipoLabels = Object.fromEntries(TIPOS_DOC.map(t => [t.value, t.label]));

const MSG_APROVACAO = 'Somente o proprietário ou administrador pode aprovar documentos.';

function erroDeAprovacao(e) {
  const msg = e?.response?.data?.error || e?.data?.error || e?.message || '';
  return String(msg).includes('permissão para aprovar');
}

export default function Documentos() {
  const qc = useQueryClient();
  const { user } = useAuth();
  // Mesma regra do servidor: super_admin, dono da empresa ou perfil administrador.
  const podeAprovar = !!user && (getPerfil(user) === 'administrador' || !user.empresa_id || user.empresa_id === user.id);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ nome: '', tipo: 'outro', cliente_id: '', processo_id: '', observacoes: '', obrigatorio: true, link_url: '' });
  const [motivoRejeicao, setMotivoRejeicao] = useState('');
  const [docRejeitando, setDocRejeitando] = useState(null);
  const [expandedClientes, setExpandedClientes] = useState(new Set());
  const [importOpen, setImportOpen] = useState(false);
  const [docRelacionando, setDocRelacionando] = useState(null);
  const [linkForm, setLinkForm] = useState({ cliente_id: '', processo_id: '' });
  const [salvando, setSalvando] = useState(false);

  const { data: documentos = [], isLoading } = useQuery({
    queryKey: ['documentos'],
    queryFn: () => base44.entities.Documento.list('-created_date'),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const { data: processos = [] } = useQuery({
    queryKey: ['processos'],
    queryFn: () => base44.entities.Processo.list('-created_date', 200),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => excluirDocumentosSeguro('excluir', { documento_ids: [id] }),
    onSuccess: (r) => {
      qc.invalidateQueries(['documentos']);
      qc.invalidateQueries({ queryKey: ['links-drive'] });
      if (r.ok) toast.success('Documento removido.'); else toast.error(r.mensagem);
    },
  });

  const docUpdateMutation = useMutation({
    mutationFn: async ({ docId, data }) => {
      const res = await base44.functions.invoke('salvarRegistro', { entidade: 'Documento', operacao: 'update', id: docId, dados: data });
      return res.data.registro;
    },
    onSuccess: () => { qc.invalidateQueries(['documentos']); toast.success('Documento atualizado!'); },
    onError: (e) => { toast.error(erroDeAprovacao(e) ? MSG_APROVACAO : 'Erro ao atualizar documento.'); },
  });

  function aprovarDoc(docId) {
    docUpdateMutation.mutate({
      docId,
      data: { status: 'aprovado' },
    });
  }

  function rejeitarDoc(docId) {
    if (!motivoRejeicao) return;
    docUpdateMutation.mutate({
      docId,
      data: { status: 'rejeitado', motivo_rejeicao: motivoRejeicao },
    });
    setMotivoRejeicao('');
    setDocRejeitando(null);
  }

  const [bulkLoading, setBulkLoading] = useState(false);

  async function aprovarTodos() {
    const pendentes = filtered.filter(d => d.status !== 'aprovado');
    if (pendentes.length === 0) return;
    setBulkLoading(true);
    try {
      const loteId = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
      const registros = pendentes.map((d, i) => ({
        id: d.id,
        indice: i,
        dados: { status: 'aprovado' },
      }));
      for (let i = 0; i < registros.length; i += 500) {
        await base44.functions.invoke('salvarRegistro', {
          entidade: 'Documento',
          operacao: 'lote',
          lote_id: loteId,
          registros: registros.slice(i, i + 500),
        });
      }
      qc.invalidateQueries(['documentos']);
      toast.success(`${pendentes.length} documento(s) aprovado(s)!`);
    } catch (e) {
      toast.error(erroDeAprovacao(e) ? MSG_APROVACAO : 'Erro ao aprovar documentos.');
    } finally {
      setBulkLoading(false);
    }
  }

  async function excluirTodos() {
    if (filtered.length === 0) return;
    if (!window.confirm(`Tem certeza que deseja excluir ${filtered.length} documento(s)? Esta ação não pode ser desfeita.`)) return;
    setBulkLoading(true);
    try {
      const ids = filtered.map(d => d.id);
      let excluidos = 0;
      let falha = null;
      for (let i = 0; i < ids.length; i += 100) {
        const r = await excluirDocumentosSeguro('excluir', { documento_ids: ids.slice(i, i + 100) });
        excluidos += r.excluidos || 0;
        if (!r.ok) { falha = r.mensagem; break; }
      }
      qc.invalidateQueries(['documentos']);
      qc.invalidateQueries({ queryKey: ['links-drive'] });
      if (falha) toast.error(falha);
      if (excluidos) toast.success(`${excluidos} documento(s) excluído(s)!`);
    } catch {
      toast.error('Erro ao excluir documentos.');
    } finally {
      setBulkLoading(false);
    }
  }

  const clienteMap = useMemo(() => Object.fromEntries(clientes.map(c => [c.id, c.nome])), [clientes]);
  const processoMap = useMemo(() => Object.fromEntries(processos.map(p => [p.id, p.numero || p.id.slice(-6)])), [processos]);
  const processosPorCliente = useMemo(() => {
    const map = {};
    processos.forEach(p => {
      if (p.cliente_id) {
        if (!map[p.cliente_id]) map[p.cliente_id] = [];
        map[p.cliente_id].push(p);
      }
    });
    return map;
  }, [processos]);

  async function relacionarDoc(docId) {
    const data = { cliente_id: linkForm.cliente_id || '' };
    if (linkForm.processo_id) data.processo_id = linkForm.processo_id;
    const cliente = clientes.find(c => c.id === linkForm.cliente_id);
    if (cliente) data.nome_cliente = cliente.nome;
    try {
      await base44.functions.invoke('salvarRegistro', { entidade: 'Documento', operacao: 'update', id: docId, dados: data });
      qc.invalidateQueries(['documentos']);
      toast.success('Documento relacionado com sucesso!');
      setDocRelacionando(null);
      setLinkForm({ cliente_id: '', processo_id: '' });
    } catch {
      toast.error('Erro ao relacionar documento.');
    }
  }

  const filtered = useMemo(() => documentos.filter(d => {
    const matchSearch = !search ||
      d.nome?.toLowerCase().includes(search.toLowerCase()) ||
      (tipoLabels[d.tipo] || d.tipo || '').toLowerCase().includes(search.toLowerCase()) ||
      clienteMap[d.cliente_id]?.toLowerCase().includes(search.toLowerCase()) ||
      d.nome_cliente?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'todos' || d.status === statusFilter || (!d.status && statusFilter === 'pendente');
    return matchSearch && matchStatus;
  }), [documentos, search, statusFilter, clienteMap]);

  const statsDocs = {
    todos: documentos.length,
    pendentes: documentos.filter(d => d.status === 'pendente' || !d.status).length,
    enviados: documentos.filter(d => d.status === 'enviado').length,
    aprovados: documentos.filter(d => d.status === 'aprovado').length,
    rejeitados: documentos.filter(d => d.status === 'rejeitado').length,
  };

  // Agrupar documentos por cliente → categoria
  const groupedData = useMemo(() => {
    const groups = {};
    filtered.forEach(d => {
      const cid = d.cliente_id || d.nome_cliente || '_sem_cliente';
      if (!groups[cid]) {
        const fallback = cid === '_sem_cliente'
          ? 'Sem cliente vinculado'
          : (clienteMap[cid] || d.nome_cliente || `Cliente ${cid.slice(-6).toUpperCase()}`);
        groups[cid] = {
          clienteId: cid,
          clienteNome: fallback,
          categorias: {},
        };
      }
      const cat = d.tipo || 'outro';
      if (!groups[cid].categorias[cat]) {
        groups[cid].categorias[cat] = [];
      }
      groups[cid].categorias[cat].push(d);
    });
    return Object.values(groups).sort((a, b) => a.clienteNome.localeCompare(b.clienteNome));
  }, [filtered, clienteMap]);

  function toggleCliente(cid) {
    setExpandedClientes(prev => {
      const next = new Set(prev);
      if (next.has(cid)) next.delete(cid);
      else next.add(cid);
      return next;
    });
  }

  function expandAll() {
    setExpandedClientes(new Set(groupedData.map(g => g.clienteId)));
  }

  function collapseAll() {
    setExpandedClientes(new Set());
  }

  async function handleSalvar() {
    if (salvando) return;
    if (!form.nome || !form.link_url) return;
    let link = form.link_url.trim();
    try { new URL(link); } catch { toast.error('Link inválido. Use um endereço completo (https://...).'); return; }
    setSalvando(true);
    try {
      const criacao = await base44.functions.invoke('salvarRegistro', {
        entidade: 'Documento',
        operacao: 'create',
        dados: {
          nome: form.nome,
          tipo: form.tipo,
          cliente_id: form.cliente_id || '',
          processo_id: form.processo_id || '',
          observacoes: form.observacoes || '',
          obrigatorio: form.obrigatorio,
          file_url: link,
          ...(form.drive_file_id ? { tamanho_kb: form.tamanho_kb } : {}),
          status: 'enviado',
          enviado_em: new Date().toISOString(),
        },
      });
      const novo = criacao.data.registro;
      // O vínculo com o Drive é gravado e conferido pelo servidor.
      if (form.drive_file_id) {
        const v = await acaoDrive('vincular', { documento_id: novo.id, drive_file_id: form.drive_file_id });
        avisarAuditoria(v);
        if (!v.sucesso) toast.warning('Documento salvo, mas o vínculo com o Google Drive não foi confirmado. ' + (v.mensagem || v.error || ''));
      }
      qc.invalidateQueries(['documentos']);
      setOpen(false);
      setForm({ nome: '', tipo: 'outro', cliente_id: '', processo_id: '', observacoes: '', obrigatorio: true, link_url: '' });
      toast.success('Documento cadastrado com sucesso!');
    } catch {
      toast.error('Erro ao cadastrar documento.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto w-full min-w-0">
      <PageHeader
        title="Documentos"
        subtitle={`${documentos.length} documentos • ${groupedData.length} clientes`}
        action={
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <Button variant="outline" onClick={() => setImportOpen(true)} className="gap-2">
              <Folder className="w-4 h-4" /> Importar planilha
            </Button>
            <Button onClick={() => setOpen(true)} className="gap-2">
              <Link2 className="w-4 h-4" /> Cadastrar Documento
            </Button>
            <ClearAllButton
              entityName="Documento"
              onClear={() => excluirDocumentosSeguro('excluir_todos')}
              onCleared={() => { qc.invalidateQueries(['documentos']); qc.invalidateQueries({ queryKey: ['links-drive'] }); }}
            />
          </div>
        }
      />

      <LinksAtivos onChange={() => qc.invalidateQueries(['documentos'])} />

      {/* Stats tabs */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {STATUS_DOC.map(s => {
          const count = statsDocs[s.value] || 0;
          const active = statusFilter === s.value;
          return (
            <button
              key={s.value}
              onClick={() => setStatusFilter(s.value)}
              className={`text-xs font-medium px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5 ${
                active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              {s.label}
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${active ? 'bg-white/20' : 'bg-background'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + expand/collapse */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por nome, cliente ou tipo..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Button size="sm" variant="ghost" onClick={expandAll} className="text-xs gap-1 h-9">
          <ChevronDown className="w-3.5 h-3.5" /> Expandir todos
        </Button>
        <Button size="sm" variant="ghost" onClick={collapseAll} className="text-xs gap-1 h-9">
          <ChevronRight className="w-3.5 h-3.5" /> Recolher todos
        </Button>
        <div className="flex-1" />
        {podeAprovar && (
          <Button size="sm" variant="outline" onClick={aprovarTodos} disabled={bulkLoading || filtered.length === 0} className="text-xs gap-1 h-9 text-emerald-600 border-emerald-200 hover:bg-emerald-50">
            <CheckCheck className="w-3.5 h-3.5" /> Aprovar Todos
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={excluirTodos} disabled={bulkLoading || filtered.length === 0} className="text-xs gap-1 h-9 text-destructive border-red-200 hover:bg-red-50">
          <Trash2 className="w-3.5 h-3.5" /> Excluir Todos
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />)}
        </div>
      ) : groupedData.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{search || statusFilter !== 'todos' ? 'Nenhum documento encontrado' : 'Nenhum documento cadastrado'}</p>
          {!search && statusFilter === 'todos' && (
            <Button onClick={() => setOpen(true)} variant="link" className="text-primary mt-2">Cadastrar primeiro documento</Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {groupedData.map(group => {
            const isExpanded = expandedClientes.has(group.clienteId);
            const totalDocs = Object.values(group.categorias).reduce((acc, arr) => acc + arr.length, 0);
            const catCount = Object.keys(group.categorias).length;
            return (
              <div key={group.clienteId} className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
                {/* Cliente header — drill-down */}
                <button
                  onClick={() => toggleCliente(group.clienteId)}
                  className="w-full flex items-center gap-3 px-5 py-4 hover:bg-muted/30 transition-colors text-left"
                >
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{group.clienteNome}</p>
                    <p className="text-xs text-muted-foreground">
                      {totalDocs} documento(s) • {catCount} categoria(s)
                    </p>
                  </div>
                  {isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                </button>

                {/* Categorias + documentos */}
                {isExpanded && (
                  <div className="border-t border-border divide-y divide-border">
                    {Object.entries(group.categorias)
                      .sort((a, b) => (tipoLabels[a[0]] || a[0]).localeCompare(tipoLabels[b[0]] || b[0]))
                      .map(([cat, docs]) => (
                      <div key={cat} className="px-5 py-3">
                        {/* Categoria header */}
                        <div className="flex items-center gap-2 mb-2">
                          <Folder className="w-4 h-4 text-amber-500" />
                          <span className="text-xs font-semibold text-foreground uppercase tracking-wide">
                            {tipoLabels[cat] || cat}
                          </span>
                          <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full text-muted-foreground">
                            {docs.length}
                          </span>
                        </div>
                        {/* Documentos */}
                        <div className="space-y-2 ml-6">
                          {docs.map(d => {
                            const statusInfo = STATUS_ICONS[d.status] || STATUS_ICONS.pendente;
                            const StatusIcon = statusInfo.icon;
                            return (
                              <div key={d.id} className="bg-muted/20 rounded-lg p-3 border border-border/50">
                                <div className="flex items-start gap-3">
                                  <div className={`w-8 h-8 rounded-lg ${statusInfo.bg} flex items-center justify-center flex-shrink-0`}>
                                    <StatusIcon className={`w-4 h-4 ${statusInfo.color}`} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <p className="text-sm font-medium text-foreground truncate">{d.nome}</p>
                                      {d.obrigatorio && (
                                        <span className="text-[10px] bg-amber-100 text-amber-700 px-1 rounded font-medium flex-shrink-0">Obrig.</span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusInfo.bg} ${statusInfo.color}`}>
                                        {statusInfo.label}
                                      </span>
                                      {d.processo_id && processoMap[d.processo_id] && (
                                        <span className="text-xs text-muted-foreground">Proc: {processoMap[d.processo_id]}</span>
                                      )}
                                      {d.created_date && (
                                        <span className="text-xs text-muted-foreground">
                                          {format(parseISO(d.created_date), 'dd/MM/yyyy')}
                                          {d.tamanho_kb && ` • ${d.tamanho_kb} KB`}
                                        </span>
                                      )}
                                    </div>
                                    {d.motivo_rejeicao && (
                                      <p className="text-xs text-red-500 mt-1">Motivo: {d.motivo_rejeicao}</p>
                                    )}
                                  </div>
                                </div>
                                {/* Actions */}
                                <div className="flex items-center gap-1 mt-2 ml-[44px]">
                                  {d.file_url && (
                                    <>
                                      <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={() => abrirArquivoSeguro(d)}>
                                        <Download className="w-3 h-3" /> Ver
                                      </Button>
                                      {!d.drive_file_id && !ehArquivoPrivado(d.file_url) && <LinkExternoBadge url={d.file_url} />}
                                      <CompartilharDrive documento={d} onChange={() => qc.invalidateQueries(['documentos'])} />
                                    </>
                                  )}
                                  {d.status === 'enviado' && podeAprovar && (
                                    <>
                                      <Button size="sm" variant="ghost" className="h-7 text-xs text-emerald-600 hover:bg-emerald-50" onClick={() => aprovarDoc(d.id)}>
                                        <CheckCircle className="w-3 h-3 mr-1" /> Aprovar
                                      </Button>
                                      <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500 hover:bg-red-50" onClick={() => setDocRejeitando(d.id)}>
                                        <XCircle className="w-3 h-3 mr-1" /> Rejeitar
                                      </Button>
                                    </>
                                  )}
                                  <Button size="sm" variant="ghost" className="h-7 text-xs text-primary hover:bg-primary/5" onClick={() => { setDocRelacionando(d.id); setLinkForm({ cliente_id: d.cliente_id || '', processo_id: d.processo_id || '' }); }}>
                                    <Paperclip className="w-3 h-3 mr-1" /> Relacionar
                                  </Button>
                                  <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => deleteMutation.mutate(d.id)}>
                                    <Trash2 className="w-3 h-3 mr-1" /> Excluir
                                  </Button>
                                </div>
                                {/* Rejection reason */}
                                {docRejeitando === d.id && (
                                  <div className="mt-2 ml-[44px] p-3 bg-red-50 border border-red-200 rounded-lg">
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
                                      <Button size="sm" className="h-8 text-xs bg-red-600 hover:bg-red-700" onClick={() => rejeitarDoc(d.id)} disabled={!motivoRejeicao}>
                                        Confirmar
                                      </Button>
                                      <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { setDocRejeitando(null); setMotivoRejeicao(''); }}>
                                        Cancelar
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Cadastrar Documento</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2 min-w-0">
            <div>
              <Label>Nome do documento *</Label>
              <Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="Ex: CNH João Silva" className="mt-1" />
            </div>
            <div>
              <Label>Tipo</Label>
              <Select value={form.tipo} onValueChange={v => setForm({ ...form, tipo: v })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS_DOC.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Cliente</Label>
              <Select value={form.cliente_id} onValueChange={v => setForm({ ...form, cliente_id: v, processo_id: '' })}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione (opcional)" /></SelectTrigger>
                <SelectContent>{clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {form.cliente_id && (processosPorCliente[form.cliente_id] || []).length > 0 && (
              <div>
                <Label>Processo (opcional)</Label>
                <Select value={form.processo_id} onValueChange={v => setForm({ ...form, processo_id: v })}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Sem processo específico" /></SelectTrigger>
                  <SelectContent>
                    {(processosPorCliente[form.cliente_id] || []).map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.numero || p.id.slice(-6)}{p.servico_descricao ? ` — ${p.servico_descricao}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <DriveUpload value={form.link_url} onChange={(link, meta) => setForm({ ...form, link_url: link, drive_file_id: meta?.drive_file_id || '', tamanho_kb: meta?.tamanho_kb })} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSalvar} disabled={!form.nome || !form.link_url || salvando}>Cadastrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        entidade="Documento"
        onSuccess={() => qc.invalidateQueries(['documentos'])}
      />

      <Dialog open={!!docRelacionando} onOpenChange={(v) => { if (!v) { setDocRelacionando(null); setLinkForm({ cliente_id: '', processo_id: '' }); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Relacionar Documento</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2 min-w-0">
            <div>
              <Label>Cliente</Label>
              <Select value={linkForm.cliente_id} onValueChange={v => setLinkForm({ cliente_id: v, processo_id: '' })}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione um cliente" /></SelectTrigger>
                <SelectContent>
                  {clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {linkForm.cliente_id && (processosPorCliente[linkForm.cliente_id] || []).length > 0 && (
              <div>
                <Label>Processo (opcional)</Label>
                <Select value={linkForm.processo_id} onValueChange={v => setLinkForm({ ...linkForm, processo_id: v })}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Sem processo específico" /></SelectTrigger>
                  <SelectContent>
                    {(processosPorCliente[linkForm.cliente_id] || []).map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.numero || p.id.slice(-6)}{p.servico_descricao ? ` — ${p.servico_descricao}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDocRelacionando(null); setLinkForm({ cliente_id: '', processo_id: '' }); }}>Cancelar</Button>
            <Button onClick={() => relacionarDoc(docRelacionando)} disabled={!linkForm.cliente_id}>
              Salvar Relacionamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}