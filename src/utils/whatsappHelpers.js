/**
 * Formata telefone removendo caracteres não numéricos
 * Adiciona código do Brasil (55) se necessário
 */
function formatPhone(telefone) {
  const digits = telefone.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) return digits;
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
 * Mensagens pré-prontas para processos
 */
export const whatsappMessages = {
  cobrarDocumentos: ({ nomeCliente, tipoServico, placa }) => {
    const placaInfo = placa ? `\nPlaca: *${placa}*` : '';
    return `Olá *${nomeCliente}*! 📄\n\nPassamos para informar que faltam documentos necessários para o andamento do seu serviço:\n*${tipoServico}*${placaInfo}\n\nPor favor, entre em contato conosco para mais informações.\n\n*GF Despachante* 🚗`;
  },

  informarAndamento: ({ nomeCliente, tipoServico, placa }) => {
    const placaInfo = placa ? `\nPlaca: *${placa}*` : '';
    return `Olá *${nomeCliente}*! 🔄\n\nSeu serviço *${tipoServico}*${placaInfo} está em andamento!\n\nAssim que houver novidades, entraremos em contato.\n\n*GF Despachante* 🚗`;
  },

  servicoConcluido: ({ nomeCliente, tipoServico, placa }) => {
    const placaInfo = placa ? `\nPlaca: *${placa}*` : '';
    return `Excelente notícia *${nomeCliente}*! ✅\n\nSeu serviço *${tipoServico}*${placaInfo} foi concluído com sucesso!\n\nPasse em nosso escritório para retirar seus documentos.\n\n*GF Despachante* 🚗`;
  },

  avisoDebito: ({ nomeCliente, tipoServico, valor }) => {
    const valorFmt = valor
      ? `R$ ${Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      : 'a combinar';
    return `⚠️ Atenção *${nomeCliente}*!\n\nVocê possui um débito pendente:\nServiço: *${tipoServico}*\nValor: *${valorFmt}*\n\nPor favor, entre em contato conosco para regularizar sua situação.\n\n*GF Despachante* 🚗`;
  },

  solicitarRetorno: ({ nomeCliente }) => {
    return `Olá *${nomeCliente}*! 📞\n\nTentamos entrar em contato mas não conseguimos falar com você.\n\nPor favor, retorne nossa ligação assim que possível.\n\n*GF Despachante* 🚗`;
  },

  solicitarAssinatura: ({ nomeCliente, tipoDocumento, link }) => {
    return `Olá *${nomeCliente}*! ✍️\n\nSegue o link para assinatura digital do *${tipoDocumento}*:\n\n${link}\n\n⏰ O link expira em 7 dias. Você pode assinar direto no celular.\n\n*GF Despachante* 🚗`;
  },
};