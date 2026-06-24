import { base44 } from '@/api/base44Client';

/**
 * Verifica se o usuário pode executar mais chamadas de IA com base no plano.
 * Retorna { podeExecutar, percentual, limite, usado, tipo }.
 */
export async function verificarLimiteIA(tipo) {
  try {
    const user = await base44.auth.me();
    if (!user) return { podeExecutar: false, motivo: 'Não autenticado' };

    // Admins não têm limite
    if (user.role === 'admin') {
      // Buscar plano mesmo assim para exibir no dashboard
      const planos = await base44.entities.PlanoEmpresa.filter({ empresa_id: user.id }).catch(() => []);
      const plano = planos[0];
      if (!plano || plano.plano === 'premium') return { podeExecutar: true, percentual: 0, limite: Infinity, usado: 0, ilimitado: true };
    }

    // Buscar plano da empresa
    const planos = await base44.entities.PlanoEmpresa.filter({ empresa_id: user.id }).catch(() => []);
    const plano = planos[0];

    if (!plano) return { podeExecutar: true, percentual: 0, limite: Infinity, usado: 0, motivo: 'Sem plano configurado' };

    // Definir limite por tipo
    const limites = {
      mensagem: plano.mensagens_ia_limite || 0,
      resumo: plano.resumos_limite || 0,
      followup: plano.followups_limite || 0,
    };
    const limite = limites[tipo] ?? 0;

    if (limite === 0) return { podeExecutar: false, percentual: 100, limite: 0, usado: 0, motivo: 'Seu plano não inclui este recurso de IA' };

    // Contar uso no mês atual
    const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const usos = await base44.entities.UsoIA.filter({ empresa_id: user.id, tipo }).catch(() => []);
    const usosMes = usos.filter(u => (u.data || u.created_date || '') >= inicioMes);
    const usado = usosMes.length;
    const percentual = Math.round((usado / limite) * 100);

    return {
      podeExecutar: usado < limite,
      percentual,
      limite,
      usado,
      proximoLimite: percentual >= 80,
      limiteAtingido: percentual >= 100,
    };
  } catch {
    return { podeExecutar: true, percentual: 0, limite: Infinity, usado: 0, erro: true };
  }
}