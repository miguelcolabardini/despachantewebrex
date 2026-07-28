import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, FileText, Calendar, User, Download, Sheet } from 'lucide-react';
import EmptyState from '@/components/shared/EmptyState';

function exportarProcessosCSV(filtered, clienteMap, servicoMap) {
  const header = ['Número', 'Cliente', 'Serviço', 'Status', 'Valor', 'Prazo'];
  const rows = filtered.map(p => [
    `#${p.numero || p.id.slice(-6).toUpperCase()}`,
    clienteMap[p.cliente_id] || '—',
    servicoMap[p.tipo_servico_id] || '—',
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
import { format, parseISO } from 'date-fns';
import WhatsAppActions from '@/components/processos/WhatsAppActions';
import PortalShortcut from '@/components/processos/PortalShortcut';

const STATUS_OPTIONS = [
  { value: 'todos', label: 'Todos os status' },
  { value: 'aguardando_docs', label: 'Aguardando Docs' },
  { value: 'em_andamento', label: 'Em Andamento' },
  { value: 'aguardando_taxas', label: 'Aguardando Taxas' },
  { value: 'finalizado', label: 'Finalizado' },
  { value: 'cancelado', label: 'Cancelado' },
];

export default function Processos() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  const { data: processos = [], isLoading } = useQuery({
    queryKey: ['processos'],
    queryFn: () => base44.entities.Processo.list('-created_date', 500),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const { data: tiposServico = [] } = useQuery({
    queryKey: ['tipos_servico'],
    queryFn: () => base44.entities.TipoServico.list(),
  });

  const { data: veiculos = [] } = useQuery({
    queryKey: ['veiculos'],
    queryFn: () => base44.entities.Veiculo.list(),
  });

  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]));
  const servicoMap = Object.fromEntries(tiposServico.map(t => [t.id, t.nome]));
  const veiculoMap = Object.fromEntries(veiculos.map(v => [v.id, v.placa]));

  const filtered = processos.filter(p => {
    const placa = veiculoMap[p.veiculo_id] || '';
    const matchSearch = !search ||
      p.numero?.toLowerCase().includes(search.toLowerCase()) ||
      clienteMap[p.cliente_id]?.toLowerCase().includes(search.toLowerCase()) ||
      placa.toLowerCase().includes(search.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const matchStatus = statusFilter === 'todos' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <PageHeader
        title="Processos"
        subtitle={`${processos.length} processos cadastrados`}
        action={
          <Link to="/app/processos/novo">
            <Button className="gap-2"><Plus className="w-4 h-4" /> Novo Processo</Button>
          </Link>
        }
      />

      <div className="flex gap-2 mb-3">
        <Button size="sm" variant="outline" className="gap-2 h-8 text-xs" onClick={() => exportarProcessosCSV(filtered, clienteMap, servicoMap)}>
          <Sheet className="w-3.5 h-3.5" /> Exportar Excel
        </Button>
        <Button size="sm" variant="outline" className="gap-2 h-8 text-xs" onClick={() => exportarProcessosPDF(filtered, clienteMap, servicoMap)}>
          <Download className="w-3.5 h-3.5" /> Exportar PDF
        </Button>
      </div>

      <div className="flex gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar por placa, número ou cliente..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Kanban-style stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {STATUS_OPTIONS.filter(o => o.value !== 'todos').slice(0, 4).map(o => (
          <button
            key={o.value}
            onClick={() => setStatusFilter(statusFilter === o.value ? 'todos' : o.value)}
            className={`text-left p-3 rounded-lg border transition-all ${statusFilter === o.value ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/50'}`}
          >
            <p className="text-2xl font-bold text-foreground">{processos.filter(p => p.status === o.value).length}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{o.label}</p>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-muted animate-pulse rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-xl border border-border shadow-sm">
          {search || statusFilter !== 'todos' ? (
            <EmptyState
              icon={Search}
              title="Nenhum processo encontrado"
              description="Tente ajustar a busca ou o filtro de status para encontrar o que procura."
            />
          ) : (
            <EmptyState
              icon={FileText}
              title="Nenhum processo cadastrado"
              description="Crie seu primeiro processo para começar a acompanhar atendimentos veiculares."
              actionLabel="Criar Novo Processo"
              actionTo="/app/processos/novo"
            />
          )}
        </div>
      ) : (
        <div className="bg-card rounded-xl border border-border shadow-sm divide-y divide-border">
          {filtered.map(p => {
            const cliente = clientes.find(c => c.id === p.cliente_id);
            const tipoServico = servicoMap[p.tipo_servico_id];
            const placa = veiculoMap[p.veiculo_id];
            return (
            <div key={p.id} className="flex items-center gap-4 px-5 py-4 hover:bg-muted/40 transition-colors">
              <Link to={`/app/processos/${p.id}`} className="flex items-center gap-4 flex-1 min-w-0">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">#{p.numero || p.id.slice(-6).toUpperCase()}</span>
                    {placa && (
                      <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded text-foreground">{placa}</span>
                    )}
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <User className="w-3 h-3" />{clienteMap[p.cliente_id] || 'Cliente não encontrado'}
                    </span>
                    {tipoServico && (
                      <span className="text-xs text-muted-foreground">• {tipoServico}</span>
                    )}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  {p.valor_cobrado && (
                    <p className="text-sm font-semibold text-foreground">
                      R$ {p.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  )}
                  {p.prazo_estimado && (
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1 justify-end">
                      <Calendar className="w-3 h-3" />
                      {format(parseISO(p.prazo_estimado), 'dd/MM/yyyy')}
                    </p>
                  )}
                </div>
              </Link>
              <PortalShortcut processo={p} cliente={cliente} />
              <WhatsAppActions
                cliente={cliente}
                tipoServico={tipoServico}
                placa={placa}
                valor={p.valor_cobrado}
              />
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}