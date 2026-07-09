import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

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
  };
  for (const [key, value] of Object.entries(vars)) {
    result = result.replaceAll(key, value);
  }
  return result;
}

function formatPhone(telefone) {
  const digits = telefone.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  return '55' + digits;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await req.json();
    const { event, data: processo, changed_fields } = payload;

    // Só processa mudanças de status (não qualquer atualização)
    if (!processo || !processo.status || event?.type !== 'update') {
      return Response.json({ processed: false, reason: 'not a status update' });
    }

    // Verificar se o status realmente mudou (evita disparos em atualizações de outros campos)
    if (changed_fields && Array.isArray(changed_fields) && !changed_fields.includes('status')) {
      return Response.json({ processed: false, reason: 'status not changed' });
    }

    // Verificar configuração
    const configs = await base44.entities.ConfiguracaoWhatsApp.list();
    const config = configs[0];
    if (!config || !config.whatsapp_enabled) {
      return Response.json({ processed: false, reason: 'whatsapp disabled' });
    }
    if (config.notification_mode === 'manual') {
      return Response.json({ processed: false, reason: 'manual mode only' });
    }

    // Buscar cliente e veículo
    const cliente = processo.cliente_id
      ? (await base44.entities.Cliente.filter({ id: processo.cliente_id }))[0]
      : null;
    const veiculo = processo.veiculo_id
      ? (await base44.entities.Veiculo.filter({ id: processo.veiculo_id }))[0]
      : null;
    const tipoServico = processo.tipo_servico_id
      ? (await base44.entities.TipoServico.filter({ id: processo.tipo_servico_id }))[0]
      : null;

    // Buscar modelo ativo para este status
    const modelos = await base44.entities.ModeloMensagem.filter({
      status_gatilho: processo.status,
      ativo: true,
    });

    if (modelos.length === 0) {
      return Response.json({ processed: false, reason: 'no active model for this status' });
    }

    const modelo = modelos[0];

    // Preparar dados para substituição
    const templateData = {
      nome_cliente: cliente?.nome || 'Cliente',
      telefone: cliente?.telefone || '',
      numero_processo: processo.numero || (processo.id || '').slice(-6).toUpperCase(),
      tipo_processo: tipoServico?.nome || 'Serviço',
      status: STATUS_LABELS[processo.status] || processo.status,
      placa: veiculo?.placa || '',
      veiculo: veiculo ? [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ') : '',
      despachante: 'DespachanteWebrex',
      data_atual: new Date().toLocaleDateString('pt-BR'),
    };

    const mensagemFinal = replaceVariables(modelo.mensagem, templateData);

    // Gerar link WhatsApp
    let linkWhatsApp = null;
    if (cliente?.telefone) {
      const phone = formatPhone(cliente.telefone);
      const text = encodeURIComponent(mensagemFinal);
      linkWhatsApp = 'https://wa.me/' + phone + '?text=' + text;
    }

    // Criar histórico de notificação
    const historico = await base44.entities.HistoricoNotificacao.create({
      processo_id: processo.id,
      cliente_id: processo.cliente_id || '',
      empresa_id: processo.empresa_id || user.id,
      status_processo: processo.status,
      mensagem_enviada: mensagemFinal,
      modo_envio: 'assisted',
      status_envio: 'pendente',
      data_envio: new Date().toISOString(),
      enviado_por: user.full_name || 'Sistema',
    });

    return Response.json({
      processed: true,
      message: mensagemFinal,
      whatsapp_link: linkWhatsApp,
      historico_id: historico.id,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});