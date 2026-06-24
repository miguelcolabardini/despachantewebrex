import { useMemo } from 'react';
import {
  PieChart, Pie, Cell,
  LineChart, Line,
  BarChart, Bar,
  AreaChart, Area,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts';
import { Card } from '@/components/ui/card';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const STATUS_COLORS = {
  em_andamento: '#2563EB',
  aguardando_docs: '#F59E0B',
  aguardando_taxas: '#06B6D4',
  finalizado: '#10B981',
  cancelado: '#EF4444',
};
const STATUS_LABELS = {
  em_andamento: 'Em Andamento',
  aguardando_docs: 'Aguard. Docs',
  aguardando_taxas: 'Aguard. Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

function ChartCard({ title, subtitle, children }) {
  return (
    <Card className="p-4 sm:p-5 shadow-premium">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </Card>
  );
}

const tooltipStyle = {
  backgroundColor: 'hsl(222 47% 11%)',
  border: 'none',
  borderRadius: '0.5rem',
  fontSize: '12px',
  color: '#fff',
  padding: '8px 12px',
};

export default function DashboardCharts({ processos, cobrancas, clientes, tiposServico }) {
  const hoje = new Date();

  const statusData = useMemo(() => {
    const counts = {};
    processos.forEach(p => { counts[p.status] = (counts[p.status] || 0) + 1; });
    return Object.entries(counts).map(([status, value]) => ({
      name: STATUS_LABELS[status] || status,
      value, color: STATUS_COLORS[status] || '#94A3B8',
    }));
  }, [processos]);

  const revenueData = useMemo(() => {
    const data = [];
    for (let i = 5; i >= 0; i--) {
      const date = subMonths(hoje, i);
      const start = format(startOfMonth(date), 'yyyy-MM-dd');
      const end = format(endOfMonth(date), 'yyyy-MM-dd');
      const revenue = cobrancas
        .filter(c => c.status === 'pago' && c.data_pagamento >= start && c.data_pagamento <= end)
        .reduce((acc, c) => acc + (c.valor || 0), 0);
      data.push({ month: format(date, 'MMM', { locale: ptBR }), revenue });
    }
    return data;
  }, [cobrancas]);

  const servicesData = useMemo(() => {
    const counts = {};
    processos.forEach(p => {
      const id = p.tipo_servico_id;
      if (id) counts[id] = (counts[id] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([id, count]) => ({
        name: (tiposServico.find(t => t.id === id)?.nome || '—').slice(0, 12),
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [processos, tiposServico]);

  const clientEvolution = useMemo(() => {
    const data = [];
    for (let i = 5; i >= 0; i--) {
      const date = subMonths(hoje, i);
      const end = format(endOfMonth(date), 'yyyy-MM-dd');
      const count = clientes.filter(c => c.created_date && c.created_date.slice(0, 10) <= end).length;
      data.push({ month: format(date, 'MMM', { locale: ptBR }), clients: count });
    }
    return data;
  }, [clientes]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Donut: Processos por Status */}
      <ChartCard title="Processos por Status" subtitle="Distribuição atual">
        {statusData.length > 0 ? (
          <div className="flex items-center gap-4">
            <ResponsiveContainer width="50%" height={180}>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={2}>
                  {statusData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-1.5">
              {statusData.map((s, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: s.color }} />
                  <span className="text-muted-foreground flex-1 truncate">{s.name}</span>
                  <span className="font-semibold text-foreground">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="h-[180px] flex items-center justify-center text-sm text-muted-foreground">Sem dados</div>
        )}
      </ChartCard>

      {/* Line: Receita Mensal */}
      <ChartCard title="Receita Mensal" subtitle="Últimos 6 meses">
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={revenueData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'hsl(215 16% 47%)' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: 'hsl(215 16% 47%)' }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${v >= 1000 ? (v/1000).toFixed(0) + 'k' : v}`} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => `R$ ${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} />
            <Line type="monotone" dataKey="revenue" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3, fill: '#2563EB' }} activeDot={{ r: 5 }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Bar: Serviços Mais Vendidos */}
      <ChartCard title="Serviços Mais Vendidos" subtitle="Por número de processos">
        {servicesData.length > 0 ? (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={servicesData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'hsl(215 16% 47%)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'hsl(215 16% 47%)' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'hsl(221 83% 53% / 0.05)' }} />
              <Bar dataKey="count" fill="#06B6D4" radius={[6, 6, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[180px] flex items-center justify-center text-sm text-muted-foreground">Sem dados</div>
        )}
      </ChartCard>

      {/* Area: Evolução de Clientes */}
      <ChartCard title="Evolução de Clientes" subtitle="Total acumulado por mês">
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={clientEvolution} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="clientGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'hsl(215 16% 47%)' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: 'hsl(215 16% 47%)' }} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area type="monotone" dataKey="clients" stroke="#2563EB" strokeWidth={2.5} fill="url(#clientGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}