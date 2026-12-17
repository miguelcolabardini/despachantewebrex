import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, empresaDoUsuario } from '../../shared/seguranca.ts';

const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Documentos',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

const ID_VALIDO = /^[0-9a-f]{24}$/i;

// Sentinela: o registro existe, mas pertence a outra empresa.
const OUTRA_EMPRESA = Symbol('outra_empresa');

// Cada gatilho só é aceito a partir da sua entidade de origem.
const ORIGEM_POR_GATILHO = {
  boas_vindas: 'Processo',
  status_aguardando_docs: 'Processo',
  status_em_andamento: 'Processo',
  status_aguardando_taxas: 'Processo',
  status_finalizado: 'Processo',
  status_cancelado: 'Processo',
  lembrete_prazo: 'Processo',
  cobranca_criada: 'Cobranca',
  documento_solicitado: 'Documento',
  assinatura_solicitada: 'AssinaturaDocumento',
};

// Entidades que podem originar o gatilho e servir de referência de deduplicação.
const ENTIDADES_ORIGEM = ['Cobranca', 'Documento', 'AssinaturaDocumento'];

function replaceVariables(template, data) {
  let result = template;
  const vars = {
    '{nome_cliente}': data.nome_cliente || '',
    '{telefone}': data.telefone || '',
    '{numero_processo}': data.numero_processo || '',
    '{tipo_processo}': data.tipo_processo || '',
    '{status}': data.status || '',
    '{placa}': data.placa || '',
    '{veiculo}': data.veiculo || '',
    '{despachante}': data.despachante || 'DespachanteWebrex',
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

function formatPhone(telefone: string) {
  if (!telefone) return '';
  let digits = telefone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) {
    digits = digits.slice(0, 2) + '9' + digits.slice(2);
  }
  return '55' + digits;
}

// O gatilho é sempre derivado do evento da entidade de origem. Sem evento,
// apenas o lembrete de prazo é legítimo (chamado com data.id do processo):
// trigger_type sozinho nunca substitui a validação da origem.
function determineTrigger(payload) {
  const { event, data, changed_fields } = payload;

  if (!event) {
    return payload.trigger_type === 'lembrete_prazo' ? 'lembrete_prazo' : null;
  }

  const entityName = event.entity_name;
  const eventType = event.type;

  if (entityName === 'Processo') {
    if (eventType === 'create') return 'boas_vindas';
    if (eventType === 'update' && Array.isArray(changed_fields) && changed_fields.includes('status') && data?.status) {
      return 'status_' + data.status;
    }
  } else if (entityName === 'Cobranca' && eventType === 'create') {
    return 'cobranca_criada';
  } else if (entityName === 'Documento' && eventType === 'create') {
    return 'documento_solicitado';
  } else if (entityName === 'AssinaturaDocumento' && eventType === 'create') {
    return 'assinatura_solicitada';
  }

  return null;
}

// Empresa de contexto — regra única nas duas funções de notificação:
// - sem empresa_id: a do próprio usuário (dono ou funcionário vinculado);
// - empresa_id igual à do próprio usuário: aceito;
// - empresa_id de outra empresa: somente super_admin, e a empresa precisa existir;
// - usuário comum pedindo outra empresa: 403 (nunca trocado em silêncio).
async function resolverEmpresa(sdk, user, empresaInformada) {
  const propria = empresaDoUsuario(user);
  if (!empresaInformada) return { empresaId: propria };
  if (typeof empresaInformada !== 'string' || !ID_VALIDO.test(empresaInformada)) {
    return { empresaId: null, erro: 'empresa_id inválido.', status: 400 };
  }
  if (empresaInformada === propria) return { empresaId: propria };
  if (user.role !== 'super_admin') {
    return { empresaId: null, erro: 'Sem permissão para indicar outra empresa.', status: 403 };
  }
  const [empresa] = await sdk.entities.User.filter({ id: empresaInformada }).catch(() => []);
  if (!empresa) return { empresaId: null, erro: 'Empresa não encontrada.', status: 404 };
  return { empresaId: empresaInformada };
}

// Busca um registro exigindo vínculo com a empresa autorizada.
// - pertence à empresa  -> devolve o registro
// - existe em outra     -> devolve OUTRA_EMPRESA (a operação deve parar)
// - não existe (órfão)  -> devolve null (mantém o comportamento anterior)
async function buscarVinculado(entidade, id, empresaId) {
  if (!id) return null;
  if (typeof id !== 'string' || !ID_VALIDO.test(id)) return OUTRA_EMPRESA;
  const [doEscopo] = await entidade.filter({ id, empresa_id: empresaId }).catch(() => []);
  if (doEscopo) return doEscopo;
  const [existe] = await entidade.filter({ id }).catch(() => []);
  return existe ? OUTRA_EMPRESA : null;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    const sdk = base44.asServiceRole;

    const payload = await req.json();

    // Resolver empresa_id do chamador (dono ou funcionário vinculado)
    const empresa = await resolverEmpresa(sdk, user, payload.empresa_id);
    if (empresa.erro) {
      return Response.json({ processed: false, error: empresa.erro }, { status: empresa.status });
    }
    const empresaId = empresa.empresaId;
    if (!empresaId) return Response.json({ processed: false, reason: 'empresa not identified' });

    const triggerType = determineTrigger(payload);

    if (!triggerType) {
      return Response.json({ processed: false, reason: 'no trigger determined' });
    }

    // Origem exigida pelo gatilho: precisa bater com a entidade do evento.
    const entityName = payload.event?.entity_name;
    const origemExigida = ORIGEM_POR_GATILHO[triggerType];
    const origemValida = origemExigida === 'Processo'
      ? (entityName === 'Processo' || (triggerType === 'lembrete_prazo' && !payload.event))
      : entityName === origemExigida;
    if (!origemValida) {
      return Response.json({ processed: false, reason: 'trigger does not match origin entity' });
    }

    // Verificar configuração (sempre no escopo da empresa)
    const configs = await sdk.entities.ConfiguracaoWhatsApp.filter({ empresa_id: empresaId });
    const config = configs[0];
    if (!config || !config.whatsapp_enabled) {
      return Response.json({ processed: false, reason: 'whatsapp disabled' });
    }

    const gatilhosAtivos = config.gatilhos_ativos || [];
    if (!gatilhosAtivos.includes(triggerType)) {
      return Response.json({ processed: false, reason: 'gatilho not enabled: ' + triggerType });
    }

    // Modelo da própria empresa; sem modelo próprio, apenas os modelos da
    // plataforma (sem empresa_id). Nunca modelo de outra empresa.
    const modelosEmpresa = await sdk.entities.ModeloMensagem.filter({
      gatilho: triggerType,
      ativo: true,
      empresa_id: empresaId,
    });
    let modelos = modelosEmpresa;
    if (modelos.length === 0) {
      const ativos = await sdk.entities.ModeloMensagem.filter({ gatilho: triggerType, ativo: true });
      modelos = ativos.filter((m) => !m.empresa_id);
    }
    if (!modelos || modelos.length === 0) {
      return Response.json({ processed: false, reason: 'no active model for gatilho: ' + triggerType });
    }
    const modelo = modelos[0];

    // Registro de origem: sempre re-buscado no banco, com vínculo de empresa.
    const { data: entityData } = payload;
    const idOrigem = typeof entityData?.id === 'string' ? entityData.id : '';

    let registroOrigem = null;
    if (ENTIDADES_ORIGEM.includes(entityName)) {
      const entidade = entityName === 'Cobranca'
        ? sdk.entities.Cobranca
        : entityName === 'Documento'
          ? sdk.entities.Documento
          : sdk.entities.AssinaturaDocumento;
      registroOrigem = await buscarVinculado(entidade, idOrigem, empresaId);
      if (!registroOrigem || registroOrigem === OUTRA_EMPRESA) {
        return Response.json({ processed: false, reason: 'origem not found for this company' });
      }
    }

    // Processo: do registro de origem validado ou do payload, sempre com escopo.
    const processoIdInformado = registroOrigem
      ? registroOrigem.processo_id
      : (triggerType === 'lembrete_prazo' || entityName === 'Processo')
        ? idOrigem
        : entityData?.processo_id;

    const processo = await buscarVinculado(sdk.entities.Processo, processoIdInformado, empresaId);
    if (!processo || processo === OUTRA_EMPRESA) {
      return Response.json({ processed: false, reason: 'processo not found' });
    }

    // Cliente, veículo e tipo de serviço: vínculo com a empresa do processo
    const empresaDoProcesso = processo.empresa_id || empresaId;
    const cliente = await buscarVinculado(sdk.entities.Cliente, processo.cliente_id, empresaDoProcesso);
    const veiculo = await buscarVinculado(sdk.entities.Veiculo, processo.veiculo_id, empresaDoProcesso);
    const tipoServico = await buscarVinculado(sdk.entities.TipoServico, processo.tipo_servico_id, empresaDoProcesso);

    if (cliente === OUTRA_EMPRESA || veiculo === OUTRA_EMPRESA || tipoServico === OUTRA_EMPRESA) {
      return Response.json({ processed: false, reason: 'registro vinculado de outra empresa' });
    }

    // Valores de cobrança vêm sempre do registro validado no banco
    const cobranca = entityName === 'Cobranca' ? registroOrigem : null;

    // Preparar dados para substituicao
    const templateData = {
      nome_cliente: cliente?.nome || 'Cliente',
      telefone: cliente?.telefone || '',
      numero_processo: processo.numero || (processo.id || '').slice(-6).toUpperCase(),
      tipo_processo: tipoServico?.nome || 'Servico',
      status: STATUS_LABELS[processo.status] || processo.status,
      placa: veiculo?.placa || '',
      veiculo: veiculo ? [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ') : '',
      despachante: 'DespachanteWebrex',
      data_atual: new Date().toLocaleDateString('pt-BR'),
      valor_cobranca: cobranca?.valor ? 'R$ ' + Number(cobranca.valor).toFixed(2) : '',
      vencimento: cobranca?.vencimento || '',
      prazo: processo.prazo_estimado
        ? new Date(processo.prazo_estimado).toLocaleDateString('pt-BR') : '',
    };

    const mensagemFinal = replaceVariables(modelo.mensagem, templateData);

    // Referência de deduplicação: id real do registro validado no banco
    const referenciaId = registroOrigem ? registroOrigem.id : processo.id;

    // Deduplicacao: verificar se ja existe notificacao ativa para esta referencia + gatilho
    const existing = await sdk.entities.HistoricoNotificacao.filter({
      gatilho: triggerType,
      referencia_id: referenciaId,
      empresa_id: empresaId,
    });
    const hasActive = (existing || []).some(e =>
      ['pendente', 'aberto', 'enviado'].includes(e.status_envio)
    );
    if (hasActive) {
      return Response.json({ processed: false, reason: 'duplicate — notification already in queue or sent' });
    }

    // Gerar link WhatsApp
    let linkWhatsApp = null;
    if (cliente?.telefone) {
      const phone = formatPhone(cliente.telefone);
      const text = encodeURIComponent(mensagemFinal);
      linkWhatsApp = 'https://wa.me/' + phone + '?text=' + text;
    }

    const historico = await sdk.entities.HistoricoNotificacao.create({
      processo_id: processo.id,
      cliente_id: processo.cliente_id || '',
      empresa_id: empresaId,
      gatilho: triggerType,
      referencia_id: referenciaId,
      modelo_id: modelo.id,
      status_processo: processo.status,
      mensagem_enviada: mensagemFinal,
      modo_envio: 'assisted',
      status_envio: 'pendente',
      data_envio: new Date().toISOString(),
      enviado_por: user?.full_name || 'Sistema (Automatico)',
    });

    return Response.json({
      processed: true,
      gatilho: triggerType,
      message: mensagemFinal,
      whatsapp_link: linkWhatsApp,
      historico_id: historico.id,
    });
  } catch (error) {
    return erroInterno('processarNotificacao', error);
  }
});