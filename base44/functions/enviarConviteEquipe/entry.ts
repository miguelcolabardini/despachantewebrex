import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { erroInterno, empresaDoUsuario, ehAdministradorDaEmpresa, validarEmail } from '../../shared/seguranca.ts';
import { verificarBloqueio, registrarTentativa } from '../../shared/limiteTentativas.ts';
import { templateEmailWebrex, textoParaHtml } from '../../shared/emailTemplateWebrex.ts';

const HORA_MS = 60 * 60 * 1000;

// Envia o e-mail fixo de instruções do convite de equipe.
// Só para um convite pendente da própria empresa; assunto e texto não vêm do navegador.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Acesso restrito ao administrador da empresa.' }, { status: 403 });
    }

    const { email } = await req.json().catch(() => ({}));
    const emailLimpo = String(email || '').trim().toLowerCase();
    if (!validarEmail(emailLimpo)) return Response.json({ error: 'E-mail inválido.' }, { status: 400 });

    const sdk = base44.asServiceRole;
    const empresaId = empresaDoUsuario(user);
    const convites = await sdk.entities.ConviteEquipe.filter({ email: emailLimpo, empresa_id: empresaId, status: 'pendente' });
    if (!convites || convites.length === 0) {
      return Response.json({ error: 'Convite não encontrado.' }, { status: 404 });
    }

    // Limite: 20 e-mails de convite por empresa a cada hora
    const ctx = await verificarBloqueio(sdk, 'convite_equipe', empresaId);
    if (ctx.bloqueado) {
      return Response.json({ error: 'Muitos convites enviados. Tente novamente mais tarde.' }, { status: 429 });
    }
    await registrarTentativa(sdk, ctx, 20, HORA_MS, HORA_MS);

    const texto = `Olá!\n\nVocê foi convidado para fazer parte da equipe no DespachanteWebrex.\n\nPara entrar:\n1. Acesse: https://despachantewebrex.com/login\n2. Faça login com Google OU crie uma conta usando exatamente este e-mail (${emailLimpo})\n3. Pronto! Você será vinculado automaticamente à empresa.\n\nSe já tem uma conta com este e-mail, basta fazer login normalmente.`;

    await sdk.integrations.Core.SendEmail({
      to: emailLimpo,
      subject: 'Convite para entrar na equipe',
      html: templateEmailWebrex(textoParaHtml(texto)),
      category: 'transactional',
    });

    return Response.json({ sucesso: true });
  } catch (error) {
    return erroInterno('enviarConviteEquipe', error);
  }
}