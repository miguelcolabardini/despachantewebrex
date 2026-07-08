import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const connectors = [
      { type: 'googledocs', id: '6a4ecb185cae3e511509188e' },
      { type: 'googlesheets', id: '6a4ecb6f01824642ee47dd19' },
      { type: 'airtable', id: '6a4ecb3e5c4d78ac37d45eed' },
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