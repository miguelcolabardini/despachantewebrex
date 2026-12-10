import { configStripe } from './stripeModo.ts';

const BASE = 'https://api.stripe.com/v1';
const VERSAO = '2025-10-29.clover';

// A chave segue o modo atual (STRIPE_MODE): teste nunca usa a chave real.
function chave() {
  const cfg = configStripe();
  if (!cfg.chaveSecreta) throw new Error(`${cfg.nomeChaveSecreta} ausente (modo ${cfg.modo}).`);
  return cfg.chaveSecreta;
}

export async function stripeGet(path: string, params: Record<string, any> = {}) {
  const url = new URL(BASE + path);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  });
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${chave()}`, 'Stripe-Version': VERSAO },
    signal: AbortSignal.timeout(20000),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || 'Falha na API do Stripe.');
  return json;
}

/** Cria/atualiza um recurso no Stripe. A chave de idempotência evita duplicidade em retentativas. */
export async function stripePost(path: string, params: URLSearchParams, idempotencyKey?: string) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${chave()}`,
      'Stripe-Version': VERSAO,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Idempotency-Key': idempotencyKey || crypto.randomUUID(),
    },
    body: params.toString(),
    signal: AbortSignal.timeout(20000),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || 'Falha na API do Stripe.');
  return json;
}

/** Percorre todas as paginas do Stripe ate o limite informado. */
export async function stripeList(path: string, params: Record<string, any> = {}, max = 500) {
  const out: any[] = [];
  let starting_after: string | undefined;
  while (out.length < max) {
    const page = await stripeGet(path, { ...params, limit: 100, starting_after });
    const data = page.data || [];
    out.push(...data);
    if (!page.has_more || data.length === 0) break;
    starting_after = data[data.length - 1].id;
  }
  return out.slice(0, max);
}