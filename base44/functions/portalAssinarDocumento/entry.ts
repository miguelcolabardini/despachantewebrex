import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    const body = await req.json();
    const { assinatura_id, processo_id, nome, cpf, portal_token } = body || {};

    if (!assinatura_id || !processo_id || !nome || !cpf) {
      return Response.json({ error: 'assinatura_id, processo_id, nome e cpf são obrigatórios.' }, { status: 400 });
    }

    if (!portal_token || !portal_token.trim()) {
      return Response.json({ error: 'Token de acesso é obrigatório.' }, { status: 400 });
    }

    // Buscar assinatura
    let assinatura;
    try {
      const assinaturas = await sdk.entities.AssinaturaDocumento.filter({ id: assinatura_id, processo_id });
      if (!assinaturas || assinaturas.length === 0) {
        return Response.json({ error: 'Solicitação de assinatura não encontrada.' }, { status: 404 });
      }
      assinatura = assinaturas[0];
    } catch (e) {
      return Response.json({ error: 'Erro ao buscar assinatura: ' + e.message }, { status: 500 });
    }

    if (assinatura.status !== 'pendente' && assinatura.status !== 'visualizado') {
      return Response.json({ error: 'Esta assinatura não está mais pendente.' }, { status: 400 });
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
    } else if (processo.cliente_id) {
      const cli = await sdk.entities.Cliente.get(processo.cliente_id).catch(() => null);
      if (cli && cli.portal_token && cli.portal_token.trim() === portal_token.trim()) {
        tokenValid = true;
      }
    }
    if (!tokenValid) {
      return Response.json({ error: 'Token de acesso inválido.' }, { status: 403 });
    }

    // Buscar o cliente vinculado ao processo e comparar o CPF
    if (!processo.cliente_id) {
      return Response.json({ error: 'Não foi possível identificar o titular do processo.' }, { status: 403 });
    }

    const cliente = await sdk.entities.Cliente.get(processo.cliente_id).catch(() => null);
    if (!cliente) {
      return Response.json({ error: 'Não foi possível validar o titular do processo.' }, { status: 403 });
    }

    const cpfRecebidoLimpo = cpf.replace(/\D/g, '');
    const cpfClienteLimpo = (cliente.cpf_cnpj || '').replace(/\D/g, '');
    if (!cpfClienteLimpo || cpfRecebidoLimpo !== cpfClienteLimpo) {
      return Response.json({ error: 'CPF não confere com o titular do processo.' }, { status: 403 });
    }

    const agora = new Date().toISOString();
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'desconhecido';
    const userAgent = req.headers.get('user-agent') || 'desconhecido';

    // Criar hash de evidência
    const evidenciaRaw = `${nome}|${cpf}|${agora}|${ip}|${userAgent}|${assinatura_id}`;
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(evidenciaRaw));
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    const evidencia = JSON.stringify({
      nome, cpf,
      data_hora: agora, ip, navegador: userAgent,
      hash_documento: hashHex,
    });

    // Atualizar assinatura
    await sdk.entities.AssinaturaDocumento.update(assinatura_id, {
      status: 'assinado',
      assinado_em: agora,
      ip_assinatura: ip,
      nome_assinante: nome,
      cpf_assinante: cpf,
      evidencia,
    });

    // Registrar log de acesso
    try {
      await sdk.entities.PortalAcesso.create({
        cliente_id: assinatura.cliente_id || processo.cliente_id || '',
        processo_id,
        portal_token: portal_token || '',
        ip, navegador: userAgent,
        acao: 'assinatura_realizada',
        data_acesso: agora,
      });
    } catch (_) { /* log não é crítico */ }

    // Criar notificação
    try {
      await sdk.entities.HistoricoNotificacao.create({
        processo_id,
        cliente_id: assinatura.cliente_id || processo.cliente_id || '',
        empresa_id: processo.empresa_id || '',
        status_processo: 'assinatura_concluida',
        mensagem_enviada: `Assinatura do documento concluída por ${nome} (CPF: ${cpf.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')}).`,
        modo_envio: 'assisted',
        status_envio: 'enviado',
        data_envio: agora,
        enviado_por: 'Cliente (Portal)',
      });
    } catch (_) { /* não crítico */ }

    return Response.json({ sucesso: true, mensagem: 'Documento assinado com sucesso!' });
  } catch (error) {
    return Response.json({ error: 'Erro interno ao processar assinatura: ' + error.message }, { status: 500 });
  }
});