import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { empresaDoUsuario, erroInterno } from '../../shared/seguranca.ts';

// Campos que o usuário pode alterar no cadastro do cliente.
const CAMPOS_EDITAVEIS = ['nome', 'cpf_cnpj', 'email', 'telefone', 'endereco', 'observacoes', 'ativo'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autenticado.' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const id = String(body?.id || '').trim();
    if (!id) return Response.json({ error: 'Cliente não informado.' }, { status: 400 });

    const dados = body?.dados && typeof body.dados === 'object' ? body.dados : null;
    if (!dados) return Response.json({ error: 'Alterações não informadas.' }, { status: 400 });

    const sdk = base44.asServiceRole;
    const cliente = await sdk.entities.Cliente.get(id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!cliente) return Response.json({ error: 'Cliente não encontrado.' }, { status: 404 });

    // Mesma regra da RLS de edição: super_admin, dono da empresa ou funcionário da empresa.
    const empresaId = empresaDoUsuario(user);
    const daEmpresa = !!cliente.empresa_id && (cliente.empresa_id === user.id || cliente.empresa_id === empresaId);
    if (user.role !== 'super_admin' && !daEmpresa) {
      return Response.json({ error: 'Sem permissão para alterar este cliente.' }, { status: 403 });
    }

    const patch = {};
    for (const campo of CAMPOS_EDITAVEIS) {
      if (Object.prototype.hasOwnProperty.call(dados, campo)) patch[campo] = dados[campo];
    }
    if (typeof patch.nome === 'string' && !patch.nome.trim()) {
      return Response.json({ error: 'Nome é obrigatório.' }, { status: 400 });
    }
    if (Object.keys(patch).length === 0) {
      return Response.json({ error: 'Nenhuma alteração informada.' }, { status: 400 });
    }

    // Auditoria gravada pelo backend a partir da sessão autenticada.
    patch.ultima_alteracao_por_id = user.id;
    patch.ultima_alteracao_por_nome = user.full_name || user.email || '';
    patch.ultima_alteracao_em = new Date().toISOString();

    const atualizado = await sdk.entities.Cliente.update(id, patch);
    return Response.json({ sucesso: true, cliente: atualizado });
  } catch (error) {
    return erroInterno('atualizarCliente', error);
  }
}