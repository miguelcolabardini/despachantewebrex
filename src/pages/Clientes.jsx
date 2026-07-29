import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Search, User, Phone, Mail, Pencil, Trash2, Car, Download, Sheet } from 'lucide-react';
import EmptyState from '@/components/shared/EmptyState';
import ClearAllButton from '@/components/shared/ClearAllButton';
import { toast } from 'sonner';

function exportarClientesCSV(clientes) {
  const header = ['Nome', 'CPF/CNPJ', 'Telefone', 'E-mail', 'Endereço', 'Observações'];
  const rows = clientes.map(c => [
    c.nome || '—',
    c.cpf_cnpj || '—',
    c.telefone || '—',
    c.email || '—',
    c.endereco || '—',
    c.observacoes || '—',
  ]);
  const csv = [header, ...rows].map(r => r.map(v => `"${v}"`).join(';')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'clientes.csv'; a.click();
  URL.revokeObjectURL(url);
}

function exportarClientesPDF(clientes) {
  import('jspdf').then(({ default: jsPDF }) => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text('Lista de Clientes', 14, 18);
    doc.setFontSize(9);
    let y = 30;
    doc.setFont(undefined, 'bold');
    ['Nome', 'CPF/CNPJ', 'Telefone', 'E-mail'].forEach((h, i) => doc.text(h, 14 + i * 45, y));
    doc.setFont(undefined, 'normal'); y += 6;
    clientes.forEach(c => {
      if (y > 280) { doc.addPage(); y = 18; }
      const row = [
        (c.nome || '—').slice(0, 22),
        (c.cpf_cnpj || '—').slice(0, 18),
        (c.telefone || '—').slice(0, 16),
        (c.email || '—').slice(0, 25),
      ];
      row.forEach((v, i) => doc.text(v, 14 + i * 45, y));
      y += 7;
    });
    doc.save('clientes.pdf');
  });
}

const emptyForm = { nome: '', cpf_cnpj: '', email: '', telefone: '', endereco: '', observacoes: '' };

export default function Clientes() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);

  const { data: clientes = [], isLoading } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list('-created_date'),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => editing
      ? base44.entities.Cliente.update(editing.id, data)
      : base44.entities.Cliente.create({ ...data, empresa_id: resolveEmpresaId(user) }),
    onSuccess: () => {
      qc.invalidateQueries(['clientes']);
      setOpen(false);
      setEditing(null);
      setForm(emptyForm);
      toast.success(editing ? 'Cliente atualizado!' : 'Cliente cadastrado!');
    },
    onError: (error) => {
      toast.error(error?.response?.data?.error || error?.data?.error || error?.message || 'Erro ao salvar cliente.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Cliente.delete(id),
    onSuccess: () => { qc.invalidateQueries(['clientes']); toast.success('Cliente removido.'); },
    onError: (error) => {
      toast.error(error?.response?.data?.error || error?.data?.error || error?.message || 'Erro ao remover cliente.');
    },
  });

  const filtered = clientes.filter(c =>
    c.nome?.toLowerCase().includes(search.toLowerCase()) ||
    c.cpf_cnpj?.toLowerCase().includes(search.toLowerCase()) ||
    c.telefone?.toLowerCase().includes(search.toLowerCase()) ||
    c.email?.toLowerCase().includes(search.toLowerCase())
  );

  function openEdit(c) {
    setEditing(c);
    setForm({ nome: c.nome || '', cpf_cnpj: c.cpf_cnpj || '', email: c.email || '', telefone: c.telefone || '', endereco: c.endereco || '', observacoes: c.observacoes || '' });
    setOpen(true);
  }

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function validateForm() {
    if (!form.nome.trim()) return 'Nome é obrigatório.';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'E-mail inválido.';
    return null;
  }

  function handleSubmit() {
    const err = validateForm();
    if (err) { toast.error(err); return; }
    saveMutation.mutate(form);
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <PageHeader
        title="Clientes"
        subtitle={`${clientes.length} clientes cadastrados`}
        action={<Button onClick={openNew} className="gap-2"><Plus className="w-4 h-4" /> Novo Cliente</Button>}
      />

      <div className="flex gap-3 mb-5 flex-wrap items-center justify-between">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, CPF/CNPJ, telefone ou e-mail..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-2 h-8 text-xs" onClick={() => exportarClientesCSV(filtered)}>
            <Sheet className="w-3.5 h-3.5" /> Exportar Excel
          </Button>
          <Button size="sm" variant="outline" className="gap-2 h-8 text-xs" onClick={() => exportarClientesPDF(filtered)}>
            <Download className="w-3.5 h-3.5" /> Exportar PDF
          </Button>
          <ClearAllButton entityName="Cliente" onCleared={() => qc.invalidateQueries(['clientes'])} />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-36 bg-muted animate-pulse rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-xl border border-border shadow-sm">
          {search ? (
            <EmptyState
              icon={Search}
              title="Nenhum cliente encontrado"
              description="Tente buscar por outro nome, CPF/CNPJ ou telefone."
            />
          ) : (
            <EmptyState
              icon={User}
              title="Nenhum cliente cadastrado"
              description="Cadastre seu primeiro cliente para começar a criar processos e cobranças."
              actionLabel="Cadastrar Novo Cliente"
              actionOnClick={openNew}
            />
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(c => (
            <div key={c.id} className="bg-card rounded-xl border border-border p-5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="w-5 h-5 text-primary" />
                </div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(c)}>
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => deleteMutation.mutate(c.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
              <h3 className="font-semibold text-foreground truncate">{c.nome}</h3>
              {c.cpf_cnpj && <p className="text-xs text-muted-foreground mt-0.5">{c.cpf_cnpj}</p>}
              <div className="mt-3 space-y-1">
                {c.telefone && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Phone className="w-3 h-3" />{c.telefone}
                  </p>
                )}
                {c.email && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5 truncate">
                    <Mail className="w-3 h-3" />{c.email}
                  </p>
                )}
              </div>
              <Link to={`/app/clientes/${c.id}`} className="mt-4 flex items-center gap-1 text-xs text-primary font-medium hover:underline">
                <Car className="w-3 h-3" /> Ver veículos e processos
              </Link>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Cliente' : 'Novo Cliente'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label>Nome completo *</Label>
                <Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="João da Silva" className="mt-1" />
              </div>
              <div>
                <Label>CPF / CNPJ</Label>
                <Input value={form.cpf_cnpj} onChange={e => setForm({ ...form, cpf_cnpj: e.target.value })} placeholder="000.000.000-00" className="mt-1" />
              </div>
              <div>
                <Label>Telefone</Label>
                <Input value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} placeholder="(11) 99999-9999" className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label>E-mail</Label>
                <Input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="email@exemplo.com" className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label>Endereço</Label>
                <Input value={form.endereco} onChange={e => setForm({ ...form, endereco: e.target.value })} placeholder="Rua, número, bairro, cidade" className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label>Observações</Label>
                <Textarea value={form.observacoes} onChange={e => setForm({ ...form, observacoes: e.target.value })} className="mt-1 h-20 resize-none" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={!form.nome.trim() || saveMutation.isPending}>
              {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}