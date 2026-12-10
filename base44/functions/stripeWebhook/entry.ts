import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { erroInterno } from '../../shared/seguranca.ts';
import { secrets } from 'base44:runtime';
import { PLANO_LIMITES } from '../../shared/stripePlanos.ts';
import { emailNotificacaoAdmin } from '../../shared/emailTemplateWebrex.ts';

async function assinaturaValida(payload, sigHeader, secret) {
  const parts = {};
  for (const kv of String(sigHeader).split(',')) {
    const idx = kv.indexOf('=');
    if (idx > 0) parts[kv.slice(0, idx).trim()] = kv.slice(idx + 1).trim();
  }
  const timestamp = parts.t;
  const assinaturas = (parts.v1 || '').split(',').filter(Boolean);
  if (!timestamp || assinaturas.length === 0) return false;
  // Tolerância de 5 minutos: eventos assinados há mais tempo são recusados (anti-replay)
  const idadeSeg = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(idadeSeg) || idadeSeg > 300) return false;

  const signedPayload = `${timestamp}.${payload}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signedPayload));
  const esperado = Array.from(new Uint8Array(mac)).map(b => b.toString(16).padStart(2, '0')).join('');
  return assinaturas.some(s => s === esperado);
}

export default async function (req) {
  try {
    const body = await req.text();
    const sig = req.headers.get('stripe-signature') || '';
    const secret = secrets.get('STRIPE_WEBHOOK_SECRET');
    if (!secret) return Response.json({ error: 'Webhook não configurado' }, { status: 500 });

    const valida = await assinaturaValida(body, sig, secret);
    if (!valida) return Response.json({ error: 'Assinatura inválida' }, { status: 400 });

    const event = JSON.parse(body);
    if (event.type === 'checkout.session.completed' && event.data && event.data.object && event.data.object.mode === 'subscription') {
      const session = event.data.object;
      const meta = session.metadata || {};
      const empresaId = meta.empresa_id || session.client_reference_id;
      const plano = meta.plano || 'start';

      if (empresaId && meta.base44_test_checkout !== 'true') {
        const base44 = createClientFromRequest(req);
        const limites = PLANO_LIMITES[plano] || PLANO_LIMITES.start;
        const existentes = await base44.asServiceRole.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
        if (existentes && existentes.length > 0) {
          await base44.asServiceRole.entities.PlanoEmpresa.update(existentes[0].id, {
            ...(meta.desconto_aplicado === 'true' ? { desconto_utilizado: true } : {}),
            plano,
            ativo: true,
            acesso_bloqueado: false,
            trial_ativo: false,
            processos_limite: limites.processos,
            usuarios_limite: limites.usuarios,
            creditos_ia_limite: limites.creditos,
            automacoes_limite: limites.automacoes,
          });
        } else {
          await base44.asServiceRole.entities.PlanoEmpresa.create({
            empresa_id: empresaId,
            plano,
            ativo: true,
            acesso_bloqueado: false,
            trial_ativo: false,
            processos_limite: limites.processos,
            usuarios_limite: limites.usuarios,
            creditos_ia_limite: limites.creditos,
            automacoes_limite: limites.automacoes,
          });
        }
        await base44.asServiceRole.entities.LogAuditoria.create({
          categoria: 'plano',
          acao: 'plano_alterado',
          descricao: `Assinatura ativada no plano ${plano}`,
          empresa_id: empresaId,
          data_hora: new Date().toISOString(),
        });
        console.log(`stripeWebhook: assinatura ativada para empresa ${empresaId} (plano ${plano})`);
      }
    }

    // Assinatura cancelada definitivamente → bloquear acesso (TrialGuard volta a bloquear)
    if (event.type === 'customer.subscription.deleted') {
      const subscription = event.data.object;
      const empresaId = (subscription.metadata || {}).empresa_id;
      if (empresaId) {
        const base44 = createClientFromRequest(req);
        const existentes = await base44.asServiceRole.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
        if (existentes && existentes.length > 0) {
          await base44.asServiceRole.entities.PlanoEmpresa.update(existentes[0].id, {
            ativo: false,
            acesso_bloqueado: true,
          });
          console.log(`stripeWebhook: assinatura cancelada — acesso bloqueado para empresa ${empresaId}`);
        }
      }
    }

    // Falha de pagamento → avisar a empresa por e-mail (sem bloquear na primeira falha;
    // o Stripe tenta a cobrança novamente automaticamente antes de cancelar)
    if (event.type === 'invoice.payment_failed') {
      const invoice = event.data.object;
      let empresaId = (invoice.metadata || {}).empresa_id;
      if (!empresaId && invoice.subscription) {
        try {
          const subRes = await fetch(`https://api.stripe.com/v1/subscriptions/${invoice.subscription}`, {
            headers: {
              Authorization: `Bearer ${secrets.get('STRIPE_SECRET_KEY')}`,
              'Stripe-Version': '2025-10-29.clover',
            },
            signal: AbortSignal.timeout(15000),
          });
          const sub = await subRes.json();
          if (subRes.ok) empresaId = (sub.metadata || {}).empresa_id;
        } catch (e) {
          console.error('stripeWebhook: falha ao buscar assinatura da invoice', e.message);
        }
      }
      const primeiraTentativa = invoice.attempt_count === 1;
      if (empresaId && primeiraTentativa) {
        const base44 = createClientFromRequest(req);
        const sdk = base44.asServiceRole;
        const users = await sdk.entities.User.list();
        const admin = (users || []).find(u => (u.id === empresaId || u.empresa_id === empresaId) && u.email);
        if (admin) {
          const html = emailNotificacaoAdmin({
            titulo: 'Falha no pagamento da sua assinatura',
            intro: 'O pagamento mensal da sua assinatura DespachanteWebrex foi recusado. O acesso permanece ativo: o Stripe tentará a cobrança novamente automaticamente nos próximos dias. Se a cobrança não for regularizada, a assinatura pode ser cancelada e o acesso suspenso.',
            campos: [
              ['E-mail da empresa', admin.email],
              ['Valor da fatura', `R$ ${((invoice.amount_due || 0) / 100).toFixed(2)}`],
              ['O que fazer', 'Atualize a forma de pagamento em Minha Conta ou entre em contato com o suporte'],
            ],
            linkTexto: 'Atualizar forma de pagamento',
            linkUrl: 'https://despachantewebrex.com.br/app/minha-conta',
          });
          try {
            await sdk.integrations.Core.SendEmail({
              to: admin.email,
              subject: 'Falha no pagamento da sua assinatura DespachanteWebrex',
              html,
              from_name: 'DespachanteWebrex',
            });
            console.log(`stripeWebhook: aviso de falha de pagamento enviado para ${admin.email}`);
          } catch (e) {
            console.error('stripeWebhook: erro ao enviar e-mail de falha de pagamento', e.message);
          }
        }
      }
    }

    return Response.json({ received: true });
  } catch (error) {
    console.error('stripeWebhook', error);
    try {
      const base44 = createClientFromRequest(req);
      await base44.asServiceRole.entities.LogAuditoria.create({
        categoria: 'stripe',
        acao: 'stripe_erro',
        descricao: `Evento do Stripe não pôde ser processado: ${(error as Error).message}`,
        data_hora: new Date().toISOString(),
      });
    } catch (registroErro) {
      console.error('stripeWebhook: falha ao registrar auditoria', (registroErro as Error).message);
    }
    return erroInterno('stripeWebhook', error);
  }
}