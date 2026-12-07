import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

export const ESTADOS_RISCO = ['compartilhado', 'revogacao_pendente', 'erro_revogacao'];
export const SETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;
const MSG_FALHA = 'Não foi possível concluir a operação. Tente novamente ou fale com o suporte.';

export function emRisco(doc) {
  if (!doc) return false;
  if (ESTADOS_RISCO.includes(doc.estado_compartilhamento)) return true;
  return !doc.estado_compartilhamento && !!doc.compartilhado_em;
}

// Comparação em milissegundos UTC: só passa de 7 dias depois de 7 x 24 horas exatas.
export function haMaisDe7Dias(iso, agoraMs = Date.now()) {
  const t = Date.parse(iso);
  return Number.isFinite(t) && agoraMs - t > SETE_DIAS_MS;
}

export async function acaoDrive(acao, payload = {}) {
  try {
    const res = await base44.functions.invoke('driveDocumento', { acao, ...payload });
    return res.data || {};
  } catch (err) {
    return { sucesso: false, mensagem: err?.response?.data?.error || MSG_FALHA, ...(err?.response?.data || {}) };
  }
}

export function avisarAuditoria(data) {
  if (data && data.auditoria_ok === false) toast.warning('A operação foi processada, mas o registro de auditoria não foi gravado. Avise o suporte.');
}

// Exclusão segura: o servidor desativa links antes de apagar e preserva o que não conseguiu proteger.
export async function excluirDocumentosSeguro(acao, payload) {
  const data = await acaoDrive(acao, payload);
  avisarAuditoria(data);
  const bloqueados = data.bloqueados || [];
  if (data.sucesso) return { ok: true, excluidos: data.excluidos || 0 };
  const mensagem = bloqueados.length
    ? `${bloqueados.length} documento(s) com link público não foram excluídos porque a desativação do link não foi confirmada. ${bloqueados[0].mensagem || ''}`.trim()
    : data.negados
      ? 'Você não tem permissão para excluir alguns documentos.'
      : (data.mensagem || data.error || MSG_FALHA);
  return { ok: false, excluidos: data.excluidos || 0, bloqueados, mensagem };
}