import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, ipDaRequisicao, empresaDoUsuario, ehAdministradorDaEmpresa } from '../../shared/seguranca.ts';
import { verificarBloqueio, registrarTentativa } from '../../shared/limiteTentativas.ts';

const QUINZE_MIN_MS = 15 * 60 * 1000;
// Versão vigente dos Termos de Uso e da Política de Privacidade (igual a src/lib/empresa-legal.js).
const VERSAO_TERMOS_ATUAL = '2026-12-11';

// Código de convite com gerador criptográfico: DF- + 12 caracteres (~60 bits).
function gerarTokenConvite() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const aleatorios = crypto.getRandomValues(new Uint8Array(12));
  let codigo = '';
  for (let i = 0; i < 12; i++) codigo += chars[aleatorios[i] % chars.length];
  return 'DF-' + codigo;
}
import { APP_URL, emailConviteBeta, emailNotificacaoAdmin } from '../../shared/emailTemplateWebrex.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { action } = body;

    // === VALIDAR TOKEN (público — sem auth) ===
    if (action === 'validar_token') {
      const { token } = body;
      if (!token) return Response.json({ error: 'Token obrigatório' }, { status: 400 });

      // Limite de tentativas por IP: 10 códigos inválidos em 15 min bloqueiam por 15 min
      const ctxIp = await verificarBloqueio(base44.asServiceRole, 'convite_ip', ipDaRequisicao(req));
      if (ctxIp.bloqueado) {
        return Response.json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' }, { status: 429 });
      }

      const convites = await base44.asServiceRole.entities.ConviteBeta.filter({ token });
      if (!convites || convites.length === 0) {
        await registrarTentativa(base44.asServiceRole, ctxIp, 10, QUINZE_MIN_MS, QUINZE_MIN_MS);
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

      // Mesmo limite de tentativas da validação pública (por IP)
      const ctxIp = await verificarBloqueio(base44.asServiceRole, 'convite_ip', ipDaRequisicao(req));
      if (ctxIp.bloqueado) {
        return Response.json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' }, { status: 429 });
      }

      const convites = await base44.asServiceRole.entities.ConviteBeta.filter({ token });
      if (!convites || convites.length === 0) {
        await registrarTentativa(base44.asServiceRole, ctxIp, 10, QUINZE_MIN_MS, QUINZE_MIN_MS);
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

      // O convite só pode ser aceito pelo e-mail para o qual foi enviado (convite sem e-mail é recusado)
      if (!convite.email) {
        return Response.json({ error: 'Convite sem e-mail vinculado. Solicite um novo convite.' }, { status: 403 });
      }
      if (String(user.email || '').toLowerCase().trim() !== String(convite.email).toLowerCase().trim()) {
        return Response.json({
          error: 'Este convite foi enviado para outro e-mail. Entre com o e-mail que recebeu o convite para aceitá-lo.'
        }, { status: 403 });
      }

      // Funcionário já vinculado a outra empresa: o convite Beta não pode convertê-lo
      // em dono de uma conta própria. Preserva empresa_id, role e perfil_interno,
      // não cria PlanoEmpresa e não altera o estado do convite Beta.
      if (user.empresa_id && user.empresa_id !== user.id) {
        return Response.json({
          success: false,
          ja_vinculado: true,
          motivo: 'ja_vinculado_empresa',
          error: 'Sua conta já pertence a uma empresa como funcionário. Este convite de acesso antecipado não pode ser usado com esta conta — continue acessando pelo login normal.'
        }, { status: 409 });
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

      // Configurar usuário — grava também o aceite dos Termos e da Política,
      // informado pela tela de convite (única com a caixa de aceite).
      const dadosUsuario: Record<string, any> = {
        empresa_id: user.id,
        perfil_interno: convite.perfil || 'administrador'
      };
      if (body.aceite_termos === true) {
        dadosUsuario.aceite_termos = true;
        dadosUsuario.aceite_termos_em = now;
        dadosUsuario.versao_termos = VERSAO_TERMOS_ATUAL;
      }
      await base44.asServiceRole.entities.User.update(user.id, dadosUsuario);

      // Criar PlanoEmpresa se não existir
      const planosExistentes = await base44.asServiceRole.entities.PlanoEmpresa.filter({
        empresa_id: user.id
      });
      let planoId = planosExistentes && planosExistentes.length > 0 ? planosExistentes[0].id : null;
      if (!planoId) {
        const plano = convite.plano || 'start';
        const limites = {
          start: { processos: 30, usuarios: 1, creditos: 0, automacoes: 0 },
          pro: { processos: 100, usuarios: 5, creditos: 50, automacoes: 100 },
          premium: { processos: -1, usuarios: -1, creditos: 200, automacoes: 500 }
        };
        const l = limites[plano] || limites.start;
        const planoCriado = await base44.asServiceRole.entities.PlanoEmpresa.create({
          empresa_id: user.id,
          plano,
          processos_limite: l.processos,
          usuarios_limite: l.usuarios,
          creditos_ia_limite: l.creditos,
          automacoes_limite: l.automacoes,
          ativo: true
        });
        planoId = planoCriado?.id || null;
        if (!planoId) {
          const planosNovos = await base44.asServiceRole.entities.PlanoEmpresa.filter({ empresa_id: user.id });
          planoId = planosNovos && planosNovos.length > 0 ? planosNovos[0].id : null;
        }
      }

      // Convite de trial: ativar o período de trial no plano da empresa
      if (convite.eh_trial && planoId) {
        const trialDias = convite.trial_dias || 7;
        const trialTermina = new Date();
        trialTermina.setDate(trialTermina.getDate() + trialDias);
        await base44.asServiceRole.entities.PlanoEmpresa.update(planoId, {
          trial_ativo: true,
          trial_termina_em: trialTermina.toISOString(),
          acesso_bloqueado: false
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

      // Convite de equipe pendente: vincula à empresa do proprietário que convidou,
      // com o perfil escolhido no convite, em vez de criar empresa própria e plano.
      // Mesma validação de dono usada em processarConvitePendente.
      const convitesEquipe = await base44.asServiceRole.entities.ConviteEquipe.filter({
        email: user.email,
        status: 'pendente'
      });
      if (convitesEquipe && convitesEquipe.length > 0) {
        const conviteEquipe = convitesEquipe[0];
        const criadorConvite = conviteEquipe.created_by_id
          ? (await base44.asServiceRole.entities.User.filter({ id: conviteEquipe.created_by_id }))[0]
          : null;
        if (criadorConvite && empresaDoUsuario(criadorConvite) === conviteEquipe.empresa_id && ehAdministradorDaEmpresa(criadorConvite)) {
          await base44.asServiceRole.entities.User.update(user.id, {
            empresa_id: conviteEquipe.empresa_id,
            perfil_interno: conviteEquipe.perfil_interno
          });
          await base44.asServiceRole.entities.ConviteEquipe.update(conviteEquipe.id, {
            status: 'aceito',
            aceito_em: new Date().toISOString(),
            usuario_id: user.id
          });
          return Response.json({ autorizado: true, processado: true });
        }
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

      // NÃO aceitar o convite automaticamente no login — o aceite só acontece
      // pelo fluxo real com token (/convite/{token}), onde o usuário confirma.
      // O login apenas direciona o usuário à página de aceite do convite dele.
      return Response.json({
        autorizado: false,
        motivo: 'convite_pendente',
        convite_token: convitePendente.token
      });
    }

    // === Ações administrativas (apenas super_admin) ===
    if (user.role !== 'super_admin') {
      const ownerEmail = Deno.env.get("OWNER_EMAIL");
      if (!ownerEmail || user.email !== ownerEmail) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    if (action === 'listar') {
      const convites = await base44.asServiceRole.entities.ConviteBeta.list('-created_date', 200);
      return Response.json({ convites });
    }

    if (action === 'criar') {
      const { email, nome_empresa, plano, perfil, validade_dias } = body;
      if (!email || !String(email).trim()) {
        return Response.json({ error: 'Informe o e-mail do convidado.' }, { status: 400 });
      }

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

      const token = gerarTokenConvite();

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

      const appUrl = APP_URL;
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

    if (action === 'listar_inscricoes') {
      const inscricoes = await base44.asServiceRole.entities.InscricaoBeta.list('-criado_em', 500);
      return Response.json({ inscricoes });
    }

    if (action === 'aprovar_inscricao') {
      const { inscricao_id } = body;
      if (!inscricao_id) return Response.json({ error: 'ID da inscrição obrigatório' }, { status: 400 });

      const inscricoes = await base44.asServiceRole.entities.InscricaoBeta.filter({ id: inscricao_id });
      if (!inscricoes || inscricoes.length === 0) {
        return Response.json({ error: 'Inscrição não encontrada' }, { status: 404 });
      }
      const inscricao = inscricoes[0];
      if (inscricao.status === 'convite_enviado' || inscricao.status === 'rejeitado') {
        return Response.json({ error: 'Esta inscrição já foi processada.' }, { status: 400 });
      }

      // Gerar token de convite (mesmo padrão da action "criar")
      const token = gerarTokenConvite();

      const existente = await base44.asServiceRole.entities.ConviteBeta.filter({ token });
      if (existente && existente.length > 0) {
        return Response.json({ error: 'Código duplicado, tente novamente' }, { status: 500 });
      }

      const agora = new Date().toISOString();
      const validade = new Date();
      validade.setDate(validade.getDate() + 7);

      await base44.asServiceRole.entities.ConviteBeta.create({
        email: inscricao.email,
        token,
        nome_empresa: inscricao.nome_empresa || '',
        plano: 'premium',
        perfil: 'administrador',
        status: 'pendente',
        validade: validade.toISOString(),
        criado_em: agora,
        criado_por: user.id,
        eh_trial: true,
        trial_dias: 7,
        documento: inscricao.documento || '',
        inscricao_beta_id: inscricao.id
      });

      const convitesCriados = await base44.asServiceRole.entities.ConviteBeta.filter({ token });
      const conviteId = convitesCriados && convitesCriados.length > 0 ? convitesCriados[0].id : '';

      const appUrl = APP_URL;
      const inviteLink = `${appUrl}/convite/${token}`;

      let emailEnviado = true;
      let erroEmail = null;
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: inscricao.email,
          subject: 'Seu acesso Premium de 7 dias grátis está liberado!',
          html: emailConviteBeta({ nome: inscricao.nome_completo || '', conviteLink: inviteLink })
        });
      } catch (e) {
        emailEnviado = false;
        erroEmail = e?.message || String(e);
      }

      await base44.asServiceRole.entities.InscricaoBeta.update(inscricao.id, {
        status: emailEnviado ? 'convite_enviado' : 'aprovado',
        convite_beta_id: conviteId,
        analisado_por: user.id,
        analisado_em: agora
      });

      await base44.asServiceRole.entities.LogAuditoria.create({
        categoria: 'aprovacao',
        acao: 'inscricao_aprovada',
        descricao: `Inscrição de ${inscricao.nome_empresa || inscricao.email || '—'} aprovada`,
        ator_id: user.id,
        ator_email: user.email,
        empresa_nome: inscricao.nome_empresa || '',
        data_hora: new Date().toISOString()
      });

      // Se o e-mail falhou, notificar o dono da plataforma com o link para envio manual
      if (!emailEnviado) {
        const ownerEmail = Deno.env.get('OWNER_EMAIL');
        if (ownerEmail) {
          try {
            await base44.asServiceRole.integrations.Core.SendEmail({
              to: ownerEmail,
              subject: `Falha no envio do convite de acesso antecipado — ${inscricao.email || 'destinatário desconhecido'}`,
              html: emailNotificacaoAdmin({
                titulo: 'Falha no envio de e-mail de convite',
                intro: 'O convite foi criado, mas o e-mail para o despachante falhou ao enviar. Envie o link manualmente (WhatsApp, e-mail pessoal, etc.).',
                campos: [
                  ['Destinatário', inscricao.email || '—'],
                  ['Erro do envio', erroEmail || '—'],
                  ['Link do convite', inviteLink]
                ],
                linkTexto: 'Abrir inscrições do acesso antecipado na plataforma',
                linkUrl: `${appUrl}/platform/inscricoes`
              })
            });
          } catch (_) { /* notificação não crítica */ }
        }
      }

      return Response.json({
        success: true,
        email_enviado: emailEnviado,
        erro_email: erroEmail,
        token,
        inviteLink
      });
    }

    if (action === 'rejeitar_inscricao') {
      const { inscricao_id, motivo } = body;
      if (!inscricao_id) return Response.json({ error: 'ID da inscrição obrigatório' }, { status: 400 });

      await base44.asServiceRole.entities.InscricaoBeta.update(inscricao_id, {
        status: 'rejeitado',
        observacoes_admin: motivo || '',
        analisado_por: user.id,
        analisado_em: new Date().toISOString()
      });

      await base44.asServiceRole.entities.LogAuditoria.create({
        categoria: 'aprovacao',
        acao: 'inscricao_rejeitada',
        descricao: 'Inscrição do acesso antecipado rejeitada',
        motivo: motivo || '',
        ator_id: user.id,
        ator_email: user.email,
        data_hora: new Date().toISOString()
      });

      return Response.json({ success: true });
    }

    return Response.json({ error: 'Ação inválida' }, { status: 400 });
  } catch (error) {
    return erroInterno('gerenciarConviteBeta', error);
  }
});