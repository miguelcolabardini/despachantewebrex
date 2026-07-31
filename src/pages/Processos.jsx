import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import ImportDialog from '@/components/shared/ImportDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Plus, Search, FileText, Calendar, User, Download, Sheet, CheckSquare, X, ArrowRight, Upload, Trash2 } from 'lucide-react';
import EmptyState from '@/components/shared/EmptyState';
import ClearAllButton from '@/components/shared/ClearAllButton';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';
import WhatsAppActions from '@/components/processos/WhatsAppActions';
import PortalShortcut from '@/components/processos/PortalShortcut';

const STATUS_CARDS = [
  { value: 'aguardando_docs', label: 'Aguardando Docs', short: 'Docs', color: 'text-orange-400', bg: 'bg-orange-500/10', dot: 'bg-orange-500', ring: 'ring-orange-500/30' },
  { value: 'em_andamento', label: 'Em Andamento', short: 'Andamento', color: 'text-blue-400', bg: 'bg-blue-500/10', dot: 'bg-blue-500', ring: 'ring-blue-500/30' },
  { value: 'aguardando_taxas', label: 'Aguardando Taxas', short: 'Taxas', color: 'text-amber-400', bg: 'bg-amber-500/10', dot: 'bg-amber-500', ring: 'ring-amber-500/30' },
  { value: 'finalizado', label: 'Finalizado', short: 'Finalizado', color: 'text-emerald-400', bg: 'bg-emerald-500/10', dot: 'bg-emerald-500', ring: 'ring-emerald-500/30' },
];

const BULK_STATUSES = [
  { value: 'aguardando_docs', label: 'Aguardando Docs', color: 'hover:bg-orange-500/10 hover:text-orange-400 hover:border-orange-500/30' },
  { value: 'em_andamento', label: 'Em Andamento', color: 'hover:bg-blue-500/10 hover:text-blue-400 hover:border-blue-500/30' },
  { value: 'aguardando_taxas', label: 'Aguardando Taxas', color: 'hover:bg-amber-500/10 hover:text-amber-400 hover:border-amber-500/30' },
  { value: 'finalizado', label: 'Finalizar', color: 'hover:bg-emerald-500/10 hover:text-emerald-400 hover:border-emerald-500/30' },
  { value: 'cancelado', label: 'Cancelar', color: 'hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30' },
];

function exportarProcessosCSV(filtered, clienteMap, servicoMap) {
  const header = ['Número', 'Cliente', 'Serviço', 'Status', 'Valor', 'Prazo'];
  const rows = filtered.map(p => [
    `#${p.numero || p.id.slice(-6).toUpperCase()}`,
    clienteMap[p.cliente_id] || p.nome_cliente || '—',
    servicoMap[p.tipo_servico_id] || p.servico_descricao || '—',
    p.status,
    p.valor_cobrado ? `R$ ${p.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—',
    p.prazo_estimado || '—',
  ]);
  const csv = [header, ...rows].map(r => r.map(v => `"${v}"`).join(';')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'processos.csv'; a.click();
  URL.revokeObjectURL(url);
}

function exportarProcessosPDF(filtered, clienteMap, servicoMap) {
  import('jspdf').then(({ default: jsPDF }) => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text('Lista de Processos', 14, 18);
    doc.setFontSize(9);
    let y = 30;
    doc.setFont(undefined, 'bold');
    ['Número', 'Cliente', 'Serviço', 'Status', 'Valor'].forEach((h, i) => doc.text(h, 14 + i * 38, y));
    doc.setFont(undefined, 'normal'); y += 6;
    filtered.forEach(p => {
      if (y > 280) { doc.addPage(); y = 18; }
      const row = [
        `#${p.numero || p.id.slice(-6).toUpperCase()}`,
        (clienteMap[p.cliente_id] || '—').slice(0, 18),
        (servicoMap[p.tipo_servico_id] || '—').slice(0, 18),
        p.status,
        p.valor_cobrado ? `R$ ${p.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—',
      ];
      row.forEach((v, i) => doc.text(v, 14 + i * 38, y));
      y += 7;
    });
    doc.save('processos.pdf');
  });
}

export default function Processos() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [bulkMode, setBulkMode] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const { data: processos = [], isLoading } = useQuery({
    queryKey: ['processos'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
  });
  const { data: clientes = [] } = useQuery({ queryKey: ['clientes'], queryFn: () => base44.entities.Cliente.list() });
  const { data: tiposServico = [] } = useQuery({ queryKey: ['tipos_servico'], queryFn: () => base44.entities.TipoServico.list() });
  const { data: veiculos = [] } = useQuery({ queryKey: ['veiculos'], queryFn: () => base44.entities.Veiculo.list() });

  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]));
  const servicoMap = Object.fromEntries(tiposServico.map(t => [t.id, t.nome]));
  const veiculoMap = Object.fromEntries(veiculos.map(v => [v.id, v.placa]));

  const filtered = processos.filter(p => {
    const clienteNome = clienteMap[p.cliente_id] || p.nome_cliente || '';
    const placa = veiculoMap[p.veiculo_id] || p.placa_veiculo || '';
    const matchSearch = !search ||
      p.numero?.toLowerCase().includes(search.toLowerCase()) ||
      clienteNome.toLowerCase().includes(search.toLowerCase()) ||
      placa.toLowerCase().includes(search.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const matchStatus = statusFilter === 'todos' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  function toggleSelect(id) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function selectAllVisible() {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(p => p.id)));
    }
  }

  function exitBulkMode() {
    setBulkMode(false);
    setSelected(new Set());
  }

  async function applyBulkStatus(newStatus) {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    setBulkLoading(true);
    try {
      const updates = ids.map(id => ({ id, status: newStatus }));
      await base44.entities.Processo.bulkUpdate(updates);
      toast.success(`${ids.length} processo(s) atualizado(s) para "${BULK_STATUSES.find(s => s.value === newStatus)?.label}"`);
      setSelected(new Set());
      setBulkMode(false);
      await queryClient.invalidateQueries({ queryKey: ['processos'] });
    } catch (e) {
      toast.error('Erro ao atualizar processos. Tente novamente.');
    } finally {
      setBulkLoading(false);
    }
  }

  async function excluirSelecionados() {
    if (selected.size === 0) return;
    if (!window.confirm(`Excluir ${selected.size} processo(s) selecionado(s)? As cobranças e documentos vinculados também serão removidos. Esta ação não pode ser desfeita.`)) return;
    const ids = Array.from(selected);
    setBulkLoading(true);
    try {
      for (const pid of ids) {
        try { await base44.entities.Cobranca.deleteMany({ processo_id: pid }); } catch (_) {}
        try { await base44.entities.Documento.deleteMany({ processo_id: pid }); } catch (_) {}
        await base44.entities.Processo.delete(pid);
      }
      toast.success(`${ids.length} processo(s) excluído(s).`);
      setSelected(new Set());
      setBulkMode(false);
      await queryClient.invalidateQueries({ queryKey: ['processos'] });
      await queryClient.invalidateQueries({ queryKey: ['cobrancas'] });
      await queryClient.invalidateQueries({ queryKey: ['documentos'] });
    } catch (e) {
      toast.error('Erro ao excluir processo(s). Tente novamente.');
    } finally {
      setBulkLoading(false);
    }
  }

  const selectedCount = selected.size;

  return (
    <div className="p-6 max-w-6xl mx-auto pb-32">
      <PageHeader
        title="Processos"
        subtitle={`${processos.length} processos cadastrados`}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant={bulkMode ? 'default' : 'outline'}
              className="gap-2"
              onClick={bulkMode ? exitBulkMode : () => setBulkMode(true)}
            >
              <CheckSquare className="w-4 h-4" />
              {bulkMode ? 'Sair da seleção' : 'Seleção em massa'}
            </Button>
            <Link to="/app/processos/novo">
              <Button className="gap-2"><Plus className="w-4 h-4" /> Novo Processo</Button>
            </Link>
          </div>
        }
      />

      {/* Quick visual filter */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {STATUS_CARDS.map(o => {
          const count = processos.filter(p => p.status === o.value).length;
          const active = statusFilter === o.value;
          return (
            <button
              key={o.value}
              onClick={() => setStatusFilter(active ? 'todos' : o.value)}
              className={`relative text-left p-4 rounded-xl border transition-all overflow-hidden ${active ? `${o.bg} border-transparent ring-2 ${o.ring}` : 'border-border bg-card hover:bg-muted/40'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`w-2.5 h-2.5 rounded-full ${o.dot}`} />
                {active && <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Filtrando</span>}
              </div>
              <p className={`text-2xl font-bold ${active ? o.color : 'text-foreground'}`}>{count}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{o.label}</p>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por placa, número ou cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-10" />
        </div>
        {bulkMode && filtered.length > 0 && (
          <Button variant="outline" size="sm" className="h-10 gap-2 whitespace-nowrap" onClick={selectAllVisible}>
            <CheckSquare className="w-3.5 h-3.5" />
            {selected.size === filtered.length ? 'Desmarcar todos' : 'Selecionar todos'}
          </Button>
        )}
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-2 h-10" onClick={() => setImportOpen(true)}>
            <Upload className="w-4 h-4" /> <span className="hidden sm:inline">Importar</span>
          </Button>
          <Button size="sm" variant="outline" className="gap-2 h-10" onClick={() => exportarProcessosCSV(filtered, clienteMap, servicoMap)}>
            <Sheet className="w-4 h-4" /> <span className="hidden sm:inline">Excel</span>
          </Button>
          <Button size="sm" variant="outline" className="gap-2 h-10" onClick={() => exportarProcessosPDF(filtered, clienteMap, servicoMap)}>
            <Download className="w-4 h-4" /> <span className="hidden sm:inline">PDF</span>
          </Button>
          <ClearAllButton entityName="Processo" onCleared={() => queryClient.invalidateQueries(['processos'])} />
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-muted animate-pulse rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12">
          {search || statusFilter !== 'todos' ? (
            <EmptyState icon={Search} title="Nenhum processo encontrado" description="Tente ajustar a busca ou o filtro de status para encontrar o que procura." />
          ) : (
            <EmptyState icon={FileText} title="Nenhum processo cadastrado" description="Crie seu primeiro processo para começar a acompanhar atendimentos veiculares." actionLabel="Criar Novo Processo" actionTo="/app/processos/novo" />
          )}
        </Card>
      ) : (
        <div className="bg-card rounded-xl border border-border shadow-sm divide-y divide-border overflow-hidden">
          {filtered.map(p => {
            const cliente = clientes.find(c => c.id === p.cliente_id);
            const clienteNome = cliente?.nome || p.nome_cliente || '';
            const tipoServico = servicoMap[p.tipo_servico_id] || p.servico_descricao || '';
            const placa = veiculoMap[p.veiculo_id] || p.placa_veiculo || '';
            const isSelected = selected.has(p.id);
            return (
              <div key={p.id} className={`flex items-center gap-4 px-5 py-4 transition-colors ${isSelected ? 'bg-primary/5' : 'hover:bg-muted/40'}`}>
                {bulkMode && (
                  <button
                    onClick={() => toggleSelect(p.id)}
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${isSelected ? 'bg-primary border-primary' : 'border-muted-foreground/40 hover:border-primary'}`}
                  >
                    {isSelected && <svg className="w-3 h-3 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="4"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                  </button>
                )}
                {bulkMode ? (
                  <div className="flex items-center gap-4 flex-1 min-w-0 cursor-pointer" onClick={() => toggleSelect(p.id)}>
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-primary/20' : 'bg-primary/10'}`}>
                      <FileText className={`w-4 h-4 ${isSelected ? 'text-primary' : 'text-primary'}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">#{p.numero || p.id.slice(-6).toUpperCase()}</span>
                        {placa && <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded text-foreground">{placa}</span>}
                        <StatusBadge status={p.status} />
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                           <User className="w-3 h-3" />{clienteNome || '—'}
                         </span>
                        {tipoServico && <span className="text-xs text-muted-foreground">• {tipoServico}</span>}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      {p.valor_cobrado && <p className="text-sm font-semibold text-foreground">R$ {p.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>}
                      {p.prazo_estimado && <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1 justify-end"><Calendar className="w-3 h-3" />{format(parseISO(p.prazo_estimado), 'dd/MM/yyyy')}</p>}
                    </div>
                  </div>
                ) : (
                  <>
                    <Link to={`/app/processos/${p.id}`} className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <FileText className="w-4 h-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">#{p.numero || p.id.slice(-6).toUpperCase()}</span>
                          {placa && <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded text-foreground">{placa}</span>}
                          <StatusBadge status={p.status} />
                        </div>
                        <div className="flex items-center gap-3 mt-0.5">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <User className="w-3 h-3" />{clienteNome || '—'}
                          </span>
                          {tipoServico && <span className="text-xs text-muted-foreground">• {tipoServico}</span>}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        {p.valor_cobrado && <p className="text-sm font-semibold text-foreground">R$ {p.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>}
                        {p.prazo_estimado && <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1 justify-end"><Calendar className="w-3 h-3" />{format(parseISO(p.prazo_estimado), 'dd/MM/yyyy')}</p>}
                      </div>
                    </Link>
                    <PortalShortcut processo={p} cliente={cliente} />
                    <WhatsAppActions cliente={cliente} tipoServico={tipoServico} placa={placa} valor={p.valor_cobrado} />
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Floating bulk action bar */}
      {bulkMode && selectedCount > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-2xl">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-3">
            <div className="flex items-center justify-between mb-3 px-2">
              <span className="text-sm font-medium text-white">
                {selectedCount} processo{selectedCount > 1 ? 's' : ''} selecionado{selectedCount > 1 ? 's' : ''}
              </span>
              <button onClick={exitBulkMode} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin pb-1">
              <span className="text-xs text-slate-500 flex items-center gap-1 mr-1 flex-shrink-0">
                Mudar para:
                <ArrowRight className="w-3 h-3" />
              </span>
              {BULK_STATUSES.map(s => (
                <button
                  key={s.value}
                  disabled={bulkLoading}
                  onClick={() => applyBulkStatus(s.value)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-700 text-slate-300 transition-all disabled:opacity-50 disabled:cursor-not-allowed ${s.color}`}
                >
                  {s.label}
                </button>
              ))}
              <span className="w-px h-6 bg-slate-700 mx-1 flex-shrink-0" />
              <button
                disabled={bulkLoading}
                onClick={excluirSelecionados}
                className="flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border border-red-500/40 text-red-300 hover:bg-red-500/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-3 h-3 inline mr-1" /> Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        entidade="Processo"
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['processos'] })}
      />
    </div>
  );
}