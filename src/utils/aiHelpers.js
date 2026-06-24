import { base44 } from '@/api/base44Client';

/**
 * Gera mensagem de WhatsApp contextualizada com dados do processo
 */
export async function gerarMensagemProcesso({ processo, cliente, veiculo, tipoServico }) {
  const contexto = {
    nome_cliente: cliente?.nome || 'Cliente',
    telefone: cliente?.telefone || '',
    numero_processo: processo?.numero || (processo?.id || '').slice(-6).toUpperCase(),
    tipo_servico: tipoServico?.nome || 'Serviço',
    status: processo?.status || '',
    placa: veiculo?.placa || '',
    veiculo: veiculo ? `${veiculo.marca || ''} ${veiculo.modelo || ''} ${veiculo.ano || ''}`.trim() : '',
    data_atual: new Date().toLocaleDateString('pt-BR'),
  };

  const prompt = `Você é um assistente de um despachante veicular (DespachanteWebrex). Gere uma mensagem de WhatsApp profissional, cordial e direta para um cliente com base nos dados abaixo.

DADOS DO CONTEXTO:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- A mensagem deve ser em português do Brasil.
- Use o nome do cliente e personalize.
- Seja profissional, mas próximo — como um despachante falando com seu cliente.
- Inclua informações relevantes do processo (número, serviço, status, placa).
- Finalize com "DespachanteWebrex 🚗".
- A mensagem deve ter entre 2 e 5 linhas.
- NÃO invente dados que não estão no contexto.
- NÃO mencione valores financeiros a menos que estejam nos dados fornecidos.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  return res.trim();
}

/**
 * Gera mensagem de cobrança contextualizada
 */
export async function gerarMensagemCobranca({ cliente, cobranca }) {
  const contexto = {
    nome_cliente: cliente?.nome || 'Cliente',
    descricao: cobranca?.descricao || 'Cobrança',
    valor: cobranca?.valor ? `R$ ${Number(cobranca.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'valor pendente',
    status: cobranca?.status || 'pendente',
    vencimento: cobranca?.vencimento || '',
    data_atual: new Date().toLocaleDateString('pt-BR'),
  };

  const prompt = `Você é um assistente de um despachante veicular. Gere uma mensagem de WhatsApp profissional e respeitosa para comunicar uma cobrança pendente ao cliente.

DADOS DO CONTEXTO:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- A mensagem deve ser em português do Brasil.
- Seja educado e profissional — o objetivo é cobrar sem ser agressivo.
- Mencione o valor e a descrição da cobrança se disponíveis.
- Ofereça canais para regularização.
- Finalize com "DespachanteWebrex 🚗".
- NÃO invente informações que não estão no contexto.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  return res.trim();
}

/**
 * Gera mensagem de follow-up para lead
 */
export async function gerarMensagemFollowup(lead) {
  const contexto = {
    nome: lead.nome || 'Lead',
    servico_interesse: lead.servico_interesse || 'não informado',
    origem: lead.origem || 'não informada',
    status: lead.status || 'novo',
    valor_orcamento: lead.valor_orcamento > 0 ? `R$ ${Number(lead.valor_orcamento).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'não informado',
    veiculo_placa: lead.veiculo_placa || '',
    veiculo_modelo: lead.veiculo_modelo || '',
    veiculo_marca: lead.veiculo_marca || '',
    ultimo_contato: lead.data_proximo_contato || 'não registrado',
    data_atual: new Date().toLocaleDateString('pt-BR'),
  };

  const prompt = `Você é um assistente de um despachante veicular. Gere uma mensagem de WhatsApp para fazer follow-up com um lead (potencial cliente) que demonstrou interesse em serviços de despachante.

DADOS DO LEAD:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- A mensagem deve ser em português do Brasil.
- Seja cordial, profissional e não insistente.
- Mencione o serviço de interesse do lead se disponível.
- O objetivo é reengajar o lead de forma natural.
- Use o nome do lead.
- Finalize com "DespachanteWebrex 🚗".
- NÃO invente informações que não estão no contexto.
- Mantenha entre 2 e 4 linhas.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  return res.trim();
}

/**
 * Gera resumo executivo de um processo
 */
export async function gerarResumoProcesso({ processo, cliente, veiculo, tipoServico, cobrancas }) {
  const contexto = {
    numero: processo?.numero || (processo?.id || '').slice(-6).toUpperCase(),
    status: processo?.status || '',
    cliente: cliente?.nome || '—',
    veiculo: veiculo ? `${veiculo.placa || ''} ${veiculo.marca || ''} ${veiculo.modelo || ''}`.trim() : '—',
    tipo_servico: tipoServico?.nome || '—',
    valor_cobrado: processo?.valor_cobrado || 0,
    prazo_estimado: processo?.prazo_estimado || '',
    historico: (processo?.historico || []).map(h => ({
      data: h.data || '',
      status_anterior: h.status_anterior || '',
      status_novo: h.status_novo || '',
    })),
    observacoes: processo?.observacoes || '',
    cobrancas: (cobrancas || []).map(c => ({
      valor: c.valor,
      status: c.status,
    })),
    data_atual: new Date().toLocaleDateString('pt-BR'),
  };

  const prompt = `Você é um assistente de um despachante veicular. Gere um resumo executivo conciso de um processo com base nos dados abaixo.

DADOS DO PROCESSO:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- O resumo deve ser em português do Brasil.
- Use linguagem clara e objetiva.
- Inclua: quando o processo começou, principais marcos do histórico, situação atual.
- Se houver cobranças, mencione quantas estão pendentes/pagas.
- O resumo deve ter entre 4 e 8 linhas.
- Use datas no formato brasileiro (dd/mm/aaaa).
- NÃO invente informações que não estão no contexto.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  return res.trim();
}

/**
 * Gera insights financeiros com base nos dados reais
 */
export async function gerarInsightsFinanceiros({ cobrancas, clientes }) {
  const hoje = new Date();
  const dados = {
    data_atual: hoje.toLocaleDateString('pt-BR'),
    total_cobrancas: cobrancas.length,
    pendentes: cobrancas.filter(c => c.status === 'pendente').length,
    vencidos: cobrancas.filter(c => c.status === 'vencido').length,
    pagos: cobrancas.filter(c => c.status === 'pago').length,
    valor_pendente: cobrancas.filter(c => c.status === 'pendente').reduce((a, c) => a + (c.valor || 0), 0),
    valor_vencido: cobrancas.filter(c => c.status === 'vencido').reduce((a, c) => a + (c.valor || 0), 0),
    valor_pago: cobrancas.filter(c => c.status === 'pago').reduce((a, c) => a + (c.valor || 0), 0),
    clientes_inadimplentes: [...new Set(cobrancas.filter(c => c.status === 'vencido').map(c => c.cliente_id))].map(id => {
      const c = clientes.find(cl => cl.id === id);
      const total = cobrancas.filter(co => co.cliente_id === id && co.status === 'vencido').reduce((a, co) => a + (co.valor || 0), 0);
      return { nome: c?.nome || '—', total };
    }).sort((a, b) => b.total - a.total),
  };

  const prompt = `Você é um analista financeiro de um despachante veicular. Gere de 3 a 5 insights financeiros rápidos com base nos dados reais abaixo.

DADOS:
${JSON.stringify(dados, null, 2)}

INSTRUÇÕES:
- Retorne APENAS um array JSON com objetos { insight: string }, sem explicações adicionais.
- Cada insight deve ser uma frase curta e impactante (máximo 15 palavras).
- Inclua valores formatados em reais quando relevante.
- Se houver clientes inadimplentes, destaque os principais.
- Compare com totais quando útil (ex: "X% das cobranças estão em atraso").
- Se tudo estiver em dia, diga isso positivamente.
- NÃO invente dados.
- Exemplos de bom insight: "Você possui R$ 4.250 pendentes em 8 cobranças.", "3 clientes concentram 70% dos valores em atraso.", "Taxa de inadimplência atual é de 15%."`;

  const res = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: 'object',
      properties: {
        insights: {
          type: 'array',
          items: { type: 'object', properties: { insight: { type: 'string' } } }
        }
      }
    }
  });
  return res?.insights || [];
}

/**
 * Gera ranking de prioridades baseado em análise dos dados do sistema
 */
export async function gerarPrioridades({ processos, cobrancas, leads, notificacoes, clientes }) {
  const hoje = new Date();
  const seteDiasAtras = new Date(hoje.getTime() - 7 * 24 * 60 * 60 * 1000);
  const hojeStr = hoje.toISOString().split('T')[0];
  const seteDiasStr = seteDiasAtras.toISOString().split('T')[0];

  const dados = {
    data_atual: hoje.toLocaleDateString('pt-BR'),
    processos_parados: processos
      .filter(p => {
        if (['finalizado', 'cancelado'].includes(p.status)) return false;
        const updated = p.updated_date || p.created_date;
        return updated < seteDiasStr;
      })
      .map(p => ({ numero: p.numero || p.id?.slice(-6), status: p.status, dias_sem_atualizacao: Math.round((hoje - new Date(p.updated_date || p.created_date)) / (1000 * 60 * 60 * 24)) }))
      .slice(0, 10),
    processos_vencidos: processos
      .filter(p => p.prazo_estimado && !['finalizado', 'cancelado'].includes(p.status) && p.prazo_estimado < hojeStr)
      .map(p => ({ numero: p.numero || p.id?.slice(-6), prazo: p.prazo_estimado }))
      .slice(0, 5),
    cobrancas_pendentes: cobrancas
      .filter(c => c.status === 'pendente' || c.status === 'vencido')
      .map(c => ({ cliente: clientes.find(cl => cl.id === c.cliente_id)?.nome || '—', valor: c.valor, status: c.status }))
      .slice(0, 5),
    leads_sem_retorno: leads
      .filter(l => !['fechado', 'perdido'].includes(l.status) && l.data_proximo_contato && l.data_proximo_contato < hojeStr)
      .map(l => ({ nome: l.nome, data_ultimo_contato: l.data_proximo_contato, status: l.status }))
      .slice(0, 5),
    notificacoes_pendentes: notificacoes.filter(n => n.status_envio === 'pendente').length,
  };

  const prompt = `Você é um assistente de um despachante veicular. Analise os dados operacionais abaixo e gere um ranking de 3 a 6 prioridades que merecem atenção urgente.

DADOS:
${JSON.stringify(dados, null, 2)}

INSTRUÇÕES:
- Retorne APENAS um array JSON com objetos { prioridade: string, motivo: string, urgencia: "alta" | "media" | "baixa" }, sem explicações adicionais.
- A prioridade deve ser uma frase curta (ex: "Processo PROC-145 parado há 12 dias").
- O motivo deve ser uma frase curta explicando o porquê.
- Ordene por urgência (alta primeiro).
- NÃO invente dados que não estão no contexto.
- Se não houver pendências relevantes, retorne array vazio.`;

  const res = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: 'object',
      properties: {
        prioridades: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              prioridade: { type: 'string' },
              motivo: { type: 'string' },
              urgencia: { type: 'string', enum: ['alta', 'media', 'baixa'] }
            }
          }
        }
      }
    }
  });
  return res?.prioridades || [];
}

/**
 * Gera insights executivos diários (3 a 5 itens)
 */
export async function gerarInsightsExecutivos({ processos, cobrancas, leads, notificacoes, clientes }) {
  const hoje = new Date();
  const hojeStr = hoje.toISOString().split('T')[0];
  const inicioMesStr = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split('T')[0];

  const dados = {
    data: hoje.toLocaleDateString('pt-BR'),
    processos: {
      total: processos.length,
      em_andamento: processos.filter(p => p.status === 'em_andamento').length,
      aguardando_docs: processos.filter(p => p.status === 'aguardando_docs').length,
      aguardando_taxas: processos.filter(p => p.status === 'aguardando_taxas').length,
      finalizados_mes: processos.filter(p => p.status === 'finalizado' && (p.updated_date || p.created_date) >= inicioMesStr).length,
      sem_atualizacao_7dias: processos.filter(p => !['finalizado', 'cancelado'].includes(p.status) && (p.updated_date || p.created_date) < hojeStr).length,
    },
    financeiro: {
      pendentes: cobrancas.filter(c => c.status === 'pendente' || c.status === 'vencido').length,
      valor_pendente: cobrancas.filter(c => c.status === 'pendente' || c.status === 'vencido').reduce((a, c) => a + (c.valor || 0), 0),
      inadimplentes: [...new Set(cobrancas.filter(c => c.status === 'vencido').map(c => c.cliente_id))].length,
    },
    leads: {
      ativos: leads.filter(l => !['fechado', 'perdido'].includes(l.status)).length,
      sem_contato_7dias: leads.filter(l => !['fechado', 'perdido'].includes(l.status) && l.data_proximo_contato && l.data_proximo_contato < hojeStr).length,
      em_negociacao: leads.filter(l => l.status === 'negociacao').length,
      fechados_mes: leads.filter(l => l.status === 'fechado' && l.updated_date >= inicioMesStr).length,
      valor_negociacao: leads.filter(l => l.status === 'negociacao').reduce((a, l) => a + (l.valor_orcamento || 0), 0),
    },
    notificacoes: {
      pendentes: notificacoes.filter(n => n.status_envio === 'pendente').length,
    },
  };

  const prompt = `Você é um assistente de um despachante veicular. Analise os dados operacionais e gere de 3 a 5 insights executivos concisos sobre "O que merece sua atenção hoje".

DADOS:
${JSON.stringify(dados, null, 2)}

INSTRUÇÕES:
- Retorne APENAS um array JSON com objetos { insight: string }, sem explicações adicionais.
- Cada insight deve ser uma frase curta e direta (máximo 20 palavras).
- Foque no que é mais urgente ou relevante.
- Inclua números específicos.
- Misture áreas: processos, financeiro, leads, notificações.
- Se não houver alertas, retorne um insight positivo.
- NÃO invente dados.
- Exemplos: "12 processos aguardam documentos.", "5 leads estão sem contato há mais de 7 dias.", "2 clientes possuem pagamentos vencidos."`;

  const res = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: 'object',
      properties: {
        insights: {
          type: 'array',
          items: { type: 'object', properties: { insight: { type: 'string' } } }
        }
      }
    }
  });
  return res?.insights || [];
}