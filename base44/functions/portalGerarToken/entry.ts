import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    const body = await req.json();
    const { processo_id } = body || {};

    if (!processo_id) return Response.json({ error: 'processo_id é obrigatório.' }, { status: 400 });

    const sdk = base44.asServiceRole;
    const processos = await sdk.entities.Processo.filter({ id: processo_id });
    if (!processos || processos.length === 0) {
      return Response.json({ error: 'Processo não encontrado.' }, { status: 404 });
    }

    const processo = processos[0];

    // Validar propriedade: criador, admin da plataforma, ou membro da mesma empresa
    const userEmpresaId = user.empresa_id || user.id;
    if (processo.created_by_id !== user.id && user.role !== 'admin' && processo.empresa_id !== userEmpresaId) {
      return Response.json({ error: 'Você não tem permissão sobre este processo.' }, { status: 403 });
    }

    // Se já tem token, retorna
    if (processo.portal_token) {
      return Response.json({ sucesso: true, portal_token: processo.portal_token });
    }

    // Gera token único
    const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 8);

    await sdk.entities.Processo.update(processo_id, { portal_token: token });

    return Response.json({ sucesso: true, portal_token: token });
  } catch (error) {
    return Response.json({ error: 'Erro ao gerar token: ' + error.message }, { status: 500 });
  }
});