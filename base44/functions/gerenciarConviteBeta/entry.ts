import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { action } = body;

    // === VALIDAR TOKEN (público — sem auth) ===
    if (action === 'validar_token') {
      const { token } = body;
      if (!token) return Response.json({ error: 'Token obrigatório' }, { status: 400 });

      const convites = await base44.asServiceRole.entities.ConviteBeta.filter({ token });
      if (!convites || convites.length === 0) {
        return Response.json({ valido: false, motivo: 'token_invalido' });
      }

      const convite = convites[0];
      const now = new Date().toISOString();

      if (convite.status === 'cancelado') {
        return Response.json({ valido: false, motivo: 'convite_cancelado' });
      }
      if (convite.status === 'aceito') {
        return Response.json({ valido: false, motivo: 'convite_ja_aceito' });
      }
      if (convite.validade && convite.validade < now) {
        return Response.json({ valido: false, motivo: 'convite_expirado' });
      }

      return Response.json({
        valido: true,
        email: convite.email,
        nome_empresa: convite.nome_empresa,
        plano: convite.plano
      });
    }

    // === Todas as outras ações requerem auth ===
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // === VALIDAR USUÁRIO (usuário autenticado — verifica autorização Beta) ===
    if (action === 'validar_usuario') {
      const ownerEmail = Deno.env.get("OWNER_EMAIL");

      // Platform owner sempre autorizado
      if (user.role === 'super_admin' || (ownerEmail && user.email === ownerEmail)) {
        return Response.json({ autorizado: true });
      }

      // Usuário já vinculado a uma empresa (existente ou via ConviteEquipe)
      if (user.empresa_id) {
        return Response.json({ autorizado: true });
      }

      // Verificar convite Beta pendente
      const convites = await base44.asServiceRole.entities.ConviteBeta.filter({
        email: user.email
      });

      const now = new Date().toISOString();
      const conviteAceito = convites.find(c => c.status === 'aceito');

      if (conviteAceito) {
        return Response.json({ autorizado: true });
      }

      const convitePendente = convites.find(c =>
        c.status === 'pendente' && (!c.validade || c.validade > now)
      );

      if (!convitePendente) {
        return Response.json({ autorizado: false, motivo: 'sem_convite_beta' });
      }

      // Aceitar convite e configurar empresa
      await base44.asServiceRole.entities.User.update(user.id, {
        empresa_id: user.id,
        perfil_interno: convitePendente.perfil || 'administrador'
      });

      await base44.asServiceRole.entities.ConviteBeta.update(convitePendente.id, {
        status: 'aceito',
        aceito_em: now,
        usuario_id: user.id
      });

      // Criar PlanoEmpresa se não existir
      const planosExistentes = await base44.asServiceRole.entities.PlanoEmpresa.filter({
        empresa_id: user.id
      });
      if (!planosExistentes || planosExistentes.length === 0) {
        const plano = convitePendente.plano || 'start';
        const limites = {
          start: { processos: 30, usuarios: 1, creditos: 0, automacoes: 0 },
          pro: { processos: 100, usuarios: 5, creditos: 50, automacoes: 100 },
          premium: { processos: -1, usuarios: -1, creditos: 200, automacoes: 500 }
        };
        const l = limites[plano] || limites.start;
        await base44.asServiceRole.entities.PlanoEmpresa.create({
          empresa_id: user.id,
          plano,
          processos_limite: l.processos,
          usuarios_limite: l.usuarios,
          creditos_ia_limite: l.creditos,
          automacoes_limite: l.automacoes,
          ativo: true
        });
      }

      return Response.json({ autorizado: true, processado: true });
    }

    // === Ações administrativas (apenas super_admin) ===
    if (user.role !== 'super_admin') {
      const ownerEmail = Deno.env.get("OWNER_EMAIL");
      if (!(ownerEmail && user.email === ownerEmail)) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    if (action === 'criar') {
      const { email, nome_empresa, plano, perfil, validade_dias } = body;
      if (!email) return Response.json({ error: 'E-mail obrigatório' }, { status: 400 });

      // Verificar convite pendente existente
      const existing = await base44.asServiceRole.entities.ConviteBeta.filter({
        email, status: 'pendente'
      });
      if (existing && existing.length > 0) {
        return Response.json({ error: 'Já existe um convite pendente para este e-mail' }, { status: 400 });
      }

      const token = crypto.randomUUID();
      const validade = new Date();
      validade.setDate(validade.getDate() + (validade_dias || 30));

      await base44.asServiceRole.entities.ConviteBeta.create({
        email,
        token,
        nome_empresa: nome_empresa || '',
        plano: plano || 'start',
        perfil: perfil || 'administrador',
        status: 'pendente',
        validade: validade.toISOString(),
        criado_em: new Date().toISOString(),
        criado_por: user.id
      });

      // Enviar e-mail com o link do convite
      const appUrl = req.headers.get("origin") || `https://${req.headers.get("host")}`;
      const inviteLink = `${appUrl}/convite/${token}`;

      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: email,
          subject: 'Convite — Despacha Flow Pro (Beta)',
          body: `Olá!\n\nVocê foi convidado para participar da fase Beta do Despacha Flow Pro.\n\nPara criar sua conta, acesse o link abaixo:\n\n${inviteLink}\n\nEste convite expira em ${validade_dias || 30} dias.\n\n— Equipe Despacha Flow Pro`
        });
      } catch (_e) {
        // Email falhou — convite foi criado, admin pode copiar o link manualmente
      }

      return Response.json({ success: true, token, inviteLink });
    }

    if (action === 'cancelar') {
      const { convite_id } = body;
      if (!convite_id) return Response.json({ error: 'ID do convite obrigatório' }, { status: 400 });

      const convite = await base44.asServiceRole.entities.ConviteBeta.get(convite_id);
      if (!convite) return Response.json({ error: 'Convite não encontrado' }, { status: 404 });
      if (convite.status === 'aceito') return Response.json({ error: 'Não é possível cancelar um convite já aceito' }, { status: 400 });

      await base44.asServiceRole.entities.ConviteBeta.update(convite_id, { status: 'cancelado' });
      return Response.json({ success: true });
    }

    if (action === 'reenviar') {
      const { convite_id } = body;
      if (!convite_id) return Response.json({ error: 'ID do convite obrigatório' }, { status: 400 });

      const convite = await base44.asServiceRole.entities.ConviteBeta.get(convite_id);
      if (!convite) return Response.json({ error: 'Convite não encontrado' }, { status: 404 });
      if (convite.status !== 'pendente') return Response.json({ error: 'Apenas convites pendentes podem ser reenviados' }, { status: 400 });

      // Renovar validade
      const validade = new Date();
      validade.setDate(validade.getDate() + 30);
      await base44.asServiceRole.entities.ConviteBeta.update(convite_id, {
        validade: validade.toISOString()
      });

      const appUrl = req.headers.get("origin") || `https://${req.headers.get("host")}`;
      const inviteLink = `${appUrl}/convite/${convite.token}`;

      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: convite.email,
          subject: 'Reenvio: Convite — Despacha Flow Pro (Beta)',
          body: `Olá!\n\nEste é um reenvio do seu convite para a fase Beta do Despacha Flow Pro.\n\nPara criar sua conta, acesse:\n\n${inviteLink}\n\nEste convite expira em 30 dias.\n\n— Equipe Despacha Flow Pro`
        });
      } catch (_e) {}

      return Response.json({ success: true });
    }

    return Response.json({ error: 'Ação inválida' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});