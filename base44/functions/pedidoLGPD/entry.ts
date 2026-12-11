import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  emailNotificacaoAdmin,
  templateEmailWebrex,
  textoParaHtml,
} from '../../shared/emailTemplateWebrex.ts';
import { erroInterno, ipDaRequisicao, validarEmail } from '../../shared/seguranca.ts';
import { verificarBloqueio, registrarTentativa } from '../../shared/limiteTentativas.ts';

const EMAIL_CONTATO = 'webexprextechnology@gmail.com';
const PRAZO_DIAS = 15;
const HORA_MS = 60 * 60 * 1000;
const TIPOS = ['acesso', 'correcao', 'exclusao', 'portabilidade', 'compartilhamento', 'revogacao', 'outro'];
const MSG_GENERICA = 'Não foi possível registrar seu pedido. Tente novamente em instantes.';

function protocolo() {
  const agora = new Date();
  const stamp = `${agora.getFullYear()}${String(agora.getMonth() + 1).padStart(2, '0')}${String(agora.getDate()).padStart(2, '0')}`;
  const aleatorio = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `LGPD-${stamp}-${aleatorio}`;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));

    // Honeypot: robô preenche, pessoa não. Responde sucesso sem gravar nada.
    if (body?.website) return Response.json({ success: true });

    const nome = String(body?.nome || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const tipo = String(body?.tipo || '').trim();
    const descricao = String(body?.descricao || '').trim();

    if (nome.length < 2 || nome.length > 120) {
      return Response.json({ error: 'Informe seu nome completo.' }, { status: 400 });
    }
    if (!validarEmail(email)) {
      return Response.json({ error: 'Informe um e-mail válido.' }, { status: 400 });
    }
    if (!TIPOS.includes(tipo)) {
      return Response.json({ error: 'Selecione o tipo de pedido.' }, { status: 400 });
    }
    if (descricao.length < 10 || descricao.length > 2000) {
      return Response.json({ error: 'Descreva seu pedido entre 10 e 2000 caracteres.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;

    // Limite: 5 pedidos por IP por hora.
    const ctxIp = await verificarBloqueio(sdk, 'lgpd_ip', ipDaRequisicao(req));
    if (ctxIp.bloqueado) {
      return Response.json(
        { error: 'Muitos pedidos enviados. Tente novamente em uma hora.' },
        { status: 429 }
      );
    }
    await registrarTentativa(sdk, ctxIp, 5, HORA_MS, HORA_MS);

    const agora = new Date();
    const prazo = new Date(agora.getTime() + PRAZO_DIAS * 24 * HORA_MS);
    const numeroProtocolo = protocolo();

    await sdk.entities.PedidoLGPD.create({
      protocolo: numeroProtocolo,
      nome,
      email,
      tipo,
      descricao,
      status: 'recebido',
      criado_em: agora.toISOString(),
      prazo_resposta: prazo.toISOString(),
    });

    // Confirmação ao titular (com protocolo) e aviso ao contato da empresa.
    try {
      const corpoTitular = [
        `Olá, ${nome}.`,
        '',
        `Recebemos seu pedido de ${tipo} referente aos seus dados pessoais no DespachanteWebrex.`,
        `Protocolo: ${numeroProtocolo}`,
        `Prazo de resposta: ${prazo.toLocaleDateString('pt-BR')} (15 dias).`,
        '',
        'Se você não fez este pedido, responda esta mensagem informando.',
        'DespachanteWebrex',
      ].join('\n');

      await sdk.integrations.Core.SendEmail({
        to: email,
        subject: `Recebemos seu pedido LGPD — protocolo ${numeroProtocolo}`,
        html: templateEmailWebrex(textoParaHtml(corpoTitular)),
        from_name: 'DespachanteWebrex',
        category: 'transactional',
      });
    } catch (e) {
      console.error('[pedidoLGPD] e-mail ao titular', e?.message || e);
    }

    try {
      const destino = Deno.env.get('OWNER_EMAIL') || EMAIL_CONTATO;
      await sdk.integrations.Core.SendEmail({
        to: destino,
        subject: `Novo pedido LGPD — ${numeroProtocolo}`,
        html: emailNotificacaoAdmin({
          titulo: 'Novo pedido de titular LGPD',
          intro: 'Um pedido foi registrado pela página /lgpd. O prazo de resposta é de 15 dias.',
          campos: [
            ['Protocolo', numeroProtocolo],
            ['Tipo', tipo],
            ['Titular', nome],
            ['E-mail', email],
            ['Prazo', prazo.toLocaleDateString('pt-BR')],
          ],
          linkTexto: 'Abrir Pedidos LGPD',
          linkUrl: 'https://despachantewebrex.com/platform/pedidos-lgpd',
        }),
        from_name: 'DespachanteWebrex',
        category: 'transactional',
      });
    } catch (e) {
      console.error('[pedidoLGPD] e-mail ao contato da empresa', e?.message || e);
    }

    return Response.json({ success: true, protocolo: numeroProtocolo, prazo_resposta: prazo.toISOString() });
  } catch (error) {
    return erroInterno('pedidoLGPD', error);
  }
}