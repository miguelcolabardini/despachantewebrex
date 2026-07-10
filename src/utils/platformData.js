import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export const PLANOS_INFO = {
  start: { nome: 'Start', cor: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20', hex: '#3b82f6', creditos: 0, usuarios: 1, automacoes: 0, precoMensal: 0 },
  pro: { nome: 'Pro', cor: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', hex: '#10b981', creditos: 300, usuarios: 5, automacoes: 100, precoMensal: 99 },
  premium: { nome: 'Premium', cor: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20', hex: '#a855f7', creditos: 2000, usuarios: 20, automacoes: 1000, precoMensal: 299 },
};

export const TIPOS_IA = {
  mensagem: { label: 'Mensagens', cor: '#60a5fa', bg: 'bg-blue-500/10', text: 'text-blue-400' },
  resumo: { label: 'Resumos', cor: '#34d399', bg: 'bg-emerald-500/10', text: 'text-emerald-400' },
  followup: { label: 'Follow-ups', cor: '#a78bfa', bg: 'bg-purple-500/10', text: 'text-purple-400' },
  priorizacao: { label: 'Priorização', cor: '#fb923c', bg: 'bg-orange-500/10', text: 'text-orange-400' },
  insight_financeiro: { label: 'Insight Financeiro', cor: '#22d3ee', bg: 'bg-cyan-500/10', text: 'text-cyan-400' },
  insight_executivo: { label: 'Insight Executivo', cor: '#f472b6', bg: 'bg-pink-500/10', text: 'text-pink-400' },
};

export function safeFormat(date, fmt = 'dd/MM/yyyy', opts = {}) {
  if (!date) return '—';
  try {
    const d = typeof date === 'string' ? parseISO(date) : new Date(date);
    if (isNaN(d.getTime())) return '—';
    return format(d, fmt, { locale: ptBR, ...opts });
  } catch {
    return '—';
  }
}

export function aggregateUsageByCompany(usoIA) {
  return usoIA.reduce((acc, uso) => {
    const eid = uso.empresa_id || '—';
    if (!acc[eid]) acc[eid] = { empresa_id: eid, creditos: 0, tipos: {}, cache_hits: 0, total_execucoes: 0 };
    acc[eid].creditos += uso.creditos_estimados || 0;
    acc[eid].total_execucoes++;
    if (!acc[eid].tipos[uso.tipo]) acc[eid].tipos[uso.tipo] = 0;
    acc[eid].tipos[uso.tipo]++;
    if (uso.usou_cache) acc[eid].cache_hits++;
    return acc;
  }, {});
}

export function buildDailySeries(records, dateField, valueExtractor, days = 30) {
  const today = new Date();
  const byDay = {};
  records.forEach(r => {
    const rd = r[dateField];
    if (!rd) return;
    const d = new Date(rd);
    if (isNaN(d.getTime())) return;
    const dateStr = d.toISOString().slice(0, 10);
    if (!byDay[dateStr]) byDay[dateStr] = [];
    byDay[dateStr].push(r);
  });
  const result = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    result.push({
      date: dateStr,
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      value: valueExtractor(byDay[dateStr] || []),
    });
  }
  return result;
}

export function buildCumulativeSeries(records, dateField, days = 30) {
  const today = new Date();
  const cutoff = new Date(today);
  cutoff.setDate(cutoff.getDate() - (days - 1));
  cutoff.setHours(0, 0, 0, 0);
  let cumulative = 0;
  const byDay = {};
  records.forEach(r => {
    const rd = r[dateField];
    if (!rd) return;
    const d = new Date(rd);
    if (isNaN(d.getTime())) return;
    if (d < cutoff) { cumulative++; return; }
    const dateStr = d.toISOString().slice(0, 10);
    if (!byDay[dateStr]) byDay[dateStr] = 0;
    byDay[dateStr]++;
  });
  const result = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    cumulative += byDay[d.toISOString().slice(0, 10)] || 0;
    result.push({ date: d.toISOString().slice(0, 10), label: `${d.getDate()}/${d.getMonth() + 1}`, value: cumulative });
  }
  return result;
}

export function getLastActivityByEmpresa(usoIA, processos, logsIntegracao) {
  const result = {};
  const update = (eid, dateStr) => {
    if (!eid || !dateStr) return;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return;
    if (!result[eid] || d > result[eid]) result[eid] = d;
  };
  usoIA.forEach(r => update(r.empresa_id, r.created_date));
  processos.forEach(r => update(r.empresa_id, r.created_date));
  logsIntegracao.forEach(r => update(r.empresa_id, r.created_date || r.data_evento));
  return result;
}

export function projectLimitReach(consumed, limit, dailyAvg) {
  if (limit <= 0 || dailyAvg <= 0) return null;
  if (consumed >= limit) return { daysToLimit: 0, projectedDate: new Date(), remaining: 0, exceeded: true };
  const remaining = limit - consumed;
  const daysToLimit = Math.ceil(remaining / dailyAvg);
  const projectedDate = new Date();
  projectedDate.setDate(projectedDate.getDate() + daysToLimit);
  return { daysToLimit, projectedDate, remaining, exceeded: false };
}

export function calculateTrend(usoIA, empresaId) {
  const now = new Date();
  const last7Start = new Date(now); last7Start.setDate(last7Start.getDate() - 7);
  const prev7Start = new Date(now); prev7Start.setDate(prev7Start.getDate() - 14);
  let recentCredits = 0, prevCredits = 0;
  usoIA.forEach(u => {
    if (u.empresa_id !== empresaId) return;
    const d = new Date(u.created_date || u.data);
    if (isNaN(d.getTime())) return;
    const credits = u.creditos_estimados || 0;
    if (d >= last7Start) recentCredits += credits;
    else if (d >= prev7Start) prevCredits += credits;
  });
  if (prevCredits === 0) return recentCredits > 0 ? 100 : 0;
  return Math.round(((recentCredits - prevCredits) / prevCredits) * 100);
}

export function getDailyAvg(usoIA, empresaId, days = 30) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  let total = 0;
  usoIA.forEach(u => {
    if (u.empresa_id !== empresaId) return;
    const d = new Date(u.created_date || u.data);
    if (isNaN(d.getTime()) || d < cutoff) return;
    total += u.creditos_estimados || 0;
  });
  return total / days;
}