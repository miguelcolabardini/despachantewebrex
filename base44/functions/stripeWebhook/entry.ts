import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { secrets } from 'base44:runtime';
import { PLANO_LIMITES } from '../../shared/stripePlanos.ts';

async function assinaturaValida(payload, sigHeader, secret) {
  const parts = {};
  for (const kv of String(sigHeader).split(',')) {
    const idx = kv.indexOf('=');
    if (idx > 0) parts[kv.slice(0, idx).trim()] = kv.slice(idx + 1).trim();
  }
  const timestamp = parts.t;
  const assinaturas = (parts.v1 || '').split(',').filter(Boolean);
  if (!timestamp || assinaturas.length === 0) return false;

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

      if (empresaId) {
        const base44 = createClientFromRequest(req);
        const limites = PLANO_LIMITES[plano] || PLANO_LIMITES.start;
        const existentes = await base44.asServiceRole.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
        if (existentes && existentes.length > 0) {
          await base44.asServiceRole.entities.PlanoEmpresa.update(existentes[0].id, {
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
        console.log(`stripeWebhook: assinatura ativada para empresa ${empresaId} (plano ${plano})`);
      }
    }

    return Response.json({ received: true });
  } catch (error) {
    console.error('stripeWebhook', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}