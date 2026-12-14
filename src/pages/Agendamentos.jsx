import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { resolveEmpresaId } from '@/utils/tenantHelper';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, Calendar, Clock, User, CheckCircle, Circle, Trash2, Pencil, Search, Globe } from 'lucide-react';
import { format, parseISO, isToday, isTomorrow, isPast, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const TIPOS = [
  { value: 'reuniao', label: 'Reunião', color: 'bg-blue-100 text-blue-700' },
  { value: 'entrega', label: 'Entrega', color: 'bg-green-100 text-green-700' },
  { value: 'vistoria', label: 'Vistoria', color: 'bg-orange-100 text-orange-700' },
  { value: 'prazo', label: 'Prazo', color: 'bg-red-100 text-red-700' },
  { value: 'outro', label: 'Outro', color: 'bg-gray-100 text-gray-700' },
];

const emptyForm = { titulo: '', descricao: '', cliente_id: '', data_hora: '', tipo: 'outro', concluido: false };

export default function Agendamentos() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [filtro, setFiltro] = useState('pendentes');
  const [search, setSearch] = useState('');

  const { data: agendamentos = [], isLoading } = useQuery({
    queryKey: ['agendamentos'],
    queryFn: () => base44.entities.Agendamento.list('data_hora'),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => editing
      ? base44.entities.Agendamento.update(editing.id, data)
      : base44.entities.Agendamento.create({ ...data, empresa_id: resolveEmpresaId(user) }),
    onSuccess: () => {
      qc.invalidateQueries(['agendamentos']);
      setOpen(false); setEditing(null); setForm(emptyForm);
      toast.success(editing ? 'Agendamento atualizado!' : 'Agendamento criado!');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Agendamento.delete(id),
    onSuccess: () => { qc.invalidateQueries(['agendamentos']); toast.success('Agendamento removido.'); },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, concluido }) => base44.entities.Agendamento.update(id, { concluido }),
    onSuccess: () => qc.invalidateQueries(['agendamentos']),
  });

  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]));

  const hoje = startOfDay(new Date());
  const filtrados = agendamentos.filter(a => {
    if (filtro === 'hoje' && !(a.data_hora && isToday(parseISO(a.data_hora)))) return false;
    if (filtro === 'pendentes' && a.concluido) return false;
    if (filtro === 'concluidos' && !a.concluido) return false;
    if (search) {
      const q = search.toLowerCase();
      const match = (a.titulo || '').toLowerCase().includes(q) ||
        (a.descricao || '').toLowerCase().includes(q) ||
        (clienteMap[a.cliente_id] || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  function openEdit(a) {
    setEditing(a);
    setForm({
      titulo: a.titulo || '', descricao: a.descricao || '',
      cliente_id: a.cliente_id || '',
      data_hora: a.data_hora ? a.data_hora.slice(0, 16) : '',
      tipo: a.tipo || 'outro', concluido: a.concluido || false,
    });
    setOpen(true);
  }

  function getDataLabel(dataHora) {
    if (!dataHora) return '—';
    const d = parseISO(dataHora);
    if (isToday(d)) return `Hoje, ${format(d, 'HH:mm')}`;
    if (isTomorrow(d)) return `Amanhã, ${format(d, 'HH:mm')}`;
    return format(d, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  }

  const tipoConfig = Object.fromEntries(TIPOS.map(t => [t.value, t]));

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto w-full min-w-0">
      <PageHeader
        title="Agendamentos"
        subtitle="Compromissos e lembretes"
        action={<Button onClick={() => { setEditing(null); setForm(emptyForm); setOpen(true); }} className="gap-2"><Plus className="w-4 h-4" /> Novo</Button>}
      />

      {/* Busca */}
      <div className="relative mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar por título, descrição ou cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* Filtros */}
      <div className="flex gap-2 mb-5">
        {[{ v: 'todos', l: 'Todos' }, { v: 'hoje', l: 'Hoje' }, { v: 'pendentes', l: 'Pendentes' }, { v: 'concluidos', l: 'Concluídos' }].map(f => (
          <button
            key={f.v}
            onClick={() => setFiltro(f.v)}
            className={cn('px-3 py-1.5 rounded-lg text-sm font-medium transition-colors', filtro === f.v ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80')}
          >
            {f.l}
            <span className="ml-1.5 text-xs opacity-70">
              {f.v === 'todos' ? agendamentos.length
                : f.v === 'hoje' ? agendamentos.filter(a => a.data_hora && isToday(parseISO(a.data_hora))).length
                : f.v === 'pendentes' ? agendamentos.filter(a => !a.concluido).length
                : agendamentos.filter(a => a.concluido).length}
            </span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />)}</div>
      ) : filtrados.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhum agendamento</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map(a => {
            const vencido = a.data_hora && isPast(parseISO(a.data_hora)) && !a.concluido;
            const tc = tipoConfig[a.tipo] || tipoConfig.outro;
            return (
              <div key={a.id} className={cn(
                'flex items-center gap-3 p-4 rounded-xl border transition-all',
                a.concluido ? 'bg-muted/30 border-border opacity-60' : vencido ? 'bg-red-50 border-red-100' : 'bg-card border-border hover:shadow-sm'
              )}>
                <button onClick={() => toggleMutation.mutate({ id: a.id, concluido: !a.concluido })} className="flex-shrink-0">
                  {a.concluido
                    ? <CheckCircle className="w-5 h-5 text-green-500" />
                    : <Circle className="w-5 h-5 text-muted-foreground" />
                  }
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className={cn('text-sm font-semibold', a.concluido && 'line-through text-muted-foreground')}>{a.titulo}</p>
                    <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', tc.color)}>{tc.label}</span>
                    {a.origem === 'portal' && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-emerald-100 text-emerald-700 inline-flex items-center gap-1">
                        <Globe className="w-3 h-3" />Portal
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    <span className={cn('text-xs flex items-center gap-1', vencido ? 'text-red-600 font-medium' : 'text-muted-foreground')}>
                      <Clock className="w-3 h-3" />{getDataLabel(a.data_hora)}
                    </span>
                    {clienteMap[a.cliente_id] && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <User className="w-3 h-3" />{clienteMap[a.cliente_id]}
                      </span>
                    )}
                  </div>
                  {a.descricao && <p className="text-xs text-muted-foreground mt-0.5 truncate">{a.descricao}</p>}
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(a)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => deleteMutation.mutate(a.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? 'Editar Agendamento' : 'Novo Agendamento'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Título *</Label>
              <Input value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })} placeholder="Ex: Entrega de documentos" className="mt-1" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Tipo</Label>
                <Select value={form.tipo} onValueChange={v => setForm({ ...form, tipo: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{TIPOS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Data e Hora *</Label>
                <Input type="datetime-local" value={form.data_hora} onChange={e => setForm({ ...form, data_hora: e.target.value })} className="mt-1" />
              </div>
            </div>
            <div>
              <Label>Cliente (opcional)</Label>
              <Select value={form.cliente_id} onValueChange={v => setForm({ ...form, cliente_id: v })}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Selecione um cliente" /></SelectTrigger>
                <SelectContent>{clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Descrição</Label>
              <Textarea value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} className="mt-1 h-20 resize-none" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => saveMutation.mutate({ ...form, data_hora: form.data_hora ? new Date(form.data_hora).toISOString() : '' })} disabled={!form.titulo || !form.data_hora || saveMutation.isPending}>
              {saveMutation.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}