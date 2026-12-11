import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno, ipDaRequisicao, validarEmail } from '../../shared/seguranca.ts';
import { verificarBloqueio, registrarTentativa } from '../../shared/limiteTentativas.ts';

const HORA_MS = 60 * 60 * 1000;

// Escapa o texto do formulário antes de montar o HTML do aviso por e-mail.
function escapar(valor: string) {
  return String(valor || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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

    await sdk.entities.Contato.create({ nome: n, email: e, assunto: a, mensagem: m });

    // Aviso ao dono da plataforma. Falha de e-mail não derruba o envio do formulário.
    const destino = Deno.env.get('OWNER_EMAIL') || 'webexprextechnology@gmail.com';
    try {
      await sdk.integrations.Core.SendEmail({
        to: destino,
        subject: `Nova mensagem pelo formulário de contato: ${a || 'sem assunto'}`,
        category: 'transactional',
        html: `
          <div style="font-family:Inter,Arial,sans-serif;color:#0f172a;font-size:15px;line-height:1.6">
            <h2 style="margin:0 0 16px;font-size:18px">Nova mensagem pelo site</h2>
            <p style="margin:0 0 8px"><strong>Nome:</strong> ${escapar(n)}</p>
            <p style="margin:0 0 8px"><strong>E-mail:</strong> ${escapar(e)}</p>
            <p style="margin:0 0 8px"><strong>Assunto:</strong> ${escapar(a) || 'sem assunto'}</p>
            <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0" />
            <p style="margin:0;white-space:pre-wrap">${escapar(m)}</p>
          </div>
        `,
      });
    } catch (erroEmail) {
      console.error('[enviarContato] falha ao avisar o dono:', erroEmail?.message || erroEmail);
    }

    return Response.json({ success: true });
  } catch (error) {
    return erroInterno('enviarContato', error);
  }
}