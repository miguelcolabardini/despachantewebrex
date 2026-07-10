import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const { portal_token, cpf } = body || {};

    if (!portal_token) {
      return Response.json({ error: 'Código de acesso é obrigatório.' }, { status: 400 });
    }
    if (!cpf) {
      return Response.json({ error: 'CPF é obrigatório para validar o acesso.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;

    // Resolver token: Cliente primeiro (novo fluxo), depois Processo (backward compat)
    let cliente = null;

    const clientes = await sdk.entities.Cliente.filter({ portal_token: portal_token.trim() });
    if (clientes && clientes.length > 0) {
      cliente = clientes[0];
    }

    if (!cliente) {
      const processos = await sdk.entities.Processo.filter({ portal_token: portal_token.trim() });
      if (processos && processos.length > 0) {
        const proc = processos[0];
        if (proc.cliente_id) {
          cliente = await sdk.entities.Cliente.get(proc.cliente_id).catch(() => null);
        }
      }
    }

    if (!cliente) {
      return Response.json({ error: 'Código de acesso não encontrado. Verifique o código informado.' }, { status: 404 });
    }

    // Validar CPF
    const cpfLimpo = cpf.replace(/\D/g, '');
    const clienteCpfLimpo = (cliente.cpf_cnpj || '').replace(/\D/g, '');
    if (!clienteCpfLimpo || cpfLimpo !== clienteCpfLimpo) {
      return Response.json({ error: 'CPF não confere com o titular do cadastro.' }, { status: 403 });
    }

    // Buscar todos os processos do cliente
    const todosProcessos = await sdk.entities.Processo.filter({ cliente_id: cliente.id }, '-created_date', 100).catch(() => []);

    // Buscar responsáveis de uma vez
    const responsavelIds = [...new Set((todosProcessos || []).map(p => p.responsavel_id).filter(Boolean))];
    const users = responsavelIds.length > 0
      ? await sdk.entities.User.filter({ id: { $in: responsavelIds } }).catch(() => [])
      : [];

    // Para cada processo, buscar dados relacionados em paralelo
    const processosCompletos = await Promise.all((todosProcessos || []).map(async (p) => {
      const [veiculo, tipoServico, cobrancas, documentosEntidade, assinaturas] = await Promise.all([
        p.veiculo_id ? sdk.entities.Veiculo.get(p.veiculo_id).catch(() => null) : null,
        p.tipo_servico_id ? sdk.entities.TipoServico.get(p.tipo_servico_id).catch(() => null) : null,
        sdk.entities.Cobranca.filter({ processo_id: p.id }).catch(() => []),
        sdk.entities.Documento.filter({ processo_id: p.id }).catch(() => []),
        sdk.entities.AssinaturaDocumento.filter({ processo_id: p.id }).catch(() => []),
      ]);

      const docsChecklist = (p.documentos || []).map(doc => {
        const entidadeDoc = documentosEntidade.find(de => de.nome === doc.nome);
        return {
          id: entidadeDoc?.id || null,
          nome: doc.nome,
          recebido: doc.recebido || false,
          status: entidadeDoc?.status || (doc.recebido ? 'aprovado' : 'pendente'),
          motivo_rejeicao: entidadeDoc?.motivo_rejeicao || '',
          file_url: entidadeDoc?.file_url || '',
          obrigatorio: entidadeDoc?.obrigatorio !== false,
          tipo: entidadeDoc?.tipo || 'outro',
        };
      });

      documentosEntidade.forEach(de => {
        const exists = docsChecklist.find(dc => dc.nome === de.nome);
        if (!exists) {
          docsChecklist.push({
            id: de.id, nome: de.nome,
            recebido: de.status === 'aprovado' || de.status === 'enviado',
            status: de.status || 'pendente',
            motivo_rejeicao: de.motivo_rejeicao || '',
            file_url: de.file_url || '',
            obrigatorio: de.obrigatorio !== false,
            tipo: de.tipo || 'outro',
          });
        }
      });

      const assinaturasMapped = (assinaturas || []).map(a => {
        const doc = documentosEntidade.find(d => d.id === a.documento_id);
        return {
          id: a.id,
          documento_id: a.documento_id,
          documento_nome: doc?.nome || 'Documento',
          file_url: doc?.file_url || '',
          status: a.status,
          assinado_em: a.assinado_em,
          solicitado_em: a.created_date,
        };
      });

      const resp = p.responsavel_id ? users.find(u => u.id === p.responsavel_id) : null;

      return {
        id: p.id,
        numero: p.numero || p.id.slice(-6).toUpperCase(),
        status: p.status,
        prazo_estimado: p.prazo_estimado || '',
        valor_cobrado: p.valor_cobrado || 0,
        observacoes: p.observacoes || '',
        created_date: p.created_date,
        updated_date: p.updated_date,
        documentos: docsChecklist,
        cobrancas: (cobrancas || []).map(c => ({
          id: c.id, descricao: c.descricao, valor: c.valor,
          vencimento: c.vencimento, status: c.status, data_pagamento: c.data_pagamento,
        })),
        assinaturas: assinaturasMapped,
        veiculo,
        tipo_servico: tipoServico ? { nome: tipoServico.nome, categoria: tipoServico.categoria } : null,
        responsavel: resp ? { full_name: resp.full_name } : null,
      };
    }));

    // Notificações do cliente
    const notificacoes = await sdk.entities.HistoricoNotificacao.filter({ cliente_id: cliente.id }, '-data_envio', 20).catch(() => []);

    // Empresa — filtra pelo empresa_id do cliente/processo para evitar vazamento entre inquilinos
    const empresaId = cliente.empresa_id || (todosProcessos[0]?.empresa_id || '');
    const empresa = empresaId
      ? await sdk.entities.ConfiguracaoEmpresa.filter({ created_by_id: empresaId }).catch(() => [])
      : [];
    const empresaData = empresa?.length > 0 ? empresa[0] : null;

    // Registrar acesso
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'desconhecido';
    const userAgent = req.headers.get('user-agent') || 'desconhecido';
    try {
      await sdk.entities.PortalAcesso.create({
        cliente_id: cliente.id,
        processo_id: '',
        portal_token: portal_token,
        ip, navegador: userAgent,
        acao: 'visualizacao_portal',
        data_acesso: new Date().toISOString(),
      });
    } catch (_) { /* log não é crítico */ }

    return Response.json({
      sucesso: true,
      cliente: { nome: cliente.nome },
      processos: processosCompletos,
      notificacoes: (notificacoes || []).map(n => ({
        data_envio: n.data_envio,
        mensagem_enviada: n.mensagem_enviada,
        modo_envio: n.modo_envio,
        status_processo: n.status_processo,
      })),
      empresa: empresaData ? {
        nome_empresa: empresaData.nome_empresa,
        logo_url: empresaData.logo_url,
        telefone: empresaData.telefone,
        email: empresaData.email,
        endereco: empresaData.endereco,
        whatsapp_numero: empresaData.whatsapp_numero,
        site_url: empresaData.site_url,
      } : null,
    });
  } catch (error) {
    return Response.json({ error: 'Erro interno: ' + (error.message || 'erro desconhecido') }, { status: 500 });
  }
});