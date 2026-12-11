// Regras compartilhadas da assinatura: preços por segredo, leitura da assinatura
// do Stripe e sincronização do registro PlanoEmpresa.
import { secrets } from 'base44:runtime';
import { PLANO_LIMITES } from './stripePlanos.ts';
import { stripePost } from './stripeApi.ts';
import { configStripe, type ModoStripe } from './stripeModo.ts';

// Status do Stripe que mantêm o acesso liberado.
const STATUS_COM_ACESSO = ['active', 'trialing', 'past_due'];

// Price ids do modo atual: STRIPE_PRICE_* no real, STRIPE_TEST_PRICE_* no teste.
export function precosConfigurados(modo?: ModoStripe) {
  const { nomesPreco } = configStripe(modo);
  const mapa: Record<string, string> = {};
  const faltando: string[] = [];
  for (const plano of Object.keys(nomesPreco)) {
    const valor = secrets.get(nomesPreco[plano]);
    if (valor) mapa[plano] = valor;
    else faltando.push(nomesPreco[plano]);
  }
  return { mapa, faltando };
}

// Price id do plano interno de teste (segredo STRIPE_PRICE_TESTE, somente modo real).
export function precoPlanoTeste(): string {
  return secrets.get('STRIPE_PRICE_TESTE') || '';
}

export function ehPrecoPlanoTeste(priceId: string | null | undefined): boolean {
  const p = precoPlanoTeste();
  return !!p && !!priceId && p === priceId;
}

export function planoPorPriceId(priceId: string | null | undefined, modo?: ModoStripe) {
  if (!priceId) return null;
  // O plano interno de teste é cobrado como Start.
  if (ehPrecoPlanoTeste(priceId)) return 'start';
  const { mapa } = precosConfigurados(modo);
  return Object.keys(mapa).find((plano) => mapa[plano] === priceId) || null;
}

export function limitesDoPlano(plano: string) {
  const l = (PLANO_LIMITES as any)[plano] || PLANO_LIMITES.start;
  return {
    processos_limite: l.processos,
    usuarios_limite: l.usuarios,
    creditos_ia_limite: l.creditos,
    automacoes_limite: l.automacoes,
  };
}

export function acessoLiberadoPeloStatus(status: string | null | undefined) {
  return STATUS_COM_ACESSO.includes(String(status || ''));
}

function idDe(valor: any) {
  if (!valor) return null;
  return typeof valor === 'string' ? valor : valor.id || null;
}

// Traduz o objeto de assinatura do Stripe nos campos que guardamos.
export function dadosDaAssinatura(sub: any, modo?: ModoStripe) {
  const item = sub?.items?.data?.[0] || null;
  const priceId = item?.price?.id || null;
  // Nas versões novas da API o fim do ciclo vem no item, não na assinatura.
  const fimCiclo = sub?.current_period_end || item?.current_period_end || null;
  const desconto = sub?.discount || (Array.isArray(sub?.discounts) ? sub.discounts[0] : null) || null;
  return {
    plano: planoPorPriceId(priceId, modo),
    // Marcador interno: assinatura feita com o preço do plano de teste.
    plano_teste: ehPrecoPlanoTeste(priceId),
    status_assinatura: sub?.status || null,
    stripe_subscription_id: sub?.id || null,
    stripe_customer_id: idDe(sub?.customer),
    periodo_atual_fim: fimCiclo ? new Date(fimCiclo * 1000).toISOString() : null,
    desconto_fim: desconto?.end ? new Date(desconto.end * 1000).toISOString() : null,
  };
}

// Descobre a empresa pela metadata da assinatura ou pelo cliente Stripe guardado.
export async function empresaDaAssinatura(sdk: any, sub: any) {
  const empresaId = sub?.metadata?.empresa_id;
  if (empresaId) return empresaId;
  const customerId = idDe(sub?.customer);
  if (!customerId) return null;
  const encontrados = await sdk.entities.PlanoEmpresa.filter({ stripe_customer_id: customerId });
  return encontrados?.[0]?.empresa_id || null;
}

// Aplica os dados da assinatura no registro da empresa (cria se ainda não existir).
export async function sincronizarAssinatura(sdk: any, empresaId: string, dados: any) {
  const patch: Record<string, any> = {};
  if (dados.plano) {
    patch.plano = dados.plano;
    Object.assign(patch, limitesDoPlano(dados.plano));
  }
  for (const campo of [
    'status_assinatura',
    'stripe_subscription_id',
    'stripe_customer_id',
    'stripe_modo',
    'plano_teste',
    'periodo_atual_fim',
    'desconto_utilizado',
    'acesso_bloqueado',
    'ativo',
    'trial_ativo',
  ]) {
    if (dados[campo] !== undefined && dados[campo] !== null) patch[campo] = dados[campo];
  }
  // O fim do desconto pode ser limpo quando o cupom termina.
  if (dados.desconto_fim !== undefined) patch.desconto_fim = dados.desconto_fim;

  const existentes = await sdk.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
  const atual = existentes?.[0];
  if (atual) {
    await sdk.entities.PlanoEmpresa.update(atual.id, patch);
    return atual.id;
  }
  const criado = await sdk.entities.PlanoEmpresa.create({
    empresa_id: empresaId,
    plano: dados.plano || 'start',
    ...patch,
  });
  return criado?.id || null;
}

export async function criarSessaoPortal(customerId: string, returnUrl: string) {
  const params = new URLSearchParams();
  params.set('customer', customerId);
  params.set('return_url', returnUrl);
  const sessao = await stripePost('/billing_portal/sessions', params);
  return sessao.url;
}

// Registra o evento no log de auditoria sem nunca derrubar o fluxo principal.
export async function registrarEventoStripe(sdk: any, acao: string, descricao: string, empresaId?: string | null) {
  try {
    await sdk.entities.LogAuditoria.create({
      categoria: 'stripe',
      acao,
      descricao,
      empresa_id: empresaId || '',
      data_hora: new Date().toISOString(),
    });
  } catch (e) {
    console.error('stripe: falha ao registrar auditoria', (e as Error).message);
  }
}