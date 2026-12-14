// Regra única de classificação de cobranças por vencimento (espelha base44/shared/cobrancas.ts).
// Cobrança SEM data de vencimento nunca é considerada vencida.

export function hojeISO() {
  return new Date().toISOString().slice(0, 10);
}

export function classificarCobranca(cobranca, hoje = hojeISO()) {
  const vencimento = String(cobranca?.vencimento || '').slice(0, 10);
  if (!vencimento) return 'sem_vencimento';
  return vencimento < hoje ? 'vencida' : 'a_vencer';
}

export function estaVencida(cobranca, hoje = hojeISO()) {
  return classificarCobranca(cobranca, hoje) === 'vencida';
}

export const ROTULO_SITUACAO = {
  vencida: 'Vencida',
  a_vencer: 'A vencer',
  sem_vencimento: 'Sem vencimento',
};