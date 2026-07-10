import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    const body = await req.json();
    const { cliente_id } = body || {};

    if (!cliente_id) return Response.json({ error: 'cliente_id é obrigatório.' }, { status: 400 });

    const sdk = base44.asServiceRole;
    const clientes = await sdk.entities.Cliente.filter({ id: cliente_id });
    if (!clientes || clientes.length === 0) {
      return Response.json({ error: 'Cliente não encontrado.' }, { status: 404 });
    }

    const cliente = clientes[0];

    // Validar propriedade: criador, admin da plataforma, ou mesma empresa
    const userEmpresaId = user.empresa_id || user.id;
    if (cliente.created_by_id !== user.id && user.role !== 'admin' && cliente.empresa_id !== userEmpresaId) {
      return Response.json({ error: 'Você não tem permissão sobre este cliente.' }, { status: 403 });
    }

    // Se já tem token, retorna
    if (cliente.portal_token) {
      return Response.json({ sucesso: true, portal_token: cliente.portal_token });
    }

    // Gera token único
    const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 8);

    await sdk.entities.Cliente.update(cliente_id, { portal_token: token });

    return Response.json({ sucesso: true, portal_token: token });
  } catch (error) {
    return Response.json({ error: 'Erro ao gerar token: ' + error.message }, { status: 500 });
  }
});