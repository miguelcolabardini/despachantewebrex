import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { erroInterno, ehAdministradorDaEmpresa, empresaDoUsuario } from '../../shared/seguranca.ts';

// Lista os usuários da própria empresa para a tela Equipe.
// Somente leitura: a empresa vem exclusivamente da sessão autenticada, nunca do body.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Somente o proprietário ou um administrador da empresa pode ver a equipe.' }, { status: 403 });
    }

    const empresaId = empresaDoUsuario(user);
    if (!empresaId) return Response.json({ error: 'Empresa não identificada.' }, { status: 403 });

    const registros = await base44.asServiceRole.entities.User.filter({
      $or: [{ empresa_id: empresaId }, { id: user.id }],
    });

    const usuarios = (registros || []).map((u) => ({
      id: u.id,
      full_name: u.full_name || '',
      email: u.email || '',
      perfil_interno: u.perfil_interno || null,
      role: u.role || 'user',
    }));

    return Response.json({ usuarios });
  } catch (error) {
    return erroInterno('listarEquipe', error);
  }
}