import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    const body = await req.json();
    const { assinatura_id, processo_id, nome, cpf } = body || {};

    if (!assinatura_id || !processo_id || !nome || !cpf) {
      return Response.json({ error: 'assinatura_id, processo_id, nome e cpf são obrigatórios.' }, { status: 400 });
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
      nome,
      cpf,
      data_hora: agora,
      ip,
      navegador: userAgent,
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
        processo_id,
        cliente_id: assinatura.cliente_id || '',
        portal_token: '',
        ip,
        navegador: userAgent,
        acao: 'assinatura_realizada',
        data_acesso: agora,
      });
    } catch (_) { /* log não é crítico */ }

    // Criar notificação
    try {
      await sdk.entities.HistoricoNotificacao.create({
        processo_id,
        cliente_id: assinatura.cliente_id || '',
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