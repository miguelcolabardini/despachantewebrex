import { base44 } from '@/api/base44Client';

/**
 * Verifica se o usuário atual está no plano Premium.
 * Retorna true apenas se o plano da empresa for 'premium'.
 */
export async function isPlanoPremium() {
  try {
    const user = await base44.auth.me();
    if (!user) return false;

    const empresaId = user.empresa_id || user.id;
    const planos = await base44.entities.PlanoEmpresa.filter({ empresa_id: empresaId }).catch(() => []);
    const plano = planos[0];
    return plano?.plano === 'premium';
  } catch {
    return false;
  }
}

/**
 * Retorna o plano atual da empresa do usuário.
 */
export async function getPlanoAtual() {
  try {
    const user = await base44.auth.me();
    if (!user) return null;

    const empresaId = user.empresa_id || user.id;
    const planos = await base44.entities.PlanoEmpresa.filter({ empresa_id: empresaId }).catch(() => []);
    return planos[0] || null;
  } catch {
    return null;
  }
}