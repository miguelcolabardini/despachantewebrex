import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog';
import { Plus, Search, FileText, Trash2, Pencil, X, Printer } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';

const emptyItem = { descricao: '', quantidade: 1, valor_unitario: 0, total: 0 };

const STATUS_ORC = {
  rascunho: { label: 'Rascunho', color: 'bg-gray-100 text-gray-700 border-gray-200' },
  enviado: { label: 'Enviado', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  aprovado: { label: 'Aprovado', color: 'bg-green-100 text-green-700 border-green-200' },
  recusado: { label: 'Recusado', color: 'bg-red-100 text-red-700 border-red-200' },
};

export default function Orcamentos() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ cliente_id: '', validade: '', desconto: 0, observacoes: '' });
  const [itens, setItens] = useState([{ ...emptyItem }]);

  const { data: orcamentos = [], isLoading } = useQuery({
    queryKey: ['orcamentos'],
    queryFn: () => base44.entities.Orcamento.list('-created_date'),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => {
      const total = calcTotal();
      const payload = { ...data, itens, total, desconto: Number(data.desconto) || 0 };
      return editing
        ? base44.entities.Orcamento.update(editing.id, payload)
        : base44.entities.Orcamento.create({ ...payload, numero: `ORC${Date.now().toString().slice(-6)}`, status: 'rascunho' });
    },
    onSuccess: () => {
      qc.invalidateQueries(['orcamentos']);
      setOpen(false); setEditing(null);
      toast.success(editing ? 'Orçamento atualizado!' : 'Orçamento criado!');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Orcamento.delete(id),
    onSuccess: () => { qc.invalidateQueries(['orcamentos']); toast.success('Orçamento removido.'); },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }) => base44.entities.Orcamento.update(id, { status }),
    onSuccess: () => qc.invalidateQueries(['orcamentos']),
  });

  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]));

  const filtered = orcamentos.filter(o =>
    o.numero?.includes(search) ||
    clienteMap[o.cliente_id]?.toLowerCase().includes(search.toLowerCase())
  );

  function calcTotal() {
    const subtotal = itens.reduce((acc, it) => acc + (it.total || 0), 0);
    return subtotal - (Number(form.desconto) || 0);
  }

  function updateItem(i, field, value) {
    const novos = [...itens];
    novos[i] = { ...novos[i], [field]: value };
    if (field === 'quantidade' || field === 'valor_unitario') {
      novos[i].total = (Number(novos[i].quantidade) || 0) * (Number(novos[i].valor_unitario) || 0);
    }
    setItens(novos);
  }

  function openNew() {
    setEditing(null);
    setForm({ cliente_id: '', validade: '', desconto: 0, observacoes: '' });
    setItens([{ ...emptyItem }]);
    setOpen(true);
  }

  function openEdit(o) {
    setEditing(o);
    setForm({ cliente_id: o.cliente_id || '', validade: o.validade || '', desconto: o.desconto || 0, observacoes: o.observacoes || '' });
    setItens(o.itens?.length ? o.itens : [{ ...emptyItem }]);
    setOpen(true);
  }

  function printOrcamento(o) {
    const cliente = clienteMap[o.cliente_id] || 'Cliente';
    const html = `
      <html><head><title>Orçamento ${o.numero}</title>
      <style>body{font-family:Arial,sans-serif;padding:30px;} table{width:100%;border-collapse:collapse;} td,th{border:1px solid #ddd;padding:8px;} th{background:#f0f0f0;}</style>
      </head><body>
      <h2>Orçamento ${o.numero}</h2>
      <p><b>Cliente:</b> ${cliente}</p>
      <p><b>Validade:</b> ${o.validade ? format(parseISO(o.validade), 'dd/MM/yyyy') : '—'}</p>
      <table><tr><th>Descrição</th><th>Qtd</th><th>Valor Unit.</th><th>Total</th></tr>
      ${(o.itens || []).map(it => `<tr><td>${it.descricao}</td><td>${it.quantidade}</td><td>R$ ${Number(it.valor_unitario).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td><td>R$ ${Number(it.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td></tr>`).join('')}
      </table>
      <p><b>Desconto:</b> R$ ${Number(o.desconto || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
      <h3>Total: R$ ${Number(o.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</h3>
      ${o.observacoes ? `<p><b>Observações:</b> ${o.observacoes}</p>` : ''}
      </body></html>
    `;
    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
    win.print();
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Orçamentos"
        subtitle={`${orcamentos.length} orçamentos`}
        action={<Button onClick={openNew} className="gap-2"><Plus className="w-4 h-4" /> Novo Orçamento</Button>}
      />

      <div className="relative mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar por número ou cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhum orçamento encontrado</p>
          <Button onClick={openNew} variant="link" className="text-primary mt-2">Criar primeiro orçamento</Button>
        </div>
      ) : (
        <div className="bg-card rounded-xl border border-border shadow-sm divide-y divide-border">
          {filtered.map(o => (
            <div key={o.id} className="flex items-center gap-4 px-5 py-4 flex-wrap">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-foreground">{o.numero || o.id.slice(-6)}</p>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_ORC[o.status]?.color}`}>
                    {STATUS_ORC[o.status]?.label}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {clienteMap[o.cliente_id] || '—'}
                  {o.validade && ` • Validade: ${format(parseISO(o.validade), 'dd/MM/yyyy')}`}
                </p>
              </div>
              <p className="text-sm font-bold text-foreground">
                R$ {Number(o.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <div className="flex gap-1 flex-shrink-0">
                {o.status === 'rascunho' && (
                  <Button size="sm" variant="outline" className="h-8 text-xs text-blue-600 border-blue-200" onClick={() => updateStatusMutation.mutate({ id: o.id, status: 'enviado' })}>
                    Enviar
                  </Button>
                )}
                {o.status === 'enviado' && (
                  <>
                    <Button size="sm" variant="outline" className="h-8 text-xs text-green-600 border-green-200" onClick={() => updateStatusMutation.mutate({ id: o.id, status: 'aprovado' })}>✓ Aprovar</Button>
                    <Button size="sm" variant="outline" className="h-8 text-xs text-red-500 border-red-200" onClick={() => updateStatusMutation.mutate({ id: o.id, status: 'recusado' })}>✗ Recusar</Button>
                  </>
                )}
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => printOrcamento(o)}><Printer className="w-3.5 h-3.5" /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(o)}><Pencil className="w-3.5 h-3.5" /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => deleteMutation.mutate(o.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Orçamento' : 'Novo Orçamento'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Cliente *</Label>
                <Select value={form.cliente_id} onValueChange={v => setForm({ ...form, cliente_id: v })}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Validade</Label>
                <Input type="date" value={form.validade} onChange={e => setForm({ ...form, validade: e.target.value })} className="mt-1" />
              </div>
            </div>

            {/* Itens */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Itens</Label>
                <Button type="button" size="sm" variant="outline" onClick={() => setItens([...itens, { ...emptyItem }])} className="h-7 text-xs gap-1">
                  <Plus className="w-3 h-3" /> Adicionar
                </Button>
              </div>
              <div className="space-y-2">
                {itens.map((it, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <Input value={it.descricao} onChange={e => updateItem(i, 'descricao', e.target.value)} placeholder="Descrição" className="col-span-5 h-8 text-sm" />
                    <Input type="number" value={it.quantidade} onChange={e => updateItem(i, 'quantidade', e.target.value)} placeholder="Qtd" className="col-span-2 h-8 text-sm" />
                    <Input type="number" value={it.valor_unitario} onChange={e => updateItem(i, 'valor_unitario', e.target.value)} placeholder="Valor" className="col-span-3 h-8 text-sm" />
                    <p className="col-span-1 text-xs font-medium text-right">R$ {Number(it.total).toLocaleString('pt-BR', { minimumFractionDigits: 0 })}</p>
                    <button onClick={() => setItens(itens.filter((_, idx) => idx !== i))} className="col-span-1 text-muted-foreground hover:text-destructive flex justify-center">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Desconto (R$)</Label>
                <Input type="number" value={form.desconto} onChange={e => setForm({ ...form, desconto: e.target.value })} placeholder="0,00" className="mt-1" />
              </div>
              <div className="flex items-end pb-1">
                <p className="text-lg font-bold text-foreground">Total: R$ {calcTotal().toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
              </div>
            </div>

            <div>
              <Label>Observações</Label>
              <Textarea value={form.observacoes} onChange={e => setForm({ ...form, observacoes: e.target.value })} className="mt-1 h-20 resize-none text-sm" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => saveMutation.mutate(form)} disabled={!form.cliente_id || saveMutation.isPending}>
              {saveMutation.isPending ? 'Salvando...' : 'Salvar Orçamento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}