import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Upload, Search, FileText, Trash2, Download, FolderOpen, CheckCircle, XCircle, Clock, Paperclip, Filter } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';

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

export default function Documentos() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({ nome: '', tipo: 'outro', cliente_id: '', processo_id: '', observacoes: '', obrigatorio: true });
  const [arquivo, setArquivo] = useState(null);
  const [motivoRejeicao, setMotivoRejeicao] = useState('');
  const [docRejeitando, setDocRejeitando] = useState(null);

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
    mutationFn: (id) => base44.entities.Documento.delete(id),
    onSuccess: () => { qc.invalidateQueries(['documentos']); toast.success('Documento removido.'); },
  });

  const docUpdateMutation = useMutation({
    mutationFn: ({ docId, data }) => base44.entities.Documento.update(docId, data),
    onSuccess: () => { qc.invalidateQueries(['documentos']); toast.success('Documento atualizado!'); },
  });

  function aprovarDoc(docId) {
    docUpdateMutation.mutate({
      docId,
      data: { status: 'aprovado', validado_em: new Date().toISOString(), validado_por: 'Despachante' },
    });
  }

  function rejeitarDoc(docId) {
    if (!motivoRejeicao) return;
    docUpdateMutation.mutate({
      docId,
      data: { status: 'rejeitado', motivo_rejeicao: motivoRejeicao, validado_em: new Date().toISOString(), validado_por: 'Despachante' },
    });
    setMotivoRejeicao('');
    setDocRejeitando(null);
  }

  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]));
  const processoMap = Object.fromEntries(processos.map(p => [p.id, p.numero || p.id.slice(-6)]));

  const filtered = documentos.filter(d => {
    const matchSearch = d.nome?.toLowerCase().includes(search.toLowerCase()) ||
      clienteMap[d.cliente_id]?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'todos' || d.status === statusFilter || (!d.status && statusFilter === 'pendente');
    return matchSearch && matchStatus;
  });

  const statsDocs = {
    todos: documentos.length,
    pendentes: documentos.filter(d => d.status === 'pendente' || !d.status).length,
    enviados: documentos.filter(d => d.status === 'enviado').length,
    aprovados: documentos.filter(d => d.status === 'aprovado').length,
    rejeitados: documentos.filter(d => d.status === 'rejeitado').length,
  };

  async function handleUpload() {
    if (!arquivo || !form.nome) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file: arquivo });
    await base44.entities.Documento.create({
      ...form,
      file_url,
      empresa_id: resolveEmpresaId(user),
      tamanho_kb: Math.round(arquivo.size / 1024),
      status: form.status || 'pendente',
    });
    qc.invalidateQueries(['documentos']);
    setOpen(false);
    setForm({ nome: '', tipo: 'outro', cliente_id: '', processo_id: '', observacoes: '', obrigatorio: true });
    setArquivo(null);
    setUploading(false);
    toast.success('Documento enviado com sucesso!');
  }

  const tipoLabels = Object.fromEntries(TIPOS_DOC.map(t => [t.value, t.label]));

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Documentos"
        subtitle={`${documentos.length} documentos armazenados`}
        action={
          <Button onClick={() => setOpen(true)} className="gap-2">
            <Upload className="w-4 h-4" /> Enviar Documento
          </Button>
        }
      />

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

      <div className="relative mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar por nome ou cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[...Array(6)].map((_, i) => <div key={i} className="h-24 bg-muted animate-pulse rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhum documento encontrado</p>
          <Button onClick={() => setOpen(true)} variant="link" className="text-primary mt-2">Enviar primeiro documento</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map(d => {
            const statusInfo = STATUS_ICONS[d.status] || STATUS_ICONS.pendente;
            const StatusIcon = statusInfo.icon;
            return (
              <div key={d.id} className="bg-card rounded-xl border border-border p-4 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-lg ${statusInfo.bg} flex items-center justify-center flex-shrink-0`}>
                    <StatusIcon className={`w-5 h-5 ${statusInfo.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground truncate">{d.nome}</p>
                      {d.obrigatorio && (
                        <span className="text-[10px] bg-amber-100 text-amber-700 px-1 rounded font-medium flex-shrink-0">Obrig.</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusInfo.bg} ${statusInfo.color}`}>
                        {statusInfo.label}
                      </span>
                      <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{tipoLabels[d.tipo] || d.tipo}</span>
                      {clienteMap[d.cliente_id] && (
                        <span className="text-xs text-muted-foreground">{clienteMap[d.cliente_id]}</span>
                      )}
                    </div>
                    {d.motivo_rejeicao && (
                      <p className="text-xs text-red-500 mt-1">Motivo: {d.motivo_rejeicao}</p>
                    )}
                    {d.created_date && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {format(parseISO(d.created_date), 'dd/MM/yyyy')}
                        {d.tamanho_kb && ` • ${d.tamanho_kb} KB`}
                      </p>
                    )}
                  </div>
                </div>
                {/* Actions */}
                <div className="flex items-center gap-1 mt-2 ml-[52px]">
                  {d.file_url && (
                    <a href={d.file_url} target="_blank" rel="noopener noreferrer">
                      <Button size="sm" variant="ghost" className="h-7 text-xs gap-1"><Download className="w-3 h-3" /> Ver</Button>
                    </a>
                  )}
                  {d.status === 'enviado' && (
                    <>
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-emerald-600 hover:bg-emerald-50" onClick={() => aprovarDoc(d.id)}>
                        <CheckCircle className="w-3 h-3 mr-1" /> Aprovar
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-red-500 hover:bg-red-50" onClick={() => setDocRejeitando(d.id)}>
                        <XCircle className="w-3 h-3 mr-1" /> Rejeitar
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={() => deleteMutation.mutate(d.id)}>
                    <Trash2 className="w-3 h-3 mr-1" /> Excluir
                  </Button>
                </div>
                {/* Rejection reason */}
                {docRejeitando === d.id && (
                  <div className="mt-2 ml-[52px] p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-xs font-semibold text-red-800 mb-2">Motivo da rejeição:</p>
                    <div className="flex gap-2">
                      <select
                        className="flex-1 h-8 text-xs border border-red-200 rounded px-2 bg-white"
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
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Enviar Documento</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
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
              <Select value={form.cliente_id} onValueChange={v => setForm({ ...form, cliente_id: v })}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione (opcional)" /></SelectTrigger>
                <SelectContent>{clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Arquivo *</Label>
              <div
                className="mt-1 border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary transition-colors"
                onClick={() => document.getElementById('file-upload').click()}
              >
                <Upload className="w-6 h-6 mx-auto text-muted-foreground mb-2" />
                {arquivo ? (
                  <p className="text-sm font-medium text-foreground">{arquivo.name}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">Clique para selecionar o arquivo</p>
                )}
                <input id="file-upload" type="file" className="hidden" onChange={e => setArquivo(e.target.files[0])} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleUpload} disabled={!form.nome || !arquivo || uploading}>
              {uploading ? 'Enviando...' : 'Enviar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}