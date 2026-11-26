import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, ehAdministradorDaEmpresa } from '../../shared/seguranca.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) {
      return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    }
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Acesso restrito ao administrador da empresa.' }, { status: 403 });
    }

    const connectors = [
      { type: 'googledocs', id: '6a50584949fac90971104242' },
      { type: 'googlesheets', id: '6a50586267bc24f563e9eed9' },
      { type: 'airtable', id: '6a505873f7bbf8915953f4f1' },
    ];

    // Verifica apenas a conexão do próprio usuário que chamou
    const status = {};
    for (const c of connectors) {
      try {
        await base44.asServiceRole.connectors.getCurrentAppUserConnection(c.id);
        status[c.type] = { conectado: true };
      } catch {
        status[c.type] = { conectado: false };
      }
    }

    return Response.json({ status });
  } catch (error) {
    return erroInterno('verificarConectores', error);
  }
}