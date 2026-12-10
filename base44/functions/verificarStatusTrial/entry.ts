import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno } from '../../shared/seguranca.ts';
import { descontoDisponivel } from '../../shared/stripePlanos.ts';
import { acessoLiberadoPeloStatus } from '../../shared/stripeAssinatura.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const empresaId = user.empresa_id || user.id;
    const planos = await base44.asServiceRole.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
    if (!planos || planos.length === 0) {
      return Response.json({ bloqueado: false, assinatura_ativa: false, plano: null });
    }

    const plano = planos[0];
    const now = new Date().toISOString();
    const assinatura = {
      plano: plano.plano || null,
      status_assinatura: plano.status_assinatura || null,
      periodo_atual_fim: plano.periodo_atual_fim || null,
      assinatura_ativa:
        !!plano.stripe_subscription_id &&
        acessoLiberadoPeloStatus(plano.status_assinatura) &&
        !plano.acesso_bloqueado,
    };
    const oferta = {
      feedback_enviado: !!plano.feedback_beta_enviado,
      desconto_disponivel: descontoDisponivel(plano),
      desconto_prazo_resgate: plano.desconto_prazo_resgate || plano.desconto_valido_ate || null,
    };

    // Teste vencido: bloquear acesso (os dados ficam guardados)
    if (plano.trial_ativo && plano.trial_termina_em && plano.trial_termina_em < now) {
      await base44.asServiceRole.entities.PlanoEmpresa.update(plano.id, {
        trial_ativo: false,
        acesso_bloqueado: true
      });
      return Response.json({ bloqueado: true, motivo: 'trial_expirado', ...assinatura, assinatura_ativa: false, ...oferta });
    }

    if (plano.acesso_bloqueado) {
      return Response.json({ bloqueado: true, motivo: 'trial_expirado', ...assinatura, ...oferta });
    }

    return Response.json({
      bloqueado: false,
      trial_ativo: !!plano.trial_ativo,
      trial_termina_em: plano.trial_termina_em || null,
      ...assinatura,
      ...oferta,
    });
  } catch (error) {
    return erroInterno('verificarStatusTrial', error);
  }
}