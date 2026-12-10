import { exigirSuperAdmin } from '../../shared/plataformaAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

const ROTULOS: Record<string, string> = {
  inscricoes: 'Inscrição feita',
  aprovadas: 'Aprovada, aguardando aceite',
  convite_aceito: 'Convite aceito, sem teste',
  teste_ativo: 'Em teste',
  feedback_enviado: 'Feedback enviado, sem assinatura',
  assinou: 'Assinou',
};

const data = (v: any) => (v ? new Date(v) : null);
const maior = (...valores: any[]) => {
  const datas = valores.map(data).filter((d) => d && !isNaN(d.getTime())) as Date[];
  if (datas.length === 0) return null;
  return new Date(Math.max(...datas.map((d) => d.getTime()))).toISOString();
};

export default async function (req: Request) {
  try {
    const auth: any = await exigirSuperAdmin(req);
    if (auth.erro) return auth.erro;
    const sdk = auth.sdk;

    const [inscricoes, convites, planos, feedbacks, usuarios] = await Promise.all([
      sdk.entities.InscricaoBeta.list('-created_date', 1000),
      sdk.entities.ConviteBeta.list('-created_date', 1000),
      sdk.entities.PlanoEmpresa.list('-created_date', 1000),
      sdk.entities.FeedbackBeta.list('-created_date', 1000),
      sdk.entities.User.list(),
    ]);

    const email = (v: any) => String(v || '').trim().toLowerCase();
    const usuarioPorEmail = new Map(usuarios.map((u: any) => [email(u.email), u]));
    const convitePorEmail = new Map(convites.map((c: any) => [email(c.email), c]));
    const planoPorEmpresa = new Map(planos.map((p: any) => [p.empresa_id, p]));
    const feedbackPorEmpresa = new Map(feedbacks.map((f: any) => [f.empresa_id, f]));

    const pessoas = inscricoes.map((insc: any) => {
      const mail = email(insc.email);
      const usuario: any = usuarioPorEmail.get(mail);
      const convite: any = convitePorEmail.get(mail);
      const plano: any = usuario ? planoPorEmpresa.get(usuario.id) : null;
      const feedback: any = plano ? feedbackPorEmpresa.get(plano.empresa_id) : null;

      let etapa = 'inscricoes';
      if (plano && plano.ativo && !plano.trial_ativo && !plano.acesso_bloqueado) etapa = 'assinou';
      else if (plano && feedback) etapa = 'feedback_enviado';
      else if (plano && plano.trial_ativo) etapa = 'teste_ativo';
      else if (convite && convite.status === 'aceito') etapa = 'convite_aceito';
      else if (convite) etapa = 'aprovadas';
      else if (['aprovado', 'convite_enviado'].includes(insc.status)) etapa = 'aprovadas';

      return {
        nome: insc.nome_completo || '—',
        empresa: insc.nome_empresa || '—',
        email: insc.email || '—',
        etapa,
        etapa_label: ROTULOS[etapa],
        desde: insc.criado_em || insc.created_date || null,
        ultima_acao: maior(
          insc.criado_em || insc.created_date,
          convite?.aceito_em || convite?.created_date,
          plano?.updated_date || plano?.created_date,
          feedback?.criado_em || feedback?.created_date
        ),
      };
    });

    // Empresas que chegaram sem inscrição registrada também entram no funil
    const emailsCobertos = new Set(pessoas.map((p: any) => email(p.email)));
    planos.forEach((plano: any) => {
      const dono: any = usuarios.find((u: any) => u.id === plano.empresa_id);
      const mail = email(dono?.email);
      if (!dono || emailsCobertos.has(mail)) return;
      const feedback: any = feedbackPorEmpresa.get(plano.empresa_id);
      let etapa = 'convite_aceito';
      if (plano.ativo && !plano.trial_ativo && !plano.acesso_bloqueado) etapa = 'assinou';
      else if (feedback) etapa = 'feedback_enviado';
      else if (plano.trial_ativo) etapa = 'teste_ativo';
      pessoas.push({
        nome: dono.full_name || dono.email,
        empresa: dono.full_name || '—',
        email: dono.email,
        etapa,
        etapa_label: ROTULOS[etapa],
        desde: plano.created_date || null,
        ultima_acao: maior(plano.updated_date || plano.created_date, feedback?.criado_em || feedback?.created_date),
      });
      emailsCobertos.add(mail);
    });

    const contagem = (etapa: string) => pessoas.filter((p: any) => p.etapa === etapa).length;

    const etapas = [
      { key: 'inscricoes', label: 'Inscrições', total: inscricoes.length, paradas: contagem('inscricoes') },
      {
        key: 'aprovadas',
        label: 'Aprovadas',
        total: inscricoes.filter((i: any) => ['aprovado', 'convite_enviado'].includes(i.status)).length,
        paradas: contagem('aprovadas'),
      },
      {
        key: 'convite_aceito',
        label: 'Convite aceito',
        total: convites.filter((c: any) => c.status === 'aceito').length,
        paradas: contagem('convite_aceito'),
      },
      {
        key: 'teste_ativo',
        label: 'Teste ativo',
        total: planos.filter((p: any) => p.trial_ativo && !p.acesso_bloqueado).length,
        paradas: contagem('teste_ativo'),
      },
      {
        key: 'feedback_enviado',
        label: 'Feedback enviado',
        total: new Set(feedbacks.map((f: any) => f.empresa_id)).size,
        paradas: contagem('feedback_enviado'),
      },
      {
        key: 'assinou',
        label: 'Assinou',
        total: planos.filter((p: any) => p.ativo && !p.trial_ativo && !p.acesso_bloqueado).length,
        paradas: contagem('assinou'),
      },
    ];

    return Response.json({ gerado_em: new Date().toISOString(), etapas, pessoas });
  } catch (error) {
    return erroInterno('platformFunil', error);
  }
}