import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, ehAdministradorDaEmpresa } from '../../shared/seguranca.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // O feedback concede desconto no plano: só o administrador da empresa pode enviar.
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Apenas o administrador da empresa pode enviar o feedback.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { mensagem, nota } = body;
    if (!mensagem || !String(mensagem).trim()) {
      return Response.json({ error: 'A mensagem do feedback é obrigatória.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;
    const empresaId = user.empresa_id || user.id;

    // Buscar a inscrição beta vinculada (via convite aceito, ou por e-mail)
    let inscricaoId = null;
    const convites = await sdk.entities.ConviteBeta.filter({ usuario_id: user.id });
    const convite = (convites || []).find(c => c.status === 'aceito') || (convites || [])[0] || null;
    if (convite && convite.inscricao_beta_id) {
      inscricaoId = convite.inscricao_beta_id;
    }
    if (!inscricaoId) {
      const inscricoes = await sdk.entities.InscricaoBeta.filter({ email: user.email });
      if (inscricoes && inscricoes.length > 0) {
        inscricaoId = inscricoes[0].id;
      }
    }

    // O feedback e o desconto só podem ser concedidos uma única vez por empresa
    const planos = await sdk.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
    const planoEmpresa = planos && planos.length > 0 ? planos[0] : null;
    if (planoEmpresa && planoEmpresa.feedback_beta_enviado) {
      return Response.json({ error: 'Feedback já enviado anteriormente. O desconto já foi aplicado à sua conta.' }, { status: 400 });
    }

    await sdk.entities.FeedbackBeta.create({
      empresa_id: empresaId,
      inscricao_beta_id: inscricaoId || '',
      mensagem: String(mensagem).trim(),
      nota: typeof nota === 'number' ? nota : null,
      criado_em: new Date().toISOString()
    });

    // Conceder o desconto de feedback beta no plano da empresa
    if (planoEmpresa) {
      const descontoValidoAte = new Date();
      descontoValidoAte.setMonth(descontoValidoAte.getMonth() + 6);
      await sdk.entities.PlanoEmpresa.update(planoEmpresa.id, {
        feedback_beta_enviado: true,
        desconto_percentual: 50,
        desconto_valido_ate: descontoValidoAte.toISOString(),
        desconto_motivo: 'Feedback programa Beta'
      });
    }

    return Response.json({ success: true });
  } catch (error) {
    return erroInterno('enviarFeedbackBeta', error);
  }
}