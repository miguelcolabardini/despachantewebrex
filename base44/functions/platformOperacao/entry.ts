import { exigirSuperAdmin } from '../../shared/plataformaAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

export default async function (req: Request) {
  try {
    const auth: any = await exigirSuperAdmin(req);
    if (auth.erro) return auth.erro;
    const sdk = auth.sdk;

    const agora = new Date();
    const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1);
    const inicio24h = new Date(agora.getTime() - 24 * 3600 * 1000);
    const diasDecorridos = Math.max(1, Math.ceil((agora.getTime() - inicioMes.getTime()) / 86400000));
    const diasNoMes = new Date(agora.getFullYear(), agora.getMonth() + 1, 0).getDate();

    const [usoMes, planos, usuarios, integracoesErro, auditoriaRecente] = await Promise.all([
      sdk.entities.UsoIA.aggregate({
        query: { created_date: { $gte: inicioMes.toISOString() } },
        groupBy: 'empresa_id',
        sum: ['creditos_estimados'],
      }),
      sdk.entities.PlanoEmpresa.list('-created_date', 2000),
      sdk.entities.User.list(),
      sdk.entities.LogIntegracao.filter({ status: 'erro' }, '-created_date', 300),
      sdk.entities.LogAuditoria.list('-data_hora', 500),
    ]);

    const configPorEmpresa = new Map(planos.map((p: any) => [p.empresa_id, p]));
    const donoPorId = new Map(usuarios.map((u: any) => [u.id, u]));

    const consumo = (usoMes?.rows || []).map((r: any) => {
      const plano: any = configPorEmpresa.get(r.empresa_id);
      const dono: any = donoPorId.get(r.empresa_id);
      const creditos = r.sum_creditos_estimados || 0;
      const projecao = Math.round((creditos / diasDecorridos) * diasNoMes);
      return {
        empresa_id: r.empresa_id,
        nome_empresa: dono?.full_name || dono?.email || '—',
        plano: plano?.plano || '—',
        creditos_mes: creditos,
        limite_creditos: plano?.creditos_ia_limite ?? 0,
        projecao_mes: projecao,
      };
    }).sort((a: any, b: any) => b.creditos_mes - a.creditos_mes);

    const errosIntegracao = integracoesErro
      .filter((l: any) => new Date(l.created_date || l.data_evento) >= inicio24h)
      .map((l: any) => ({
        id: l.id,
        fonte: 'integração',
        descricao: `${l.acao || 'Integração'} — ${(l.detalhes || '').slice(0, 180)}`,
        empresa_id: l.empresa_id || '',
        data_hora: l.created_date || l.data_evento,
      }));

    const errosAuditoria = auditoriaRecente
      .filter((a: any) => new Date(a.data_hora) >= inicio24h && String(a.acao).includes('erro'))
      .map((a: any) => ({
        id: a.id,
        fonte: a.categoria,
        descricao: a.descricao || a.acao,
        empresa_id: a.empresa_id || '',
        data_hora: a.data_hora,
      }));

    const erros = [...errosIntegracao, ...errosAuditoria].sort(
      (a: any, b: any) => new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime()
    );

    const emails = auditoriaRecente.filter((a: any) => a.categoria === 'email');
    const enviados = emails.filter((a: any) => a.acao === 'email_enviado').length;
    const falhas = emails.filter((a: any) => a.acao === 'email_falha').length;

    return Response.json({
      gerado_em: agora.toISOString(),
      emails: { enviados, falhas, registrado: emails.length > 0 },
      erros_24h: erros.slice(0, 100),
      total_erros_24h: erros.length,
      consumo,
      dias_decorridos: diasDecorridos,
      dias_no_mes: diasNoMes,
    });
  } catch (error) {
    return erroInterno('platformOperacao', error);
  }
}