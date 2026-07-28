import { base44 } from '@/api/base44Client';

// =====================================================
// TABELA DE CONSUMO DE CRÉDITOS IA
// Não há limite por funcionalidade — apenas CRÉDITOS IA
// =====================================================
export const CREDITOS_POR_TIPO = {
  mensagem: 1,
  followup: 1,
  resumo: 2,
  priorizacao: 2,
  insight_financeiro: 5,
  insight_executivo: 5,
};

/**
 * Verifica se a empresa pode executar mais IA com base nos CRÉDITOS do plano.
 * Fluxo obrigatório: verificar empresa → plano → saldo → limite mensal.
 * FAIL-CLOSED: em caso de erro, NÃO permite execução (protege contra consumo indevido).
 * @returns { podeExecutar, percentual, limite, usado, custo, motivo }
 */
export async function verificarLimiteIA(tipo) {
  let user;
  try {
    user = await base44.auth.me();
  } catch {
    return { podeExecutar: false, motivo: 'Não autenticado' };
  }
  if (!user) return { podeExecutar: false, motivo: 'Não autenticado' };

  // Buscar plano da empresa
  let planos;
  try {
    planos = await base44.entities.PlanoEmpresa.filter({ empresa_id: user.id }).catch(() => []);
  } catch {
    return { podeExecutar: false, motivo: 'Falha ao verificar plano da empresa' };
  }
  const plano = planos[0];

  // Sem plano = bloqueia (fail-closed)
  if (!plano) return { podeExecutar: false, motivo: 'Nenhum plano configurado para sua empresa. Contate o administrador.' };

  // Premium = teto de segurança (soft cap) — invisível em uso normal, só ativa em abuso
  if (plano.plano === 'premium') {
    const tetoSeguranca = plano.creditos_ia_teto_seguranca ?? 5000;
    const custoOperacao = CREDITOS_POR_TIPO[tipo] || 1;

    let usosPremium;
    try {
      usosPremium = await base44.entities.UsoIA.filter({ empresa_id: user.id }).catch(() => []);
    } catch {
      return { podeExecutar: false, motivo: 'Falha ao verificar consumo de IA' };
    }
    const inicioMesPrem = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const creditosUsadosPrem = usosPremium
      .filter(u => (u.data || u.created_date || '') >= inicioMesPrem)
      .reduce((acc, u) => acc + (u.creditos_estimados || 0), 0);

    if (creditosUsadosPrem + custoOperacao > tetoSeguranca) {
      return {
        podeExecutar: false,
        percentual: 100,
        limite: tetoSeguranca,
        usado: creditosUsadosPrem,
        custo: custoOperacao,
        ilimitado: true,
        motivo: `Você atingiu o teto de uso mensal de segurança (${tetoSeguranca} créditos). Fale com o suporte para revisar seu plano.`,
      };
    }

    return { podeExecutar: true, percentual: 0, limite: Infinity, usado: 0, ilimitado: true };
  }

  const limiteCreditos = plano.creditos_ia_limite ?? 0;
  const custoOperacao = CREDITOS_POR_TIPO[tipo] || 1;

  if (limiteCreditos === 0) {
    return { podeExecutar: false, percentual: 100, limite: 0, usado: 0, custo: custoOperacao, motivo: 'Seu plano não inclui créditos de IA. Faça upgrade para Pro ou Premium.' };
  }

  // Contar créditos consumidos no mês atual
  let usos;
  try {
    usos = await base44.entities.UsoIA.filter({ empresa_id: user.id }).catch(() => []);
  } catch {
    return { podeExecutar: false, motivo: 'Falha ao verificar consumo de IA' };
  }
  const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const usosMes = usos.filter(u => (u.data || u.created_date || '') >= inicioMes);
  const creditosUsados = usosMes.reduce((acc, u) => acc + (u.creditos_estimados || 0), 0);

  const percentual = Math.round((creditosUsados / limiteCreditos) * 100);
  const podeExecutar = (creditosUsados + custoOperacao) <= limiteCreditos;

  return {
    podeExecutar,
    percentual,
    limite: limiteCreditos,
    usado: creditosUsados,
    custo: custoOperacao,
    restante: Math.max(0, limiteCreditos - creditosUsados),
    proximoLimite: percentual >= 80,
    limiteAtingido: !podeExecutar,
    motivo: !podeExecutar ? `Limite mensal de ${limiteCreditos} créditos de IA atingido. Usados: ${creditosUsados}.` : null,
  };
}

/**
 * Retorna o saldo de créditos da empresa para exibição em UI.
 * Fail-closed: retorna limite 0 em caso de erro.
 */
export async function obterSaldoIA() {
  try {
    const user = await base44.auth.me();
    if (!user) return { limite: 0, usado: 0, restante: 0, percentual: 0 };

    const planos = await base44.entities.PlanoEmpresa.filter({ empresa_id: user.id }).catch(() => []);
    const plano = planos[0];

    if (!plano) return { limite: 0, usado: 0, restante: 0, percentual: 0, erro: 'Sem plano' };
    if (plano.plano === 'premium') {
      const tetoSeguranca = plano.creditos_ia_teto_seguranca ?? 5000;
      const inicioMesPrem = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
      const usosPrem = await base44.entities.UsoIA.filter({ empresa_id: user.id }).catch(() => []);
      const creditosUsadosPrem = usosPrem
        .filter(u => (u.data || u.created_date || '') >= inicioMesPrem)
        .reduce((acc, u) => acc + (u.creditos_estimados || 0), 0);
      if (creditosUsadosPrem >= tetoSeguranca) {
        return { limite: tetoSeguranca, usado: creditosUsadosPrem, restante: 0, percentual: 100, ilimitado: true, tetoAtingido: true };
      }
      return { limite: Infinity, usado: 0, restante: Infinity, percentual: 0, ilimitado: true };
    }

    const limiteCreditos = plano.creditos_ia_limite || 0;
    const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const usos = await base44.entities.UsoIA.filter({ empresa_id: user.id }).catch(() => []);
    const usosMes = usos.filter(u => (u.data || u.created_date || '') >= inicioMes);
    const creditosUsados = usosMes.reduce((acc, u) => acc + (u.creditos_estimados || 0), 0);

    return {
      limite: limiteCreditos,
      usado: creditosUsados,
      restante: Math.max(0, limiteCreditos - creditosUsados),
      percentual: limiteCreditos > 0 ? Math.round((creditosUsados / limiteCreditos) * 100) : 0,
    };
  } catch {
    return { limite: 0, usado: 0, restante: 0, percentual: 0 };
  }
}