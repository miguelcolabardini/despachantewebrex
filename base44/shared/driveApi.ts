// Chamadas à API do Google Drive e regras puras de compartilhamento.
// Tudo recebe fetchFn por parâmetro para permitir testes com simulação.

export const DRIVE = 'https://www.googleapis.com/drive/v3';
export const LIMITE_BYTES = 10 * 1024 * 1024;
export const ESTADOS_RISCO = ['compartilhado', 'revogacao_pendente', 'erro_revogacao'];
export const SETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;
export const MSG_CONEXAO = 'Não foi possível conectar ao Google Drive. Tente novamente ou fale com o suporte.';

// Documento que pode ter link público ativo (ou cuja situação não foi confirmada).
export function emRisco(doc) {
  if (!doc) return false;
  if (ESTADOS_RISCO.includes(doc.estado_compartilhamento)) return true;
  return !doc.estado_compartilhamento && !!doc.compartilhado_em;
}

// Comparação em milissegundos UTC: entra no aviso só depois de 7 x 24 horas exatas.
export function compartilhadoHaMaisDe7Dias(iso, agoraMs = Date.now()) {
  const t = Date.parse(iso);
  return Number.isFinite(t) && agoraMs - t > SETE_DIAS_MS;
}

export function bytesDoBase64(b64) {
  const s = String(b64 || '').replace(/\s/g, '');
  const pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((s.length * 3) / 4) - pad);
}

export function base64ToBytes(b64) {
  const bin = atob(String(b64).replace(/[^A-Za-z0-9+/=]/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Tamanho pelo comprimento do texto (sem decodificar) e tipo pelos primeiros bytes reais.
export function validarArquivoBase64(b64, tipoPorBytes) {
  if (!b64) return { ok: false, motivo: 'arquivo_ausente' };
  if (bytesDoBase64(b64) > LIMITE_BYTES) return { ok: false, motivo: 'tamanho_excedido' };
  const cabecalho = base64ToBytes(String(b64).replace(/\s/g, '').slice(0, 24));
  const tipo = tipoPorBytes(cabecalho);
  if (!tipo) return { ok: false, motivo: 'tipo_invalido' };
  return { ok: true, tipo };
}

async function chamar(fetchFn, token, url, init = {}) {
  try {
    const headers = { Authorization: `Bearer ${token}` };
    if (init.body) headers['Content-Type'] = 'application/json';
    const res = await fetchFn(url, { ...init, headers, signal: AbortSignal.timeout(15000) });
    const corpo = res.status === 204 ? null : await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, corpo };
  } catch (e) {
    console.error('[driveApi] falha de rede', e?.message || e);
    return { ok: false, status: 0, corpo: null };
  }
}

export async function contaConectada(fetchFn, token) {
  const r = await chamar(fetchFn, token, `${DRIVE}/about?fields=user(emailAddress)`);
  return r.ok ? String(r.corpo?.user?.emailAddress || '').toLowerCase() : '';
}

export function obterArquivo(fetchFn, token, fileId) {
  return chamar(fetchFn, token, `${DRIVE}/files/${encodeURIComponent(fileId)}?fields=id,trashed,webViewLink,appProperties&supportsAllDrives=true`);
}

// Lista todas as permissões do tipo "anyone" (link público), com paginação.
export async function listarPermissoesPublicas(fetchFn, token, fileId) {
  const ids = [];
  let pageToken = '';
  do {
    const url = `${DRIVE}/files/${encodeURIComponent(fileId)}/permissions?fields=nextPageToken,permissions(id,type,role)&pageSize=100&supportsAllDrives=true${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const r = await chamar(fetchFn, token, url);
    if (!r.ok) return { ok: false, status: r.status, ids: [] };
    for (const p of r.corpo?.permissions || []) if (p.type === 'anyone') ids.push(p.id);
    pageToken = r.corpo?.nextPageToken || '';
  } while (pageToken);
  return { ok: true, status: 200, ids };
}

export async function criarPermissaoPublica(fetchFn, token, fileId) {
  const r = await chamar(fetchFn, token, `${DRIVE}/files/${encodeURIComponent(fileId)}/permissions?fields=id&supportsAllDrives=true`, {
    method: 'POST',
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  });
  return { ok: r.ok && !!r.corpo?.id, status: r.status, id: r.corpo?.id || '' };
}

function removerPermissao(fetchFn, token, fileId, permId) {
  return chamar(fetchFn, token, `${DRIVE}/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(permId)}?supportsAllDrives=true`, { method: 'DELETE' });
}

// O Drive responde 404 tanto para arquivo apagado quanto para arquivo fora do alcance da conta.
// Só tratamos como "arquivo não encontrado" quando a conta conectada é a mesma do envio.
export function classificarFalha(status, contaAtual, contaArquivo) {
  if (status === 401) return 'sem_conexao';
  if (status === 403) return 'sem_acesso_conta';
  if (status === 404) {
    const mesma = !!contaAtual && !!contaArquivo && contaAtual === String(contaArquivo).toLowerCase();
    return mesma ? 'arquivo_nao_encontrado' : 'sem_acesso_conta';
  }
  return 'erro_google';
}

// Remove o link público e CONFIRMA, listando de novo, que nenhuma permissão "anyone" restou.
export async function revogarPublico(fetchFn, token, { fileId, permissionId, contaAtual, contaArquivo }) {
  const arq = await obterArquivo(fetchFn, token, fileId);
  if (!arq.ok) return { resultado: 'nao_confirmado', motivo: classificarFalha(arq.status, contaAtual, contaArquivo) };

  const antes = await listarPermissoesPublicas(fetchFn, token, fileId);
  if (!antes.ok) return { resultado: 'nao_confirmado', motivo: antes.status === 401 ? 'sem_conexao' : 'permissoes_nao_verificadas' };
  if (antes.ids.length === 0) return { resultado: 'revogado', ja_privado: true };

  const alvos = [...antes.ids].sort((a, b) => (a === permissionId ? -1 : b === permissionId ? 1 : 0));
  for (const id of alvos) await removerPermissao(fetchFn, token, fileId, id);

  const depois = await listarPermissoesPublicas(fetchFn, token, fileId);
  if (!depois.ok) return { resultado: 'nao_confirmado', motivo: 'confirmacao_indisponivel' };
  if (depois.ids.length > 0) return { resultado: 'falhou', motivo: 'permissao_publica_ainda_existe' };
  return { resultado: 'revogado' };
}