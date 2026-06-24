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
 * @returns { podeExecutar, percentual, limite, usado, custo, motivo }
 */
export async function verificarLimiteIA(tipo) {
  try {
    const user = await base44.auth.me();
    if (!user) return { podeExecutar: false, motivo: 'Não autenticado' };

    // Buscar plano da empresa
    const planos = await base44.entities.PlanoEmpresa.filter({ empresa_id: user.id }).catch(() => []);
    const plano = planos[0];

    if (!plano) return { podeExecutar: true, percentual: 0, limite: Infinity, usado: 0, motivo: 'Sem plano configurado' };

    // Premium = ilimitado
    if (plano.plano === 'premium') {
      return { podeExecutar: true, percentual: 0, limite: Infinity, usado: 0, ilimitado: true };
    }

    const limiteCreditos = plano.creditos_ia_limite || 0;
    const custoOperacao = CREDITOS_POR_TIPO[tipo] || 1;

    if (limiteCreditos === 0) {
      return { podeExecutar: false, percentual: 100, limite: 0, usado: 0, custo: custoOperacao, motivo: 'Seu plano não inclui créditos de IA. Faça upgrade para Pro ou Premium.' };
    }

    // Contar créditos consumidos no mês atual
    const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const usos = await base44.entities.UsoIA.filter({ empresa_id: user.id }).catch(() => []);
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
  } catch {
    return { podeExecutar: true, percentual: 0, limite: Infinity, usado: 0, erro: true };
  }
}

/**
 * Retorna o saldo de créditos da empresa para exibição em UI.
 */
export async function obterSaldoIA() {
  try {
    const user = await base44.auth.me();
    if (!user) return { limite: 0, usado: 0, restante: 0, percentual: 0 };

    const planos = await base44.entities.PlanoEmpresa.filter({ empresa_id: user.id }).catch(() => []);
    const plano = planos[0];

    if (!plano) return { limite: Infinity, usado: 0, restante: Infinity, percentual: 0, ilimitado: true };
    if (plano.plano === 'premium') return { limite: Infinity, usado: 0, restante: Infinity, percentual: 0, ilimitado: true };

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