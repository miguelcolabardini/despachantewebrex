import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, ehAdministradorDaEmpresa } from '../../shared/seguranca.ts';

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
    '{prazo}': data.prazo || '',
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

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Acesso restrito ao administrador da empresa.' }, { status: 403 });
    }
    const sdk = base44.asServiceRole;

    // Resolver empresa_id do chamador (dono ou funcionário vinculado)
    const empresaId = user.empresa_id || user.id;

    // Verificar se o gatilho lembrete_prazo esta habilitado em alguma empresa
    const configs = await sdk.entities.ConfiguracaoWhatsApp.filter({
      $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
    });
    const enabledConfigs = configs.filter(c =>
      c.whatsapp_enabled && (c.gatilhos_ativos || []).includes('lembrete_prazo')
    );
    if (enabledConfigs.length === 0) {
      return Response.json({ sucesso: true, message: 'Lembrete de prazo nao habilitado.' });
    }

    // Buscar modelo ativo para lembrete_prazo
    const modelos = await sdk.entities.ModeloMensagem.filter({
      gatilho: 'lembrete_prazo',
      ativo: true,
      $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
    });
    if (!modelos || modelos.length === 0) {
      return Response.json({ sucesso: true, message: 'Nenhum modelo ativo para lembrete de prazo.' });
    }
    const modelo = modelos[0];

    // Processos com prazo_estimado dentro de 3 dias
    const hoje = new Date();
    const hojeStr = hoje.toISOString().slice(0, 10);
    const limite = new Date();
    limite.setDate(limite.getDate() + 3);
    const limiteStr = limite.toISOString().slice(0, 10);

    const processos = await sdk.entities.Processo.filter({
      $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
    }, '-created_date', 500);
    const proximos = processos.filter(p =>
      p.prazo_estimado &&
      p.prazo_estimado >= hojeStr &&
      p.prazo_estimado <= limiteStr &&
      p.status !== 'finalizado' &&
      p.status !== 'cancelado'
    );

    let criadas = 0;
    let duplicadas = 0;
    let semCliente = 0;

    for (const proc of proximos) {
      try {
        // Defense-in-depth: skip any process not owned by the caller's tenant
        if (proc.empresa_id !== empresaId && proc.created_by_id !== empresaId) continue;

        // Deduplicacao
        const existing = await sdk.entities.HistoricoNotificacao.filter({
          gatilho: 'lembrete_prazo',
          referencia_id: proc.id,
          $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }],
        });
        const hasActive = (existing || []).some(e =>
          ['pendente', 'aberto', 'enviado'].includes(e.status_envio)
        );
        if (hasActive) { duplicadas++; continue; }

        const cliente = proc.cliente_id
          ? (await sdk.entities.Cliente.filter({ id: proc.cliente_id, $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }] }))[0]
          : null;
        if (!cliente) { semCliente++; continue; }

        const veiculo = proc.veiculo_id
          ? (await sdk.entities.Veiculo.filter({ id: proc.veiculo_id, $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }] }))[0]
          : null;
        const tipoServico = proc.tipo_servico_id
          ? (await sdk.entities.TipoServico.filter({ id: proc.tipo_servico_id, $or: [{ empresa_id: empresaId }, { created_by_id: empresaId }] }))[0]
          : null;

        const templateData = {
          nome_cliente: cliente.nome || 'Cliente',
          telefone: cliente.telefone || '',
          numero_processo: proc.numero || (proc.id || '').slice(-6).toUpperCase(),
          tipo_processo: tipoServico?.nome || 'Servico',
          status: STATUS_LABELS[proc.status] || proc.status,
          placa: veiculo?.placa || '',
          veiculo: veiculo ? [veiculo.marca, veiculo.modelo, veiculo.ano].filter(Boolean).join(' ') : '',
          despachante: 'DespachanteWebrex',
          data_atual: new Date().toLocaleDateString('pt-BR'),
          prazo: proc.prazo_estimado ? new Date(proc.prazo_estimado).toLocaleDateString('pt-BR') : '',
        };

        const mensagemFinal = replaceVariables(modelo.mensagem, templateData);

        let linkWhatsApp = null;
        if (cliente.telefone) {
          const phone = formatPhone(cliente.telefone);
          linkWhatsApp = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(mensagemFinal);
        }

        await sdk.entities.HistoricoNotificacao.create({
          processo_id: proc.id,
          cliente_id: proc.cliente_id || '',
          empresa_id: empresaId,
          gatilho: 'lembrete_prazo',
          referencia_id: proc.id,
          modelo_id: modelo.id,
          status_processo: proc.status,
          mensagem_enviada: mensagemFinal,
          modo_envio: 'assisted',
          status_envio: 'pendente',
          data_envio: new Date().toISOString(),
          enviado_por: 'Sistema (Lembrete de Prazo)',
        });
        criadas++;
      } catch (e) {
        // continua para o proximo processo
      }
    }

    return Response.json({
      sucesso: true,
      processos_verificados: proximos.length,
      notificacoes_criadas: criadas,
      duplicadas_evitadas: duplicadas,
      sem_cliente: semCliente,
    });
  } catch (error) {
    return erroInterno('processarLembretes', error);
  }
}