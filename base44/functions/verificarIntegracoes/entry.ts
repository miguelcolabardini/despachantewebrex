import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, ehAdministradorDaEmpresa } from '../../shared/seguranca.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Acesso restrito ao administrador da empresa.' }, { status: 403 });
    }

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

    // User-scoped reads — RLS filters by empresa_id automatically
    const [configs, logs] = await Promise.all([
      base44.entities.IntegracaoConfig.list().catch(() => []),
      base44.entities.LogIntegracao.list('-data_evento', 20).catch(() => []),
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
    return erroInterno('verificarIntegracoes', error);
  }
}