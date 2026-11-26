import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, empresaDoUsuario } from '../../shared/seguranca.ts';
import { VALIDADE_CODIGO_DIAS } from '../../shared/portalAuth.ts';

function novaValidade() {
  return new Date(Date.now() + VALIDADE_CODIGO_DIAS * 24 * 60 * 60 * 1000).toISOString();
}

// Gera o código do portal do cliente, ou renova a validade (90 dias) mantendo o mesmo link.
// Payload: { cliente_id, renovar?: boolean }
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { cliente_id, renovar } = body || {};
    if (!cliente_id) return Response.json({ error: 'Cliente não informado.' }, { status: 400 });

    const sdk = base44.asServiceRole;
    const clientes = await sdk.entities.Cliente.filter({ id: String(cliente_id) })
      .catch((e) => (e.status === 400 ? [] : Promise.reject(e)));
    const cliente = clientes && clientes[0];

    // Somente a própria empresa (ou o dono da plataforma). Cliente de outra empresa = "não encontrado".
    const empresaId = empresaDoUsuario(user);
    const mesmaEmpresa = cliente && (
      cliente.empresa_id ? cliente.empresa_id === empresaId : cliente.created_by_id === user.id || cliente.created_by_id === empresaId
    );
    if (!cliente || (user.role !== 'super_admin' && !mesmaEmpresa)) {
      return Response.json({ error: 'Cliente não encontrado.' }, { status: 404 });
    }

    const expirado = !cliente.portal_token_expira_em || new Date(cliente.portal_token_expira_em).getTime() < Date.now();

    if (cliente.portal_token && !renovar && !expirado) {
      return Response.json({ sucesso: true, portal_token: cliente.portal_token, portal_token_expira_em: cliente.portal_token_expira_em });
    }

    const token = cliente.portal_token
      || (crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 8));
    const expiraEm = novaValidade();

    await sdk.entities.Cliente.update(cliente_id, { portal_token: token, portal_token_expira_em: expiraEm });

    return Response.json({ sucesso: true, portal_token: token, portal_token_expira_em: expiraEm, renovado: !!cliente.portal_token });
  } catch (error) {
    return erroInterno('portalGerarToken', error);
  }
}