export const LOGO_WEBEXPREX_URL = 'https://media.base44.com/images/public/6a2037effb4227d62f342e6a/77a28387f_unnamed1.jpg';

const FONT = 'Arial, Helvetica, sans-serif';

function escapeHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Template-base de e-mails Webexprex: fundo #0a0a0a, cabeçalho com logo
 * (linha sutil #2a2a2a) e rodapé. Compatível com Gmail/Outlook: tabelas
 * e inline styles apenas — sem flexbox/grid.
 */
export function templateEmailWebrex(conteudoHtml) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>DespachanteWebrex</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0a;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#0a0a0a;">
<tr>
<td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#0a0a0a;">
<tr>
<td style="padding:28px 32px;border-bottom:1px solid #2a2a2a;">
<img src="${LOGO_WEBEXPREX_URL}" alt="DespachanteWebrex" style="height:40px;width:auto;display:block;border:0;" />
</td>
</tr>
<tr>
<td style="padding:32px;font-family:${FONT};font-size:14px;line-height:1.6;color:#b8b8b8;">
${conteudoHtml}
</td>
</tr>
<tr>
<td style="padding:20px 32px;border-top:1px solid #2a2a2a;">
<p style="margin:0;font-family:${FONT};font-size:12px;color:#555555;">DespachanteWebrex — feito para despachantes brasileiros</p>
</td>
</tr>
</table>
</td>
</tr>
</table>
</body>
</html>`;
}

/**
 * Converte texto puro (com blocos separados por linha em branco) em HTML
 * simples, para reaproveitar corpos de e-mail já existentes no template-base.
 */
export function textoParaHtml(texto) {
  return escapeHtml(texto)
    .split('\n\n')
    .filter((b) => b.trim())
    .map((b) => `<p style="margin:0 0 14px 0;">${b.trim().replace(/\n/g, '<br />')}</p>`)
    .join('');
}

/**
 * E-mail de convite de acesso antecipado (enviado ao despachante aprovado).
 */
export function emailConviteBeta({ nome, conviteLink }) {
  const conteudo = `
<p style="margin:0 0 18px 0;font-size:20px;font-weight:500;color:#ffffff;">Seu acesso Premium de 7 dias grátis está liberado</p>
<p style="margin:0 0 14px 0;">Olá${nome ? ', ' + escapeHtml(nome) : ''}!</p>
<p style="margin:0 0 24px 0;">Sua inscrição no acesso antecipado foi aprovada. Ao aceitar o convite, você ganha <strong style="color:#ffffff;">7 dias grátis</strong> do plano Premium, sem cartão de crédito. Crie sua conta pelo botão abaixo e comece agora.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#161616;border:1px solid #2a2a2a;border-radius:10px;">
<tr>
<td style="padding:20px 24px;">
<p style="margin:0 0 10px 0;font-family:${FONT};font-size:14px;font-weight:bold;color:#ffffff;">O que você recebe:</p>
${[
  '7 dias grátis do plano Premium, sem cartão de crédito.',
  'Nesses 7 dias, responda o formulário de feedback (nota de 1 a 5, mensagem com no mínimo 40 caracteres e 3 perguntas curtas). Só o feedback completo libera o desconto.',
  'Com o feedback enviado, o Premium sai por R$ 200,00/mês nos primeiros 6 meses, depois R$ 400,00/mês.',
  'O desconto vale somente no plano Premium (Start e Pro não têm desconto), uma única vez por empresa, e conta a partir da primeira cobrança paga.',
  'O prazo para assinar e usar o desconto é de 30 dias depois do fim do teste.',
  'Se não houver assinatura, o acesso é bloqueado ao fim dos 7 dias e os dados ficam guardados.',
].map((t) => `<p style="margin:0 0 6px 0;font-family:${FONT};font-size:13px;line-height:1.6;color:#b8b8b8;">&bull; ${t}</p>`).join('')}
</td>
</tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">
<tr>
<td align="center" bgcolor="#E24B4A" style="background-color:#E24B4A;border-radius:10px;">
<a href="${conviteLink}" style="display:block;padding:14px 24px;font-family:${FONT};font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:10px;">Acessar meu convite</a>
</td>
</tr>
</table>
<p style="margin:18px 0 0 0;font-size:12px;color:#8a8a8a;">Se o botão não funcionar, copie e cole este link no navegador:<br />${conviteLink}</p>`;
  return templateEmailWebrex(conteudo);
}

/**
 * E-mail de notificação (inscrição nova, falha de envio etc.) — direto e funcional.
 */
export function emailNotificacaoAdmin({ titulo, intro, campos = [], linkTexto, linkUrl }) {
  const linhas = campos
    .map(([label, valor]) => `<p style="margin:0 0 6px 0;font-family:${FONT};font-size:14px;line-height:1.6;"><span style="color:#8a8a8a;">${escapeHtml(label)}:</span> <span style="color:#e8e8e8;">${escapeHtml(valor)}</span></p>`)
    .join('');
  const introHtml = intro ? `<p style="margin:0 0 18px 0;">${escapeHtml(intro)}</p>` : '';
  const linkHtml = linkUrl ? `<p style="margin:20px 0 0 0;font-family:${FONT};font-size:14px;"><a href="${escapeHtml(linkUrl)}" style="color:#E24B4A;text-decoration:underline;">${escapeHtml(linkTexto || 'Acessar a Plataforma')}</a></p>` : '';
  return templateEmailWebrex(`
<p style="margin:0 0 18px 0;font-size:18px;font-weight:500;color:#ffffff;">${escapeHtml(titulo)}</p>
${introHtml}
${linhas}
${linkHtml}`);
}