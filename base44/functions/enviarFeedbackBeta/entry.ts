import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, ehAdministradorDaEmpresa } from '../../shared/seguranca.ts';

const MIN_MENSAGEM = 40;
const MIN_RESPOSTA = 5;
const PRAZO_RESGATE_DIAS = 30;

// Rejeita textos repetitivos como "aaaa" ou "kkkkkk"
function textoRepetitivo(t: string) {
  const s = t.replace(/\s/g, '').toLowerCase();
  if (!s) return true;
  if (new Set(s).size <= 3) return true;
  return /(.)\1{5,}/.test(s);
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // O feedback libera desconto no plano: só o administrador da empresa pode enviar.
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Apenas o administrador da empresa pode enviar o feedback.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const nota = Number(body.nota);
    const mensagem = String(body.mensagem || '').trim();
    const maisGostou = String(body.mais_gostou || '').trim();
    const oQueFaltou = String(body.o_que_faltou || '').trim();
    const oQueMudaria = String(body.o_que_mudaria || '').trim();
    const autorizaPublicacao = body.autoriza_publicacao === true;
    const nomeExibicao = String(body.nome_exibicao || '').trim().slice(0, 80);
    const cargoExibicao = String(body.cargo_exibicao || '').trim().slice(0, 80);

    if (!Number.isInteger(nota) || nota < 1 || nota > 5) {
      return Response.json({ error: 'Escolha uma nota de 1 a 5.' }, { status: 400 });
    }
    if (mensagem.length < MIN_MENSAGEM || textoRepetitivo(mensagem)) {
      return Response.json({ error: `Escreva uma mensagem com pelo menos ${MIN_MENSAGEM} caracteres sobre sua experiência.` }, { status: 400 });
    }
    for (const r of [maisGostou, oQueFaltou, oQueMudaria]) {
      if (r.length < MIN_RESPOSTA || textoRepetitivo(r)) {
        return Response.json({ error: 'Responda as três perguntas curtas.' }, { status: 400 });
      }
    }

    // Publicação no site é opcional; quando autorizada, exige o nome que será exibido.
    if (autorizaPublicacao && !nomeExibicao) {
      return Response.json({ error: 'Informe o nome que deve aparecer no depoimento.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;
    const empresaId = user.empresa_id || user.id;

    const planos = await sdk.entities.PlanoEmpresa.filter({ empresa_id: empresaId });
    const planoEmpresa = planos && planos.length > 0 ? planos[0] : null;
    if (!planoEmpresa || !planoEmpresa.trial_termina_em) {
      return Response.json({ error: 'O feedback do acesso antecipado está disponível apenas durante o teste gratuito.' }, { status: 400 });
    }
    if (planoEmpresa.feedback_beta_enviado) {
      return Response.json({ error: 'O feedback desta empresa já foi enviado.' }, { status: 400 });
    }
    const fimTeste = new Date(planoEmpresa.trial_termina_em);
    if (fimTeste < new Date()) {
      return Response.json({ error: 'O prazo para enviar o feedback terminou junto com o teste gratuito.' }, { status: 400 });
    }

    // Mensagem igual à de outra empresa não vale
    const iguais = await sdk.entities.FeedbackBeta.filter({ mensagem });
    if ((iguais || []).some((f) => f.empresa_id !== empresaId)) {
      return Response.json({ error: 'Escreva o feedback com suas próprias palavras.' }, { status: 400 });
    }

    let inscricaoId = '';
    const convites = await sdk.entities.ConviteBeta.filter({ usuario_id: user.id });
    const convite = (convites || []).find((c) => c.status === 'aceito') || (convites || [])[0] || null;
    if (convite && convite.inscricao_beta_id) inscricaoId = convite.inscricao_beta_id;
    if (!inscricaoId) {
      const inscricoes = await sdk.entities.InscricaoBeta.filter({ email: user.email });
      if (inscricoes && inscricoes.length > 0) inscricaoId = inscricoes[0].id;
    }

    await sdk.entities.FeedbackBeta.create({
      empresa_id: empresaId,
      inscricao_beta_id: inscricaoId,
      mensagem,
      nota,
      mais_gostou: maisGostou,
      o_que_faltou: oQueFaltou,
      o_que_mudaria: oQueMudaria,
      autoriza_publicacao: autorizaPublicacao,
      nome_exibicao: autorizaPublicacao ? nomeExibicao : '',
      cargo_exibicao: autorizaPublicacao ? cargoExibicao : '',
      criado_em: new Date().toISOString(),
    });

    const prazoResgate = new Date(fimTeste.getTime() + PRAZO_RESGATE_DIAS * 86400000);
    await sdk.entities.PlanoEmpresa.update(planoEmpresa.id, {
      feedback_beta_enviado: true,
      desconto_percentual: 50,
      desconto_liberado_em: new Date().toISOString(),
      desconto_prazo_resgate: prazoResgate.toISOString(),
      desconto_valido_ate: prazoResgate.toISOString(),
      desconto_utilizado: false,
      desconto_motivo: 'Feedback do acesso antecipado',
    });

    return Response.json({ success: true, desconto_prazo_resgate: prazoResgate.toISOString() });
  } catch (error) {
    return erroInterno('enviarFeedbackBeta', error);
  }
}