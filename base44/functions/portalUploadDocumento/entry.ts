import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { resolverClientePortal, processoDoCliente, registrarAcessoPortal } from '../../shared/portalAuth.ts';
import { erroInterno, tipoArquivoPorBytes } from '../../shared/seguranca.ts';

const LIMITE_BYTES = 10 * 1024 * 1024;
const TIPOS_ACEITOS = ['pdf', 'png', 'jpg'];

function base64ParaBytes(b64) {
  const limpo = String(b64).replace(/^data:[^;]+;base64,/, '').replace(/\s/g, '');
  const bin = atob(limpo);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    const body = await req.json().catch(() => ({}));
    const { documento_id, processo_id, file_data, file_name, portal_token, cpf } = body || {};

    if (!documento_id || !processo_id || !file_data) {
      return Response.json({ error: 'Selecione o arquivo do documento.' }, { status: 400 });
    }
    if (Math.ceil((String(file_data).length * 3) / 4) > LIMITE_BYTES + 1024) {
      return Response.json({ error: 'Arquivo excede o limite de 10MB.' }, { status: 400 });
    }

    const auth = await resolverClientePortal(sdk, portal_token, cpf);
    if (auth.error) return Response.json({ error: auth.error }, { status: auth.status });
    const cliente = auth.cliente;

    let bytes;
    try {
      bytes = base64ParaBytes(file_data);
    } catch {
      return Response.json({ error: 'Arquivo inválido. Use PDF, JPG ou PNG.' }, { status: 400 });
    }
    if (bytes.length > LIMITE_BYTES) {
      return Response.json({ error: 'Arquivo excede o limite de 10MB.' }, { status: 400 });
    }
    // Tipo real pelo conteúdo do arquivo, não pelo que o navegador informou
    const tipo = tipoArquivoPorBytes(bytes);
    if (!tipo || !TIPOS_ACEITOS.includes(tipo.ext)) {
      return Response.json({ error: 'Tipo de arquivo não permitido. Use PDF, JPG ou PNG.' }, { status: 400 });
    }

    const processo = await processoDoCliente(sdk, cliente, processo_id);
    const docs = processo ? await sdk.entities.Documento.filter({ id: documento_id, processo_id }) : [];
    const doc = docs && docs[0];
    if (!processo || !doc) {
      return Response.json({ error: 'Documento não encontrado.' }, { status: 404 });
    }
    if (!['pendente', 'rejeitado'].includes(doc.status)) {
      return Response.json({ error: 'Documento não está pendente ou rejeitado.' }, { status: 400 });
    }

    const baseNome = String(file_name || `documento_${documento_id}`)
      .replace(/\.[^.]*$/, '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 80) || 'documento';
    const file = new File([new Blob([bytes], { type: tipo.mime })], `${baseNome}.${tipo.ext}`, { type: tipo.mime });

    // Upload privado: guarda a referência do arquivo, nunca uma URL pública permanente
    const uploadResult = await sdk.integrations.Core.UploadPrivateFile({ file });
    const file_url = uploadResult && uploadResult.file_uri;
    if (!file_url) {
      console.error('[portalUploadDocumento] upload sem file_uri');
      return Response.json({ error: 'Não foi possível enviar o arquivo. Tente novamente.' }, { status: 500 });
    }

    await sdk.entities.Documento.update(documento_id, {
      status: 'enviado',
      file_url,
      enviado_em: new Date().toISOString(),
      tamanho_kb: Math.round(bytes.length / 1024),
    });

    await registrarAcessoPortal(sdk, req, { cliente, processoId: processo_id, token: auth.token, acao: 'upload_documento' });

    try {
      await sdk.entities.HistoricoNotificacao.create({
        processo_id,
        cliente_id: cliente.id,
        empresa_id: processo.empresa_id || '',
        status_processo: 'documento_enviado',
        mensagem_enviada: `Documento "${doc.nome}" enviado pelo cliente via portal.`,
        modo_envio: 'assisted',
        status_envio: 'enviado',
        data_envio: new Date().toISOString(),
        enviado_por: 'Cliente (Portal)',
      });
    } catch (e) {
      console.error('[portalUploadDocumento] notificação', e);
    }

    return Response.json({ sucesso: true, file_url, mensagem: 'Documento enviado com sucesso!' });
  } catch (error) {
    return erroInterno('portalUploadDocumento', error);
  }
}