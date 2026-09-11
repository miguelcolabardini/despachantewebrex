import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// Base64 decode inline (Deno compat)
function base64ToBytes(b64) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const bytes = [];
  let i = 0;
  const len = b64.length;
  while (i < len) {
    const idx1 = chars.indexOf(b64[i++] || '=');
    const idx2 = chars.indexOf(b64[i++] || '=');
    const idx3 = chars.indexOf(b64[i++] || '=');
    const idx4 = chars.indexOf(b64[i++] || '=');
    bytes.push((idx1 << 2) | (idx2 >> 4));
    if (idx3 !== 64) bytes.push(((idx2 & 15) << 4) | (idx3 >> 2));
    if (idx4 !== 64) bytes.push(((idx3 & 3) << 6) | idx4);
  }
  return new Uint8Array(bytes);
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    const body = await req.json();
    const { documento_id, processo_id, file_data, file_name, file_type, portal_token, cpf } = body || {};

    if (!documento_id || !processo_id || !file_data) {
      return Response.json({ error: 'documento_id, processo_id e file_data são obrigatórios.' }, { status: 400 });
    }
    if (!portal_token) {
      return Response.json({ error: 'portal_token é obrigatório para validar o acesso.' }, { status: 400 });
    }
    if (!cpf) {
      return Response.json({ error: 'CPF é obrigatório para validar o acesso.' }, { status: 400 });
    }

    // Validar tipo de arquivo
    const tiposPermitidos = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (!tiposPermitidos.includes(file_type)) {
      return Response.json({ error: 'Tipo de arquivo não permitido. Use PDF, JPG ou PNG.' }, { status: 400 });
    }

    // Verificar tamanho (10MB)
    const sizeBytes = Math.ceil((file_data.length * 3) / 4);
    if (sizeBytes > 10 * 1024 * 1024) {
      return Response.json({ error: 'Arquivo excede o limite de 10MB.' }, { status: 400 });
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

    // Decodificar e preparar o arquivo
    const bytes = base64ToBytes(file_data);
    const ext = file_type === 'application/pdf' ? 'pdf' : file_type === 'image/png' ? 'png' : 'jpg';
    const uploadName = file_name || `documento_${documento_id}.${ext}`;
    const blob = new Blob([bytes], { type: file_type });
    const file = new File([blob], uploadName, { type: file_type });

    // Upload do arquivo
    const uploadResult = await sdk.integrations.Core.UploadFile({ file });
    const file_url = uploadResult.file_url;

    if (!file_url) {
      return Response.json({ error: 'Falha ao fazer upload do arquivo.' }, { status: 500 });
    }

    // Atualizar documento
    await sdk.entities.Documento.update(documento_id, {
      status: 'enviado',
      file_url,
      enviado_em: new Date().toISOString(),
      tamanho_kb: Math.round(sizeBytes / 1024),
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
        mensagem_enviada: `Documento "${doc.nome}" enviado pelo cliente via portal.`,
        modo_envio: 'assisted',
        status_envio: 'enviado',
        data_envio: new Date().toISOString(),
        enviado_por: 'Cliente (Portal)',
      });
    } catch (_) { /* notificação não é crítica */ }

    return Response.json({
      sucesso: true,
      file_url,
      mensagem: 'Documento enviado com sucesso!',
    });
  } catch (error) {
    return Response.json({ error: 'Erro interno ao processar upload: ' + error.message }, { status: 500 });
  }
});