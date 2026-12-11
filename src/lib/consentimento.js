// Consentimento de cookies: leitura, gravação e consulta por categoria.
// Nenhum script de estatística ou marketing deve carregar sem temConsentimento(categoria).
export const VERSAO_CONSENTIMENTO = '2026-12-11';
const CHAVE = 'dw_consentimento_cookies';
export const EVENTO_ABRIR = 'dw:abrir-cookies';
export const EVENTO_ATUALIZADO = 'dw:consentimento-atualizado';

export const CATEGORIAS = [
  {
    id: 'essenciais',
    nome: 'Essenciais',
    descricao: 'Mantêm você conectado e o sistema funcionando. Não podem ser desativados.',
    obrigatoria: true,
  },
  {
    id: 'preferencias',
    nome: 'Preferências',
    descricao: 'Guardam escolhas suas, como o próprio consentimento de cookies.',
    obrigatoria: false,
  },
  {
    id: 'estatistica',
    nome: 'Estatística',
    descricao: 'Ajudariam a entender como a plataforma é usada. Hoje não há nenhuma ferramenta ativa.',
    obrigatoria: false,
  },
  {
    id: 'marketing',
    nome: 'Marketing',
    descricao: 'Seriam usados para medir campanhas. Hoje não há nenhum pixel ativo.',
    obrigatoria: false,
  },
];

export function lerConsentimento() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    return bruto ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}

export function salvarConsentimento(categorias) {
  const registro = {
    versao: VERSAO_CONSENTIMENTO,
    data: new Date().toISOString(),
    categorias: {
      essenciais: true,
      preferencias: categorias?.preferencias === true,
      estatistica: categorias?.estatistica === true,
      marketing: categorias?.marketing === true,
    },
  };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(registro));
  } catch {
    // Sem armazenamento disponível: a escolha vale só nesta sessão.
  }
  window.dispatchEvent(new Event(EVENTO_ATUALIZADO));
  return registro;
}

// Já existe uma escolha para a versão atual?
export function decidido() {
  const registro = lerConsentimento();
  return !!registro && registro.versao === VERSAO_CONSENTIMENTO;
}

// Use em qualquer script futuro: if (!temConsentimento('estatistica')) return;
export function temConsentimento(categoria) {
  if (!categoria || categoria === 'essenciais') return true;
  const registro = lerConsentimento();
  return registro?.categorias?.[categoria] === true;
}

export function abrirConfiguracoesCookies() {
  window.dispatchEvent(new Event(EVENTO_ABRIR));
}