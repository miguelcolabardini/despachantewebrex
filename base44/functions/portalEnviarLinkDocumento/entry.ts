import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    const body = await req.json();
    const { documento_id, processo_id, link_url, portal_token, cpf } = body || {};

    if (!documento_id || !processo_id || !link_url) {
      return Response.json({ error: 'documento_id, processo_id e link_url são obrigatórios.' }, { status: 400 });
    }
    if (!portal_token) {
      return Response.json({ error: 'portal_token é obrigatório para validar o acesso.' }, { status: 400 });
    }
    if (!cpf) {
      return Response.json({ error: 'CPF é obrigatório para validar o acesso.' }, { status: 400 });
    }

    // Validar URL
    const link = String(link_url).trim();
    try {
      const u = new URL(link);
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error('protocolo inválido');
    } catch {
      return Response.json({ error: 'Link inválido. Cole um endereço completo (ex: https://drive.google.com/...).' }, { status: 400 });
    }
    if (link.length > 2000) {
      return Response.json({ error: 'Link muito longo (máx 2000 caracteres).' }, { status: 400 });
    }

    // Buscar o processo
    const processos = await sdk.entities.Processo.filter({ id: processo_id });
    if (!processos || processos.length === 0) {
      return Response.json({ error: 'Processo não encontrado.' }, { status: 404 });
    }
    const processo = processos[0];

    // Validar token: cliente.portal_token (novo) OU processo.portal_token (backward compat)
    let tokenValid = false;
    if (processo.portal_token && processo.portal_token.trim() === portal_token.trim()) {
      tokenValid = true;
    }
    const cliente = processo.cliente_id ? await sdk.entities.Cliente.get(processo.cliente_id).catch(() => null) : null;
    if (!tokenValid && cliente && cliente.portal_token && cliente.portal_token.trim() === portal_token.trim()) {
      tokenValid = true;
    }
    if (!tokenValid) {
      return Response.json({ error: 'Token de acesso inválido.' }, { status: 403 });
    }

    // Verificação de CPF do titular (segundo fator) — mesmo padrão das demais funções do portal
    const cpfLimpo = String(cpf || '').replace(/\D/g, '');
    const clienteCpfLimpo = (cliente?.cpf_cnpj || '').replace(/\D/g, '');
    if (!cliente || !clienteCpfLimpo || cpfLimpo !== clienteCpfLimpo) {
      return Response.json({ error: 'CPF não confere com o titular do cadastro.' }, { status: 403 });
    }

    // Verificar se o documento existe e pertence ao processo
    const docs = await sdk.entities.Documento.filter({ id: documento_id, processo_id });
    if (!docs || docs.length === 0) {
      return Response.json({ error: 'Documento não encontrado.' }, { status: 404 });
    }

    const doc = docs[0];
    if (!['pendente', 'rejeitado'].includes(doc.status)) {
      return Response.json({ error: 'Documento não está pendente ou rejeitado.' }, { status: 400 });
    }

    // Atualizar documento com o link (sem UploadFile = 0 créditos)
    await sdk.entities.Documento.update(documento_id, {
      status: 'enviado',
      file_url: link,
      enviado_em: new Date().toISOString(),
    });

    // Registrar log de acesso
    try {
      const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'desconhecido';
      const userAgent = req.headers.get('user-agent') || 'desconhecido';
      await sdk.entities.PortalAcesso.create({
        cliente_id: doc.cliente_id || processo.cliente_id || '',
        processo_id,
        portal_token: portal_token,
        ip, navegador: userAgent,
        acao: 'upload_documento',
        data_acesso: new Date().toISOString(),
      });
    } catch (_) { /* log não é crítico */ }

    // Criar notificação para o despachante
    try {
      await sdk.entities.HistoricoNotificacao.create({
        processo_id,
        cliente_id: doc.cliente_id || processo.cliente_id || '',
        empresa_id: processo.empresa_id || '',
        status_processo: 'documento_enviado',
        mensagem_enviada: `Documento "${doc.nome}" enviado pelo cliente via link externo no portal.`,
        modo_envio: 'assisted',
        status_envio: 'enviado',
        data_envio: new Date().toISOString(),
        enviado_por: 'Cliente (Portal)',
      });
    } catch (_) { /* notificação não é crítica */ }

    return Response.json({
      sucesso: true,
      file_url: link,
      mensagem: 'Link enviado com sucesso!',
    });
  } catch (error) {
    return Response.json({ error: 'Erro interno ao processar envio: ' + error.message }, { status: 500 });
  }
});