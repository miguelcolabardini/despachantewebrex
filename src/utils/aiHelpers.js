import { base44 } from '@/api/base44Client';

// =====================================================
// SISTEMA DE CACHE + CONTROLE DE USO DE IA
// Resumo: cache invalidado apenas quando o processo muda
// Mensagem/Follow-up: cache de 24 horas
// Toda execução é registrada em UsoIA para controle de planos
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

async function registrarUso(tipo, processoId = null, usouCache = false) {
  try {
    const user = await base44.auth.me();
    if (!user) return;
    await base44.entities.UsoIA.create({
      empresa_id: user.id, usuario_id: user.id, tipo,
      data: new Date().toISOString(), processo_id: processoId,
      creditos_estimados: usouCache ? 0 : 3, usou_cache: usouCache,
    });
  } catch { /* silencioso */ }
}

// =====================================================
// IA: GERADOR DE MENSAGENS (cache 24h)
// =====================================================
export async function gerarMensagemProcesso({ processo, cliente, veiculo, tipoServico }) {
  const referenciaId = processo?.id || 'temp';
  const cache = await obterCache('mensagem', referenciaId);
  if (cache) { await registrarUso('mensagem', referenciaId, true); return cache.conteudo; }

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
- Finalize com "DespachanteWebrex 🚗".
- NÃO invente dados. NÃO mencione valores financeiros.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  const mensagem = res.trim();
  await salvarCache('mensagem', referenciaId, mensagem, null, 24);
  await registrarUso('mensagem', referenciaId, false);
  return mensagem;
}

// =====================================================
// IA: MENSAGEM DE COBRANÇA (cache 24h)
// =====================================================
export async function gerarMensagemCobranca({ cliente, cobranca }) {
  const referenciaId = cobranca?.id || 'temp';
  const cache = await obterCache('mensagem', `cobranca_${referenciaId}`);
  if (cache) { await registrarUso('mensagem', `cobranca_${referenciaId}`, true); return cache.conteudo; }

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
- Finalize com "DespachanteWebrex 🚗".
- NÃO invente dados.`;

  const res = await base44.integrations.Core.InvokeLLM({ prompt });
  const mensagem = res.trim();
  await salvarCache('mensagem', `cobranca_${referenciaId}`, mensagem, null, 24);
  await registrarUso('mensagem', `cobranca_${referenciaId}`, false);
  return mensagem;
}

// =====================================================
// IA: RESUMO DE PROCESSO (cache invalidado por hash)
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
  if (cache) { await registrarUso('resumo', referenciaId, true); return cache.conteudo; }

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
  await registrarUso('resumo', referenciaId, false);
  return resumo;
}