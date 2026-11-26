import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, ehDonoEmpresa } from '../../shared/seguranca.ts';

const PERFIS = ['administrador', 'financeiro', 'atendimento', 'operacional', 'funcionario'];

// Altera o perfil interno de um funcionário. Somente o dono da empresa, e só em funcionários dela.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { usuario_id, perfil_interno } = body || {};
    if (!usuario_id || !PERFIS.includes(perfil_interno)) {
      return Response.json({ error: 'Informe o funcionário e um perfil válido.' }, { status: 400 });
    }
    if (user.role !== 'super_admin' && !ehDonoEmpresa(user)) {
      return Response.json({ error: 'Somente o dono da empresa pode alterar perfis da equipe.' }, { status: 403 });
    }
    if (usuario_id === user.id) {
      return Response.json({ error: 'Você não pode alterar o próprio perfil.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;
    const alvos = await sdk.entities.User.filter({ id: String(usuario_id) })
      .catch((e) => (e.status === 400 ? [] : Promise.reject(e)));
    const alvo = alvos && alvos[0];
    if (!alvo || (user.role !== 'super_admin' && alvo.empresa_id !== user.id)) {
      return Response.json({ error: 'Funcionário não encontrado na sua empresa.' }, { status: 404 });
    }

    await sdk.entities.User.update(usuario_id, { perfil_interno });
    return Response.json({ sucesso: true, perfil_interno });
  } catch (error) {
    return erroInterno('atualizarPerfilEquipe', error);
  }
}