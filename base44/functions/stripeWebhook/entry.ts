import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { erroInterno, resolverDonos } from '../../shared/seguranca.ts';
import { emailNotificacaoAdmin } from '../../shared/emailTemplateWebrex.ts';
import { stripeGet } from '../../shared/stripeApi.ts';
import { configStripe, modoStripe } from '../../shared/stripeModo.ts';
import {
  acessoLiberadoPeloStatus,
  dadosDaAssinatura,
  empresaDaAssinatura,
  registrarEventoStripe,
  sincronizarAssinatura,
} from '../../shared/stripeAssinatura.ts';

// Tolerância de 5 minutos para o timestamp da assinatura do Stripe.
const TOLERANCIA_SEG = 300;

function parseAssinatura(header) {
  const marcas = [];
  const v1 = [];
  for (const parte of String(header || '').split(',')) {
    const i = parte.indexOf('=');
    if (i < 0) continue;
    const chave = parte.slice(0, i).trim();
    const valor = parte.slice(i + 1).trim();
    if (chave === 't') marcas.push(valor);
    else if (chave === 'v1') v1.push(valor);
  }
  return { timestamp: marcas[0], assinaturas: v1 };
}

// Comparação em tempo constante: não vaza informação pelo tempo de resposta.
function iguaisEmTempoConstante(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

async function assinaturaValida(payload, sigHeader, secret) {
  const { timestamp, assinaturas } = parseAssinatura(sigHeader);
  if (!timestamp || assinaturas.length === 0) return false;

  const idadeSeg = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(idadeSeg) || idadeSeg > TOLERANCIA_SEG) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`));
  const esperado = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return assinaturas.some((s) => iguaisEmTempoConstante(s, esperado));
}

function idDe(valor) {
  if (!valor) return null;
  return typeof valor === 'string' ? valor : valor.id || null;
}

// Busca a assinatura do evento (nos eventos de fatura só vem o id).
async function assinaturaDoEvento(event) {
  const obj = event.data?.object || {};
  if (String(event.type).startsWith('customer.subscription.')) return obj;
  const subId = idDe(obj.subscription);
  if (!subId) return null;
  try {
    return await stripeGet(`/subscriptions/${subId}`);
  } catch (e) {
    console.error('stripeWebhook: falha ao buscar assinatura', e.message);
    return null;
  }
}

async function empresaDoEvento(sdk, event, sub) {
  const obj = event.data?.object || {};
  const meta = { ...(obj.metadata || {}), ...(obj.subscription_details?.metadata || {}) };
  if (meta.empresa_id) return meta.empresa_id;
  if (obj.client_reference_id) return obj.client_reference_id;
  if (sub) {
    const porAssinatura = await empresaDaAssinatura(sdk, sub);
    if (porAssinatura) return porAssinatura;
  }
  const customerId = idDe(obj.customer);
  if (customerId) {
    const encontrados = await sdk.entities.PlanoEmpresa.filter({ stripe_customer_id: customerId });
    if (encontrados?.length) return encontrados[0].empresa_id;
  }
  return null;
}

async function avisarFalhaPagamento(sdk, req, empresaId, invoice) {
  try {
    const donos = await resolverDonos(sdk, [empresaId]);
    const dono = donos.get(empresaId);
    if (!dono?.email) return;
    const origem = req.headers.get('X-Base44-App-Url') || 'https://despachantewebrex.com';
    const html = emailNotificacaoAdmin({
      titulo: 'Falha no pagamento da sua assinatura',
      intro:
        'O pagamento mensal da sua assinatura DespachanteWebrex foi recusado. O acesso continua ativo enquanto o Stripe tenta a cobrança novamente. Se a cobrança não for regularizada, a assinatura pode ser cancelada e o acesso suspenso.',
      campos: [
        ['Valor da fatura', `R$ ${((invoice.amount_due || 0) / 100).toFixed(2)}`],
        ['O que fazer', 'Abra Minha Conta e use o botão "Gerenciar assinatura" para atualizar a forma de pagamento'],
      ],
      linkTexto: 'Atualizar forma de pagamento',
      linkUrl: `${origem}/app/minha-conta`,
    });
    await sdk.integrations.Core.SendEmail({
      to: dono.email,
      subject: 'Falha no pagamento da sua assinatura DespachanteWebrex',
      html,
      from_name: 'DespachanteWebrex',
    });
  } catch (e) {
    console.error('stripeWebhook: falha ao avisar sobre pagamento recusado', e.message);
  }
}

export default async function (req) {
  try {
    const body = await req.text();
    const sig = req.headers.get('stripe-signature') || '';
    // O segredo do webhook segue o modo: STRIPE_WEBHOOK_SECRET (real) ou STRIPE_TEST_WEBHOOK_SECRET (teste).
    const modo = modoStripe();
    const cfg = configStripe(modo);
    const secret = cfg.segredoWebhook;
    if (!secret) {
      console.error(`stripeWebhook: ${cfg.nomeSegredoWebhook} ausente (modo ${modo})`);
      return Response.json({ error: 'Webhook não configurado' }, { status: 500 });
    }

    if (!(await assinaturaValida(body, sig, secret))) {
      return Response.json({ error: 'Assinatura inválida' }, { status: 400 });
    }

    let event;
    try {
      event = JSON.parse(body);
    } catch {
      return Response.json({ error: 'Payload inválido' }, { status: 400 });
    }
    if (!event?.id || !event?.type) return Response.json({ error: 'Payload inválido' }, { status: 400 });

    // Nunca mistura os modos: evento de teste não altera dados reais e vice-versa.
    if (Boolean(event.livemode) !== (modo === 'live')) {
      console.error(
        `stripeWebhook: evento ${event.id} do modo ${event.livemode ? 'live' : 'test'} recusado em modo ${modo}`
      );
      return Response.json({ error: 'Evento de outro modo' }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    // Idempotência: o mesmo evento nunca é processado duas vezes.
    const jaProcessado = await sdk.entities.EventoStripe.filter({ event_id: event.id });
    if (jaProcessado?.length) return Response.json({ received: true, duplicado: true });

    const obj = event.data?.object || {};

    // Cobrança de autoteste da Base44 não é pedido de cliente.
    if (obj.metadata?.base44_test_checkout === 'true') {
      await sdk.entities.EventoStripe.create({
        event_id: event.id,
        tipo: event.type,
        processado_em: new Date().toISOString(),
      });
      return Response.json({ received: true, ignorado: 'autoteste' });
    }

    const sub = await assinaturaDoEvento(event);
    const empresaId = await empresaDoEvento(sdk, event, sub);
    const dados = { ...(sub ? dadosDaAssinatura(sub, modo) : {}), stripe_modo: modo };

    if (event.type === 'checkout.session.completed') {
      if (obj.mode === 'subscription' && empresaId) {
        await sincronizarAssinatura(sdk, empresaId, {
          ...dados,
          plano: dados.plano || obj.metadata?.plano || 'start',
          status_assinatura: dados.status_assinatura || 'active',
          stripe_customer_id: dados.stripe_customer_id || idDe(obj.customer),
          desconto_utilizado: obj.metadata?.desconto_aplicado === 'true' ? true : undefined,
          acesso_bloqueado: false,
          ativo: true,
          trial_ativo: false,
        });
        await registrarEventoStripe(
          sdk,
          'assinatura_iniciada',
          `Checkout concluído no plano ${dados.plano || obj.metadata?.plano || 'start'}`,
          empresaId
        );
      }
    } else if (event.type === 'customer.subscription.updated') {
      if (empresaId && sub) {
        const liberado = acessoLiberadoPeloStatus(sub.status);
        await sincronizarAssinatura(sdk, empresaId, {
          ...dados,
          acesso_bloqueado: !liberado,
          ativo: liberado,
          trial_ativo: false,
        });
        await registrarEventoStripe(
          sdk,
          'assinatura_atualizada',
          `Assinatura atualizada para ${dados.plano || 'o plano atual'} (${sub.status})`,
          empresaId
        );
      }
    } else if (event.type === 'customer.subscription.deleted') {
      if (empresaId) {
        await sincronizarAssinatura(sdk, empresaId, {
          ...dados,
          status_assinatura: 'canceled',
          acesso_bloqueado: true,
          ativo: false,
          trial_ativo: false,
        });
        await registrarEventoStripe(sdk, 'assinatura_cancelada', 'Assinatura cancelada — acesso bloqueado', empresaId);
      }
    } else if (event.type === 'invoice.paid') {
      if (empresaId) {
        await sincronizarAssinatura(sdk, empresaId, {
          ...dados,
          acesso_bloqueado: false,
          ativo: true,
          trial_ativo: false,
        });
        const valor = obj.amount_paid ? ` — R$ ${(obj.amount_paid / 100).toFixed(2)}` : '';
        await registrarEventoStripe(sdk, 'fatura_paga', `Fatura paga${valor}`, empresaId);
      }
    } else if (event.type === 'invoice.payment_failed') {
      if (empresaId) {
        const status = sub?.status || 'past_due';
        const liberado = acessoLiberadoPeloStatus(status);
        await sincronizarAssinatura(sdk, empresaId, {
          ...dados,
          status_assinatura: status,
          acesso_bloqueado: !liberado,
          ativo: liberado,
          trial_ativo: false,
        });
        await registrarEventoStripe(sdk, 'pagamento_falhou', `Falha no pagamento da assinatura (${status})`, empresaId);
        await avisarFalhaPagamento(sdk, req, empresaId, obj);
      }
    }

    await sdk.entities.EventoStripe.create({
      event_id: event.id,
      tipo: event.type,
      processado_em: new Date().toISOString(),
    });

    return Response.json({ received: true });
  } catch (error) {
    console.error('stripeWebhook', error);
    return erroInterno('stripeWebhook', error);
  }
}