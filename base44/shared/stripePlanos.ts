// Mapeamento dos planos de assinatura → preços do Stripe (modo de teste).
// Valores: Start R$ 55,99 · Pro R$ 99,99 · Premium R$ 220,00 (BRL/mês).
// Ao migrar para o modo live, substitua os price_ids pelos da conta live.
export const STRIPE_PRICE_IDS = {
  start: 'price_1UNcxlLE4Fisy7fyzOLIB4WE',
  pro: 'price_1UNcxlLE4Fisy7fyJTVRbkGA',
  premium: 'price_1UNcxmLE4Fisy7fyY30av6Re',
};

export const PLANO_LIMITES = {
  start: { processos: 30, usuarios: 1, creditos: 0, automacoes: 0 },
  pro: { processos: 100, usuarios: 5, creditos: 300, automacoes: 100 },
  premium: { processos: -1, usuarios: -1, creditos: 2000, automacoes: 500 },
};