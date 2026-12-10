import { exigirSuperAdmin } from '../../shared/plataformaAuth.ts';
import { stripeList } from '../../shared/stripeApi.ts';
import { erroInterno } from '../../shared/seguranca.ts';

const inicioDoMes = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

export default async function (req: Request) {
  try {
    const auth: any = await exigirSuperAdmin(req);
    if (auth.erro) return auth.erro;
    const sdk = auth.sdk;

    const agora = new Date();
    const inicioAtual = inicioDoMes(agora);
    const inicioAnterior = inicioDoMes(new Date(agora.getFullYear(), agora.getMonth() - 1, 1));
    const fimAnterior = new Date(inicioAtual.getTime() - 1);

    const planos = await sdk.entities.PlanoEmpresa.list('-created_date', 2000);
    const totalEmpresas = planos.length;

    let stripeOk = true;
    let subs: any[] = [];
    try {
      subs = await stripeList('/subscriptions', { status: 'all', 'expand[]': 'data.discount.coupon' });
    } catch (e) {
      stripeOk = false;
      console.error('platformVisaoGeral stripe:', (e as Error).message);
    }

    const valor = (s: any) => s.items?.data?.[0]?.price?.unit_amount || 0;
    const cobravel = ['active', 'past_due'];
    const existiaEm = (s: any, data: Date) => {
      const criada = new Date(s.created * 1000);
      const cancelada = s.canceled_at ? new Date(s.canceled_at * 1000) : null;
      if (criada > data) return false;
      if (cancelada && cancelada <= data) return false;
      return s.status !== 'incomplete' && s.status !== 'incomplete_expired';
    };

    const mrr = subs.filter((s) => cobravel.includes(s.status)).reduce((t, s) => t + valor(s), 0);
    const mrrAnterior = subs.filter((s) => existiaEm(s, fimAnterior)).reduce((t, s) => t + valor(s), 0);
    const assinantes = subs.filter((s) => cobravel.includes(s.status)).length;
    const assinantesAnterior = subs.filter((s) => existiaEm(s, fimAnterior)).length;
    const cancelamentos = subs.filter((s) => s.canceled_at && new Date(s.canceled_at * 1000) >= inicioAtual).length;

    const descontos = subs
      .filter((s) => cobravel.includes(s.status) && s.discount)
      .reduce((t, s) => {
        const preco = valor(s);
        const cupom = s.discount?.coupon || {};
        if (cupom.amount_off) return t + cupom.amount_off;
        if (cupom.percent_off) return t + Math.round((preco * cupom.percent_off) / 100);
        return t;
      }, 0);

    let receitaMes = 0;
    let receitaAnterior = 0;
    if (stripeOk) {
      try {
        const atual = await stripeList(
          '/invoices',
          {
            status: 'paid',
            'created[gte]': Math.floor(inicioAtual.getTime() / 1000),
            'created[lte]': Math.floor(agora.getTime() / 1000),
          },
          500
        );
        receitaMes = atual.reduce((t, i) => t + (i.amount_paid || 0), 0);
        const anterior = await stripeList(
          '/invoices',
          {
            status: 'paid',
            'created[gte]': Math.floor(inicioAnterior.getTime() / 1000),
            'created[lte]': Math.floor(fimAnterior.getTime() / 1000),
          },
          500
        );
        receitaAnterior = anterior.reduce((t, i) => t + (i.amount_paid || 0), 0);
      } catch (e) {
        console.error('platformVisaoGeral invoices:', (e as Error).message);
      }
    }

    const testesAtivos = planos.filter((p) => p.trial_ativo && !p.acesso_bloqueado).length;
    const trialsEncerrados = planos.filter(
      (p) => p.trial_termina_em && new Date(p.trial_termina_em) <= agora && new Date(p.trial_termina_em) >= inicioAnterior
    );
    const viraramPagos = trialsEncerrados.filter((p) => p.ativo && !p.trial_ativo && !p.acesso_bloqueado);

    const porPlano = ['start', 'pro', 'premium'].map((p) => ({
      plano: p,
      empresas: planos.filter((x) => x.plano === p).length,
    }));

    let precos: any[] = [];
    if (stripeOk) {
      try {
        const nomes: Record<string, string> = { START: 'start', PRO: 'pro', PREMIUM: 'premium' };
        const lista = await stripeList('/prices', { active: true, 'expand[]': 'data.product' }, 50);
        precos = lista
          .filter((p: any) => p.recurring?.interval === 'month')
          .map((p: any) => ({
            plano: nomes[String(p.product?.name || '').toUpperCase()] || '',
            valor: p.unit_amount || 0,
            moeda: p.currency || 'brl',
          }))
          .filter((p: any) => p.plano);
      } catch (e) {
        console.error('platformVisaoGeral prices:', (e as Error).message);
      }
    }

    const testesVencendo = planos.filter((p) => {
      if (!p.trial_ativo || !p.trial_termina_em) return false;
      const fim = new Date(p.trial_termina_em);
      return fim >= agora && fim <= new Date(agora.getTime() + 7 * 86400000);
    }).length;

    const insights: any[] = [];
    const brl = (centavos: number) =>
      (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    if (mrr !== mrrAnterior) {
      insights.push({
        texto: `Receita recorrente ${mrr > mrrAnterior ? 'subiu' : 'caiu'} ${brl(Math.abs(mrr - mrrAnterior))} em 30 dias`,
        periodo: 'últimos 30 dias',
        acao: { label: 'Ver assinaturas', to: '/platform/planos' },
      });
    }
    if (testesVencendo > 0) {
      insights.push({
        texto: `${testesVencendo} ${testesVencendo === 1 ? 'teste termina' : 'testes terminam'} nos próximos 7 dias`,
        periodo: 'próximos 7 dias',
        acao: { label: 'Ver empresas em teste', to: '/platform/empresas?status=teste' },
      });
    }
    if (cancelamentos > 0) {
      insights.push({
        texto: `${cancelamentos} ${cancelamentos === 1 ? 'assinatura cancelada' : 'assinaturas canceladas'} neste mês`,
        periodo: 'mês atual',
        acao: { label: 'Ver empresas canceladas', to: '/platform/empresas?status=cancelado' },
      });
    }

    return Response.json({
      gerado_em: agora.toISOString(),
      stripe_ok: stripeOk,
      total_empresas: totalEmpresas,
      mrr,
      mrr_anterior: mrrAnterior,
      assinantes,
      assinantes_anterior: assinantesAnterior,
      testes_ativos: testesAtivos,
      cancelamentos_mes: cancelamentos,
      receita_mes: receitaMes,
      receita_anterior: receitaAnterior,
      descontos,
      conversao: { numerador: viraramPagos.length, denominador: trialsEncerrados.length },
      por_plano: porPlano,
      precos,
      insights,
    });
  } catch (error) {
    return erroInterno('platformVisaoGeral', error);
  }
}