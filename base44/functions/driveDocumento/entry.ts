import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { erroInterno, empresaDoUsuario, tipoArquivoPorBytes } from '../../shared/seguranca.ts';

const CONNECTOR_ID = '6a6aa9d2226f2241245f80d7';
const LIMITE_BYTES = 10 * 1024 * 1024;
const MSG_CONEXAO = 'Não foi possível conectar ao Google Drive. Tente novamente ou fale com o suporte.';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';

function base64ToBytes(b64) {
  const bin = atob(String(b64).replace(/[^A-Za-z0-9+/=]/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

// Nome sem acentos nem caracteres especiais, com a extensão do tipo real do arquivo.
function nomeSeguro(nome, ext) {
  const base = String(nome || 'documento')
    .replace(/\.[^.]*$/, '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 80) || 'documento';
  return `${base}.${ext}`;
}

async function tokenDrive(sdk) {
  try {
    const { accessToken } = await sdk.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
    return accessToken;
  } catch (e) {
    console.error('[driveDocumento] conexão', e);
    return null;
  }
}

async function registrarLog(sdk, empresaId, user, acao, status, detalhes, registroId) {
  try {
    await sdk.entities.LogIntegracao.create({
      empresa_id: empresaId,
      integration_type: 'googledrive',
      acao,
      status,
      detalhes: `${detalhes} | usuário: ${user.email}`,
      entidade: 'Documento',
      registro_id: registroId || '',
      data_evento: new Date().toISOString(),
    });
  } catch (e) {
    console.error('[driveDocumento] log', e);
  }
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    const sdk = base44.asServiceRole;
    const empresaId = empresaDoUsuario(user);
    const body = await req.json().catch(() => ({}));
    const { acao } = body || {};

    // === STATUS da conexão do usuário atual ===
    if (acao === 'status') {
      const accessToken = await tokenDrive(sdk);
      if (!accessToken) return Response.json({ conectado: false, email: '' });
      let email = '';
      try {
        const ui = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10000),
        });
        if (ui.ok) email = (await ui.json()).email || '';
      } catch (_) {}
      return Response.json({ conectado: true, email });
    }

    // === UPLOAD: o arquivo fica PRIVADO no Drive do despachante ===
    if (acao === 'upload') {
      const { file_data, file_name } = body || {};
      if (!file_data || !file_name) {
        return Response.json({ error: 'Selecione um arquivo para enviar.' }, { status: 400 });
      }
      const bytes = base64ToBytes(file_data);
      if (bytes.length > LIMITE_BYTES) {
        return Response.json({ error: 'Arquivo excede o limite de 10 MB.' }, { status: 400 });
      }
      const tipo = tipoArquivoPorBytes(bytes);
      if (!tipo) {
        return Response.json({ error: 'Tipo não permitido. Use PDF, JPG, PNG ou WEBP.' }, { status: 400 });
      }

      const accessToken = await tokenDrive(sdk);
      if (!accessToken) return Response.json({ error: MSG_CONEXAO }, { status: 502 });

      const nome = nomeSeguro(file_name, tipo.ext);
      const boundary = 'webrex_' + crypto.randomUUID();
      const enc = new TextEncoder();
      const head =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nome, mimeType: tipo.mime })}\r\n` +
        `--${boundary}\r\nContent-Type: ${tipo.mime}\r\n\r\n`;
      const tail = `\r\n--${boundary}--\r\n`;

      const createRes = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink,name',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
          body: concatBytes([enc.encode(head), bytes, enc.encode(tail)]),
          signal: AbortSignal.timeout(60000),
        }
      );
      if (!createRes.ok) {
        console.error('[driveDocumento] upload', createRes.status, (await createRes.text()).slice(0, 500));
        await registrarLog(sdk, empresaId, user, 'upload_drive', 'erro', `Falha no upload (HTTP ${createRes.status})`);
        return Response.json({ error: MSG_CONEXAO }, { status: 502 });
      }
      const created = await createRes.json();
      await registrarLog(sdk, empresaId, user, 'upload_drive', 'sucesso', `Arquivo ${nome} enviado (privado)`);

      return Response.json({
        sucesso: true,
        file_id: created.id,
        file_url: created.webViewLink || `https://drive.google.com/file/d/${created.id}/view`,
        nome: created.name,
        tamanho_kb: Math.round(bytes.length / 1024),
      });
    }

    // === COMPARTILHAR / REVOGAR link de leitura de um documento ===
    if (acao === 'compartilhar' || acao === 'revogar') {
      const { documento_id } = body || {};
      if (!documento_id) return Response.json({ error: 'Documento não informado.' }, { status: 400 });
      const doc = await sdk.entities.Documento.get(documento_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!doc) return Response.json({ error: 'Documento não encontrado.' }, { status: 404 });
      if (user.role !== 'super_admin' && doc.empresa_id !== empresaId) {
        return Response.json({ error: 'Acesso negado.' }, { status: 403 });
      }
      if (!doc.drive_file_id) {
        return Response.json({ error: 'Este documento não foi enviado pelo Google Drive do sistema.' }, { status: 400 });
      }

      const accessToken = await tokenDrive(sdk);
      if (!accessToken) return Response.json({ error: MSG_CONEXAO }, { status: 502 });
      const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };

      if (acao === 'compartilhar') {
        const res = await fetch(`${DRIVE}/${doc.drive_file_id}/permissions`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ role: 'reader', type: 'anyone' }),
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) {
          console.error('[driveDocumento] compartilhar', res.status, (await res.text()).slice(0, 500));
          await registrarLog(sdk, empresaId, user, 'compartilhar_drive', 'erro', `Falha ao compartilhar (HTTP ${res.status})`, doc.id);
          return Response.json({ error: MSG_CONEXAO }, { status: 502 });
        }
        const compartilhado_em = new Date().toISOString();
        await sdk.entities.Documento.update(doc.id, { compartilhado_em });
        await registrarLog(sdk, empresaId, user, 'compartilhar_drive', 'sucesso', 'Link de leitura criado', doc.id);
        return Response.json({ sucesso: true, compartilhado_em, file_url: doc.file_url });
      }

      const res = await fetch(`${DRIVE}/${doc.drive_file_id}/permissions/anyoneWithLink`, {
        method: 'DELETE',
        headers,
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok && res.status !== 404) {
        console.error('[driveDocumento] revogar', res.status, (await res.text()).slice(0, 500));
        await registrarLog(sdk, empresaId, user, 'revogar_drive', 'erro', `Falha ao revogar (HTTP ${res.status})`, doc.id);
        return Response.json({ error: MSG_CONEXAO }, { status: 502 });
      }
      await sdk.entities.Documento.update(doc.id, { compartilhado_em: null });
      await registrarLog(sdk, empresaId, user, 'revogar_drive', 'sucesso', 'Link de leitura desativado', doc.id);
      return Response.json({ sucesso: true });
    }

    return Response.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    return erroInterno('driveDocumento', error);
  }
}