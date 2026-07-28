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

// Custo estimado por crédito de IA em BRL.
// Valor placeholder — ajustar conforme custo real de tokens observado no painel de billing da API.
// 1 crédito ≈ 1 execução de IA, mas o custo real varia por tipo, então este é um valor médio estimado.
export const CUSTO_ESTIMADO_POR_CREDITO_BRL = 0.15;

/**
 * Constrói um relatório semanal de consumo de IA para uma empresa.
 * Retorna array de objetos, um por semana (do mais antigo ao mais recente).
 */
export function buildWeeklyReport(usoIA, empresaId, numSemanas = 8) {
  const now = new Date();
  now.setHours(23, 59, 59, 999);
  const weeks = [];

  for (let i = numSemanas - 1; i >= 0; i--) {
    const semanaFim = new Date(now);
    semanaFim.setDate(semanaFim.getDate() - i * 7);
    const semanaInicio = new Date(semanaFim);
    semanaInicio.setDate(semanaInicio.getDate() - 6);
    semanaInicio.setHours(0, 0, 0, 0);

    const registrosSemana = usoIA.filter(u => {
      if (u.empresa_id !== empresaId) return false;
      const d = new Date(u.created_date || u.data);
      if (isNaN(d.getTime())) return false;
      return d >= semanaInicio && d <= semanaFim;
    });

    const totalExecucoes = registrosSemana.length;
    const totalCreditos = registrosSemana.reduce((s, u) => s + (u.creditos_estimados || 0), 0);
    const cacheHits = registrosSemana.filter(u => u.usou_cache).length;

    const creditosPorTipo = {};
    registrosSemana.forEach(u => {
      const tipo = u.tipo || 'outro';
      creditosPorTipo[tipo] = (creditosPorTipo[tipo] || 0) + (u.creditos_estimados || 0);
    });

    weeks.push({
      semana_inicio: semanaInicio.toISOString().slice(0, 10),
      semana_fim: semanaFim.toISOString().slice(0, 10),
      total_execucoes: totalExecucoes,
      total_creditos: totalCreditos,
      creditos_por_tipo: creditosPorTipo,
      taxa_cache: totalExecucoes > 0 ? Math.round((cacheHits / totalExecucoes) * 100) : 0,
      custo_estimado_brl: Math.round(totalCreditos * CUSTO_ESTIMADO_POR_CREDITO_BRL * 100) / 100,
    });
  }

  return weeks;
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

/**
 * Calcula o Health Score (0-100) de uma empresa com base em:
 * - Atividade recente (IA + processos) — 40pts
 * - Uso do limite de créditos — 25pts (uso saudável 20-80%)
 * - Crescimento de consumo — 20pts
 * - Uso de cache (eficiência) — 15pts
 */
export function calculateHealthScore(empresaId, { planos, usoIA, processos, consumoPorEmpresa }) {
  const plano = planos.find(p => p.empresa_id === empresaId);
  if (!plano) return { score: 0, level: 'sem_dados', factors: {} };

  const now = new Date();
  const cutoff7d = new Date(now); cutoff7d.setDate(cutoff7d.getDate() - 7);
  const cutoff30d = new Date(now); cutoff30d.setDate(cutoff30d.getDate() - 30);

  // Fator 1: Atividade recente (40 pts)
  const iaRecente = usoIA.filter(u => u.empresa_id === empresaId && new Date(u.created_date || u.data) >= cutoff7d).length;
  const processosRecentes = processos.filter(p => p.empresa_id === empresaId && new Date(p.created_date) >= cutoff7d).length;
  const atividadeTotal = iaRecente + processosRecentes;
  let scoreAtividade = 0;
  if (atividadeTotal >= 10) scoreAtividade = 40;
  else if (atividadeTotal >= 5) scoreAtividade = 30;
  else if (atividadeTotal >= 1) scoreAtividade = 20;
  else scoreAtividade = 0;

  // Fator 2: Uso do limite de créditos (25 pts) — faixa saudável 20-80%
  const consumo = consumoPorEmpresa[empresaId] || { creditos: 0 };
  const limite = plano.creditos_ia_limite ?? 0;
  let scoreLimite = 0;
  if (limite > 0) {
    const pct = (consumo.creditos / limite) * 100;
    if (pct >= 20 && pct <= 80) scoreLimite = 25;
    else if (pct > 80 && pct <= 100) scoreLimite = 15;
    else if (pct > 100) scoreLimite = 5;
    else if (pct > 0 && pct < 20) scoreLimite = 10;
  } else {
    scoreLimite = consumo.creditos > 0 ? 20 : 0;
  }

  // Fator 3: Crescimento de consumo (20 pts)
  const trend = calculateTrend(usoIA, empresaId);
  let scoreCrescimento = 0;
  if (trend > 0) scoreCrescimento = 20;
  else if (trend === 0 && consumo.creditos > 0) scoreCrescimento = 10;
  else scoreCrescimento = 0;

  // Fator 4: Eficiência de cache (15 pts)
  const cacheHits = consumo.cache_hits || 0;
  const totalExecucoes = consumo.total_execucoes || 0;
  const cacheRatio = totalExecucoes > 0 ? cacheHits / totalExecucoes : 0;
  let scoreCache = Math.round(cacheRatio * 15);

  const score = Math.min(100, scoreAtividade + scoreLimite + scoreCrescimento + scoreCache);
  let level;
  if (score >= 75) level = 'excelente';
  else if (score >= 50) level = 'bom';
  else if (score >= 25) level = 'atencao';
  else level = 'critico';

  return {
    score,
    level,
    factors: {
      atividade: { pontos: scoreAtividade, max: 40, detalhe: `${atividadeTotal} ações em 7d` },
      limite: { pontos: scoreLimite, max: 25, detalhe: limite > 0 ? `${Math.round((consumo.creditos / limite) * 100)}% do limite` : 'sem limite' },
      crescimento: { pontos: scoreCrescimento, max: 20, detalhe: trend > 0 ? `↑${trend}%` : trend < 0 ? `↓${Math.abs(trend)}%` : 'estável' },
      cache: { pontos: scoreCache, max: 15, detalhe: `${cacheHits}/${totalExecucoes} cache` },
    },
  };
}

/**
 * Estatísticas de engajamento: empresas ativas vs dormentes nos últimos 7 e 30 dias
 */
export function getEngagementStats(planos, usoIA, processos) {
  const now = new Date();
  const cutoff7d = new Date(now); cutoff7d.setDate(cutoff7d.getDate() - 7);
  const cutoff30d = new Date(now); cutoff30d.setDate(cutoff30d.getDate() - 30);

  const empresasAtivas7d = new Set();
  const empresasAtivas30d = new Set();

  usoIA.forEach(u => {
    const d = new Date(u.created_date || u.data);
    if (isNaN(d.getTime())) return;
    if (d >= cutoff7d) empresasAtivas7d.add(u.empresa_id);
    if (d >= cutoff30d) empresasAtivas30d.add(u.empresa_id);
  });
  processos.forEach(p => {
    const d = new Date(p.created_date);
    if (isNaN(d.getTime())) return;
    if (d >= cutoff7d) empresasAtivas7d.add(p.empresa_id);
    if (d >= cutoff30d) empresasAtivas30d.add(p.empresa_id);
  });

  const totalEmpresas = planos.length;
  const ativas7d = empresasAtivas7d.size;
  const ativas30d = empresasAtivas30d.size;
  const dormentes = totalEmpresas - ativas30d;
  const taxaEngajamento = totalEmpresas > 0 ? Math.round((ativas7d / totalEmpresas) * 100) : 0;

  return { totalEmpresas, ativas7d, ativas30d, dormentes, taxaEngajamento };
}

/**
 * Projeção de receita: MRR, ARR e por plano
 */
export function getRevenueProjection(planos) {
  let mrr = 0;
  const porPlano = { start: 0, pro: 0, premium: 0 };
  const empresasPorPlano = { start: 0, pro: 0, premium: 0 };

  planos.forEach(p => {
    if (!p.ativo) return;
    const info = PLANOS_INFO[p.plano];
    if (!info) return;
    mrr += info.precoMensal;
    porPlano[p.plano] += info.precoMensal;
    empresasPorPlano[p.plano]++;
  });

  const arr = mrr * 12;
  const arpu = planos.filter(p => p.ativo).length > 0 ? Math.round(mrr / planos.filter(p => p.ativo).length) : 0;

  return { mrr, arr, arpu, porPlano, empresasPorPlano };
}

/**
 * Detecta empresas em risco de churn (inatividade + baixo health score)
 */
export function getChurnRiskCompanies(planos, usoIA, processos, consumoPorEmpresa) {
  const now = new Date();
  const cutoff14d = new Date(now); cutoff14d.setDate(cutoff14d.getDate() - 14);

  return planos.filter(p => p.ativo).map(plano => {
    const eid = plano.empresa_id;
    const iaRecente = usoIA.filter(u => u.empresa_id === eid && new Date(u.created_date || u.data) >= cutoff14d).length;
    const procRecentes = processos.filter(p => p.empresa_id === eid && new Date(p.created_date) >= cutoff14d).length;
    const consumo = consumoPorEmpresa[eid] || { creditos: 0, total_execucoes: 0 };
    const diasInativo = getLastActivityDays(eid, usoIA, processos);
    const score = calculateHealthScore(eid, { planos, usoIA, processos, consumoPorEmpresa });

    let risco = 'baixo';
    if (diasInativo > 14) risco = 'alto';
    else if (diasInativo > 7 || score.score < 30) risco = 'medio';

    return {
      empresaId: eid,
      plano: plano.plano,
      diasInativo,
      score: score.score,
      risco,
      totalExecucoes: consumo.total_execucoes || 0,
      creditos: consumo.creditos || 0,
    };
  }).filter(e => e.risco !== 'baixo').sort((a, b) => {
    const order = { alto: 0, medio: 1 };
    return order[a.risco] - order[b.risco] || b.diasInativo - a.diasInativo;
  });
}

function getLastActivityDays(empresaId, usoIA, processos) {
  let lastDate = null;
  const check = (eid, dateStr) => {
    if (eid !== empresaId || !dateStr) return;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return;
    if (!lastDate || d > lastDate) lastDate = d;
  };
  usoIA.forEach(u => check(u.empresa_id, u.created_date || u.data));
  processos.forEach(p => check(p.empresa_id, p.created_date));
  if (!lastDate) return 999;
  return Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
}