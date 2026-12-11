// Dados oficiais da empresa controladora. Todas as páginas legais leem deste arquivo.
// Campo vazio = dado ainda não confirmado pelo responsável (ver "CONFIRMAR" no relatório).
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
};

export const VERSAO_TERMOS = '2026-12-11';
export const ATUALIZADO_EM = '11/12/2026';

export const IDENTIFICACAO_FORNECEDOR = `${EMPRESA.razao_social} · CNPJ ${EMPRESA.cnpj} · ${EMPRESA.cidade}/${EMPRESA.uf} · ${EMPRESA.email}`;

export const CONTATO_PRIVACIDADE = EMPRESA.encarregado_email || EMPRESA.email;