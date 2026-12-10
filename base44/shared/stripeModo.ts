// Interruptor de modo do Stripe.
// STRIPE_MODE = "live" (padrão quando o segredo não existe) ou "test".
// Em modo "test" NADA toca nos segredos de produção e vice-versa.
import { secrets } from 'base44:runtime';
import { CUPOM_ACESSO_ANTECIPADO } from './stripePlanos.ts';

export type ModoStripe = 'live' | 'test';

export function modoStripe(): ModoStripe {
  const bruto = String(secrets.get('STRIPE_MODE') || 'live').trim().toLowerCase();
  return bruto === 'test' ? 'test' : 'live';
}

const CONFIG: Record<ModoStripe, any> = {
  live: {
    chave: 'STRIPE_SECRET_KEY',
    webhook: 'STRIPE_WEBHOOK_SECRET',
    precos: {
      start: 'STRIPE_PRICE_START',
      pro: 'STRIPE_PRICE_PRO',
      premium: 'STRIPE_PRICE_PREMIUM',
    },
    cupom: CUPOM_ACESSO_ANTECIPADO,
    cupomSegredo: null,
  },
  test: {
    chave: 'STRIPE_TEST_SECRET_KEY',
    webhook: 'STRIPE_TEST_WEBHOOK_SECRET',
    precos: {
      start: 'STRIPE_TEST_PRICE_START',
      pro: 'STRIPE_TEST_PRICE_PRO',
      premium: 'STRIPE_TEST_PRICE_PREMIUM',
    },
    // O cupom de teste é criado no modo de teste com o mesmo id do real.
    cupom: CUPOM_ACESSO_ANTECIPADO,
    cupomSegredo: 'STRIPE_TEST_COUPOM',
  },
};

/** Resolve chave, segredo do webhook, price ids e cupom do modo atual. */
export function configStripe(modo: ModoStripe = modoStripe()) {
  const c = CONFIG[modo];
  return {
    modo,
    chaveSecreta: secrets.get(c.chave) || '',
    nomeChaveSecreta: c.chave,
    segredoWebhook: secrets.get(c.webhook) || '',
    nomeSegredoWebhook: c.webhook,
    nomesPreco: c.precos as Record<string, string>,
    cupom: (c.cupomSegredo && secrets.get(c.cupomSegredo)) || c.cupom,
  };
}

/** Modo em que o cliente/assinatura da empresa foi criado (registros antigos são live). */
export function modoDoRegistro(registro: any): ModoStripe {
  return registro?.stripe_modo === 'test' ? 'test' : 'live';
}