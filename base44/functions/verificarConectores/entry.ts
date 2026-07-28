import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'admin' && user.role !== 'super_admin') {
      return Response.json({ error: 'Acesso restrito a administradores.' }, { status: 403 });
    }

    const connectors = [
      { type: 'googledocs', id: '6a50584949fac90971104242' },
      { type: 'googlesheets', id: '6a50586267bc24f563e9eed9' },
      { type: 'airtable', id: '6a505873f7bbf8915953f4f1' },
    ];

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
    return Response.json({ error: error.message }, { status: 500 });
  }
});