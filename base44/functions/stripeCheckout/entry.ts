import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { erroInterno } from '../../shared/seguranca.ts';
import { secrets } from 'base44:runtime';
import { STRIPE_PRICE_IDS, CUPOM_ACESSO_ANTECIPADO, descontoDisponivel } from '../../shared/stripePlanos.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const plano = String(body.plano || 'start');
    const priceId = STRIPE_PRICE_IDS[plano];
    if (!priceId) return Response.json({ error: 'Plano inválido' }, { status: 400 });

    const empresaId = user.empresa_id || user.id;
    const appId = secrets.get('BASE44_APP_ID') || '';
    const origin = req.headers.get('X-Base44-App-Url');
    if (!origin) return Response.json({ error: 'Não foi possível iniciar o pagamento.' }, { status: 500 });

    // Desconto de acesso antecipado: cupom único (50% por 6 meses), só no Premium,
    // só para quem enviou o feedback e ainda está dentro do prazo de resgate.
    // Os 6 meses contam a partir da primeira cobrança paga (duração do cupom no Stripe).
    let cupomId = null;
    if (plano === 'premium') {
      const planosEmpresa = await base44.asServiceRole.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
      if (descontoDisponivel(planosEmpresa && planosEmpresa[0])) cupomId = CUPOM_ACESSO_ANTECIPADO;
    }

    const params = new URLSearchParams();
    params.set('mode', 'subscription');
    params.set('line_items[0][price]', priceId);
    params.set('line_items[0][quantity]', '1');
    params.set('client_reference_id', empresaId);
    if (user.email) params.set('customer_email', user.email);
    params.set('metadata[base44_app_id]', appId);
    params.set('metadata[plano]', plano);
    params.set('metadata[empresa_id]', empresaId);
    params.set('subscription_data[metadata][base44_app_id]', appId);
    params.set('subscription_data[metadata][plano]', plano);
    params.set('subscription_data[metadata][empresa_id]', empresaId);
    params.set('success_url', `${origin}/app?checkout=sucesso`);
    params.set('cancel_url', `${origin}/app?checkout=cancelado`);
    if (cupomId) {
      params.set('discounts[0][coupon]', cupomId);
      params.set('metadata[desconto_aplicado]', 'true');
    }

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secrets.get('STRIPE_SECRET_KEY')}`,
        'Stripe-Version': '2025-10-29.clover',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: params.toString(),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json();
    if (!res.ok) {
      console.error('stripeCheckout: erro do Stripe', data.error && data.error.message);
      return Response.json({ error: 'Não foi possível iniciar o pagamento. Tente novamente em instantes.' }, { status: 500 });
    }

    return Response.json({ url: data.url });
  } catch (error) {
    console.error('stripeCheckout', error);
    return erroInterno('stripeCheckout', error);
  }
}