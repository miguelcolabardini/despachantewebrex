import { exigirSuperAdmin, registrarAuditoria } from '../../shared/plataformaAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';
import { emailNotificacaoAdmin } from '../../shared/emailTemplateWebrex.ts';

const brl = (centavos: number) =>
  ((centavos || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default async function (req: Request) {
  try {
    const auth: any = await exigirSuperAdmin(req);
    if (auth.erro) return auth.erro;
    const sdk = auth.sdk;
    const user = auth.user;

    const body = await req.json().catch(() => ({}));
    const destino = Deno.env.get('OWNER_EMAIL') || user.email;
    if (!destino) return Response.json({ error: 'E-mail do dono da plataforma não configurado.' }, { status: 500 });

    const agora = new Date();
    const ha7dias = new Date(agora.getTime() - 7 * 86400000);

    const [auditoria, planos, inscricoes] = await Promise.all([
      sdk.entities.LogAuditoria.list('-data_hora', 400),
      sdk.entities.PlanoEmpresa.list('-created_date', 2000),
      sdk.entities.InscricaoBeta.list('-created_date', 1000),
    ]);

    const semana = auditoria.filter((a: any) => new Date(a.data_hora) >= ha7dias);

    const mudancas: string[] = [];
    const planosNovos = planos.filter((p: any) => p.created_date && new Date(p.created_date) >= ha7dias);
    if (planosNovos.length) mudancas.push(`${planosNovos.length} empresa(s) entraram na plataforma`);
    const bloqueadas = semana.filter((a: any) => a.acao === 'plano_alterado').length;
    if (bloqueadas) mudancas.push(`${bloqueadas} alteração(ões) de plano registradas`);
    const aprovacoes = semana.filter((a: any) => a.categoria === 'aprovacao').length;
    if (aprovacoes) mudancas.push(`${aprovacoes} aprovação(ões) ou rejeição(ões) de inscrição`);
    const suportes = semana.filter((a: any) => a.acao === 'acesso_suporte_iniciado').length;
    if (suportes) mudancas.push(`${suportes} acesso(s) em modo suporte`);
    const inscNovas = inscricoes.filter((i: any) => (i.criado_em || i.created_date) && new Date(i.criado_em || i.created_date) >= ha7dias);
    if (inscNovas.length) mudancas.push(`${inscNovas.length} nova(s) inscrição(ões) no acesso antecipado`);

    const top5 = mudancas.slice(0, 5);

    const campos: [string, string][] = [
      ['Empresas na plataforma', String(planos.length)],
      ['Em teste', String(planos.filter((p: any) => p.trial_ativo && !p.acesso_bloqueado).length)],
      ['Assinantes ativos', String(planos.filter((p: any) => p.ativo && !p.trial_ativo && !p.acesso_bloqueado).length)],
      ['Eventos de auditoria na semana', String(semana.length)],
      ['Receita do mês', brl(body.receita_mes || 0)],
    ];

    const intro = top5.length
      ? `As 5 mudanças mais importantes da semana:\n\n${top5.map((m, i) => `${i + 1}. ${m}`).join('\n')}`
      : 'Nenhuma mudança relevante registrada nesta semana.';

    const anexos: any[] = [];
    if (body.pdf_file_uri) anexos.push({ filename: 'relatorio-semanal.pdf', file_url: String(body.pdf_file_uri) });
    if (body.planilha_file_uri) anexos.push({ filename: 'relatorio-semanal.xlsx', file_url: String(body.planilha_file_uri) });

    const html = emailNotificacaoAdmin({
      titulo: 'Relatório semanal da plataforma',
      intro,
      campos,
      linkTexto: 'Abrir o painel da plataforma',
      linkUrl: 'https://despachantewebrex.com/platform',
    });

    await sdk.integrations.Core.SendEmail({
      to: destino,
      subject: 'Relatório semanal da plataforma',
      html,
      from_name: 'DespachanteWebrex',
      ...(anexos.length ? { attachments: anexos } : {}),
    });

    await registrarAuditoria(sdk, {
      categoria: 'sistema',
      acao: 'relatorio_semanal_enviado',
      descricao: 'Relatório semanal enviado ao e-mail do dono da plataforma',
      ator_id: user.id,
      ator_email: user.email,
    });

    return Response.json({ ok: true, destino, mudancas: top5, anexos: anexos.length });
  } catch (error) {
    return erroInterno('enviarRelatorioSemanal', error);
  }
}