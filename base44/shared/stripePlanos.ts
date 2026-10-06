// Mapeamento dos planos de assinatura → preços do Stripe (modo de teste).
// Ao migrar para o modo live, substitua os price_ids pelos da conta live.
export const STRIPE_PRICE_IDS = {
  start: 'price_1UNcoKLE4Fisy7fyDeOkIY8n',
  pro: 'price_1UNcoLLE4Fisy7fyqOsWw5FW',
  premium: 'price_1UNcoMLE4Fisy7fyPKFTDfRA',
};

export const PLANO_LIMITES = {
  start: { processos: 30, usuarios: 1, creditos: 0, automacoes: 0 },
  pro: { processos: 100, usuarios: 5, creditos: 300, automacoes: 100 },
  premium: { processos: -1, usuarios: -1, creditos: 2000, automacoes: 500 },
};