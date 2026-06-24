import { base44 } from '@/api/base44Client';
import { verificarLimiteIA, CREDITOS_POR_TIPO } from './limiteIA';

// =====================================================
// SISTEMA DE IA COM GOVERNANÇA OBRIGATÓRIA
// Fluxo: verificarLimiteIA → cache → InvokeLLM → salvarCache → registrarUso
// Nenhuma IA executa automaticamente — sempre por clique do usuário.
// =====================================================

function gerarHash(contexto) {
  const str = JSON.stringify(contexto);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return String(hash);
}

async function obterCache(tipo, referenciaId, hashContexto = null) {
  try {
    const resultados = await base44.entities.CacheIA.filter({ tipo, referencia_id: referenciaId });
    if (!resultados || resultados.length === 0) return null;
    const cache = resultados[0];
    if (cache.expira_em && new Date(cache.expira_em) < new Date()) return null;
    if (hashContexto && cache.hash_contexto && cache.hash_contexto !== hashContexto) return null;
    return cache;
  } catch { return null; }
}

async function salvarCache(tipo, referenciaId, conteudo, hashContexto = null, horasValidade = 24) {
  try {
    const agora = new Date();
    const expira = new Date(agora.getTime() + horasValidade * 3600000);
    const anteriores = await base44.entities.CacheIA.filter({ tipo, referencia_id: referenciaId });
    for (const a of anteriores) await base44.entities.CacheIA.delete(a.id);
    await base44.entities.CacheIA.create({
      tipo, referencia_id: referenciaId, conteudo,
      gerado_em: agora.toISOString(), expira_em: expira.toISOString(),
      hash_contexto: hashContexto,
    });
  } catch { /* silencioso */ }
}

async function registrarUso(tipo, processoId = null, usouCache = false, creditos = 1) {
  try {
    const user = await base44.auth.me();
    if (!user) return;
    await base44.entities.UsoIA.create({
      empresa_id: user.id, usuario_id: user.id, tipo,
      data: new Date().toISOString(), processo_id: processoId,
      creditos_estimados: usouCache ? 0 : creditos, usou_cache: usouCache,
    });
  } catch { /* silencioso */ }
}

/**
 * Verifica limite antes de executar IA. Lança erro se bloqueado.
 */
async function validarAntesExecutar(tipo) {
  const verificacao = await verificarLimiteIA(tipo);
  if (!verificacao.podeExecutar) {
    throw new Error(verificacao.motivo || 'Limite mensal de IA atingido. Faça upgrade do seu plano.');
  }
  return verificacao;
}

// =====================================================
// IA: GERADOR DE MENSAGENS (1 crédito, cache 24h)
// =====================================================
export async function gerarMensagemProcesso({ processo, cliente, veiculo, tipoServico }) {
  const referenciaId = processo?.id || 'temp';
  const cache = await obterCache('mensagem', referenciaId);
  if (cache) { await registrarUso('mensagem', referenciaId, true, 0); return cache.conteudo; }

  await validarAntesExecutar('mensagem');
  const creditos = CREDITOS_POR_TIPO.mensagem;

  const contexto = {
    nome_cliente: cliente?.nome || 'Cliente',
    numero_processo: processo?.numero || (processo?.id || '').slice(-6).toUpperCase(),
    tipo_servico: tipoServico?.nome || 'Serviço',
    status: processo?.status || '',
    placa: veiculo?.placa || '',
    veiculo: veiculo ? `${veiculo.marca || ''} ${veiculo.modelo || ''} ${veiculo.ano || ''}`.trim() : '',
    data_atual: new Date().toLocaleDateString('pt-BR'),
  };

  const prompt = `Você é um assistente de um despachante veicular. Gere uma mensagem de WhatsApp profissional e cordial para um cliente.

DADOS:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- Português do Brasil, 2 a 5 linhas.
- Personalize com o nome do cliente.
- Inclua número do processo, serviço e status.
- Finalize com "Despacha Flow Pro 🚗".
- NÃO invente dados. NÃO mencione valores financeiros.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  const mensagem = res.trim();
  await salvarCache('mensagem', referenciaId, mensagem, null, 24);
  await registrarUso('mensagem', referenciaId, false, creditos);
  return mensagem;
}

// =====================================================
// IA: MENSAGEM DE COBRANÇA (1 crédito, cache 24h)
// =====================================================
export async function gerarMensagemCobranca({ cliente, cobranca }) {
  const referenciaId = cobranca?.id || 'temp';
  const cache = await obterCache('mensagem', `cobranca_${referenciaId}`);
  if (cache) { await registrarUso('mensagem', `cobranca_${referenciaId}`, true, 0); return cache.conteudo; }

  await validarAntesExecutar('mensagem');
  const creditos = CREDITOS_POR_TIPO.mensagem;

  const contexto = {
    nome_cliente: cliente?.nome || 'Cliente',
    descricao: cobranca?.descricao || 'Cobrança',
    valor: cobranca?.valor ? `R$ ${Number(cobranca.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'valor pendente',
    vencimento: cobranca?.vencimento || '',
    data_atual: new Date().toLocaleDateString('pt-BR'),
  };

  const prompt = `Você é um assistente de um despachante veicular. Gere uma mensagem de WhatsApp profissional e respeitosa para cobrar um cliente.

DADOS:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- Português do Brasil, 2 a 4 linhas.
- Educado, não agressivo. Mencione valor e vencimento.
- Ofereça canais para regularização.
- Finalize com "Despacha Flow Pro 🚗".
- NÃO invente dados.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  const mensagem = res.trim();
  await salvarCache('mensagem', `cobranca_${referenciaId}`, mensagem, null, 24);
  await registrarUso('mensagem', `cobranca_${referenciaId}`, false, creditos);
  return mensagem;
}

// =====================================================
// IA: FOLLOW-UP INTELIGENTE (1 crédito, cache 24h)
// =====================================================
export async function gerarFollowup({ processo, cliente, cobrancas }) {
  const referenciaId = processo?.id || 'temp';
  const cache = await obterCache('followup', referenciaId);
  if (cache) { await registrarUso('followup', referenciaId, true, 0); return cache.conteudo; }

  await validarAntesExecutar('followup');
  const creditos = CREDITOS_POR_TIPO.followup;

  const contexto = {
    nome_cliente: cliente?.nome || 'Cliente',
    numero_processo: processo?.numero || (processo?.id || '').slice(-6).toUpperCase(),
    status: processo?.status || '',
    prazo: processo?.prazo_estimado || '',
    cobrancas_pendentes: (cobrancas || []).filter(c => c.status !== 'pago').length,
    data_atual: new Date().toLocaleDateString('pt-BR'),
  };

  const prompt = `Você é um assistente de um despachante veicular. Gere uma mensagem de follow-up profissional para um cliente.

DADOS:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- Português do Brasil, 2 a 4 linhas.
- Cordial, lembre o cliente do andamento e próximos passos.
- Finalize com "Despacha Flow Pro 🚗".
- NÃO invente dados.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  const mensagem = res.trim();
  await salvarCache('followup', referenciaId, mensagem, null, 24);
  await registrarUso('followup', referenciaId, false, creditos);
  return mensagem;
}

// =====================================================
// IA: RESUMO DE PROCESSO (2 créditos, cache por hash)
// =====================================================
export async function gerarResumoProcesso({ processo, cliente, veiculo, tipoServico, cobrancas }) {
  const referenciaId = processo?.id || 'temp';
  const contexto = {
    numero: processo?.numero || (processo?.id || '').slice(-6).toUpperCase(),
    status: processo?.status || '',
    cliente: cliente?.nome || '—',
    veiculo: veiculo ? `${veiculo.placa || ''} ${veiculo.marca || ''} ${veiculo.modelo || ''}`.trim() : '—',
    tipo_servico: tipoServico?.nome || '—',
    valor_cobrado: processo?.valor_cobrado || 0,
    prazo_estimado: processo?.prazo_estimado || '',
    historico: (processo?.historico || []).map(h => ({ data: h.data, status_novo: h.status_novo })),
    observacoes: processo?.observacoes || '',
    cobrancas: (cobrancas || []).map(c => ({ valor: c.valor, status: c.status })),
    updated_date: processo?.updated_date || '',
  };
  const hash = gerarHash(contexto);

  const cache = await obterCache('resumo', referenciaId, hash);
  if (cache) { await registrarUso('resumo', referenciaId, true, 0); return cache.conteudo; }

  await validarAntesExecutar('resumo');
  const creditos = CREDITOS_POR_TIPO.resumo;

  const prompt = `Você é um assistente de um despachante veicular. Gere um resumo executivo conciso de um processo.

DADOS:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- Português do Brasil, 4 a 8 linhas.
- Inclua: início, principais marcos, situação atual.
- Mencione cobranças pendentes/pagas se houver.
- Use datas dd/mm/aaaa. NÃO invente dados.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  const resumo = res.trim();
  await salvarCache('resumo', referenciaId, resumo, hash, 720); // 30 dias — só expira se o processo mudar
  await registrarUso('resumo', referenciaId, false, creditos);
  return resumo;
}

// =====================================================
// IA: PRIORIZAÇÃO (2 créditos, cache 24h)
// =====================================================
export async function gerarPriorizacao({ processos, clientes, cobrancas }) {
  const referenciaId = 'priorizacao_global';
  const cache = await obterCache('priorizacao', referenciaId);
  if (cache) { await registrarUso('priorizacao', referenciaId, true, 0); return JSON.parse(cache.conteudo); }

  await validarAntesExecutar('priorizacao');
  const creditos = CREDITOS_POR_TIPO.priorizacao;

  const contexto = processos.slice(0, 30).map(p => ({
    numero: p.numero || (p.id || '').slice(-6).toUpperCase(),
    status: p.status,
    prazo: p.prazo_estimado || '',
    cliente: clientes.find(c => c.id === p.cliente_id)?.nome || '—',
    tem_cobranca_pendente: cobrancas.some(c => c.processo_id === p.id && c.status !== 'pago'),
  }));

  const prompt = `Você é um assistente de um despachante veicular. Analise os processos e gere uma lista de prioridades ordenadas por urgência.

DADOS:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- Retorne um JSON array com no máximo 6 itens.
- Cada item: { "prioridade": string, "motivo": string, "urgencia": "alta"|"media"|"baixa" }
- Priorize: prazos vencidos, cobranças pendentes, processos parados.
- NÃO invente dados.`;

  const res = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: "object",
      properties: {
        prioridades: {
          type: "array",
          items: {
            type: "object",
            properties: {
              prioridade: { type: "string" },
              motivo: { type: "string" },
              urgencia: { type: "string" },
            },
          },
        },
      },
    },
  });

  const resultado = res.prioridades || res;
  await salvarCache('priorizacao', referenciaId, JSON.stringify(resultado), null, 24);
  await registrarUso('priorizacao', referenciaId, false, creditos);
  return resultado;
}

// =====================================================
// IA: INSIGHTS FINANCEIROS (5 créditos, cache 24h)
// =====================================================
export async function gerarInsightsFinanceiros({ cobrancas, clientes }) {
  const referenciaId = 'insight_financeiro';
  const cache = await obterCache('insight_financeiro', referenciaId);
  if (cache) { await registrarUso('insight_financeiro', referenciaId, true, 0); return JSON.parse(cache.conteudo); }

  await validarAntesExecutar('insight_financeiro');
  const creditos = CREDITOS_POR_TIPO.insight_financeiro;

  const contexto = {
    total_cobrancas: cobrancas.length,
    pagas: cobrancas.filter(c => c.status === 'pago').length,
    pendentes: cobrancas.filter(c => c.status === 'pendente').length,
    vencidas: cobrancas.filter(c => c.status === 'vencido').length,
    valor_total: cobrancas.reduce((a, c) => a + (c.valor || 0), 0),
    valor_pago: cobrancas.filter(c => c.status === 'pago').reduce((a, c) => a + (c.valor || 0), 0),
    valor_pendente: cobrancas.filter(c => c.status === 'pendente').reduce((a, c) => a + (c.valor || 0), 0),
    total_clientes: clientes.length,
  };

  const prompt = `Você é um analista financeiro de um despachante veicular. Gere insights financeiros acionáveis.

DADOS:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- Retorne um JSON com array de insights (3 a 6 itens).
- Cada insight: { "insight": string }
- Foque em: inadimplência, fluxo de caixa, ticket médio, previsão.
- NÃO invente dados.`;

  const res = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: "object",
      properties: {
        insights: {
          type: "array",
          items: {
            type: "object",
            properties: { insight: { type: "string" } },
          },
        },
      },
    },
  });

  const resultado = res.insights || res;
  await salvarCache('insight_financeiro', referenciaId, JSON.stringify(resultado), null, 24);
  await registrarUso('insight_financeiro', referenciaId, false, creditos);
  return resultado;
}

// =====================================================
// IA: INSIGHTS EXECUTIVOS (5 créditos, cache 24h)
// =====================================================
export async function gerarInsightsExecutivos({ processos, cobrancas, documentos, assinaturas }) {
  const referenciaId = 'insight_executivo';
  const cache = await obterCache('insight_executivo', referenciaId);
  if (cache) { await registrarUso('insight_executivo', referenciaId, true, 0); return JSON.parse(cache.conteudo); }

  await validarAntesExecutar('insight_executivo');
  const creditos = CREDITOS_POR_TIPO.insight_executivo;

  const contexto = {
    processos_ativos: processos.filter(p => !['finalizado', 'cancelado'].includes(p.status)).length,
    processos_finalizados: processos.filter(p => p.status === 'finalizado').length,
    docs_pendentes: documentos.filter(d => d.status === 'pendente').length,
    assinaturas_pendentes: assinaturas.filter(a => a.status === 'pendente').length,
    cobrancas_vencidas: cobrancas.filter(c => c.status === 'vencido').length,
  };

  const prompt = `Você é um assistente executivo de um despachante veicular. Gere insights operacionais acionáveis.

DADOS:
${JSON.stringify(contexto, null, 2)}

INSTRUÇÕES:
- Retorne um JSON com array de insights (3 a 6 itens).
- Cada insight: { "insight": string }
- Foque em: gargalos operacionais, riscos, oportunidades.
- NÃO invente dados.`;

  const res = await base44.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: {
      type: "object",
      properties: {
        insights: {
          type: "array",
          items: {
            type: "object",
            properties: { insight: { type: "string" } },
          },
        },
      },
    },
  });

  const resultado = res.insights || res;
  await salvarCache('insight_executivo', referenciaId, JSON.stringify(resultado), null, 24);
  await registrarUso('insight_executivo', referenciaId, false, creditos);
  return resultado;
}