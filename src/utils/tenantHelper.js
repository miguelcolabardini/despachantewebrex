import { base44 } from '@/api/base44Client';

/**
 * Resolve o empresa_id do usuário autenticado.
 * - Se user.empresa_id estiver preenchido → retorna esse valor (usuário é funcionário).
 * - Senão → retorna user.id (próprio usuário é o admin da empresa).
 * Usa cache em sessão para evitar múltiplas chamadas a auth.me().
 */
let _cachedUser = null;

export async function getEmpresaId() {
  if (_cachedUser) {
    return _cachedUser.empresa_id || _cachedUser.id;
  }
  try {
    const user = await base44.auth.me();
    _cachedUser = user;
    return user?.empresa_id || user?.id;
  } catch {
    return null;
  }
}

/** Síncrono: resolve empresa_id a partir de um objeto user já obtido. */
export function resolveEmpresaId(user) {
  if (!user) return null;
  return user.empresa_id || user.id;
}

/** Limpa cache (útil em logout). */
export function clearEmpresaIdCache() {
  _cachedUser = null;
}