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

    // === ACEITAR CONVITE (usuário autenticado — marca convite como aceito após registro) ===
    if (action === 'aceitar_convite') {
      const { token } = body;
      if (!token) return Response.json({ error: 'Token obrigatório' }, { status: 400 });

      const convites = await base44.asServiceRole.entities.ConviteBeta.filter({ token });
      if (!convites || convites.length === 0) {
        return Response.json({ error: 'Convite não encontrado' }, { status: 404 });
      }

      const convite = convites[0];
      if (convite.status === 'aceito') {
        return Response.json({ success: true, ja_aceito: true });
      }
      if (convite.status === 'cancelado') {
        return Response.json({ error: 'Convite cancelado' }, { status: 400 });
      }

      const now = new Date().toISOString();
      if (convite.validade && convite.validade < now) {
        return Response.json({ error: 'Convite expirado' }, { status: 400 });
      }

      // Atualizar email do convite se estava vazio
      const updateData = {
        status: 'aceito',
        aceito_em: now,
        usuario_id: user.id
      };
      if (!convite.email && user.email) {
        updateData.email = user.email;
      }

      await base44.asServiceRole.entities.ConviteBeta.update(convite.id, updateData);

      // Configurar usuário
      await base44.asServiceRole.entities.User.update(user.id, {
        empresa_id: user.id,
        perfil_interno: convite.perfil || 'administrador'
      });

      // Criar PlanoEmpresa se não existir
      const planosExistentes = await base44.asServiceRole.entities.PlanoEmpresa.filter({
        empresa_id: user.id
      });
      if (!planosExistentes || planosExistentes.length === 0) {
        const plano = convite.plano || 'start';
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

      return Response.json({ success: true });
    }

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

      // Verificar convite Beta pendente ou aceito (por email ou por usuario_id)
      const convites = await base44.asServiceRole.entities.ConviteBeta.filter({
        email: user.email
      });

      // Também buscar convites já aceitos por este usuario_id (quando email era opcional)
      const convitesPorUsuario = await base44.asServiceRole.entities.ConviteBeta.filter({
        usuario_id: user.id
      });

      const todosConvites = [...(convites || []), ...(convitesPorUsuario || [])];
      const now = new Date().toISOString();

      const conviteAceito = todosConvites.find(c => c.status === 'aceito');
      if (conviteAceito) {
        // Se o convite foi aceito mas o usuário ainda não tem empresa_id, configurar
        if (!user.empresa_id) {
          await base44.asServiceRole.entities.User.update(user.id, {
            empresa_id: user.id,
            perfil_interno: conviteAceito.perfil || 'administrador'
          });

          const planosExistentes = await base44.asServiceRole.entities.PlanoEmpresa.filter({
            empresa_id: user.id
          });
          if (!planosExistentes || planosExistentes.length === 0) {
            const plano = conviteAceito.plano || 'start';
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
        }
        return Response.json({ autorizado: true });
      }

      const convitePendente = todosConvites.find(c =>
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
      const PLATFORM_OWNER_EMAIL = 'webexprextechnology@gmail.com';
      if (!(ownerEmail && user.email === ownerEmail) && user.email !== PLATFORM_OWNER_EMAIL) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    if (action === 'listar') {
      const convites = await base44.asServiceRole.entities.ConviteBeta.list('-created_date', 200);
      return Response.json({ convites });
    }

    if (action === 'criar') {
      const { email, nome_empresa, plano, perfil, validade_dias } = body;

      // Cancelar convites pendentes existentes para o mesmo email (apenas se email foi informado)
      if (email) {
        const existing = await base44.asServiceRole.entities.ConviteBeta.filter({
          email, status: 'pendente'
        });
        if (existing && existing.length > 0) {
          for (const c of existing) {
            await base44.asServiceRole.entities.ConviteBeta.update(c.id, { status: 'cancelado' });
          }
        }
      }

      // Gerar código de acesso curto e único (ex: DF-A3X7K2)
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let codigoCurto = '';
      for (let i = 0; i < 6; i++) {
        codigoCurto += chars[Math.floor(Math.random() * chars.length)];
      }
      const token = 'DF-' + codigoCurto;

      // Garantir unicidade
      const existente = await base44.asServiceRole.entities.ConviteBeta.filter({ token });
      if (existente && existente.length > 0) {
        return Response.json({ error: 'Código duplicado, tente novamente' }, { status: 500 });
      }

      const validade = new Date();
      validade.setDate(validade.getDate() + (validade_dias || 30));

      await base44.asServiceRole.entities.ConviteBeta.create({
        email: email || '',
        token,
        nome_empresa: nome_empresa || '',
        plano: plano || 'start',
        perfil: perfil || 'administrador',
        status: 'pendente',
        validade: validade.toISOString(),
        criado_em: new Date().toISOString(),
        criado_por: user.id
      });

      const appUrl = req.headers.get("origin") || `https://${req.headers.get("host")}`;
      const inviteLink = `${appUrl}/convite/${token}`;

      return Response.json({ success: true, token, inviteLink, codigo: token });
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

      // Renovar validade (sem enviar email — admin compartilha o código manualmente)
      const validade = new Date();
      validade.setDate(validade.getDate() + 30);
      await base44.asServiceRole.entities.ConviteBeta.update(convite_id, {
        validade: validade.toISOString()
      });

      return Response.json({ success: true });
    }

    return Response.json({ error: 'Ação inválida' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});