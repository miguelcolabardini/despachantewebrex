// Fonte única de preços e regras da oferta. Nenhum valor de plano deve ser escrito fora deste arquivo.
// Os mesmos valores estão cadastrados no Stripe (base44/shared/stripePlanos.ts).

const brl = (v) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const PLANOS = [
  {
    id: 'start',
    nome: 'Start',
    preco: 74.99,
    desc: 'Para despachantes iniciantes',
    limites: { processos: 30, usuarios: 1, creditos_ia: 0 },
    recursos: ['Até 30 processos ativos', '1 usuário', 'Clientes e veículos', 'Gestão documental', 'Financeiro', 'Portal do cliente'],
  },
  {
    id: 'pro',
    nome: 'Pro',
    preco: 150.0,
    desc: 'Para despachantes em crescimento',
    limites: { processos: 100, usuarios: 5, creditos_ia: 300 },
    recursos: ['Tudo do Start', 'Até 100 processos ativos', '5 usuários', 'Assinatura eletrônica', 'Assistente: até 300 usos por mês'],
  },
  {
    id: 'premium',
    nome: 'Premium',
    preco: 400.0,
    desc: 'Para escritórios profissionais',
    limites: { processos: -1, usuarios: -1, creditos_ia: 2000 },
    recursos: ['Processos e usuários ilimitados', 'Assistente: até 2.000 usos por mês', 'Automações e integrações', 'Relatórios executivos'],
  },
];

export const OFERTA = {
  trialDias: 7,
  descontoPercentual: 50,
  descontoMeses: 6,
  prazoResgateDias: 30,
  feedbackMinCaracteres: 40,
};

const premium = PLANOS.find((p) => p.id === 'premium');
const premiumComDesconto = premium.preco * (1 - OFERTA.descontoPercentual / 100);

export const formatarPreco = (v) => brl(v);
export const precoPlano = (id) => brl(PLANOS.find((p) => p.id === id).preco);

export const TEXTO_PREMIUM_COM_DESCONTO =
  `${brl(premiumComDesconto)}/mês nos primeiros ${OFERTA.descontoMeses} meses, depois ${brl(premium.preco)}/mês`;

export const TEXTO_OFERTA_RESUMO =
  `Aprovados no acesso antecipado ganham ${OFERTA.trialDias} dias grátis do Premium, sem cartão de crédito, e ${OFERTA.descontoPercentual}% de desconto no Premium por ${OFERTA.descontoMeses} meses após enviar o feedback.`;

export const REGRAS_OFERTA = [
  `Ao aceitar o convite, a empresa ganha ${OFERTA.trialDias} dias grátis do plano Premium, sem cartão de crédito.`,
  `Durante os ${OFERTA.trialDias} dias, é preciso responder o formulário de feedback: nota de 1 a 5, mensagem com no mínimo ${OFERTA.feedbackMinCaracteres} caracteres e 3 perguntas curtas. Só o feedback completo libera o desconto.`,
  `Com o feedback enviado, o Premium sai por ${TEXTO_PREMIUM_COM_DESCONTO}.`,
  `O desconto vale somente no plano Premium (Start e Pro não têm desconto), uma única vez por empresa, e conta a partir da primeira cobrança paga.`,
  `O prazo para assinar e usar o desconto é de ${OFERTA.prazoResgateDias} dias depois do fim do teste.`,
  `Se não houver assinatura, o acesso é bloqueado ao fim dos ${OFERTA.trialDias} dias e os dados ficam guardados.`,
];