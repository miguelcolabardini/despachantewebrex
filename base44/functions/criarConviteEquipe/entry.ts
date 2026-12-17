import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { erroInterno, empresaDoUsuario, ehAdministradorDaEmpresa, validarEmail } from '../../shared/seguranca.ts';

const PERFIS = ['administrador', 'financeiro', 'atendimento', 'operacional', 'funcionario'];
const DIAS_VALIDADE = 7;
const DIA_MS = 24 * 60 * 60 * 1000;

// Cria o convite de equipe pelo servidor: a empresa vem da sessão (nunca do body)
// e o limite de assentos do plano é conferido aqui — a tela é apenas informativa.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Somente o proprietário ou um administrador da empresa pode convidar funcionários.' }, { status: 403 });
    }

    const empresaId = empresaDoUsuario(user);
    if (!empresaId) return Response.json({ error: 'Empresa não identificada.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const email = String((body && body.email) || '').trim().toLowerCase();
    const perfil = String((body && body.perfil_interno) || '').trim();
    if (!validarEmail(email)) return Response.json({ error: 'E-mail inválido.' }, { status: 400 });
    if (!PERFIS.includes(perfil)) return Response.json({ error: 'Perfil inválido.' }, { status: 400 });

    const sdk = base44.asServiceRole;

    const jaPendentes = await sdk.entities.ConviteEquipe.filter({ email, empresa_id: empresaId, status: 'pendente' });
    if (jaPendentes && jaPendentes.length > 0) {
      return Response.json({ error: 'Já existe um convite pendente para este e-mail.' }, { status: 400 });
    }

    // Mesma contagem da tela Equipe: funcionários ativos + convites pendentes.
    const usuarios = await sdk.entities.User.filter({ $or: [{ empresa_id: empresaId }, { id: empresaId }] });
    const funcionarios = (usuarios || []).filter((u) => u.id !== empresaId).length;
    const pendentes = await sdk.entities.ConviteEquipe.filter({ empresa_id: empresaId, status: 'pendente' });
    const totalAssentos = funcionarios + (pendentes || []).length;

    const planos = await sdk.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
    const plano = (planos && planos[0]) || null;
    const limite = plano && typeof plano.usuarios_limite === 'number' ? plano.usuarios_limite : 1;
    if (limite !== -1 && totalAssentos >= limite) {
      return Response.json({ error: 'Limite de usuários do plano atingido.' }, { status: 403 });
    }

    const agora = Date.now();
    const convite = await sdk.entities.ConviteEquipe.create({
      email,
      empresa_id: empresaId,
      perfil_interno: perfil,
      status: 'pendente',
      criado_em: new Date(agora).toISOString(),
      expira_em: new Date(agora + DIAS_VALIDADE * DIA_MS).toISOString(),
    });

    // Convite da plataforma e e-mail de instruções: falha aqui não desfaz o convite.
    try {
      await base44.users.inviteUser(email, 'user');
    } catch (_e) {
      // A conta já pode existir — o convite é processado no próximo login.
    }
    try {
      await base44.functions.invoke('enviarConviteEquipe', { email });
    } catch (_e) {
      // E-mail de instruções é complementar.
    }

    return Response.json({ sucesso: true, convite });
  } catch (error) {
    return erroInterno('criarConviteEquipe', error);
  }
}