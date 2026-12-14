import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { erroInterno } from '../../shared/seguranca.ts';
import { templateEmailWebrex, textoParaHtml } from '../../shared/emailTemplateWebrex.ts';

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
    '{observacao}': data.observacao || '',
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

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    const sdk = base44.asServiceRole;

    const body = await req.json();
    const { processo_id, status_anterior, status_novo, observacao } = body;

    if (!processo_id || !status_novo) {
      return Response.json({ error: 'processo_id e status_novo são obrigatórios.' }, { status: 400 });
    }

    const empresaId = user.empresa_id || user.id;
    const triggerType = 'status_' + status_novo;

    // Buscar processo com filtro de tenant
    const procs = await sdk.entities.Processo.filter({
      id: processo_id,
      $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
    });
    const processo = procs[0];
    if (!processo) return Response.json({ error: 'Processo não encontrado.' }, { status: 404 });

    // Defense-in-depth: verificação explícita de propriedade
    if (processo.empresa_id !== empresaId && processo.created_by_id !== empresaId) {
      return Response.json({ error: 'Processo não encontrado.' }, { status: 404 });
    }

    // Interruptor "Aviso de andamento ao cliente" definido pela própria empresa
    const configAuto = (await sdk.entities.ConfiguracaoEmpresa
      .filter({ empresa_id: empresaId })
      .catch(() => []))[0];
    if (configAuto && configAuto.automacao_status_cliente_ativa === false) {
      return Response.json({
        success: true,
        automacao_desativada: true,
        email_enviado: false,
        whatsapp_link: null,
        whatsapp_enabled: false,
        whatsapp_gatilho_ativo: false,
        mensagem: '',
      });
    }

    // Buscar dados relacionados
    const cliente = processo.cliente_id
      ? (await sdk.entities.Cliente.filter({ id: processo.cliente_id }))[0]
      : null;
    const veiculo = processo.veiculo_id
      ? (await sdk.entities.Veiculo.filter({ id: processo.veiculo_id }))[0]
      : null;
    const tipoServico = processo.tipo_servico_id
      ? (await sdk.entities.TipoServico.filter({ id: processo.tipo_servico_id }))[0]
      : null;

    // Buscar nome da empresa
    const empresaUser = (await sdk.entities.User.filter({ id: empresaId }))[0];
    const empresaNome = empresaUser?.full_name || empresaUser?.email || 'DespachanteWebrex';

    const nomeCliente = cliente?.nome || 'Cliente';
    const numProcesso = processo.numero || processo.id.slice(-6).toUpperCase();
    const tipoServicoNome = tipoServico?.nome || 'Serviço';
    const statusLabel = STATUS_LABELS[status_novo] || status_novo;
    const placa = veiculo?.placa || '';

    // Mensagem padrão (caso não haja modelo cadastrado)
    const mensagemPadrao = `Olá ${nomeCliente}, o status do seu processo ${numProcesso} (${tipoServicoNome}) foi atualizado para: ${statusLabel}.${placa ? ` Veículo: ${placa}.` : ''}${observacao ? ` Observação: ${observacao}` : ''}`;

    // --- EMAIL ---
    const emailBody = [
      `Olá ${nomeCliente},`,
      '',
      'O status do seu processo foi atualizado!',
      '',
      `Processo: #${numProcesso}`,
      `Serviço: ${tipoServicoNome}`,
      `Novo status: ${statusLabel}`,
      placa ? `Veículo: ${placa}` : '',
      observacao ? `Observação: ${observacao}` : '',
      '',
      'Acompanhe seu processo pelo Portal do Cliente.',
      '',
      'Atenciosamente,',
      empresaNome,
    ].filter(Boolean).join('\n');

    // Criar registro de notificação (email)
    await sdk.entities.HistoricoNotificacao.create({
      processo_id: processo.id,
      cliente_id: processo.cliente_id || '',
      empresa_id: empresaId,
      gatilho: triggerType,
      referencia_id: processo.id + '_email_' + Date.now(),
      status_processo: status_novo,
      mensagem_enviada: mensagemPadrao,
      modo_envio: 'manual',
      status_envio: 'enviado',
      data_envio: new Date().toISOString(),
      enviado_por: user?.full_name || 'Despachante',
    });

    // Enviar email (apenas para usuários registrados no app)
    let emailEnviado = false;
    if (cliente?.email) {
      try {
        await sdk.integrations.Core.SendEmail({
          to: cliente.email,
          subject: `Atualização do Processo #${numProcesso} — ${statusLabel}`,
          html: templateEmailWebrex(textoParaHtml(emailBody)),
        });
        emailEnviado = true;
      } catch (e) { /* cliente pode não ser usuário registrado */ }
    }

    // --- WHATSAPP ---
    // Verificar configuração do WhatsApp
    const configs = await sdk.entities.ConfiguracaoWhatsApp.filter({
      $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
    });
    const config = configs[0];
    const whatsappEnabled = config?.whatsapp_enabled || false;
    const gatilhosAtivos = config?.gatilhos_ativos || [];
    const gatilhoAtivo = gatilhosAtivos.includes(triggerType);

    let whatsappLink = null;
    let mensagemWhatsApp = null;

    if (whatsappEnabled && gatilhoAtivo && cliente?.telefone) {
      // Buscar modelo de mensagem para este gatilho (modelos globais ou da empresa)
      const modelosEmpresa = await sdk.entities.ModeloMensagem.filter({
        gatilho: triggerType,
        ativo: true,
        empresa_id: empresaId,
      });
      const modelosGlobais = modelosEmpresa.length === 0
        ? await sdk.entities.ModeloMensagem.filter({ gatilho: triggerType, ativo: true })
        : [];
      const modelos = modelosEmpresa.length > 0 ? modelosEmpresa : modelosGlobais;

      const templateData = {
        nome_cliente: nomeCliente,
        telefone: cliente.telefone || '',
        numero_processo: numProcesso,
        tipo_processo: tipoServicoNome,
        status: statusLabel,
        placa,
        veiculo: veiculo ? [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ') : '',
        despachante: empresaNome,
        data_atual: new Date().toLocaleDateString('pt-BR'),
        observacao: observacao || '',
      };

      if (modelos && modelos.length > 0) {
        mensagemWhatsApp = replaceVariables(modelos[0].mensagem, templateData);
      } else {
        mensagemWhatsApp = mensagemPadrao;
      }

      const phone = formatPhone(cliente.telefone);
      const text = encodeURIComponent(mensagemWhatsApp);
      whatsappLink = 'https://wa.me/' + phone + '?text=' + text;

      // Criar registro de notificação WhatsApp
      await sdk.entities.HistoricoNotificacao.create({
        processo_id: processo.id,
        cliente_id: processo.cliente_id || '',
        empresa_id: empresaId,
        gatilho: triggerType,
        referencia_id: processo.id + '_whatsapp_' + Date.now(),
        status_processo: status_novo,
        mensagem_enviada: mensagemWhatsApp,
        modo_envio: 'assisted',
        status_envio: 'pendente',
        data_envio: new Date().toISOString(),
        enviado_por: user?.full_name || 'Despachante',
      });
    }

    return Response.json({
      success: true,
      email_enviado: emailEnviado,
      whatsapp_link: whatsappLink,
      whatsapp_enabled: whatsappEnabled,
      whatsapp_gatilho_ativo: gatilhoAtivo,
      mensagem: mensagemWhatsApp || mensagemPadrao,
    });
  } catch (error) {
    return erroInterno('notificarStatusProcesso', error);
  }
}