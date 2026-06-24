import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const { portal_token, numero, cpf } = body || {};

    if (!portal_token && !numero) {
      return Response.json({ error: 'Código do processo é obrigatório.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;

    // Buscar processo por token (preferencial) ou número (compatibilidade)
    let processos;
    if (portal_token) {
      processos = await sdk.entities.Processo.filter({ portal_token: portal_token.trim() });
    } else {
      processos = await sdk.entities.Processo.filter({ numero: numero.toUpperCase().trim() });
    }

    if (!processos || processos.length === 0) {
      return Response.json({ error: 'Processo não encontrado. Verifique o código informado.' }, { status: 404 });
    }

    const processo = processos[0];

    // Validar CPF se informado
    if (cpf) {
      const cliente = await sdk.entities.Cliente.get(processo.cliente_id);
      const cpfLimpo = cpf.replace(/\D/g, '');
      const clienteCpfLimpo = (cliente?.cpf_cnpj || '').replace(/\D/g, '');
      if (cpfLimpo !== clienteCpfLimpo) {
        return Response.json({ error: 'CPF não confere com o processo informado.' }, { status: 403 });
      }
    }

    // Buscar dados relacionados
    const [cliente, veiculo, tipoServico, cobrancas, documentosEntidade, notificacoes, users, assinaturas] = await Promise.all([
      processo.cliente_id ? sdk.entities.Cliente.get(processo.cliente_id).catch(() => null) : null,
      processo.veiculo_id ? sdk.entities.Veiculo.get(processo.veiculo_id).catch(() => null) : null,
      processo.tipo_servico_id ? sdk.entities.TipoServico.get(processo.tipo_servico_id).catch(() => null) : null,
      sdk.entities.Cobranca.filter({ processo_id: processo.id }).catch(() => []),
      sdk.entities.Documento.filter({ processo_id: processo.id }).catch(() => []),
      sdk.entities.HistoricoNotificacao.filter({ processo_id: processo.id }, '-data_envio', 5).catch(() => []),
      sdk.entities.User.list().catch(() => []),
      sdk.entities.AssinaturaDocumento.filter({ processo_id: processo.id }).catch(() => []),
    ]);

    const responsavel = processo.responsavel_id
      ? users?.find(u => u.id === processo.responsavel_id) || null
      : null;

    // Empresa
    const empresa = await sdk.entities.ConfiguracaoEmpresa.list().catch(() => []);
    const empresaData = empresa?.length > 0 ? empresa[0] : null;

    // Mesclar documentos do processo com a entidade Documento
    const docsChecklist = (processo.documentos || []).map(doc => {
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

    // Adicionar documentos da entidade que não estão no checklist
    documentosEntidade.forEach(de => {
      const exists = docsChecklist.find(dc => dc.nome === de.nome);
      if (!exists) {
        docsChecklist.push({
          id: de.id,
          nome: de.nome,
          recebido: de.status === 'aprovado' || de.status === 'enviado',
          status: de.status || 'pendente',
          motivo_rejeicao: de.motivo_rejeicao || '',
          file_url: de.file_url || '',
          obrigatorio: de.obrigatorio !== false,
          tipo: de.tipo || 'outro',
        });
      }
    });

    // Mapear assinaturas com nome do documento
    const assinaturasMapped = (assinaturas || []).map(a => {
      const doc = documentosEntidade.find(d => d.id === a.documento_id);
      return {
        id: a.id,
        documento_id: a.documento_id,
        documento_nome: doc?.nome || 'Documento',
        status: a.status,
        assinado_em: a.assinado_em,
        motivo_rejeicao: a.motivo_rejeicao,
        solicitado_em: a.created_date,
      };
    });

    // Registrar acesso no log
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'desconhecido';
    const userAgent = req.headers.get('user-agent') || 'desconhecido';
    try {
      await sdk.entities.PortalAcesso.create({
        processo_id: processo.id,
        cliente_id: processo.cliente_id || '',
        portal_token: processo.portal_token || portal_token || '',
        ip,
        navegador: userAgent,
        acao: 'visualizacao_portal',
        data_acesso: new Date().toISOString(),
      });
    } catch (_) { /* log não é crítico */ }

    return Response.json({
      sucesso: true,
      processo: {
        ...processo,
        created_by_id: undefined,
        portal_token: undefined,
        documentos: docsChecklist,
      },
      cliente: cliente ? {
        nome: cliente.nome,
        ...(cpf ? {} : { cpf_cnpj: undefined }),
        telefone: undefined,
        email: undefined,
        endereco: undefined,
        observacoes: undefined,
      } : null,
      veiculo,
      tipoServico: tipoServico ? { nome: tipoServico.nome, categoria: tipoServico.categoria } : null,
      cobrancas: (cobrancas || []).map(c => ({
        id: c.id,
        descricao: c.descricao,
        valor: c.valor,
        vencimento: c.vencimento,
        status: c.status,
        data_pagamento: c.data_pagamento,
      })),
      notificacoes: (notificacoes || []).map(n => ({
        data_envio: n.data_envio,
        mensagem_enviada: n.mensagem_enviada,
        modo_envio: n.modo_envio,
        status_processo: n.status_processo,
      })),
      assinaturas: assinaturasMapped,
      responsavel: responsavel ? { full_name: responsavel.full_name } : null,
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
    return Response.json({ error: 'Erro interno ao consultar processo.' }, { status: 500 });
  }
});