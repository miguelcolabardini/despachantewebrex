import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Acesso restrito a administradores' }, { status: 403 });

    const sdk = base44.asServiceRole;
    const integrationTypes = ['googledocs', 'googlesheets', 'airtable', 'one_drive'];
    const status = {};

    for (const type of integrationTypes) {
      try {
        const conn = await sdk.connectors.getConnection(type);
        status[type] = { conectado: true };
      } catch (_e) {
        status[type] = { conectado: false };
      }
    }

    const [configs, logs] = await Promise.all([
      sdk.entities.IntegracaoConfig.list().catch(() => []),
      sdk.entities.LogIntegracao.list('-data_evento', 20).catch(() => []),
    ]);

    const configMap = {};
    for (const c of (configs || [])) {
      configMap[c.integration_type] = c;
    }

    const totalOperacoes = (configs || []).reduce((acc, c) => acc + (c.total_operacoes || 0), 0);
    const totalErros = (logs || []).filter(l => l.status === 'erro').length;

    return Response.json({
      status,
      configs: configMap,
      logsRecentes: logs || [],
      metricas: {
        totalOperacoes,
        totalErrosRecentes: totalErros,
        totalIntegracoesAtivas: Object.values(status).filter(s => s.conectado).length,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});