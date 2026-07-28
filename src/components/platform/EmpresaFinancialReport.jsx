import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { DollarSign, TrendingUp, Clock, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const STATUS_CONFIG = {
  pago: { label: 'Pago', color: 'text-emerald-400', bg: 'bg-emerald-500/10', icon: CheckCircle2 },
  pendente: { label: 'Pendente', color: 'text-amber-400', bg: 'bg-amber-500/10', icon: Clock },
  vencido: { label: 'Vencido', color: 'text-red-400', bg: 'bg-red-500/10', icon: AlertTriangle },
  cancelado: { label: 'Cancelado', color: 'text-slate-500', bg: 'bg-slate-500/10', icon: XCircle },
};

const formatBRL = (v) => (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function EmpresaFinancialReport({ empresaId }) {
  const { data: cobrancas = [] } = useQuery({
    queryKey: ['cobrancas_empresa', empresaId],
    queryFn: () => base44.entities.Cobranca.filter({ empresa_id: empresaId }),
  });
  const { data: processos = [] } = useQuery({
    queryKey: ['processos_fin_empresa', empresaId],
    queryFn: () => base44.entities.Processo.filter({ empresa_id: empresaId }),
  });

  const stats = useMemo(() => {
    const total = cobrancas.reduce((s, c) => s + (c.valor || 0), 0);
    const pago = cobrancas.filter(c => c.status === 'pago').reduce((s, c) => s + (c.valor || 0), 0);
    const pendente = cobrancas.filter(c => c.status === 'pendente').reduce((s, c) => s + (c.valor || 0), 0);
    const vencido = cobrancas.filter(c => c.status === 'vencido').reduce((s, c) => s + (c.valor || 0), 0);
    const cancelado = cobrancas.filter(c => c.status === 'cancelado').reduce((s, c) => s + (c.valor || 0), 0);
    return { total, pago, pendente, vencido, cancelado, count: cobrancas.length };
  }, [cobrancas]);

  const processoRevenue = useMemo(() => {
    const total = processos.reduce((s, p) => s + (p.valor_cobrado || 0), 0);
    const finalizados = processos.filter(p => p.status === 'finalizado').reduce((s, p) => s + (p.valor_cobrado || 0), 0);
    return { total, finalizados };
  }, [processos]);

  const monthlyData = useMemo(() => {
    const months = {};
    cobrancas.forEach(c => {
      const d = c.vencimento || c.created_date;
      if (!d) return;
      const key = d.substring(0, 7);
      if (!months[key]) months[key] = { mes: key, faturado: 0, recebido: 0 };
      months[key].faturado += c.valor || 0;
      if (c.status === 'pago') months[key].recebido += c.valor || 0;
    });
    return Object.values(months).sort((a, b) => a.mes.localeCompare(b.mes)).slice(-6).map(m => ({
      ...m,
      mesLabel: new Date(m.mes + '-01').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
    }));
  }, [cobrancas]);

  const pctRecebido = stats.total > 0 ? Math.round((stats.pago / stats.total) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <DollarSign className="w-4 h-4 text-indigo-400" />
            <p className="text-xs text-slate-500 uppercase tracking-wide">Total Faturado</p>
          </div>
          <p className="text-xl font-bold text-white">{formatBRL(stats.total)}</p>
          <p className="text-xs text-slate-500 mt-0.5">{stats.count} cobranças</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <p className="text-xs text-slate-500 uppercase tracking-wide">Recebido</p>
          </div>
          <p className="text-xl font-bold text-emerald-400">{formatBRL(stats.pago)}</p>
          <p className="text-xs text-slate-500 mt-0.5">{pctRecebido}% do total</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="w-4 h-4 text-amber-400" />
            <p className="text-xs text-slate-500 uppercase tracking-wide">Pendente</p>
          </div>
          <p className="text-xl font-bold text-amber-400">{formatBRL(stats.pendente)}</p>
          <p className="text-xs text-slate-500 mt-0.5">{cobrancas.filter(c => c.status === 'pendente').length} cobranças</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <p className="text-xs text-slate-500 uppercase tracking-wide">Vencido</p>
          </div>
          <p className="text-xl font-bold text-red-400">{formatBRL(stats.vencido)}</p>
          <p className="text-xs text-slate-500 mt-0.5">{cobrancas.filter(c => c.status === 'vencido').length} cobranças</p>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-white">Faturamento Mensal</h3>
          </div>
          <p className="text-xs text-slate-500">Últimos 6 meses</p>
        </div>
        {monthlyData.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis dataKey="mesLabel" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '8px', fontSize: '12px' }}
                labelStyle={{ color: '#94a3b8' }}
                formatter={(value, name) => [formatBRL(value), name === 'faturado' ? 'Faturado' : 'Recebido']}
              />
              <Bar dataKey="faturado" fill="#6366f1" radius={[4, 4, 0, 0]} name="faturado" />
              <Bar dataKey="recebido" fill="#10b981" radius={[4, 4, 0, 0]} name="recebido" />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="py-12 text-center text-slate-500">
            <DollarSign className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Nenhuma cobrança registrada ainda.</p>
          </div>
        )}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800">
          <h3 className="text-sm font-semibold text-white">Cobranças Recentes</h3>
        </div>
        {cobrancas.length > 0 ? (
          <div className="divide-y divide-slate-800 max-h-72 overflow-y-auto scrollbar-thin">
            {cobrancas.slice(0, 15).map(c => {
              const sc = STATUS_CONFIG[c.status] || STATUS_CONFIG.pendente;
              const SIcon = sc.icon;
              return (
                <div key={c.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-800/30">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${sc.bg}`}>
                    <SIcon className={`w-4 h-4 ${sc.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">{c.descricao || 'Cobrança'}</p>
                    <p className="text-xs text-slate-500">
                      Venc: {c.vencimento ? new Date(c.vencimento).toLocaleDateString('pt-BR') : '—'}
                      {c.data_pagamento && ` · Pago em ${new Date(c.data_pagamento).toLocaleDateString('pt-BR')}`}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-white">{formatBRL(c.valor)}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${sc.bg} ${sc.color}`}>{sc.label}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-12 text-center text-slate-500">
            <p className="text-sm">Nenhuma cobrança registrada.</p>
          </div>
        )}
      </div>
    </div>
  );
}