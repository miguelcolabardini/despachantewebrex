import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import PageHeader from '@/components/shared/PageHeader';
import StatusBadge from '@/components/shared/StatusBadge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { format, parseISO, isWithinInterval, startOfMonth, endOfMonth, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { BarChart3, FileText, CreditCard, Download, Sheet, Globe, Eye, Users, FileUp, Award } from 'lucide-react';

function exportarRelatorioCSV(processosFiltrados, clienteMap, servicoMap) {
  const header = ['Número', 'Cliente', 'Serviço', 'Status', 'Valor', 'Prazo'];
  const rows = processosFiltrados.map(p => [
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
  const a = document.createElement('a'); a.href = url; a.download = 'relatorio.csv'; a.click();
  URL.revokeObjectURL(url);
}

function exportarRelatorioPDF(processosFiltrados, clienteMap, servicoMap) {
  import('jspdf').then(({ default: jsPDF }) => {
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text('Relatório de Processos', 14, 18);
    doc.setFontSize(9);
    const headers = ['Número', 'Cliente', 'Serviço', 'Status', 'Valor'];
    let y = 30;
    doc.setFont(undefined, 'bold');
    headers.forEach((h, i) => doc.text(h, 14 + i * 38, y));
    doc.setFont(undefined, 'normal');
    y += 6;
    processosFiltrados.forEach(p => {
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
    doc.save('relatorio.pdf');
  });
}

const COLORS = ['#2563EB', '#16a34a', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function Relatorios() {
  const hoje = new Date();
  const [dataInicio, setDataInicio] = useState(format(startOfMonth(hoje), 'yyyy-MM-dd'));
  const [dataFim, setDataFim] = useState(format(endOfMonth(hoje), 'yyyy-MM-dd'));
  const [statusFilter, setStatusFilter] = useState('todos');

  const { data: processos = [] } = useQuery({ queryKey: ['processos'], queryFn: () => base44.entities.Processo.list('-created_date', 1000) });
  const { data: cobrancas = [] } = useQuery({ queryKey: ['cobrancas'], queryFn: () => base44.entities.Cobranca.list('-created_date', 1000) });
  const { data: tiposServico = [] } = useQuery({ queryKey: ['tipos_servico'], queryFn: () => base44.entities.TipoServico.list() });
  const { data: clientes = [] } = useQuery({ queryKey: ['clientes'], queryFn: () => base44.entities.Cliente.list() });
  const { data: acessosPortal = [] } = useQuery({ queryKey: ['portal_acessos_rel'], queryFn: () => base44.entities.PortalAcesso.list('-created_date', 1000) });
  const { data: docsPortal = [] } = useQuery({ queryKey: ['documentos_portal_rel'], queryFn: () => base44.entities.Documento.list('-created_date', 1000) });
  const { data: assinaturasPortal = [] } = useQuery({ queryKey: ['assinaturas_portal_rel'], queryFn: () => base44.entities.AssinaturaDocumento.list('-created_date', 1000) });

  const servicoMap = Object.fromEntries(tiposServico.map(t => [t.id, t.nome]));
  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]));

  const processosFiltrados = processos.filter(p => {
    const data = p.created_date ? parseISO(p.created_date) : null;
    const matchData = !data || (data >= parseISO(dataInicio) && data <= parseISO(dataFim));
    const matchStatus = statusFilter === 'todos' || p.status === statusFilter;
    return matchData && matchStatus;
  });

  // Processos por tipo de serviço
  const porTipo = tiposServico.map(t => ({
    nome: t.nome,
    total: processos.filter(p => p.tipo_servico_id === t.id).length,
  })).filter(x => x.total > 0).sort((a, b) => b.total - a.total);

  // Receita por mês
  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - 5 + i, 1);
    const key = format(d, 'yyyy-MM');
    const label = format(d, 'MMM/yy', { locale: ptBR });
    const recebido = cobrancas
      .filter(c => c.status === 'pago' && c.data_pagamento?.startsWith(key))
      .reduce((acc, c) => acc + (c.valor || 0), 0);
    return { mes: label, recebido };
  });

  // Status dos processos
  const statusData = [
    { name: 'Aguardando Docs', value: processos.filter(p => p.status === 'aguardando_docs').length },
    { name: 'Em Andamento', value: processos.filter(p => p.status === 'em_andamento').length },
    { name: 'Aguardando Taxas', value: processos.filter(p => p.status === 'aguardando_taxas').length },
    { name: 'Finalizado', value: processos.filter(p => p.status === 'finalizado').length },
    { name: 'Cancelado', value: processos.filter(p => p.status === 'cancelado').length },
  ].filter(x => x.value > 0);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <PageHeader title="Relatórios" subtitle="Visão analítica do seu escritório" />

      {/* Filtros */}
      <div className="bg-card rounded-xl border border-border p-4 shadow-sm mb-6 flex flex-wrap gap-4">
        <div>
          <Label className="text-xs">Data início</Label>
          <Input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} className="mt-1 w-40" />
        </div>
        <div>
          <Label className="text-xs">Data fim</Label>
          <Input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} className="mt-1 w-40" />
        </div>
        <div>
          <Label className="text-xs">Status</Label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="mt-1 w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="aguardando_docs">Aguardando Docs</SelectItem>
              <SelectItem value="em_andamento">Em Andamento</SelectItem>
              <SelectItem value="aguardando_taxas">Aguardando Taxas</SelectItem>
              <SelectItem value="finalizado">Finalizado</SelectItem>
              <SelectItem value="cancelado">Cancelado</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Receita mensal */}
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-primary" /> Receita Mensal
          </h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={meses}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={v => [`R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 'Recebido']} />
              <Bar dataKey="recebido" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Status dos processos */}
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" /> Processos por Status
          </h2>
          {statusData.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">Sem dados</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`}>
                  {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Serviços mais solicitados */}
      <div className="bg-card rounded-xl border border-border p-5 shadow-sm mb-6">
        <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" /> Serviços Mais Solicitados
        </h2>
        {porTipo.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhum processo cadastrado ainda.</p>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={porTipo} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="nome" tick={{ fontSize: 11 }} width={130} />
              <Tooltip />
              <Bar dataKey="total" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* 📊 Uso do Portal */}
      <div className="bg-card rounded-xl border border-border p-5 shadow-sm mb-6">
        <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <Globe className="w-4 h-4 text-primary" /> 📊 Uso do Portal
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-4">
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="flex items-center gap-2 mb-1">
              <Eye className="w-3.5 h-3.5 text-blue-500" />
              <span className="text-xs text-muted-foreground">Total de acessos</span>
            </div>
            <p className="text-lg font-bold text-foreground">{acessosPortal.length}</p>
          </div>
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="flex items-center gap-2 mb-1">
              <Users className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-muted-foreground">Clientes ativos</span>
            </div>
            <p className="text-lg font-bold text-foreground">{new Set(acessosPortal.filter(a => a.cliente_id).map(a => a.cliente_id)).size}</p>
          </div>
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="flex items-center gap-2 mb-1">
              <FileUp className="w-3.5 h-3.5 text-cyan-500" />
              <span className="text-xs text-muted-foreground">Docs enviados (semana)</span>
            </div>
            <p className="text-lg font-bold text-foreground">
              {docsPortal.filter(d => {
                const data = d.enviado_em || d.created_date;
                return data && data >= format(subDays(hoje, 7), 'yyyy-MM-dd');
              }).length}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="flex items-center gap-2 mb-1">
              <Award className="w-3.5 h-3.5 text-purple-500" />
              <span className="text-xs text-muted-foreground">Assinaturas (semana)</span>
            </div>
            <p className="text-lg font-bold text-foreground">
              {assinaturasPortal.filter(a => {
                if (a.status !== 'assinado') return false;
                const data = a.assinado_em || a.created_date;
                return data && data >= format(subDays(hoje, 7), 'yyyy-MM-dd');
              }).length}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-muted/30">
            <div className="flex items-center gap-2 mb-1">
              <Eye className="w-3.5 h-3.5 text-orange-500" />
              <span className="text-xs text-muted-foreground">Último acesso</span>
            </div>
            <p className="text-sm font-bold text-foreground">
              {acessosPortal[0]?.data_acesso
                ? format(parseISO(acessosPortal[0].data_acesso), 'dd/MM HH:mm', { locale: ptBR })
                : '—'}
            </p>
          </div>
        </div>

        {/* Processos com mais acessos */}
        {(() => {
          const contagem = {};
          acessosPortal.forEach(a => { if (a.processo_id) contagem[a.processo_id] = (contagem[a.processo_id] || 0) + 1; });
          const top = Object.entries(contagem).sort((a, b) => b[1] - a[1]).slice(0, 5);
          if (top.length === 0) return null;
          return (
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-2">Processos com mais acessos:</p>
              <div className="space-y-1.5">
                {top.map(([pid, count], i) => {
                  const p = processos.find(pr => pr.id === pid);
                  const c = clientes.find(cl => cl.id === p?.cliente_id);
                  return (
                    <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-muted/20">
                      <span className="text-xs font-bold text-muted-foreground w-5">#{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">#{p?.numero || pid.slice(-6).toUpperCase()}</p>
                        <p className="text-xs text-muted-foreground truncate">{c?.nome || '—'}</p>
                      </div>
                      <span className="text-sm font-semibold text-primary">{count} acessos</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Tabela de processos */}
      <div className="bg-card rounded-xl border border-border shadow-sm">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-sm font-semibold">Processos no Período ({processosFiltrados.length})</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="gap-2 h-8 text-xs" onClick={() => exportarRelatorioCSV(processosFiltrados, clienteMap, servicoMap)}>
              <Sheet className="w-3.5 h-3.5" /> Exportar Excel
            </Button>
            <Button size="sm" variant="outline" className="gap-2 h-8 text-xs" onClick={() => exportarRelatorioPDF(processosFiltrados, clienteMap, servicoMap)}>
              <Download className="w-3.5 h-3.5" /> Exportar PDF
            </Button>
          </div>
        </div>
        <div className="divide-y divide-border max-h-96 overflow-y-auto">
          {processosFiltrados.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm">Nenhum processo no período selecionado.</div>
          ) : processosFiltrados.map(p => (
            <div key={p.id} className="flex items-center gap-4 px-5 py-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">#{p.numero || p.id.slice(-6).toUpperCase()}</p>
                <p className="text-xs text-muted-foreground">{clienteMap[p.cliente_id] || '—'} • {servicoMap[p.tipo_servico_id] || '—'}</p>
              </div>
              <StatusBadge status={p.status} />
              {p.valor_cobrado && (
                <p className="text-sm font-semibold text-foreground flex-shrink-0">
                  R$ {p.valor_cobrado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}