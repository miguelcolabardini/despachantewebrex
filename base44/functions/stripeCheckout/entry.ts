import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { erroInterno } from '../../shared/seguranca.ts';
import { secrets } from 'base44:runtime';
import { STRIPE_PRICE_IDS } from '../../shared/stripePlanos.ts';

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
    const origin = req.headers.get('origin') || `https://${req.headers.get('host')}`;

    // Desconto do programa Beta (PlanoEmpresa: desconto_percentual + desconto_valido_ate).
    // Aplicado via coupon do Stripe com duração limitada, para que as renovações
    // voltem automaticamente ao preço cheio quando o desconto expirar.
    let cupomId = null;
    try {
      const planosEmpresa = await base44.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
      const pe = planosEmpresa && planosEmpresa[0];
      const pct = pe ? Number(pe.desconto_percentual || 0) : 0;
      const validoAte = pe && pe.desconto_valido_ate ? new Date(pe.desconto_valido_ate) : null;
      // O desconto do programa Beta vale SOMENTE no plano Premium
      if (pct > 0 && plano === 'premium' && validoAte && validoAte > new Date()) {
        const mesesRestantes = Math.max(1, Math.min(12, Math.ceil((validoAte - new Date()) / (1000 * 60 * 60 * 24 * 30))));
        const couponParams = new URLSearchParams();
        couponParams.set('percent_off', String(pct));
        couponParams.set('duration', 'repeating');
        couponParams.set('duration_in_months', String(mesesRestantes));
        couponParams.set('name', `Desconto Programa Beta (${pct}%)`);
        const couponRes = await fetch('https://api.stripe.com/v1/coupons', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secrets.get('STRIPE_SECRET_KEY')}`,
            'Stripe-Version': '2025-10-29.clover',
            'Content-Type': 'application/x-www-form-urlencoded',
            'Idempotency-Key': crypto.randomUUID(),
          },
          body: couponParams.toString(),
          signal: AbortSignal.timeout(15000),
        });
        const couponData = await couponRes.json();
        if (couponRes.ok) cupomId = couponData.id;
        else console.error('stripeCheckout: erro ao criar coupon', couponData.error && couponData.error.message);
      }
    } catch (e) {
      console.error('stripeCheckout: falha ao verificar desconto Beta', e.message);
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
    } else {
      params.set('allow_promotion_codes', 'true');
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