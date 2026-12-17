import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { erroInterno, empresaDoUsuario } from '../../shared/seguranca.ts';
import { templateEmailWebrex, textoParaHtml, limparLinha } from '../../shared/emailTemplateWebrex.ts';

const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Documentos',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

// Mesmo enum da entidade Processo: nenhum outro valor é aceito.
const STATUS_PERMITIDOS = ['aguardando_docs', 'aguardando_taxas', 'em_andamento', 'finalizado', 'cancelado'];
const OBSERVACAO_MAX = 500;

const ID_VALIDO = /^[0-9a-f]{24}$/i;

// Sentinela: o registro existe, mas pertence a outra empresa.
const OUTRA_EMPRESA = Symbol('outra_empresa');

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

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    const sdk = base44.asServiceRole;

    const body = await req.json();
    const { processo_id, status_anterior, status_novo, observacao, empresa_id: empresaInformada } = body;

    if (!processo_id || !status_novo) {
      return Response.json({ error: 'processo_id e status_novo são obrigatórios.' }, { status: 400 });
    }
    if (typeof processo_id !== 'string' || !ID_VALIDO.test(processo_id)) {
      return Response.json({ error: 'processo_id inválido.' }, { status: 400 });
    }
    if (typeof status_novo !== 'string' || !STATUS_PERMITIDOS.includes(status_novo)) {
      return Response.json({ error: 'status_novo inválido.' }, { status: 400 });
    }
    if (status_anterior !== undefined && status_anterior !== null && status_anterior !== ''
      && (typeof status_anterior !== 'string' || !STATUS_PERMITIDOS.includes(status_anterior))) {
      return Response.json({ error: 'status_anterior inválido.' }, { status: 400 });
    }
    if (observacao !== undefined && observacao !== null) {
      if (typeof observacao !== 'string') {
        return Response.json({ error: 'observacao inválida.' }, { status: 400 });
      }
      if (observacao.length > OBSERVACAO_MAX) {
        return Response.json(
          { error: `observacao deve ter no máximo ${OBSERVACAO_MAX} caracteres.` },
          { status: 400 }
        );
      }
    }
    const obs = typeof observacao === 'string' ? observacao : '';

    const empresa = await resolverEmpresa(sdk, user, empresaInformada);
    if (empresa.erro) return Response.json({ error: empresa.erro }, { status: empresa.status });
    const empresaId = empresa.empresaId;
    if (!empresaId) return Response.json({ error: 'Empresa não identificada.' }, { status: 400 });

    const triggerType = 'status_' + status_novo;

    // Processo: exige vínculo com a empresa autorizada (sem created_by_id)
    const [processo] = await sdk.entities.Processo.filter({ id: processo_id, empresa_id: empresaId });
    if (!processo) return Response.json({ error: 'Processo não encontrado.' }, { status: 404 });

    // O frontend grava o novo status antes de chamar: o banco é a fonte da verdade.
    if (processo.status !== status_novo) {
      return Response.json(
        { error: 'O status do processo não corresponde ao status informado.' },
        { status: 409 }
      );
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

    // Registros relacionados: ID + empresa do processo
    const empresaDoProcesso = processo.empresa_id || empresaId;
    const cliente = await buscarVinculado(sdk.entities.Cliente, processo.cliente_id, empresaDoProcesso);
    const veiculo = await buscarVinculado(sdk.entities.Veiculo, processo.veiculo_id, empresaDoProcesso);
    const tipoServico = await buscarVinculado(sdk.entities.TipoServico, processo.tipo_servico_id, empresaDoProcesso);

    if (cliente === OUTRA_EMPRESA || veiculo === OUTRA_EMPRESA || tipoServico === OUTRA_EMPRESA) {
      return Response.json(
        { error: 'Registro vinculado ao processo não pertence à empresa.' },
        { status: 404 }
      );
    }

    // Buscar nome da empresa
    const empresaUser = (await sdk.entities.User.filter({ id: empresaId }))[0];
    const empresaNome = empresaUser?.full_name || empresaUser?.email || 'DespachanteWebrex';

    const nomeCliente = cliente?.nome || 'Cliente';
    const numProcesso = processo.numero || processo.id.slice(-6).toUpperCase();
    const tipoServicoNome = tipoServico?.nome || 'Serviço';
    const statusLabel = STATUS_LABELS[status_novo] || status_novo;
    const placa = veiculo?.placa || '';

    // Mensagem padrão (caso não haja modelo cadastrado)
    const mensagemPadrao = `Olá ${nomeCliente}, o status do seu processo ${numProcesso} (${tipoServicoNome}) foi atualizado para: ${statusLabel}.${placa ? ` Veículo: ${placa}.` : ''}${obs ? ` Observação: ${obs}` : ''}`;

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
      obs ? `Observação: ${obs}` : '',
      '',
      'Acompanhe seu processo pelo Portal do Cliente.',
      '',
      'Atenciosamente,',
      empresaNome,
    ].filter(Boolean).join('\n');

    // Histórico do e-mail: nasce pendente e só vira "enviado" após o envio confirmado
    const historicoEmail = await sdk.entities.HistoricoNotificacao.create({
      processo_id: processo.id,
      cliente_id: processo.cliente_id || '',
      empresa_id: empresaId,
      gatilho: triggerType,
      referencia_id: processo.id + '_email_' + Date.now(),
      status_processo: status_novo,
      mensagem_enviada: mensagemPadrao,
      modo_envio: 'manual',
      status_envio: 'pendente',
      data_envio: new Date().toISOString(),
      enviado_por: user?.full_name || 'Despachante',
    });

    // Enviar email (apenas para usuários registrados no app)
    let emailEnviado = false;
    if (cliente?.email) {
      try {
        const envio = await sdk.integrations.Core.SendEmail({
          to: cliente.email,
          subject: `Atualização do Processo #${limparLinha(numProcesso)} — ${limparLinha(statusLabel)}`,
          html: templateEmailWebrex(textoParaHtml(emailBody)),
        });
        // Contrato da integração: { success: true } no envio; { success: false, reason }
        // quando o destinatário está bloqueado (nada é enviado). Retorno inesperado
        // não é presumido como sucesso.
        emailEnviado = envio?.success === true;
      } catch (e) { /* falha de envio: segue como não enviado */ }
    }

    await sdk.entities.HistoricoNotificacao.update(historicoEmail.id, {
      status_envio: emailEnviado ? 'enviado' : 'cancelado',
    });

    // --- WHATSAPP ---
    // Configuração sempre no escopo da empresa
    const configs = await sdk.entities.ConfiguracaoWhatsApp.filter({ empresa_id: empresaId });
    const config = configs[0];
    const whatsappEnabled = config?.whatsapp_enabled || false;
    const gatilhosAtivos = config?.gatilhos_ativos || [];
    const gatilhoAtivo = gatilhosAtivos.includes(triggerType);

    let whatsappLink = null;
    let mensagemWhatsApp = null;

    if (whatsappEnabled && gatilhoAtivo && cliente?.telefone) {
      // Modelos da própria empresa; sem modelo próprio, apenas os modelos
      // da plataforma (sem empresa_id). Nunca modelo de outra empresa.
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
        observacao: obs,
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