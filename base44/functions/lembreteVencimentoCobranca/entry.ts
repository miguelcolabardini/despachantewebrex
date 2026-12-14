import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { APP_URL, formatarDataBR, formatarMoedaBR, templateEmailWebrex, textoParaHtml } from '../../shared/emailTemplateWebrex.ts';
import { erroInterno, empresaDoUsuario, ehAdministradorDaEmpresa } from '../../shared/seguranca.ts';

const GATILHO = 'lembrete_vencimento_cobranca';
// Status que indicam lembrete já entregue com sucesso (impedem reenvio).
// 'falhou' e 'pendente' (legado) NÃO impedem: permitem nova tentativa no próximo dia.
const STATUS_ENVIADOS = ['enviado', 'aberto'];

function formatarData(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('pt-BR');
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    // Sempre exige login. A rotina agendada roda como o criador do workflow (super_admin):
    // percorre todas as empresas. Administrador de empresa: somente a própria empresa.
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Acesso restrito ao administrador da empresa.' }, { status: 403 });
    }
    const empresaFiltro = user.role === 'super_admin' ? null : empresaDoUsuario(user);

    // Janela de aviso: vencimentos dentro dos próximos N dias (padrão 3)
    let diasAntecedencia = 3;
    try {
      const body = await req.json().catch(() => ({}));
      if (body && Number.isFinite(Number(body.dias_antecedencia)) && Number(body.dias_antecedencia) > 0) {
        diasAntecedencia = Number(body.dias_antecedencia);
      }
    } catch (_) { /* usa padrão */ }

    const hoje = new Date();
    const hojeStr = hoje.toISOString().slice(0, 10);
    const limite = new Date();
    limite.setDate(limite.getDate() + diasAntecedencia);
    const limiteStr = limite.toISOString().slice(0, 10);

    // Uma única query no servidor: status 'pendente' + janela de vencimento
    // (vencidas não entram — são tratadas em outra automação)
    const cobrancas = await sdk.entities.Cobranca.filter({
      status: 'pendente',
      vencimento: { $gte: hojeStr, $lte: limiteStr },
    }, '-created_date', 500);

    const alvo = (cobrancas || []);

    if (alvo.length === 0) {
      return Response.json({ sucesso: true, message: 'Nenhuma cobrança vence nos próximos ' + diasAntecedencia + ' dias.' });
    }

    // Cache de clientes e empresas para não repetir leituras
    const clienteCache = new Map();
    const empresaCache = new Map();

    const getCliente = async (id) => {
      if (!id) return null;
      if (clienteCache.has(id)) return clienteCache.get(id);
      const cli = (await sdk.entities.Cliente.filter({ id }))[0] || null;
      clienteCache.set(id, cli);
      return cli;
    };
    const getEmpresa = async (eid) => {
      if (!eid) return null;
      if (empresaCache.has(eid)) return empresaCache.get(eid);
      const conf = (await sdk.entities.ConfiguracaoEmpresa.filter({ empresa_id: eid }))[0] || null;
      empresaCache.set(eid, conf);
      return conf;
    };

    const resultados = [];
    for (const cob of alvo) {
      const eid = cob.empresa_id || cob.created_by_id || '';
      // Tenant do chamador manual: pula cobrança de outra empresa
      if (empresaFiltro && eid !== empresaFiltro) continue;

      try {
        // Deduplicação: um lembrete por cobrança
        const existentes = await sdk.entities.HistoricoNotificacao.filter({
          gatilho: GATILHO,
          referencia_id: cob.id,
        });
        const jaEnviado = (existentes || []).some(h => STATUS_ENVIADOS.includes(h.status_envio));
        if (jaEnviado) { resultados.push({ cobranca: cob.id, status: 'duplicada' }); continue; }

        const cliente = await getCliente(cob.cliente_id);
        if (!cliente || !cliente.email) {
          resultados.push({ cobranca: cob.id, status: 'sem_email_cliente' });
          continue;
        }

        const empresa = await getEmpresa(eid);
        const nomeEmpresa = empresa?.nome_empresa || 'DespachanteWebrex';

        let texto = `Olá${cliente.nome ? ', ' + cliente.nome : ''}.\n\n`;
        texto += `Este é um lembrete de vencimento de fatura.\n\n`;
        texto += `Descrição: ${cob.descricao || 'Cobrança de processo'}\n`;
        texto += `Valor: ${formatarMoedaBR(cob.valor)}\n`;
        texto += `Vencimento: ${formatarDataBR(cob.vencimento)}\n`;
        if (cob.valor_pago > 0) {
          const restante = (cob.valor || 0) - cob.valor_pago;
          texto += `Já pago: ${formatarMoedaBR(cob.valor_pago)} (restante: ${formatarMoedaBR(Math.max(restante, 0))})\n`;
        }
        texto += `\nCaso o pagamento já tenha sido realizado, desconsidere esta mensagem.\n\n`;
        texto += `Atenciosamente,\n${nomeEmpresa}`;

        let enviado = false;
        let erroEnvio = null;
        try {
          await sdk.integrations.Core.SendEmail({
            to: cliente.email,
            subject: `Lembrete de vencimento — ${formatarMoedaBR(cob.valor)} (${formatarDataBR(cob.vencimento)})`,
            html: templateEmailWebrex(textoParaHtml(texto)),
            from_name: nomeEmpresa,
          });
          enviado = true;
        } catch (e) {
          erroEnvio = e && e.message ? e.message : 'erro desconhecido no envio';
        }

        await sdk.entities.HistoricoNotificacao.create({
          processo_id: cob.processo_id || '',
          cliente_id: cob.cliente_id || '',
          empresa_id: eid,
          gatilho: GATILHO,
          referencia_id: cob.id,
          status_processo: 'cobranca_pendente',
          mensagem_enviada: texto,
          modo_envio: 'assisted',
          status_envio: enviado ? 'enviado' : 'falhou',
          data_envio: new Date().toISOString(),
          enviado_por: 'Sistema (Lembrete de Vencimento)',
        });

        resultados.push({
          cobranca: cob.id,
          cliente: cliente.nome,
          email: cliente.email,
          status: enviado ? 'enviado' : 'falhou: ' + erroEnvio,
        });
      } catch (e) {
        resultados.push({ cobranca: cob.id, status: 'erro: ' + (e && e.message) });
      }
    }

    const emailsEnviados = resultados.filter(r => r.status === 'enviado').length;
    const falhas = resultados.filter(r => (r.status || '').startsWith('falhou'));

    // Resumo de falhas de entrega para o dono da plataforma (apenas quando houve falha)
    if (falhas.length > 0) {
      const ownerEmail = Deno.env.get('OWNER_EMAIL');
      if (ownerEmail) {
        let resumo = `A automação de lembretes de vencimento não conseguiu entregar ${falhas.length} lembrete(s) hoje.\n\n`;
        resumo += `Os lembretes com falha serão reenviados automaticamente no próximo dia, dentro da janela de antecedência.\n`;
        resumo += `Faturas que terminarem a janela sem nenhum envio bem-sucedido precisam de atenção manual.\n\n`;
        resumo += `FALHAS DE HOJE:\n\n`;
        falhas.slice(0, 30).forEach(f => {
          resumo += `• Cobrança: ${f.cobranca}\n`;
          resumo += `  Cliente: ${f.cliente || '—'} (${f.email || '—'})\n`;
          resumo += `  Erro: ${f.status.replace('falhou: ', '')}\n\n`;
        });
        if (falhas.length > 30) {
          resumo += `... e mais ${falhas.length - 30} falha(s).\n\n`;
        }
        resumo += `Acesse o Financeiro para conferir: ${APP_URL}/app/financeiro`;
        try {
          await sdk.integrations.Core.SendEmail({
            to: ownerEmail,
            subject: `${falhas.length} falha(s) de entrega em lembretes de vencimento`,
            html: templateEmailWebrex(textoParaHtml(resumo)),
            from_name: 'DespachanteWebrex',
          });
        } catch (e) {
          // Não interrompe a execução se o próprio resumo falhar
        }
      }
    }

    // A resposta traz só contagens: nenhum nome ou e-mail de cliente sai da função.
    return Response.json({
      sucesso: true,
      dias_antecedencia: diasAntecedencia,
      cobrancas_verificadas: resultados.length,
      emails_enviados: emailsEnviados,
      falhas_entrega: falhas.length,
    });
  } catch (error) {
    return erroInterno('lembreteVencimentoCobranca', error);
  }
});