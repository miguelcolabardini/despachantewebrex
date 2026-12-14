import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Search, FileText, Trash2, Pencil, Printer, MessageCircle } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import { gerarOrcamentoPDF } from '@/utils/gerarOrcamentoPDF';
import { openWhatsApp, whatsappMessages } from '@/utils/whatsappHelpers';

export default function Orcamentos() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [filtroData, setFiltroData] = useState({ de: '', ate: '' });

  const { data: orcamentos = [], isLoading } = useQuery({
    queryKey: ['orcamentos'],
    queryFn: () => base44.entities.Orcamento.list('-created_date'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Orcamento.delete(id),
    onSuccess: () => { qc.invalidateQueries(['orcamentos']); toast.success('Orçamento removido.'); },
  });

  const filtered = orcamentos.filter(o => {
    const q = search.toLowerCase();
    const matchSearch = !search ||
      String(o.numero_orcamento || '').includes(q) ||
      (o.nome_cliente || '').toLowerCase().includes(q) ||
      (o.placa || '').toLowerCase().includes(q) ||
      (o.renavam || '').includes(q) ||
      (o.chassis || '').toLowerCase().includes(q) ||
      (o.contato || '').toLowerCase().includes(q);
    const matchDe = !filtroData.de || (o.data && o.data >= filtroData.de);
    const matchAte = !filtroData.ate || (o.data && o.data <= filtroData.ate);
    return matchSearch && matchDe && matchAte;
  });

  function enviarWhatsApp(o) {
    if (!o.fone) { toast.error('Orçamento sem telefone cadastrado.'); return; }
    const link = `${window.location.origin}/app/orcamentos/${o.id}`;
    const msg = whatsappMessages.solicitarAssinatura({
      nomeCliente: o.nome_cliente || 'Cliente',
      tipoDocumento: 'Orçamento',
      link,
    });
    openWhatsApp(o.fone, msg);
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto w-full min-w-0">
      <PageHeader
        title="Orçamentos"
        subtitle={`${orcamentos.length} orçamentos cadastrados`}
        action={
          <Button onClick={() => navigate('/app/orcamentos/novo')} className="gap-2">
            <Plus className="w-4 h-4" /> Novo Orçamento
          </Button>
        }
      />

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por cliente, placa, renavam, chassis..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground whitespace-nowrap">De:</span>
          <Input type="date" value={filtroData.de} onChange={e => setFiltroData(p => ({ ...p, de: e.target.value }))} className="w-36 h-9" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground whitespace-nowrap">Até:</span>
          <Input type="date" value={filtroData.ate} onChange={e => setFiltroData(p => ({ ...p, ate: e.target.value }))} className="w-36 h-9" />
        </div>
        {(filtroData.de || filtroData.ate) && (
          <Button variant="ghost" size="sm" onClick={() => setFiltroData({ de: '', ate: '' })} className="h-9 text-xs">
            Limpar
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <div key={i} className="h-14 bg-muted animate-pulse rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhum orçamento encontrado</p>
          <Button onClick={() => navigate('/app/orcamentos/novo')} variant="link" className="text-primary mt-2">
            Criar primeiro orçamento
          </Button>
        </div>
      ) : (
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          {/* Header da tabela */}
          <div className="hidden md:grid grid-cols-12 gap-2 px-5 py-2 bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground">
            <div className="col-span-1">Nº</div>
            <div className="col-span-2">Data</div>
            <div className="col-span-4">Cliente</div>
            <div className="col-span-2">Placa</div>
            <div className="col-span-2">Total</div>
            <div className="col-span-1 text-right">Ações</div>
          </div>

          <div className="divide-y divide-border">
            {filtered.map(o => (
              <div key={o.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 px-5 py-3 hover:bg-muted/30 transition-colors items-center">
                <div className="col-span-1">
                  <span className="font-semibold text-sm text-foreground">#{o.numero_orcamento || '—'}</span>
                </div>
                <div className="col-span-2 text-xs text-muted-foreground">
                  {o.data ? format(parseISO(o.data), 'dd/MM/yyyy') : '—'}
                </div>
                <div className="col-span-4">
                  <p className="text-sm font-medium text-foreground truncate">{o.nome_cliente || '—'}</p>
                  {o.contato && <p className="text-xs text-muted-foreground">Contato: {o.contato}</p>}
                </div>
                <div className="col-span-2 text-sm text-foreground font-mono">
                  {o.placa || '—'}
                </div>
                <div className="col-span-2 text-sm font-bold text-foreground">
                  R$ {Number(o.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
                <div className="col-span-1 flex gap-1 justify-end">
                  <Button size="icon" variant="ghost" className="h-8 w-8" title="Editar" onClick={() => navigate(`/app/orcamentos/${o.id}`)}>
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" title="Imprimir PDF" onClick={() => gerarOrcamentoPDF(o, o.operador)}>
                    <Printer className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50" title="Enviar via WhatsApp" onClick={() => enviarWhatsApp(o)}>
                    <MessageCircle className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" title="Excluir" onClick={() => { if (confirm('Excluir este orçamento?')) deleteMutation.mutate(o.id); }}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}