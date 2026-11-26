import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno } from '../../shared/seguranca.ts';

const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Documentos',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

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

function determineTrigger(payload) {
  if (payload.trigger_type) return payload.trigger_type;

  const { event, data, changed_fields } = payload;
  if (!event) return null;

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

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    const sdk = base44.asServiceRole;

    // Resolver empresa_id do chamador (dono ou funcionário vinculado)
    const empresaId = user.empresa_id || user.id;

    const payload = await req.json();
    const triggerType = determineTrigger(payload);

    if (!triggerType) {
      return Response.json({ processed: false, reason: 'no trigger determined' });
    }

    // Verificar configuração
    const configs = await sdk.entities.ConfiguracaoWhatsApp.filter({
      $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
    });
    const config = configs[0];
    if (!config || !config.whatsapp_enabled) {
      return Response.json({ processed: false, reason: 'whatsapp disabled' });
    }

    const gatilhosAtivos = config.gatilhos_ativos || [];
    if (!gatilhosAtivos.includes(triggerType)) {
      return Response.json({ processed: false, reason: 'gatilho not enabled: ' + triggerType });
    }

    // Buscar modelo ativo para este gatilho
    const modelos = await sdk.entities.ModeloMensagem.filter({
      gatilho: triggerType,
      ativo: true,
      $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
    });
    if (!modelos || modelos.length === 0) {
      return Response.json({ processed: false, reason: 'no active model for gatilho: ' + triggerType });
    }
    const modelo = modelos[0];

    // Resolver processo — sempre re-busca do DB com filtro de tenant (não confia no payload)
    const { event, data: entityData } = payload;
    const entityName = event?.entity_name;
    let processo = null;
    const referenciaId = event?.entity_id || entityData?.id || '';

    const processoId = (triggerType === 'lembrete_prazo' || entityName === 'Processo')
      ? (entityData?.id || '')
      : (entityData?.processo_id || '');

    if (processoId) {
      const procs = await sdk.entities.Processo.filter({
        id: processoId,
        $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
      });
      processo = procs[0] || null;
    }

    if (!processo) {
      return Response.json({ processed: false, reason: 'processo not found' });
    }

    // Defense-in-depth: explicit ownership verification (never trust the filter alone)
    if (processo.empresa_id !== empresaId && processo.created_by_id !== empresaId) {
      return Response.json({ processed: false, reason: 'processo not found' });
    }

    // Buscar cliente, veiculo, tipoServico
    const cliente = processo.cliente_id
      ? (await sdk.entities.Cliente.filter({ id: processo.cliente_id, $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }] }))[0]
      : null;
    const veiculo = processo.veiculo_id
      ? (await sdk.entities.Veiculo.filter({ id: processo.veiculo_id, $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }] }))[0]
      : null;
    const tipoServico = processo.tipo_servico_id
      ? (await sdk.entities.TipoServico.filter({ id: processo.tipo_servico_id }))[0]
      : null;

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
      valor_cobranca: entityName === 'Cobranca' && entityData?.valor
        ? 'R$ ' + Number(entityData.valor).toFixed(2) : '',
      vencimento: entityName === 'Cobranca' && entityData?.vencimento
        ? entityData.vencimento : '',
      prazo: processo.prazo_estimado
        ? new Date(processo.prazo_estimado).toLocaleDateString('pt-BR') : '',
    };

    const mensagemFinal = replaceVariables(modelo.mensagem, templateData);

    // Deduplicacao: verificar se ja existe notificacao ativa para esta referencia + gatilho
    const existing = await sdk.entities.HistoricoNotificacao.filter({
      gatilho: triggerType,
      referencia_id: referenciaId,
      $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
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