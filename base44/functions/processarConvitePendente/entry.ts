import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno } from '../../shared/seguranca.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Skip if user is already linked to a company (not self-linked)
    if (user.empresa_id && user.empresa_id !== user.id) {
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