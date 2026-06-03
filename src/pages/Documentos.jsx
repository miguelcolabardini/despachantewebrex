import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Upload, Search, FileText, Trash2, Download, FolderOpen } from 'lucide-react';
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

export default function Documentos() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({ nome: '', tipo: 'outro', cliente_id: '', processo_id: '', observacoes: '' });
  const [arquivo, setArquivo] = useState(null);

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

  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]));
  const processoMap = Object.fromEntries(processos.map(p => [p.id, p.numero || p.id.slice(-6)]));

  const filtered = documentos.filter(d =>
    d.nome?.toLowerCase().includes(search.toLowerCase()) ||
    clienteMap[d.cliente_id]?.toLowerCase().includes(search.toLowerCase())
  );

  async function handleUpload() {
    if (!arquivo || !form.nome) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file: arquivo });
    await base44.entities.Documento.create({
      ...form,
      file_url,
      tamanho_kb: Math.round(arquivo.size / 1024),
    });
    qc.invalidateQueries(['documentos']);
    setOpen(false);
    setForm({ nome: '', tipo: 'outro', cliente_id: '', processo_id: '', observacoes: '' });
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
          {filtered.map(d => (
            <div key={d.id} className="bg-card rounded-xl border border-border p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                <FileText className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">{d.nome}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{tipoLabels[d.tipo] || d.tipo}</span>
                  {clienteMap[d.cliente_id] && (
                    <span className="text-xs text-muted-foreground">{clienteMap[d.cliente_id]}</span>
                  )}
                </div>
                {d.created_date && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {format(parseISO(d.created_date), 'dd/MM/yyyy')}
                    {d.tamanho_kb && ` • ${d.tamanho_kb} KB`}
                  </p>
                )}
              </div>
              <div className="flex gap-1 flex-shrink-0">
                <a href={d.file_url} target="_blank" rel="noopener noreferrer">
                  <Button size="icon" variant="ghost" className="h-8 w-8"><Download className="w-3.5 h-3.5" /></Button>
                </a>
                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => deleteMutation.mutate(d.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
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