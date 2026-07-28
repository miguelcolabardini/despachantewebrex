import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Documentos',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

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

    // Mensagem curta para notificação na tela
    const mensagemCurta = `Olá ${nomeCliente}, o status do seu processo ${numProcesso} foi atualizado para: ${statusLabel}.`;

    // Corpo do email mais detalhado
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

    // Criar registro de notificação (alimenta o alerta na tela do cliente no Portal)
    const notificacao = await sdk.entities.HistoricoNotificacao.create({
      processo_id: processo.id,
      cliente_id: processo.cliente_id || '',
      empresa_id: empresaId,
      gatilho: 'status_' + status_novo,
      referencia_id: processo.id + '_' + status_novo + '_' + Date.now(),
      status_processo: status_novo,
      mensagem_enviada: mensagemCurta,
      modo_envio: 'manual',
      status_envio: 'enviado',
      data_envio: new Date().toISOString(),
      enviado_por: user?.full_name || 'Despachante',
    });

    // Enviar email (apenas para usuários registrados no app)
    let emailEnviado = false;
    let emailErro = '';
    if (cliente?.email) {
      try {
        await sdk.integrations.Core.SendEmail({
          to: cliente.email,
          subject: `Atualização do Processo #${numProcesso} — ${statusLabel}`,
          body: emailBody,
        });
        emailEnviado = true;
      } catch (e) {
        emailErro = e.message || 'Falha ao enviar email';
      }
    }

    return Response.json({
      success: true,
      notificacao_id: notificacao.id,
      email_enviado: emailEnviado,
      email_erro: emailErro,
      mensagem: mensagemCurta,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}