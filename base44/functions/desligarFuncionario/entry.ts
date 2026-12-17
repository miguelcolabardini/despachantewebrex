import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { erroInterno, empresaDoUsuario, ehDonoEmpresa, empresaIdDesligada } from '../../shared/seguranca.ts';

// Desliga um funcionário da empresa: perde o vínculo e o perfil, mantendo a conta
// e todo o histórico que ele criou. Somente o dono da empresa (ou super_admin).
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    const ehSuperAdmin = user.role === 'super_admin';
    if (!ehSuperAdmin && !ehDonoEmpresa(user)) {
      return Response.json({ error: 'Somente o proprietário da empresa pode desligar funcionários.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const usuarioId = String((body && body.usuario_id) || '').trim();
    if (!usuarioId) return Response.json({ error: 'Informe o funcionário.' }, { status: 400 });
    if (usuarioId === user.id) {
      return Response.json({ error: 'Você não pode desligar a si mesmo.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;
    const alvos = await sdk.entities.User.filter({ id: usuarioId })
      .catch((e) => (e.status === 400 ? [] : Promise.reject(e)));
    const alvo = alvos && alvos[0];
    const empresaId = empresaDoUsuario(user);

    if (!alvo) return Response.json({ error: 'Funcionário não encontrado na sua empresa.' }, { status: 404 });
    if (!ehSuperAdmin && alvo.empresa_id !== empresaId) {
      return Response.json({ error: 'Funcionário não encontrado na sua empresa.' }, { status: 404 });
    }
    if (ehDonoEmpresa(alvo)) {
      return Response.json({ error: 'O proprietário da empresa não pode ser desligado.' }, { status: 400 });
    }

    const empresaDoAlvo = alvo.empresa_id;

    // Mantém a conta e o histórico: só remove vínculo e perfil. O empresa_id
    // recebe um valor que não corresponde a nenhuma empresa — nunca vazio, que
    // faria o usuário ser tratado como dono de uma empresa nova.
    await sdk.entities.User.update(alvo.id, {
      empresa_id: empresaIdDesligada(empresaDoAlvo, alvo.id),
      perfil_interno: null,
    });

    // Convites pendentes desse e-mail na empresa deixam de valer.
    await sdk.entities.ConviteEquipe.updateMany(
      { email: alvo.email, empresa_id: empresaDoAlvo, status: 'pendente' },
      { $set: { status: 'cancelado' } },
    ).catch(() => null);

    let empresaNome = '';
    try {
      const config = await sdk.entities.ConfiguracaoEmpresa.filter({ empresa_id: empresaDoAlvo });
      empresaNome = (config && config[0] && config[0].nome_empresa) || '';
    } catch (_e) {
      // Nome da empresa é apenas informativo no log.
    }

    await sdk.entities.LogAuditoria.create({
      categoria: 'acesso',
      acao: 'funcionario_desligado',
      descricao: `Funcionário ${alvo.email || alvo.id} desligado da empresa por ${user.email || user.id}.`,
      ator_id: user.id,
      ator_email: user.email || '',
      empresa_id: empresaDoAlvo,
      empresa_nome: empresaNome,
      data_hora: new Date().toISOString(),
    });

    return Response.json({ sucesso: true });
  } catch (error) {
    return erroInterno('desligarFuncionario', error);
  }
}