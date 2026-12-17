import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, empresaDoUsuario, ehAdministradorDaEmpresa, ehDonoEmpresa, estaDesligado } from '../../shared/seguranca.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Nunca revincula contas que já pertencem a uma empresa (inclusive donos da própria empresa).
    // O vínculo automático vale só para contas novas, ainda sem empresa.
    // Quem foi desligado da empresa tem empresa_id marcado (prefixo "desligado:")
    // e pode ser revinculado por um novo convite.
    if (user.empresa_id && !estaDesligado(user)) {
      return Response.json({ processado: false, motivo: 'ja_vinculado' });
    }

    // Check for pending convites matching this user's email (service role — user can't read others' convites)
    const convites = await base44.asServiceRole.entities.ConviteEquipe.filter({
      email: user.email,
      status: 'pendente'
    });

    if (!convites || convites.length === 0) {
      return Response.json({ processado: false, motivo: 'sem_convite' });
    }

    const convite = convites[0];

    // O convite só vale se quem o criou é administrador da empresa indicada.
    // Convites emitidos pela função criarConviteEquipe (service role) não têm
    // criador usuário — o emissor já foi validado na criação — e aqui se confirma
    // que a empresa indicada tem um dono válido.
    const criador = convite.created_by_id
      ? (await base44.asServiceRole.entities.User.filter({ id: convite.created_by_id }))[0]
      : null;
    if (criador) {
      if (empresaDoUsuario(criador) !== convite.empresa_id || !ehAdministradorDaEmpresa(criador)) {
        return Response.json({ processado: false, motivo: 'convite_invalido' });
      }
    } else {
      const dono = (await base44.asServiceRole.entities.User.filter({ id: convite.empresa_id }))[0];
      if (!dono || !ehDonoEmpresa(dono)) {
        return Response.json({ processado: false, motivo: 'convite_invalido' });
      }
    }

    // Convite vencido não vincula ninguém: é marcado como expirado.
    // Convites antigos, sem expira_em, continuam válidos.
    if (convite.expira_em && new Date(convite.expira_em).getTime() < Date.now()) {
      await base44.asServiceRole.entities.ConviteEquipe.update(convite.id, { status: 'expirado' });
      return Response.json({ processado: false, motivo: 'convite_expirado' });
    }

    // Update user with empresa_id and perfil_interno from the convite
    await base44.asServiceRole.entities.User.update(user.id, {
      empresa_id: convite.empresa_id,
      perfil_interno: convite.perfil_interno
    });

    // Mark convite as accepted
    await base44.asServiceRole.entities.ConviteEquipe.update(convite.id, {
      status: 'aceito',
      aceito_em: new Date().toISOString(),
      usuario_id: user.id
    });

    return Response.json({
      processado: true,
      perfil: convite.perfil_interno,
      empresa_id: convite.empresa_id
    });
  } catch (error) {
    return erroInterno('processarConvitePendente', error);
  }
});