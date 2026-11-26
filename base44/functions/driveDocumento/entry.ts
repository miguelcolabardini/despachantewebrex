import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { erroInterno } from '../../shared/seguranca.ts';

const CONNECTOR_ID = '6a6aa9d2226f2241245f80d7';

function base64ToBytes(b64) {
  const clean = String(b64).replace(/[^A-Za-z0-9+/=]/g, '');
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const bytes = [];
  let i = 0;
  const len = clean.length;
  while (i < len) {
    const idx1 = chars.indexOf(clean[i++] || '=');
    const idx2 = chars.indexOf(clean[i++] || '=');
    const idx3 = chars.indexOf(clean[i++] || '=');
    const idx4 = chars.indexOf(clean[i++] || '=');
    bytes.push((idx1 << 2) | (idx2 >> 4));
    if (idx3 !== 64) bytes.push(((idx2 & 15) << 4) | (idx3 >> 2));
    if (idx4 !== 64) bytes.push(((idx3 & 3) << 6) | idx4);
  }
  return new Uint8Array(bytes);
}

const enc = new TextEncoder();
function concatBytes(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    const sdk = base44.asServiceRole;
    const body = await req.json().catch(() => ({}));
    const { acao } = body || {};

    // === STATUS da conexão do despachante atual ===
    if (acao === 'status') {
      try {
        const { accessToken } = await sdk.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
        let email = '';
        try {
          const ui = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (ui.ok) email = (await ui.json()).email || '';
        } catch (_) {}
        return Response.json({ conectado: true, email });
      } catch (e) {
        return Response.json({ conectado: false, email: '', mensagem: String(e.message || e) });
      }
    }

    // === UPLOAD de arquivo para o Drive do despachante ===
    if (acao === 'upload') {
      const { file_data, file_name, file_type } = body || {};
      if (!file_data || !file_name) {
        return Response.json({ error: 'file_data e file_name são obrigatórios.' }, { status: 400 });
      }
      const tiposPermitidos = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      const mimeType = file_type || 'application/pdf';
      if (!tiposPermitidos.includes(mimeType)) {
        return Response.json({ error: 'Tipo não permitido. Use PDF, JPG, PNG ou WEBP.' }, { status: 400 });
      }
      const sizeBytes = Math.ceil((file_data.length * 3) / 4);
      if (sizeBytes > 10 * 1024 * 1024) {
        return Response.json({ error: 'Arquivo excede o limite de 10MB.' }, { status: 400 });
      }

      const { accessToken } = await sdk.connectors.getCurrentAppUserConnection(CONNECTOR_ID);

      // Upload multipart/related para o Drive
      const boundary = 'webrex_' + Math.random().toString(36).slice(2);
      const metadata = JSON.stringify({ name: file_name, mimeType });
      const head =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
        `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`;
      const tail = `\r\n--${boundary}--\r\n`;
      const bodyBytes = concatBytes([enc.encode(head), base64ToBytes(file_data), enc.encode(tail)]);

      const createRes = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink,webContentLink,name',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: bodyBytes,
        }
      );
      if (!createRes.ok) {
        const errText = await createRes.text();
        return Response.json({ error: `Falha no upload do Drive: ${errText.slice(0, 300)}` }, { status: 502 });
      }
      const created = await createRes.json();

      // Permissão pública (qualquer um com o link pode visualizar)
      try {
        await fetch(`https://www.googleapis.com/drive/v3/files/${created.id}/permissions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ role: 'reader', type: 'anyone' }),
        });
      } catch (_) {}

      return Response.json({
        sucesso: true,
        file_id: created.id,
        file_url: created.webViewLink || `https://drive.google.com/file/d/${created.id}/view`,
        nome: created.name,
        tamanho_kb: Math.round(sizeBytes / 1024),
      });
    }

    return Response.json({ error: 'acao inválida. Use "status" ou "upload".' }, { status: 400 });
  } catch (error) {
    return erroInterno('driveDocumento', error);
  }
});