import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { getEmpresaId } from '@/utils/tenantHelper';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2, Settings, Package, MessageSquare, Building2 } from 'lucide-react';
import ConfiguracaoWhatsApp from '@/components/configuracoes/ConfiguracaoWhatsApp';
import { toast } from 'sonner';
import ModelosMensagem from '@/components/configuracoes/ModelosMensagem';
import DadosEmpresa from '@/components/configuracoes/DadosEmpresa';

const CATEGORIAS = [
  { value: 'transferencia', label: 'Transferência' },
  { value: 'emplacamento', label: 'Emplacamento' },
  { value: 'licenciamento', label: 'Licenciamento' },
  { value: 'ipva', label: 'IPVA' },
  { value: 'multa', label: 'Multa' },
  { value: 'recall', label: 'Recall' },
  { value: 'baixa', label: 'Baixa de Veículo' },
  { value: 'crlv_crv', label: '2ª via CRV/CRLV' },
  { value: 'outro', label: 'Outro' },
];

const emptyForm = { nome: '', descricao: '', preco_padrao: '', taxa_operacional: '', prazo_dias: '', categoria: 'outro', documentos_necessarios: [] };

export default function Configuracoes() {
  const qc = useQueryClient();
  const [aba, setAba] = useState('empresa');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [novoDoc, setNovoDoc] = useState('');

  const { data: servicos = [], isLoading } = useQuery({
    queryKey: ['tipos_servico'],
    queryFn: () => base44.entities.TipoServico.list(),
  });

  const saveMutation = useMutation({
    mutationFn: async (data) => editing
      ? base44.entities.TipoServico.update(editing.id, data)
      : base44.entities.TipoServico.create({ ...data, empresa_id: await getEmpresaId() }),
    onSuccess: () => {
      qc.invalidateQueries(['tipos_servico']);
      setOpen(false); setEditing(null); setForm(emptyForm);
      toast.success(editing ? 'Serviço atualizado!' : 'Serviço cadastrado!');
    },
    onError: (err) => {
      toast.error('Erro ao salvar serviço: ' + (err.message || 'tente novamente'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.TipoServico.delete(id),
    onSuccess: () => { qc.invalidateQueries(['tipos_servico']); toast.success('Serviço removido.'); },
  });

  function openEdit(s) {
    setEditing(s);
    setForm({
      nome: s.nome || '', descricao: s.descricao || '',
      preco_padrao: s.preco_padrao?.toString() || '',
      taxa_operacional: s.taxa_operacional?.toString() || '',
      prazo_dias: s.prazo_dias?.toString() || '',
      categoria: s.categoria || 'outro',
      documentos_necessarios: s.documentos_necessarios || [],
    });
    setOpen(true);
  }

  function addDoc() {
    if (!novoDoc.trim()) return;
    setForm(f => ({ ...f, documentos_necessarios: [...f.documentos_necessarios, novoDoc.trim()] }));
    setNovoDoc('');
  }

  function removeDoc(i) {
    setForm(f => ({ ...f, documentos_necessarios: f.documentos_necessarios.filter((_, idx) => idx !== i) }));
  }

  function handleSave() {
    saveMutation.mutate({
      ...form,
      preco_padrao: parseFloat(form.preco_padrao) || 0,
      taxa_operacional: parseFloat(form.taxa_operacional) || 0,
      prazo_dias: parseInt(form.prazo_dias) || undefined,
    });
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto w-full min-w-0">
      <PageHeader title="Configurações" subtitle="Gerencie WhatsApp, serviços e modelos de mensagem" />

      {/* Abas */}
      <div className="flex gap-1 mb-6 bg-muted p-1 rounded-lg w-fit flex-wrap">
        <button
          onClick={() => setAba('empresa')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${aba === 'empresa' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          <Building2 className="w-4 h-4" /> Dados da Empresa
        </button>
        <button
          onClick={() => setAba('whatsapp')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${aba === 'whatsapp' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          <MessageSquare className="w-4 h-4" /> WhatsApp
        </button>
        <button
          onClick={() => setAba('modelos')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${aba === 'modelos' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          <MessageSquare className="w-4 h-4" /> Modelos de Mensagem
        </button>
        <button
          onClick={() => setAba('servicos')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${aba === 'servicos' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
        >
          <Package className="w-4 h-4" /> Tipos de Serviço
        </button>
      </div>

      {aba === 'empresa' && <DadosEmpresa />}
      {aba === 'whatsapp' && <ConfiguracaoWhatsApp />}
      {aba === 'modelos' && <ModelosMensagem />}

      {aba === 'servicos' && <div className="bg-card rounded-xl border border-border shadow-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold">Tipos de Serviço</h2>
            <span className="text-xs text-muted-foreground">({servicos.length})</span>
          </div>
          <Button size="sm" onClick={() => { setEditing(null); setForm(emptyForm); setOpen(true); }} className="gap-2 h-8">
            <Plus className="w-3.5 h-3.5" /> Adicionar Serviço
          </Button>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-14 bg-muted animate-pulse rounded-lg" />)}</div>
        ) : servicos.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <Settings className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">Nenhum serviço cadastrado</p>
            <p className="text-xs mt-1">Adicione os tipos de serviços que você oferece</p>
            <Button variant="link" className="mt-2 text-primary" onClick={() => { setEditing(null); setForm(emptyForm); setOpen(true); }}>
              Cadastrar primeiro serviço
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {servicos.map(s => (
              <div key={s.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/30 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{s.nome}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-xs text-muted-foreground">
                      {CATEGORIAS.find(c => c.value === s.categoria)?.label || s.categoria}
                    </span>
                    {s.prazo_dias && <span className="text-xs text-muted-foreground">• Prazo: {s.prazo_dias} dias</span>}
                    {s.documentos_necessarios?.length > 0 && (
                      <span className="text-xs text-muted-foreground">• {s.documentos_necessarios.length} doc(s)</span>
                    )}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-bold text-foreground">
                    R$ {(s.preco_padrao || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Lucro: R$ {Math.max(0, (s.preco_padrao || 0) - (s.taxa_operacional || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(s)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteMutation.mutate(s.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Serviço' : 'Novo Tipo de Serviço'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Nome do serviço *</Label>
              <Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="Ex: Transferência de Veículo" className="mt-1" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Categoria</Label>
                <Select value={form.categoria} onValueChange={v => setForm({ ...form, categoria: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIAS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Prazo (dias)</Label>
                <Input type="number" value={form.prazo_dias} onChange={e => setForm({ ...form, prazo_dias: e.target.value })} placeholder="30" className="mt-1" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Valor Cobrado (R$) *</Label>
                <Input type="number" step="0.01" value={form.preco_padrao} onChange={e => setForm({ ...form, preco_padrao: e.target.value })} placeholder="0,00" className="mt-1" />
              </div>
              <div>
                <Label>Taxa Operacional (R$)</Label>
                <Input type="number" step="0.01" value={form.taxa_operacional} onChange={e => setForm({ ...form, taxa_operacional: e.target.value })} placeholder="0,00" className="mt-1" />
              </div>
            </div>
            <div className="bg-primary/5 border border-primary/20 rounded-lg px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Lucro Líquido (calculado)</span>
              <span className="text-sm font-bold text-primary">
                R$ {Math.max(0, (parseFloat(form.preco_padrao) || 0) - (parseFloat(form.taxa_operacional) || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} className="mt-1 h-16 resize-none" />
            </div>
            <div>
              <Label>Documentos Necessários</Label>
              <div className="flex gap-2 mt-1">
                <Input value={novoDoc} onChange={e => setNovoDoc(e.target.value)} placeholder="Ex: CNH do vendedor" className="flex-1" onKeyDown={e => e.key === 'Enter' && addDoc()} />
                <Button type="button" variant="outline" onClick={addDoc} size="sm">Adicionar</Button>
              </div>
              {form.documentos_necessarios.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {form.documentos_necessarios.map((d, i) => (
                    <span key={i} className="flex items-center gap-1 bg-muted px-2.5 py-1 rounded-full text-xs">
                      {d}
                      <button onClick={() => removeDoc(i)} className="text-muted-foreground hover:text-destructive ml-1">×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={!form.nome || !form.preco_padrao || saveMutation.isPending}>
              {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}