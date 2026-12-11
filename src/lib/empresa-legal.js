// Dados oficiais da empresa controladora. Todas as páginas legais e de contato leem deste arquivo.
// Campo vazio = dado ainda não confirmado pelo responsável.
export const EMPRESA = {
  razao_social: '70.329.305 GABRIEL MOIA TEIXEIRA',
  nome_fantasia: 'DespachanteWebrex',
  cnpj: '70.329.305/0001-27',
  cidade: 'Andradas',
  uf: 'MG',
  // Endereço completo existe, mas não é publicado (apenas cidade e UF, Decreto 7.962/2013).
  endereco: '',
  email: 'webexprextechnology@gmail.com',
  encarregado_nome: '',
  encarregado_email: 'webexprextechnology@gmail.com',
  site: 'https://despachantewebrex.com',
  foro: 'Andradas/MG',
  // WhatsApp de atendimento
  whatsapp_numero: '5535991026320',
  whatsapp_exibicao: '+55 (35) 99102-6320',
  whatsapp_link: 'https://wa.me/5535991026320',
};

export const VERSAO_TERMOS = '2026-12-11';
export const ATUALIZADO_EM = '11/12/2026';

// Endereço exibido ao público: apenas cidade e UF.
export const ENDERECO_EXIBICAO = `${EMPRESA.cidade}, ${EMPRESA.uf} - Brasil`;

export const IDENTIFICACAO_FORNECEDOR = `${EMPRESA.razao_social} · CNPJ ${EMPRESA.cnpj} · ${EMPRESA.cidade}/${EMPRESA.uf} · ${EMPRESA.email}`;

export const CONTATO_PRIVACIDADE = EMPRESA.encarregado_email || EMPRESA.email;