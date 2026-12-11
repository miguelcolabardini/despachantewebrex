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
import { CalendarRange, Plus, Pencil, Trash2, Megaphone, CheckCircle2, XCircle, Play, Pause } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';

const emptyForm = {
  nome: '',
  mensagem_template: '',
  data_inicio: '',
  data_fim: '',
  ativa: true,
  criterio_filtro: 'todos',
  mes_referencia: 1,
};

export default function CampanhasSazonais() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const { data: campanhas = [], isLoading } = useQuery({
    queryKey: ['campanhas_sazonais'],
    queryFn: () => base44.entities.CampanhaSazonal.list('-created_date'),
  });

  const saveMutation = useMutation({
    mutationFn: (data) => editing
      ? base44.entities.CampanhaSazonal.update(editing.id, data)
      : base44.entities.CampanhaSazonal.create({ ...data, empresa_id: resolveEmpresaId(user) }),
    onSuccess: () => {
      qc.invalidateQueries(['campanhas_sazonais']);
      setOpen(false);
      setEditing(null);
      setForm(emptyForm);
      toast.success(editing ? 'Campanha atualizada!' : 'Campanha criada!');
    },
    onError: (e) => toast.error(e?.message || 'Erro ao salvar campanha.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.CampanhaSazonal.delete(id),
    onSuccess: () => { qc.invalidateQueries(['campanhas_sazonais']); toast.success('Campanha removida.'); },
  });

  const toggleAtivaMutation = useMutation({
    mutationFn: ({ id, ativa }) => base44.entities.CampanhaSazonal.update(id, { ativa }),
    onSuccess: () => qc.invalidateQueries(['campanhas_sazonais']),
  });

  function openEdit(c) {
    setEditing(c);
    setForm({
      nome: c.nome || '',
      mensagem_template: c.mensagem_template || '',
      data_inicio: c.data_inicio || '',
      data_fim: c.data_fim || '',
      ativa: c.ativa !== false,
      criterio_filtro: c.criterio_filtro || 'todos',
      mes_referencia: c.mes_referencia || 1,
    });
    setOpen(true);
  }

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function validar() {
    if (!form.nome.trim()) return 'Nome é obrigatório.';
    if (!form.mensagem_template.trim()) return 'Mensagem é obrigatória.';
    if (!form.data_inicio || !form.data_fim) return 'Período (início e fim) é obrigatório.';
    if (form.data_inicio > form.data_fim) return 'Data de início deve ser anterior à data fim.';
    return null;
  }

  function handleSubmit() {
    const err = validar();
    if (err) { toast.error(err); return; }
    saveMutation.mutate(form);
  }

  const hoje = new Date().toISOString().slice(0, 10);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Campanhas Sazonais"
        subtitle="Avisos periódicos (ex: IPVA) que notificam o despachante — disparo manual via WhatsApp."
        action={<Button onClick={openNew} className="gap-2"><Plus className="w-4 h-4" /> Nova Campanha</Button>}
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-40 bg-muted animate-pulse rounded-xl" />)}
        </div>
      ) : campanhas.length === 0 ? (
        <div className="bg-card rounded-xl border border-border shadow-sm p-10 text-center text-muted-foreground">
          <Megaphone className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhuma campanha cadastrada</p>
          <p className="text-sm mt-1">Crie uma campanha sazonal (ex: Aviso de IPVA) para receber avisos semanais.</p>
          <Button onClick={openNew} variant="link" className="text-primary mt-2">Criar primeira campanha</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campanhas.map(c => {
            const noPeriodo = c.data_inicio && c.data_fim && c.data_inicio <= hoje && hoje <= c.data_fim;
            const ativa = c.ativa !== false;
            return (
              <div key={c.id} className="bg-card rounded-xl border border-border p-5 shadow-sm">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <CalendarRange className="w-5 h-5 text-primary" />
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
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{c.mensagem_template}</p>
                <div className="mt-3 flex items-center gap-2 flex-wrap text-xs">
                  <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    {format(parseISO(c.data_inicio), 'dd/MM/yyyy')} → {format(parseISO(c.data_fim), 'dd/MM/yyyy')}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    {c.criterio_filtro === 'veiculo_com_ipva_no_mes' ? `IPVA mês ${c.mes_referencia}` : 'Todos'}
                  </span>
                  {ativa && noPeriodo ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Ativa</span>
                  ) : ativa && !noPeriodo ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Fora do período</span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 flex items-center gap-1"><XCircle className="w-3 h-3" /> Pausada</span>
                  )}
                </div>
                <Button
                  size="sm" variant="ghost"
                  className="mt-3 h-8 text-xs gap-1.5"
                  onClick={() => toggleAtivaMutation.mutate({ id: c.id, ativa: !ativa })}
                >
                  {ativa ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {ativa ? 'Pausar' : 'Ativar'}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Editar Campanha' : 'Nova Campanha Sazonal'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[60vh] overflow-y-auto scrollbar-thin">
            <div>
              <Label>Nome *</Label>
              <Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="Ex: Aviso de IPVA 2026" className="mt-1" />
            </div>
            <div>
              <Label>Mensagem *</Label>
              <Textarea value={form.mensagem_template} onChange={e => setForm({ ...form, mensagem_template: e.target.value })} className="mt-1 h-28 resize-none" placeholder="Olá {nome_cliente}! O IPVA do seu veículo {placa} vence em breve..." />
              <p className="text-xs text-muted-foreground mt-1">Variáveis: {`{nome_cliente}`}, {`{placa}`}, {`{veiculo}`}, {`{data_atual}`}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Início *</Label>
                <Input type="date" value={form.data_inicio} onChange={e => setForm({ ...form, data_inicio: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>Fim *</Label>
                <Input type="date" value={form.data_fim} onChange={e => setForm({ ...form, data_fim: e.target.value })} className="mt-1" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Critério</Label>
                <Select value={form.criterio_filtro} onValueChange={v => setForm({ ...form, criterio_filtro: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os clientes</SelectItem>
                    <SelectItem value="veiculo_com_ipva_no_mes">IPVA no mês</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {form.criterio_filtro === 'veiculo_com_ipva_no_mes' && (
                <div>
                  <Label>Mês referência</Label>
                  <Select value={String(form.mes_referencia)} onValueChange={v => setForm({ ...form, mes_referencia: Number(v) })}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[1,2,3,4,5,6,7,8,9,10,11,12].map(m => <SelectItem key={m} value={String(m)}>Mês {m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={saveMutation.isPending}>{saveMutation.isPending ? 'Salvando...' : 'Salvar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}