/**
 * Formata telefone removendo caracteres não numéricos
 * Adiciona código do Brasil (55) se necessário
 */
export function formatPhone(telefone) {
  if (!telefone) return '';
  let digits = telefone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) {
    digits = digits.slice(0, 2) + '9' + digits.slice(2);
  }
  return `55${digits}`;
}

/**
 * Abre WhatsApp com mensagem pré-preenchida
 */
export function openWhatsApp(telefone, mensagem) {
  const phone = formatPhone(telefone);
  const text = encodeURIComponent(mensagem);
  window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
}

/**
 * Gera link WhatsApp (sem abrir)
 */
export function gerarLinkWhatsApp(telefone, mensagem) {
  const phone = formatPhone(telefone);
  const text = encodeURIComponent(mensagem);
  return `https://wa.me/${phone}?text=${text}`;
}

/**
 * Substitui variáveis dinâmicas no template
 * Suporta: {nome_cliente} {telefone} {numero_processo} {tipo_processo}
 *          {status} {placa} {veiculo} {despachante} {data_atual}
 */
export function replaceVariables(template, data) {
  let result = template;
  const vars = {
    '{nome_cliente}': data.nome_cliente || '',
    '{telefone}': data.telefone || '',
    '{numero_processo}': data.numero_processo || '',
    '{tipo_processo}': data.tipo_processo || '',
    '{status}': data.status || '',
    '{placa}': data.placa || '',
    '{veiculo}': data.veiculo || '',
    '{despachante}': data.despachante || '',
    '{data_atual}': data.data_atual || new Date().toLocaleDateString('pt-BR'),
    '{valor_cobranca}': data.valor_cobranca || '',
    '{vencimento}': data.vencimento || '',
    '{prazo}': data.prazo || '',
  };
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(key, value);
  }
  return result;
}

/**
 * Monta objeto de dados para substituição a partir das entidades
 */
export function buildTemplateData({ processo, cliente, veiculo, tipoServico, cobranca }) {
  const valor = cobranca?.valor ?? processo?.valor_cobrado;
  return {
    nome_cliente: cliente?.nome || 'Cliente',
    telefone: cliente?.telefone || '',
    numero_processo: processo?.numero || (processo?.id || '').slice(-6).toUpperCase(),
    tipo_processo: tipoServico?.nome || 'Serviço',
    status: STATUS_LABELS[processo?.status] || processo?.status || '',
    placa: veiculo?.placa || '',
    veiculo: veiculo ? `${veiculo.marca || ''} ${veiculo.modelo || ''} ${veiculo.ano || ''}`.trim() : '',
    despachante: 'DespachanteWebrex',
    data_atual: new Date().toLocaleDateString('pt-BR'),
    valor_cobranca: valor != null ? `R$ ${Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '',
    vencimento: cobranca?.vencimento ? new Date(cobranca.vencimento).toLocaleDateString('pt-BR') : '',
    prazo: processo?.prazo_estimado ? new Date(processo.prazo_estimado).toLocaleDateString('pt-BR') : '',
  };
}

const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Documentos',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

export { STATUS_LABELS };

/**
 * Mensagens pré-prontas para processos (legado)
 */
export const whatsappMessages = {
  cobrarDocumentos: ({ nomeCliente, tipoServico, placa }) => {
    const placaInfo = placa ? `\nPlaca: *${placa}*` : '';
    return `Olá *${nomeCliente}*! 📄\n\nPassamos para informar que faltam documentos necessários para o andamento do seu serviço:\n*${tipoServico}*${placaInfo}\n\nPor favor, entre em contato conosco para mais informações.\n\n*DespachanteWebrex* 🚗`;
  },

  informarAndamento: ({ nomeCliente, tipoServico, placa }) => {
    const placaInfo = placa ? `\nPlaca: *${placa}*` : '';
    return `Olá *${nomeCliente}*! 🔄\n\nSeu serviço *${tipoServico}*${placaInfo} está em andamento!\n\nAssim que houver novidades, entraremos em contato.\n\n*DespachanteWebrex* 🚗`;
  },

  servicoConcluido: ({ nomeCliente, tipoServico, placa }) => {
    const placaInfo = placa ? `\nPlaca: *${placa}*` : '';
    return `Excelente notícia *${nomeCliente}*! ✅\n\nSeu serviço *${tipoServico}*${placaInfo} foi concluído com sucesso!\n\nPasse em nosso escritório para retirar seus documentos.\n\n*DespachanteWebrex* 🚗`;
  },

  avisoDebito: ({ nomeCliente, tipoServico, valor }) => {
    const valorFmt = valor
      ? `R$ ${Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      : 'a combinar';
    return `⚠️ Atenção *${nomeCliente}*!\n\nVocê possui um débito pendente:\nServiço: *${tipoServico}*\nValor: *${valorFmt}*\n\nPor favor, entre em contato conosco para regularizar sua situação.\n\n*DespachanteWebrex* 🚗`;
  },

  solicitarRetorno: ({ nomeCliente }) => {
    return `Olá *${nomeCliente}*! 📞\n\nTentamos entrar em contato mas não conseguimos falar com você.\n\nPor favor, retorne nossa ligação assim que possível.\n\n*DespachanteWebrex* 🚗`;
  },

  solicitarAssinatura: ({ nomeCliente, tipoDocumento, link }) => {
    return `Olá *${nomeCliente}*! ✍️\n\nSegue o link para assinatura digital do *${tipoDocumento}*:\n\n${link}\n\n⏰ O link expira em 7 dias. Você pode assinar direto no celular.\n\n*DespachanteWebrex* 🚗`;
  },
};