import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

/**
 * Garante que a requisicao veio do dono da plataforma (super_admin).
 * Retorna { erro } quando bloqueado, ou { base44, sdk, user } quando liberado.
 */
export async function exigirSuperAdmin(req: Request) {
  const base44 = createClientFromRequest(req);

  let user: any = null;
  try {
    user = await base44.auth.me();
  } catch {
    user = null;
  }

  if (!user) {
    return { erro: Response.json({ error: 'Não autenticado.' }, { status: 401 }) };
  }
  if (user.role !== 'super_admin') {
    return { erro: Response.json({ error: 'Acesso restrito ao dono da plataforma.' }, { status: 403 }) };
  }

  return { base44, sdk: base44.asServiceRole, user };
}

/** Registra um evento no log de auditoria. Nunca lanca erro para nao quebrar o fluxo principal. */
export async function registrarAuditoria(
  sdk: any,
  dados: {
    categoria: string;
    acao: string;
    descricao?: string;
    ator_id?: string;
    ator_email?: string;
    empresa_id?: string;
    empresa_nome?: string;
    motivo?: string;
    data_hora?: string;
  }
) {
  try {
    await sdk.entities.LogAuditoria.create({
      ...dados,
      data_hora: dados.data_hora || new Date().toISOString(),
    });
  } catch (e) {
    console.error('registrarAuditoria', (e as Error).message);
  }
}