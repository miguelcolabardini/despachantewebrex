import { tipoArquivoPorBytes } from '../../shared/seguranca.ts';
import { validarArquivoBase64, base64ToBytes, LIMITE_BYTES, MSG_CONEXAO } from '../../shared/driveApi.ts';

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

async function recusar(ctx, motivo) {
  const tamanho = motivo === 'tamanho_excedido';
  await ctx.log({ acao: tamanho ? 'upload_recusado_tamanho' : 'upload_recusado_tipo', status: 'erro', resultado: 'recusado', motivo });
  return { http: 400, error: tamanho ? 'Arquivo excede o limite de 10 MB.' : 'Tipo não permitido. Use PDF, JPG, PNG ou WEBP.' };
}

// Envio sempre PRIVADO: nenhuma permissão é criada aqui.
export async function enviarArquivo(ctx, body) {
  const { file_data, file_name } = body || {};
  if (!file_data || !file_name) return { http: 400, error: 'Selecione um arquivo para enviar.' };

  const v = validarArquivoBase64(file_data, tipoArquivoPorBytes);
  if (!v.ok) return recusar(ctx, v.motivo);

  const token = await ctx.token();
  if (!token) {
    await ctx.log({ acao: 'sem_conexao_google', status: 'erro', resultado: 'falhou', motivo: 'upload' });
    return { http: 502, error: MSG_CONEXAO };
  }

  const bytes = base64ToBytes(file_data);
  if (bytes.length > LIMITE_BYTES) return recusar(ctx, 'tamanho_excedido');

  const nome = nomeSeguro(file_name, v.tipo.ext);
  const boundary = 'webrex_' + crypto.randomUUID();
  const enc = new TextEncoder();
  const meta = { name: nome, mimeType: v.tipo.mime, appProperties: { webrex_empresa: ctx.empresaId } };
  const head =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: ${v.tipo.mime}\r\n\r\n`;
  const tail = `\r\n--${boundary}--\r\n`;

  const res = await ctx.fetchFn('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink,name', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: concatBytes([enc.encode(head), bytes, enc.encode(tail)]),
    signal: AbortSignal.timeout(60000),
  }).catch((e) => { console.error('[driveDocumento] upload rede', e?.message || e); return null; });

  if (!res || !res.ok) {
    if (res) console.error('[driveDocumento] upload', res.status, (await res.text()).slice(0, 300));
    await ctx.log({ acao: 'upload_falha', status: 'erro', resultado: 'falhou', motivo: `http_${res ? res.status : 0}` });
    return { http: 502, error: MSG_CONEXAO };
  }
  const created = await res.json();
  await ctx.log({ acao: 'upload_concluido', status: 'sucesso', resultado: 'privado', motivo: `arquivo=${nome}` });
  return {
    sucesso: true,
    file_id: created.id,
    file_url: created.webViewLink || `https://drive.google.com/file/d/${created.id}/view`,
    nome: created.name,
    tamanho_kb: Math.round(bytes.length / 1024),
  };
}