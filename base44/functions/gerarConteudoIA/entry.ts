import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { erroInterno } from '../../shared/seguranca.ts';
import { verificarBloqueio, registrarTentativa } from '../../shared/limiteTentativas.ts';

const HORA_MS = 60 * 60 * 1000;

// Gera os conteúdos de IA do app. Os textos de instrução ficam no servidor;
// o navegador envia apenas o tipo e os dados de contexto.
const ABERTURA = 'Você é um assistente de um despachante veicular.';
const ASSINATURA = '- Finalize com "DespachanteWebrex". Não use emojis.';
const SCHEMA_INSIGHTS = {
  type: 'object',
  properties: { insights: { type: 'array', items: { type: 'object', properties: { insight: { type: 'string' } } } } },
};

const TIPOS = {
  mensagem_processo: {
    intro: `${ABERTURA} Gere uma mensagem de WhatsApp profissional e cordial para um cliente.`,
    instrucoes: ['- Português do Brasil, 2 a 5 linhas.', '- Personalize com o nome do cliente.', '- Inclua número do processo, serviço e status.', ASSINATURA, '- NÃO invente dados. NÃO mencione valores financeiros.'],
  },
  mensagem_cobranca: {
    intro: `${ABERTURA} Gere uma mensagem de WhatsApp profissional e respeitosa para cobrar um cliente.`,
    instrucoes: ['- Português do Brasil, 2 a 4 linhas.', '- Educado, não agressivo. Mencione valor e vencimento.', '- Ofereça canais para regularização.', ASSINATURA, '- NÃO invente dados.'],
  },
  followup: {
    intro: `${ABERTURA} Gere uma mensagem de follow-up profissional para um cliente.`,
    instrucoes: ['- Português do Brasil, 2 a 4 linhas.', '- Cordial, lembre o cliente do andamento e próximos passos.', ASSINATURA, '- NÃO invente dados.'],
  },
  resumo: {
    intro: `${ABERTURA} Gere um resumo executivo conciso de um processo.`,
    instrucoes: ['- Português do Brasil, 4 a 8 linhas.', '- Inclua: início, principais marcos, situação atual.', '- Mencione cobranças pendentes/pagas se houver.', '- Use datas dd/mm/aaaa. NÃO invente dados.'],
  },
  priorizacao: {
    intro: `${ABERTURA} Analise os processos e gere uma lista de prioridades ordenadas por urgência.`,
    instrucoes: ['- Retorne um JSON array com no máximo 6 itens.', '- Cada item: { "prioridade": string, "motivo": string, "urgencia": "alta"|"media"|"baixa" }', '- Priorize: prazos vencidos, cobranças pendentes, processos parados.', '- NÃO invente dados.'],
    schema: {
      type: 'object',
      properties: { prioridades: { type: 'array', items: { type: 'object', properties: { prioridade: { type: 'string' }, motivo: { type: 'string' }, urgencia: { type: 'string' } } } } },
    },
  },
  insight_financeiro: {
    intro: 'Você é um analista financeiro de um despachante veicular. Gere insights financeiros acionáveis.',
    instrucoes: ['- Retorne um JSON com array de insights (3 a 6 itens).', '- Cada insight: { "insight": string }', '- Foque em: inadimplência, fluxo de caixa, ticket médio, previsão.', '- NÃO invente dados.'],
    schema: SCHEMA_INSIGHTS,
  },
  insight_executivo: {
    intro: 'Você é um assistente executivo de um despachante veicular. Gere insights operacionais acionáveis.',
    instrucoes: ['- Retorne um JSON com array de insights (3 a 6 itens).', '- Cada insight: { "insight": string }', '- Foque em: gargalos operacionais, riscos, oportunidades.', '- NÃO invente dados.'],
    schema: SCHEMA_INSIGHTS,
  },
};

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    const sdk = base44.asServiceRole;
    const empresaId = user.empresa_id || user.id;

    // Plano da empresa: acesso bloqueado ou teste vencido não executam IA.
    const planos = await sdk.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
    const plano = planos && planos[0] ? planos[0] : null;
    if (plano) {
      const trialVencido = plano.trial_ativo === true &&
        plano.trial_termina_em &&
        new Date(plano.trial_termina_em).getTime() < Date.now();
      if (plano.acesso_bloqueado === true || trialVencido) {
        return Response.json({ error: 'Acesso bloqueado.' }, { status: 403 });
      }
    }

    // Limite de 30 chamadas por hora por usuário.
    const ctx = await verificarBloqueio(sdk, 'ia_usuario', user.id);
    if (ctx.bloqueado) {
      return Response.json({ error: 'Muitas solicitações em sequência. Tente novamente em uma hora.' }, { status: 429 });
    }
    await registrarTentativa(sdk, ctx, 30, HORA_MS, HORA_MS);

    // Limite mensal de IA do plano (somente verificação; o frontend registra o UsoIA).
    if (plano && Number(plano.creditos_ia_limite) > 0) {
      const usos = await sdk.entities.UsoIA.filter({ empresa_id: empresaId });
      const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
      const usados = (usos || [])
        .filter((u) => (u.data || u.created_date || '') >= inicioMes)
        .reduce((acc, u) => acc + (u.creditos_estimados || 0), 0);
      if (usados >= Number(plano.creditos_ia_limite)) {
        return Response.json({ error: 'Limite de IA atingido.' }, { status: 429 });
      }
    }

    const { tipo, contexto } = await req.json().catch(() => ({}));
    const config = TIPOS[tipo];
    if (!config) return Response.json({ error: 'Tipo inválido.' }, { status: 400 });
    if (contexto !== undefined && contexto !== null && (typeof contexto !== 'object' || Array.isArray(contexto))) {
      return Response.json({ error: 'Contexto inválido.' }, { status: 400 });
    }
    const dados = JSON.stringify(contexto ?? {}, null, 2);
    if (dados.length > 20000) return Response.json({ error: 'Contexto muito grande.' }, { status: 400 });

    const prompt = `${config.intro}\n\nDADOS:\n${dados}\n\nINSTRUÇÕES:\n${config.instrucoes.join('\n')}`;
    const resultado = await base44.asServiceRole.integrations.Core.InvokeLLM(
      config.schema ? { prompt, response_json_schema: config.schema } : { prompt }
    );
    return Response.json({ resultado });
  } catch (error) {
    return erroInterno('gerarConteudoIA', error);
  }
}