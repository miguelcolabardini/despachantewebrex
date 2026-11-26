import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import { erroInterno } from '../../shared/seguranca.ts';

// TEMPORÁRIO — Bloco 1. Informa se a conta logada pode usar o diagnóstico.
// A lista de e-mails fica só no servidor (segredo DIAGNOSTICO_EMAILS).
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    const lista = String(secrets.get('DIAGNOSTICO_EMAILS') || '')
      .split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    const autorizado = lista.includes(String(user.email || '').toLowerCase());
    return Response.json({ autorizado });
  } catch (error) {
    return erroInterno('autorizarDiagnostico', error);
  }
}