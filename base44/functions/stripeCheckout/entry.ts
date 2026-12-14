import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { erroInterno, ehDonoEmpresa, empresaDoUsuario } from '../../shared/seguranca.ts';
import { secrets } from 'base44:runtime';
import { PLANOS_VALIDOS, PLANO_TESTE, descontoDisponivel } from '../../shared/stripePlanos.ts';
import { precosConfigurados, criarSessaoPortal, registrarEventoStripe } from '../../shared/stripeAssinatura.ts';
import { stripePost } from '../../shared/stripeApi.ts';
import { configStripe, modoStripe, modoDoRegistro } from '../../shared/stripeModo.ts';

const MSG_INDISPONIVEL = 'Pagamento indisponível no momento.';
const MSG_PLANO_INVALIDO = 'Plano inválido';
const STATUS_COM_ASSINATURA = ['active', 'trialing', 'past_due', 'unpaid'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });
    if (!ehDonoEmpresa(user)) {
      return Response.json({ error: 'Apenas o administrador da empresa pode gerenciar a assinatura.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const plano = String(body.plano || '');
    const ehTesteInterno = plano === PLANO_TESTE;
    if (!ehTesteInterno && !PLANOS_VALIDOS.includes(plano)) {
      return Response.json({ error: MSG_PLANO_INVALIDO }, { status: 400 });
    }

    // Interruptor de modo: "live" por padrão, "test" quando STRIPE_MODE = test.
    const modo = modoStripe();
    const sdk = base44.asServiceRole;
    const empresaId = empresaDoUsuario(user);
    const planosEmpresa = await sdk.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
    const registro = planosEmpresa?.[0];

    // Plano interno de teste (R$ 1,00/mês): só no modo real e somente para
    // super_admin ou empresa liberada explicitamente (plano_teste_liberado).
    if (ehTesteInterno) {
      const liberado = modo === 'live' && (user.role === 'super_admin' || registro?.plano_teste_liberado === true);
      if (!liberado) return Response.json({ error: MSG_PLANO_INVALIDO }, { status: 400 });
    }

    // Os price_ids vêm dos segredos do modo atual. O plano teste tem segredo próprio.
    let priceId;
    if (ehTesteInterno) {
      priceId = secrets.get('STRIPE_PRICE_TESTE') || '';
      if (!priceId) {
        console.error('stripeCheckout: STRIPE_PRICE_TESTE ausente');
        await registrarEventoStripe(sdk, 'checkout_indisponivel', 'Price id do plano teste ausente');
        return Response.json({ error: MSG_INDISPONIVEL }, { status: 503 });
      }
    } else {
      const { mapa, faltando } = precosConfigurados(modo);
      if (faltando.length > 0) {
        console.error(`stripeCheckout: price ids ausentes (modo ${modo}):`, faltando.join(', '));
        await registrarEventoStripe(sdk, 'checkout_indisponivel', `Price ids ausentes (${modo}): ${faltando.join(', ')}`);
        return Response.json({ error: MSG_INDISPONIVEL }, { status: 503 });
      }
      priceId = mapa[plano];
    }

    const origin = req.headers.get('X-Base44-App-Url');
    if (!origin) {
      console.error('stripeCheckout: cabeçalho X-Base44-App-Url ausente');
      return Response.json({ error: MSG_INDISPONIVEL }, { status: 500 });
    }

    const appId = secrets.get('BASE44_APP_ID') || '';
    // Customer e assinatura só valem dentro do modo em que foram criados.
    const mesmoModo = modoDoRegistro(registro) === modo;

    // Empresa já assinante: abre o portal de cobrança em vez de criar outra assinatura.
    if (mesmoModo && registro?.stripe_subscription_id && STATUS_COM_ASSINATURA.includes(String(registro.status_assinatura || ''))) {
      if (!registro.stripe_customer_id) {
        return Response.json({ error: 'Não foi possível abrir o portal de cobrança.' }, { status: 409 });
      }
      const url = await criarSessaoPortal(registro.stripe_customer_id, `${origin}/app/minha-conta`);
      return Response.json({ url, portal: true });
    }

    // Um cliente Stripe por empresa por modo, reaproveitado nas próximas compras.
    let customerId = mesmoModo ? registro?.stripe_customer_id || null : null;
    if (!customerId) {
      const clienteParams = new URLSearchParams();
      if (user.email) clienteParams.set('email', user.email);
      if (user.full_name) clienteParams.set('name', user.full_name);
      clienteParams.set('metadata[base44_app_id]', appId);
      clienteParams.set('metadata[empresa_id]', empresaId);
      clienteParams.set('metadata[modo]', modo);
      const cliente = await stripePost('/customers', clienteParams, `cliente-${modo}-${empresaId}`);
      customerId = cliente.id;
      if (registro) {
        await sdk.entities.PlanoEmpresa.update(registro.id, { stripe_customer_id: customerId, stripe_modo: modo });
      } else {
        await sdk.entities.PlanoEmpresa.create({
          empresa_id: empresaId,
          plano: 'start',
          stripe_customer_id: customerId,
          stripe_modo: modo,
        });
      }
    } else if (registro && registro.stripe_modo !== modo) {
      // Registro anterior ao interruptor: marca o modo do customer já em uso.
      await sdk.entities.PlanoEmpresa.update(registro.id, { stripe_modo: modo });
    }

    // Cupom fixo de 50% por 6 meses: só no Premium e só dentro do prazo de resgate.
    const usarCupom = plano === 'premium' && descontoDisponivel(registro);
    // O plano interno de teste é gravado como Start (limites do Start).
    const planoGravado = ehTesteInterno ? 'start' : plano;

    const params = new URLSearchParams();
    params.set('mode', 'subscription');
    params.set('customer', customerId);
    params.set('line_items[0][price]', priceId);
    params.set('line_items[0][quantity]', '1');
    params.set('client_reference_id', empresaId);
    // Sem payment_method_types: o Stripe mostra os métodos ativados no painel.
    params.set('tax_id_collection[enabled]', 'true');
    params.set('billing_address_collection', 'auto');
    params.set('customer_update[address]', 'auto');
    params.set('customer_update[name]', 'auto');
    params.set('metadata[base44_app_id]', appId);
    params.set('metadata[empresa_id]', empresaId);
    params.set('metadata[plano]', planoGravado);
    params.set('metadata[modo]', modo);
    params.set('subscription_data[metadata][base44_app_id]', appId);
    params.set('subscription_data[metadata][empresa_id]', empresaId);
    params.set('subscription_data[metadata][plano]', planoGravado);
    params.set('subscription_data[metadata][modo]', modo);
    if (ehTesteInterno) {
      params.set('metadata[plano_teste]', 'true');
      params.set('subscription_data[metadata][plano_teste]', 'true');
    }
    if (usarCupom) {
      // O cupom de teste tem o mesmo id do real, mas vive no modo de teste.
      params.set('discounts[0][coupon]', configStripe(modo).cupom);
      params.set('metadata[desconto_aplicado]', 'true');
    }
    params.set('success_url', `${origin}/app?checkout=sucesso`);
    params.set('cancel_url', `${origin}/app?checkout=cancelado`);

    const sessao = await stripePost('/checkout/sessions', params);
    return Response.json({ url: sessao.url });
  } catch (error) {
    console.error('stripeCheckout', error);
    return erroInterno('stripeCheckout', error);
  }
}