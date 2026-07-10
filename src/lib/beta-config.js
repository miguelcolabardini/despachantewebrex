/**
 * CONFIGURAÇÃO DA FASE BETA
 * 
 * Centraliza flags de funcionalidades desativadas durante a fase Beta.
 * Para reativar no futuro, basta alterar os valores para true.
 * 
 * Nenhuma funcionalidade foi removida — apenas desativada.
 */
export const BETA_CONFIG = {
  // Fase Beta ativa
  betaPhase: true,

  // Cadastro público desativado — apenas o dono do SaaS cria usuários (via convite)
  publicRegistrationEnabled: false,

  // Planos e preços ocultos na landing page
  plansVisibleOnLanding: false,

  // Cobrança/Stripe desativado (arquitetura mantida intacta)
  billingEnabled: false,

  // Link "Planos" oculto na navbar (seção de preços está oculta)
  plansNavVisible: false,

  // Mensagem exibida no lugar de CTAs de registro
  betaNotice: 'Acesso restrito — fase Beta com convite',
};