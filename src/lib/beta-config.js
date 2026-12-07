/**
 * CONFIGURAÇÃO DA FASE BETA — MASTER SWITCH
 *
 * betaMode = true  → Bloqueia cadastro público, oculta planos/Stripe/checkout/upgrade.
 *                    Apenas convites Beta criados pelo admin do SaaS permitem acesso.
 *
 * betaMode = false → Reativa TODA a arquitetura comercial automaticamente:
 *                    cadastro público, planos, Stripe, checkout, upgrade de plano.
 *                    Nenhuma reescrita de código necessária.
 *
 * Os flags individuais abaixo controlam recursos específicos quando betaMode = false.
 * Durante Beta (betaMode = true), todos são ignorados e tratados como desativados.
 */
export const BETA_CONFIG = {
  // ═══ MASTER SWITCH ═══
  betaMode: true,

  // ═══ Flags individuais (ativos apenas quando betaMode = false) ═══
  publicRegistrationEnabled: true,
  plansVisibleOnLanding: true,
  billingEnabled: true,
  plansNavVisible: true,
  planUpgradeEnabled: true,

  // ═══ Mensagens ═══
  betaNotice: 'Acesso antecipado mediante aprovação',
  betaUnauthorizedMessage: 'Sua conta ainda não foi autorizada a participar do acesso antecipado.',
};

// ═══ Helpers ═══
export const isBetaActive = () => BETA_CONFIG.betaMode === true;
export const isPublicRegistrationEnabled = () => !BETA_CONFIG.betaMode && BETA_CONFIG.publicRegistrationEnabled;
export const isBillingEnabled = () => !BETA_CONFIG.betaMode && BETA_CONFIG.billingEnabled;
export const arePlansVisible = () => !BETA_CONFIG.betaMode && BETA_CONFIG.plansVisibleOnLanding;
export const isPlanUpgradeEnabled = () => !BETA_CONFIG.betaMode && BETA_CONFIG.planUpgradeEnabled;