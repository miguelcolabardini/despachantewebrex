import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import PageHeader from '@/components/shared/PageHeader';
import KpiCard from '@/components/shared/KpiCard';
import StatusBadge from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import {
  FileText, Users, CreditCard, AlertTriangle,
  TrendingUp, Clock, CheckCircle, Plus
} from 'lucide-react';
import { format, isAfter, addDays, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function Dashboard() {
  const { data: processos = [] } = useQuery({
    queryKey: ['processos'],
    queryFn: () => base44.entities.Processo.list('-created_date', 200),
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes'],
    queryFn: () => base44.entities.Cliente.list(),
  });

  const { data: cobrancas = [] } = useQuery({
    queryKey: ['cobrancas'],
    queryFn: () => base44.entities.Cobranca.list('-created_date', 200),
  });

  const hoje = new Date();
  const em7dias = addDays(hoje, 7);

  const processosAbertos = processos.filter(p => !['finalizado', 'cancelado'].includes(p.status));
  const processosVencendo = processos.filter(p => {
    if (!p.prazo_estimado || ['finalizado', 'cancelado'].includes(p.status)) return false;
    const prazo = parseISO(p.prazo_estimado);
    return isAfter(em7dias, prazo);
  });

  const cobrancasPendentes = cobrancas.filter(c => c.status === 'pendente');
  const receitaMes = cobrancas
    .filter(c => c.status === 'pago' && c.data_pagamento?.startsWith(format(hoje, 'yyyy-MM')))
    .reduce((acc, c) => acc + (c.valor || 0), 0);

  const receitaEsperada = cobrancasPendentes.reduce((acc, c) => acc + (c.valor || 0), 0);

  // Dados para gráfico (últimos 6 meses simulados com dados reais)
  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - 5 + i, 1);
    const key = format(d, 'yyyy-MM');
    const label = format(d, 'MMM', { locale: ptBR });
    const recebido = cobrancas
      .filter(c => c.status === 'pago' && c.data_pagamento?.startsWith(key))
      .reduce((acc, c) => acc + (c.valor || 0), 0);
    return { mes: label, recebido };
  });

  const processosRecentes = processos.slice(0, 5);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <PageHeader
        title="Dashboard"
        subtitle={`Bem-vindo! Hoje é ${format(hoje, "EEEE, d 'de' MMMM", { locale: ptBR })}`}
        action={
          <Link to="/app/processos/novo">
            <Button className="gap-2">
              <Plus className="w-4 h-4" /> Novo Processo
            </Button>
          </Link>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <KpiCard
          title="Processos em Aberto"
          value={processosAbertos.length}
          subtitle={`${processos.filter(p => p.status === 'em_andamento').length} em andamento`}
          icon={FileText}
          color="blue"
        />
        <KpiCard
          title="Vencendo em 7 dias"
          value={processosVencendo.length}
          subtitle="Requer atenção"
          icon={AlertTriangle}
          color="orange"
        />
        <KpiCard
          title="Cobranças Pendentes"
          value={cobrancasPendentes.length}
          subtitle={`R$ ${receitaEsperada.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
          icon={CreditCard}
          color="purple"
        />
        <KpiCard
          title="Receita do Mês"
          value={`R$ ${receitaMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
          subtitle="Pagamentos recebidos"
          icon={TrendingUp}
          color="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gráfico */}
        <div className="lg:col-span-2 bg-card rounded-xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground mb-4">Receita Mensal (R$)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={meses}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="mes" tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
              <YAxis tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
              <Tooltip
                contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
                formatter={(v) => [`R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 'Recebido']}
              />
              <Bar dataKey="recebido" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Alertas */}
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-500" /> Atenção Necessária
          </h2>
          {processosVencendo.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <CheckCircle className="w-8 h-8 text-green-400 mb-2" />
              <p className="text-sm text-muted-foreground">Nenhum processo vencendo em breve</p>
            </div>
          ) : (
            <div className="space-y-3">
              {processosVencendo.slice(0, 4).map(p => (
                <Link key={p.id} to={`/app/processos/${p.id}`} className="block">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-orange-50 border border-orange-100 hover:bg-orange-100 transition-colors">
                    <div>
                      <p className="text-xs font-semibold text-orange-800">#{p.numero || p.id.slice(-6)}</p>
                      <p className="text-xs text-orange-600 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {p.prazo_estimado ? format(parseISO(p.prazo_estimado), 'dd/MM/yyyy') : '—'}
                      </p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Processos Recentes */}
      <div className="mt-6 bg-card rounded-xl border border-border shadow-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">Processos Recentes</h2>
          <Link to="/app/processos">
            <Button variant="ghost" size="sm" className="text-primary text-xs">Ver todos</Button>
          </Link>
        </div>
        <div className="divide-y divide-border">
          {processosRecentes.length === 0 && (
            <div className="py-12 text-center text-muted-foreground text-sm">
              Nenhum processo cadastrado ainda.{' '}
              <Link to="/app/processos/novo" className="text-primary underline">Criar primeiro processo</Link>
            </div>
          )}
          {processosRecentes.map(p => (
            <Link key={p.id} to={`/app/processos/${p.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-muted/40 transition-colors">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <FileText className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  Processo #{p.numero || p.id.slice(-6)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {p.prazo_estimado ? `Prazo: ${format(parseISO(p.prazo_estimado), 'dd/MM/yyyy')}` : 'Sem prazo'}
                </p>
              </div>
              <StatusBadge status={p.status} />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}