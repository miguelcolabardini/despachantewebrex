import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const { portal_token, cpf, assinatura_id } = body || {};

    if (!portal_token || !cpf || !assinatura_id) {
      return Response.json({ error: 'portal_token, cpf e assinatura_id são obrigatórios.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;

    // Resolver token para cliente (novo fluxo) ou processo (backward compat)
    let cliente = null;
    const clientes = await sdk.entities.Cliente.filter({ portal_token: portal_token.trim() });
    if (clientes && clientes.length > 0) {
      cliente = clientes[0];
    }
    if (!cliente) {
      const processos = await sdk.entities.Processo.filter({ portal_token: portal_token.trim() });
      if (processos && processos.length > 0 && processos[0].cliente_id) {
        cliente = await sdk.entities.Cliente.get(processos[0].cliente_id).catch(() => null);
      }
    }
    if (!cliente) {
      return Response.json({ error: 'Código de acesso inválido.' }, { status: 404 });
    }

    // Validar CPF
    const cpfLimpo = cpf.replace(/\D/g, '');
    const clienteCpfLimpo = (cliente.cpf_cnpj || '').replace(/\D/g, '');
    if (!clienteCpfLimpo || cpfLimpo !== clienteCpfLimpo) {
      return Response.json({ error: 'CPF não confere com o titular do cadastro.' }, { status: 403 });
    }

    // Buscar assinatura
    const assinaturas = await sdk.entities.AssinaturaDocumento.filter({ id: assinatura_id });
    if (!assinaturas || assinaturas.length === 0) {
      return Response.json({ error: 'Assinatura não encontrada.' }, { status: 404 });
    }
    const assinatura = assinaturas[0];

    // Verificar que a assinatura pertence a um processo do cliente
    if (!assinatura.processo_id) {
      return Response.json({ error: 'Assinatura sem processo vinculado.' }, { status: 404 });
    }
    const processos = await sdk.entities.Processo.filter({ id: assinatura.processo_id });
    if (!processos || processos.length === 0 || processos[0].cliente_id !== cliente.id) {
      return Response.json({ error: 'Assinatura não pertence a este cliente.' }, { status: 403 });
    }

    // Buscar documento
    const doc = assinatura.documento_id
      ? await sdk.entities.Documento.get(assinatura.documento_id).catch(() => null)
      : null;

    // Registrar acesso
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'desconhecido';
    const userAgent = req.headers.get('user-agent') || 'desconhecido';
    try {
      await sdk.entities.PortalAcesso.create({
        cliente_id: cliente.id,
        processo_id: assinatura.processo_id || '',
        portal_token: portal_token,
        ip, navegador: userAgent,
        acao: 'acesso_assinatura',
        data_acesso: new Date().toISOString(),
      });
    } catch (_) { /* log não é crítico */ }

    return Response.json({
      sucesso: true,
      assinatura: {
        id: assinatura.id,
        processo_id: assinatura.processo_id,
        documento_nome: doc?.nome || 'Documento',
        file_url: doc?.file_url || '',
        status: assinatura.status,
        assinado_em: assinatura.assinado_em,
        nome_assinante: assinatura.nome_assinante || '',
      },
      cliente: { nome: cliente.nome },
    });
  } catch (error) {
    return Response.json({ error: 'Erro interno: ' + error.message }, { status: 500 });
  }
});