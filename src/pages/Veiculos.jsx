import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
// Escritas passam pela função salvarRegistro (validação de vínculos no servidor).
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, Car, Pencil, Trash2, Sheet } from 'lucide-react';
import { exportarVeiculos } from '@/utils/exportacoes';
import UltimaAlteracao from '@/components/shared/UltimaAlteracao';
import { toast } from 'sonner';

const emptyForm = { cliente_id: '', placa: '', renavam: '', chassi: '', ano: '', modelo: '', marca: '', cor: '' };

export default function Veiculos() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);

  const { data: veiculos = [], isLoading } = useQuery({
    queryKey: ['veiculos'],
    queryFn: () => base44.entities.Veiculo.list('-created_date'),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      const res = editing
        ? await base44.functions.invoke('salvarRegistro', { entidade: 'Veiculo', operacao: 'update', id: editing.id, dados: data })
        : await base44.functions.invoke('salvarRegistro', { entidade: 'Veiculo', operacao: 'create', dados: { ...data, ano: Number(data.ano) } });
      return res.data.registro;
    },
    onSuccess: () => {
      qc.invalidateQueries(['veiculos']);
      setOpen(false); setEditing(null); setForm(emptyForm);
      toast.success(editing ? 'Veículo atualizado!' : 'Veículo cadastrado!');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Veiculo.delete(id),
    onSuccess: () => { qc.invalidateQueries(['veiculos']); toast.success('Veículo removido.'); },
  });

  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]));

  const filtered = veiculos.filter(v =>
    v.placa?.toLowerCase().includes(search.toLowerCase()) ||
    v.modelo?.toLowerCase().includes(search.toLowerCase()) ||
    v.marca?.toLowerCase().includes(search.toLowerCase()) ||
    clienteMap[v.cliente_id]?.toLowerCase().includes(search.toLowerCase())
  );

  function openEdit(v) {
    setEditing(v);
    setForm({ cliente_id: v.cliente_id || '', placa: v.placa || '', renavam: v.renavam || '', chassi: v.chassi || '', ano: v.ano?.toString() || '', modelo: v.modelo || '', marca: v.marca || '', cor: v.cor || '' });
    setOpen(true);
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto w-full min-w-0">
      <PageHeader
        title="Veículos"
        subtitle={`${veiculos.length} veículos cadastrados`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportarVeiculos(filtered, clienteMap)} className="gap-2">
              <Sheet className="w-4 h-4" /> Exportar Excel
            </Button>
            <Button onClick={() => { setEditing(null); setForm(emptyForm); setOpen(true); }} className="gap-2">
              <Plus className="w-4 h-4" /> Novo Veículo
            </Button>
          </div>
        }
      />

      <div className="relative mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar por placa, modelo, marca ou cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <div key={i} className="h-40 bg-muted animate-pulse rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Car className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{search ? 'Nenhum veículo encontrado' : 'Nenhum veículo cadastrado'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(v => (
            <div key={v.id} className="bg-card rounded-xl border border-border p-5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center">
                  <Car className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(v)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteMutation.mutate(v.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
              </div>
              <div className="inline-block bg-primary text-primary-foreground text-sm font-bold px-3 py-1 rounded-md mb-2">
                {v.placa || 'Sem placa'}
              </div>
              <h3 className="font-semibold text-foreground">{v.marca} {v.modelo}</h3>
              <p className="text-xs text-muted-foreground">{v.ano} • {v.cor}</p>
              {v.renavam && <p className="text-xs text-muted-foreground mt-1">RENAVAM: {v.renavam}</p>}
              {clienteMap[v.cliente_id] && (
                <p className="mt-3 text-xs font-medium text-primary">{clienteMap[v.cliente_id]}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Veículo' : 'Novo Veículo'}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
            <div className="col-span-2">
              <Label>Cliente *</Label>
              <Select value={form.cliente_id} onValueChange={v => setForm({ ...form, cliente_id: v })}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione o cliente" /></SelectTrigger>
                <SelectContent>
                  {clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Placa *</Label>
              <Input value={form.placa} onChange={e => setForm({ ...form, placa: e.target.value.toUpperCase() })} placeholder="ABC-1234" className="mt-1" />
            </div>
            <div>
              <Label>RENAVAM</Label>
              <Input value={form.renavam} onChange={e => setForm({ ...form, renavam: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Marca</Label>
              <Input value={form.marca} onChange={e => setForm({ ...form, marca: e.target.value })} placeholder="Fiat, VW, Honda..." className="mt-1" />
            </div>
            <div>
              <Label>Modelo *</Label>
              <Input value={form.modelo} onChange={e => setForm({ ...form, modelo: e.target.value })} placeholder="Uno, Gol, Civic..." className="mt-1" />
            </div>
            <div>
              <Label>Ano</Label>
              <Input value={form.ano} onChange={e => setForm({ ...form, ano: e.target.value })} type="number" placeholder="2020" className="mt-1" />
            </div>
            <div>
              <Label>Cor</Label>
              <Input value={form.cor} onChange={e => setForm({ ...form, cor: e.target.value })} placeholder="Branco, Prata..." className="mt-1" />
            </div>
            <div className="col-span-2">
              <Label>Chassi</Label>
              <Input value={form.chassi} onChange={e => setForm({ ...form, chassi: e.target.value })} className="mt-1" />
            </div>
          </div>
          {editing && <UltimaAlteracao registro={editing} className="pb-1" />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => saveMutation.mutate(form)} disabled={!form.cliente_id || !form.placa || !form.modelo || saveMutation.isPending}>
              {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}