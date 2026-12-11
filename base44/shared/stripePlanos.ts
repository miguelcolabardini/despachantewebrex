// Regras dos planos de assinatura.
// Os price_ids do Stripe NÃO ficam aqui: vêm dos segredos
// STRIPE_PRICE_START / STRIPE_PRICE_PRO / STRIPE_PRICE_PREMIUM.
// Valores de referência (fonte única: src/lib/planos-config.js):
// Start R$ 74,99 · Pro R$ 150,00 · Premium R$ 400,00 por mês.

export const PLANOS_VALIDOS = ['start', 'pro', 'premium'];

// Plano interno de validação de pagamento real (R$ 1,00/mês).
// Nunca entra em PLANOS_VALIDOS nem na lista pública (landing, trial, Minha Conta).
// O price id fica no segredo STRIPE_PRICE_TESTE; ao assinar, a empresa é gravada
// como "start" (limites do Start) com o marcador plano_teste = true.
export const PLANO_TESTE = 'teste';

// Limites aplicados na empresa quando o plano é ativado.
export const PLANO_LIMITES = {
  start: { processos: 30, usuarios: 1, creditos: 0, automacoes: 0 },
  pro: { processos: 100, usuarios: 5, creditos: 300, automacoes: 100 },
  premium: { processos: -1, usuarios: -1, creditos: 2000, automacoes: 500 },
};

// Cupom único: 50% por 6 meses. O Stripe aplica o cupom na assinatura;
// a restrição ao Premium é feita no servidor, em stripeCheckout.
export const CUPOM_ACESSO_ANTECIPADO = 'ACESSO_ANTECIPADO_50';
export const DESCONTO_MESES = 6;

// Desconto disponível: feedback enviado, ainda não usado e dentro do prazo de resgate.
export function descontoDisponivel(pe: any): boolean {
  if (!pe || !pe.feedback_beta_enviado || pe.desconto_utilizado) return false;
  if (Number(pe.desconto_percentual || 0) <= 0) return false;
  const prazo = pe.desconto_prazo_resgate || pe.desconto_valido_ate;
  return !!prazo && new Date(prazo) > new Date();
}