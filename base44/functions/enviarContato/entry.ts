import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { emailContato, formatarDataHoraBR, limparLinha } from '../../shared/emailTemplateWebrex.ts';
import { erroInterno, ipDaRequisicao, validarEmail } from '../../shared/seguranca.ts';
import { verificarBloqueio, registrarTentativa } from '../../shared/limiteTentativas.ts';

const HORA_MS = 60 * 60 * 1000;

// Formulário público de contato: validação, honeypot e limite de 5 envios por IP por hora.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { nome, email, assunto, mensagem, website } = body || {};

    if (website) return Response.json({ success: true });

    const n = String(nome || '').trim();
    const e = String(email || '').trim().toLowerCase();
    const a = String(assunto || '').trim();
    const m = String(mensagem || '').trim();

    if (!n || !e || !m) {
      return Response.json({ error: 'Preencha nome, e-mail e mensagem.' }, { status: 400 });
    }
    if (n.length > 120 || a.length > 150 || m.length > 5000) {
      return Response.json({ error: 'Texto muito longo. Nome até 120, assunto até 150 e mensagem até 5000 caracteres.' }, { status: 400 });
    }
    if (!validarEmail(e)) {
      return Response.json({ error: 'Informe um e-mail válido.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;
    const ctx = await verificarBloqueio(sdk, 'contato_ip', ipDaRequisicao(req));
    if (ctx.bloqueado) {
      return Response.json({ error: 'Muitas mensagens enviadas. Tente novamente em uma hora.' }, { status: 429 });
    }
    await registrarTentativa(sdk, ctx, 5, HORA_MS, HORA_MS);

    // Nome e assunto em linha única (evita quebra de cabeçalho e injeção).
    const nomeLinha = limparLinha(n);
    const assuntoLinha = limparLinha(a) || 'sem assunto';

    await sdk.entities.Contato.create({ nome: nomeLinha, email: e, assunto: assuntoLinha, mensagem: m });

    // Aviso ao dono da plataforma. Falha de e-mail não derruba o envio do formulário.
    const destino = Deno.env.get('OWNER_EMAIL') || 'webexprextechnology@gmail.com';
    try {
      await sdk.integrations.Core.SendEmail({
        to: destino,
        subject: `Nova mensagem pelo formulário de contato: ${assuntoLinha}`,
        category: 'transactional',
        from_name: 'DespachanteWebrex',
        html: emailContato({
          nome: nomeLinha,
          email: e,
          assunto: assuntoLinha,
          mensagem: m,
          dataHora: formatarDataHoraBR(),
        }),
      });
    } catch (erroEmail) {
      console.error('[enviarContato] falha ao avisar o dono:', erroEmail?.message || erroEmail);
    }

    return Response.json({ success: true });
  } catch (error) {
    return erroInterno('enviarContato', error);
  }
}