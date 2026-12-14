// Base visual unica dos e-mails do DespachanteWebrex.
// Regras: apenas tabelas e estilos inline (Gmail/Outlook), largura maxima 600px,
// fundo escuro, azul tecnologico, sem emojis e sem a palavra "beta".

export const APP_URL = 'https://despachantewebrex.com';

export const LOGO_WEBEXPREX_URL = 'https://media.base44.com/images/public/6a2037effb4227d62f342e6a/85c441a3a_logo.png';

// Espelho dos dados de src/lib/empresa-legal.js (o backend nao importa arquivos de src).
// Ao alterar os dados oficiais, atualize os dois arquivos.
export const EMPRESA = {
  razao_social: '70.329.305 GABRIEL MOIA TEIXEIRA',
  nome_fantasia: 'DespachanteWebrex',
  cnpj: '70.329.305/0001-27',
  cidade: 'Andradas',
  uf: 'MG',
  email: 'webexprextechnology@gmail.com',
  site: APP_URL,
  whatsapp_exibicao: '+55 (35) 99102-6320',
};

export const IDENTIFICACAO_FORNECEDOR = `${EMPRESA.razao_social} · CNPJ ${EMPRESA.cnpj} · ${EMPRESA.cidade}/${EMPRESA.uf}`;

const FONT = 'Arial, Helvetica, sans-serif';
const COR_FUNDO = '#070b14';
const COR_SUPERFICIE = '#0b1424';
const COR_CARTAO = '#111c31';
const COR_BORDA = '#1e2d4a';
const COR_AZUL = '#2463eb';
const COR_AZUL_CLARO = '#93c5fd';
const COR_TEXTO = '#c7d2e3';
const COR_MUTED = '#7c8ba1';

export function escapeHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Remove quebras de linha e espacos repetidos (para assunto e nome).
export function limparLinha(texto) {
  return String(texto ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function formatarMoedaBR(valor) {
  const n = Number(valor);
  const seguro = Number.isFinite(n) ? n : 0;
  return 'R$ ' + seguro.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatarDataBR(data) {
  const s = String(data || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '—';
  const [ano, mes, dia] = s.split('-');
  return `${dia}/${mes}/${ano}`;
}

export function formatarDataHoraBR(data = new Date()) {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(data instanceof Date ? data : new Date(data));
  } catch {
    return '';
  }
}

/**
 * Template-base: cabecalho com logo e nome, faixa azul, corpo e rodape
 * com a identificacao da empresa.
 */
export function templateEmailWebrex(conteudoHtml, opcoes = {}) {
  const preheader = opcoes.preheader ? `<div style="display:none;font-size:1px;color:${COR_FUNDO};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(opcoes.preheader)}</div>` : '';
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="dark" />
<title>${escapeHtml(opcoes.titulo || 'DespachanteWebrex')}</title>
<style>
  @media only screen and (max-width:480px){
    .wrap{width:100% !important;}
    .px{padding-left:18px !important;padding-right:18px !important;}
    .card{display:block !important;width:100% !important;padding:0 0 8px 0 !important;}
    .col{display:block !important;width:100% !important;}
    .titulo{font-size:20px !important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${COR_FUNDO};">
${preheader}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COR_FUNDO};">
<tr>
<td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" class="wrap" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:${COR_SUPERFICIE};border:1px solid ${COR_BORDA};border-radius:12px;">
<tr>
<td class="px" style="padding:24px 32px 18px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
<tr>
<td width="40" valign="middle"><img src="${LOGO_WEBEXPREX_URL}" width="36" height="36" alt="DespachanteWebrex" style="display:block;border:0;border-radius:8px;" /></td>
<td valign="middle" style="padding-left:12px;font-family:${FONT};font-size:17px;font-weight:bold;color:#ffffff;">DespachanteWebrex</td>
</tr>
</table>
</td>
</tr>
<tr><td style="height:3px;background-color:${COR_AZUL};font-size:0;line-height:0;">&nbsp;</td></tr>
<tr>
<td class="px" style="padding:28px 32px;font-family:${FONT};font-size:14px;line-height:1.6;color:${COR_TEXTO};">
${conteudoHtml}
</td>
</tr>
<tr>
<td class="px" style="padding:20px 32px 24px 32px;border-top:1px solid ${COR_BORDA};background-color:${COR_FUNDO};">
<p style="margin:0 0 4px 0;font-family:${FONT};font-size:12px;font-weight:bold;color:#ffffff;">${escapeHtml(EMPRESA.nome_fantasia)}</p>
<p style="margin:0 0 4px 0;font-family:${FONT};font-size:11px;line-height:1.6;color:${COR_MUTED};">${escapeHtml(IDENTIFICACAO_FORNECEDOR)}</p>
<p style="margin:0;font-family:${FONT};font-size:11px;line-height:1.6;color:${COR_MUTED};"><a href="${APP_URL}" style="color:${COR_AZUL_CLARO};text-decoration:none;">despachantewebrex.com</a></p>
</td>
</tr>
</table>
</td>
</tr>
</table>
</body>
</html>`;
}

/** Botao principal (azul). */
export function botaoEmail(texto, href) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0 0;">
<tr>
<td align="center" bgcolor="${COR_AZUL}" style="background-color:${COR_AZUL};border-radius:8px;">
<a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(texto)}</a>
</td>
</tr>
</table>`;
}

function cartaoResumo(rotulo, valor, corValor) {
  return `<td class="card" width="33.33%" valign="top" style="padding:0 4px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COR_CARTAO};border:1px solid ${COR_BORDA};border-radius:10px;">
<tr>
<td style="padding:14px;">
<p style="margin:0 0 6px 0;font-family:${FONT};font-size:11px;letter-spacing:0.6px;text-transform:uppercase;color:${COR_MUTED};">${escapeHtml(rotulo)}</p>
<p style="margin:0;font-family:${FONT};font-size:17px;font-weight:bold;color:${corValor};">${escapeHtml(valor)}</p>
</td>
</tr>
</table>
</td>`;
}

function etiquetaSituacao(situacao) {
  const mapa = {
    vencida: { texto: 'Vencida', bg: '#7f1d1d', cor: '#fecaca' },
    a_vencer: { texto: 'A vencer', bg: '#1e3a8a', cor: '#bfdbfe' },
    sem_vencimento: { texto: 'Sem vencimento', bg: '#334155', cor: '#cbd5e1' },
  };
  const e = mapa[situacao] || mapa.sem_vencimento;
  return `<span style="display:inline-block;padding:3px 9px;border-radius:999px;background-color:${e.bg};color:${e.cor};font-family:${FONT};font-size:11px;font-weight:bold;white-space:nowrap;">${e.texto}</span>`;
}

/** Corpo de e-mail: titulo + intro em paragrafos. */
export function paragrafo(texto) {
  return `<p style="margin:0 0 14px 0;">${escapeHtml(texto)}</p>`;
}

/**
 * Resumo diario de cobrancas pendentes.
 * `cobrancas` deve vir ja ordenada (mais atrasada primeiro) e com `situacao`.
 */
export function emailCobrancasPendentes({ nome, resumo, cobrancas }) {
  const total = formatarMoedaBR(resumo.totalPendente);
  const qtdVencidas = resumo.vencidas.length;
  const qtdAVencer = resumo.aVencer.length + resumo.semVencimento.length;
  const qtdTotal = resumo.itens.length;
  const itens = (cobrancas || []).slice(0, 10);
  const restantes = qtdTotal - itens.length;

  const linhas = itens.map((c) => `<tr>
<td style="padding:10px 8px 10px 0;border-bottom:1px solid ${COR_BORDA};font-family:${FONT};font-size:12px;color:#ffffff;">${escapeHtml(c.cliente || '—')}</td>
<td style="padding:10px 8px 10px 0;border-bottom:1px solid ${COR_BORDA};font-family:${FONT};font-size:12px;color:${COR_TEXTO};white-space:nowrap;">${escapeHtml(formatarMoedaBR(c.valor))}</td>
<td style="padding:10px 8px 10px 0;border-bottom:1px solid ${COR_BORDA};font-family:${FONT};font-size:12px;color:${COR_TEXTO};white-space:nowrap;">${escapeHtml(c.vencimento ? formatarDataBR(c.vencimento) : '—')}</td>
<td style="padding:10px 0;border-bottom:1px solid ${COR_BORDA};">${etiquetaSituacao(c.situacao)}</td>
</tr>`).join('');

  const conteudo = `
<p class="titulo" style="margin:0 0 8px 0;font-family:${FONT};font-size:22px;font-weight:bold;color:#ffffff;">Resumo de cobranças pendentes</p>
<p style="margin:0 0 20px 0;font-family:${FONT};font-size:14px;color:${COR_TEXTO};">Olá${nome ? ', ' + escapeHtml(limparLinha(nome)) : ''}! Você possui <strong style="color:#ffffff;">${qtdTotal} cobrança(s) pendente(s)</strong> no DespachanteWebrex.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px 0;">
<tr>
${cartaoResumo('Total pendente', total, '#ffffff')}
${cartaoResumo('Vencidas', `${qtdVencidas} · ${formatarMoedaBR(resumo.totalVencido)}`, '#fca5a5')}
${cartaoResumo('A vencer', `${qtdAVencer} · ${formatarMoedaBR(resumo.totalAVencer)}`, COR_AZUL_CLARO)}
</tr>
</table>
${resumo.semVencimento.length > 0 ? `<p style="margin:0 0 22px 0;font-family:${FONT};font-size:11px;color:${COR_MUTED};">${resumo.semVencimento.length} cobrança(s) sem data de vencimento — não são consideradas vencidas.</p>` : '<p style="margin:0 0 22px 0;font-size:0;line-height:0;">&nbsp;</p>'}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
<tr>
<th align="left" style="padding:0 8px 8px 0;font-family:${FONT};font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:${COR_MUTED};">Cliente</th>
<th align="left" style="padding:0 8px 8px 0;font-family:${FONT};font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:${COR_MUTED};">Valor</th>
<th align="left" style="padding:0 8px 8px 0;font-family:${FONT};font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:${COR_MUTED};">Vencimento</th>
<th align="left" style="padding:0 0 8px 0;font-family:${FONT};font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:${COR_MUTED};">Situação</th>
</tr>
${linhas}
</table>
${restantes > 0 ? `<p style="margin:14px 0 0 0;font-family:${FONT};font-size:12px;color:${COR_MUTED};">e mais ${restantes} cobrança(s)</p>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">
<tr><td>${botaoEmail('Abrir financeiro', `${APP_URL}/app/financeiro`)}</td></tr>
</table>`;

  const texto = [
    `Olá${nome ? ', ' + limparLinha(nome) : ''}!`,
    '',
    `Você possui ${qtdTotal} cobrança(s) pendente(s) no DespachanteWebrex.`,
    '',
    `Total pendente: ${total}`,
    `Vencidas: ${qtdVencidas} — ${formatarMoedaBR(resumo.totalVencido)}`,
    `A vencer: ${qtdAVencer} — ${formatarMoedaBR(resumo.totalAVencer)}`,
    resumo.semVencimento.length > 0 ? `${resumo.semVencimento.length} cobrança(s) sem data de vencimento (não são vencidas).` : '',
    '',
    'Cliente | Valor | Vencimento | Situação',
    ...itens.map((c) => `${c.cliente || '—'} | ${formatarMoedaBR(c.valor)} | ${c.vencimento ? formatarDataBR(c.vencimento) : '—'} | ${c.situacao === 'vencida' ? 'Vencida' : c.situacao === 'a_vencer' ? 'A vencer' : 'Sem vencimento'}`),
    restantes > 0 ? `e mais ${restantes} cobrança(s)` : '',
    '',
    `Abrir financeiro: ${APP_URL}/app/financeiro`,
    '',
    EMPRESA.nome_fantasia,
    IDENTIFICACAO_FORNECEDOR,
  ].filter((l) => l !== '').join('\n');

  return {
    html: templateEmailWebrex(conteudo, { titulo: 'Resumo de cobranças pendentes', preheader: `${qtdTotal} cobrança(s) pendente(s) — ${total}` }),
    text: texto,
  };
}

/** Aviso interno do formulario de contato do site. */
export function emailContato({ nome, email, assunto, mensagem, dataHora }) {
  const nomeLimpo = limparLinha(nome) || '—';
  const assuntoLimpo = limparLinha(assunto) || 'sem assunto';
  const emailLimpo = limparLinha(email);
  const mailto = `mailto:${encodeURIComponent(emailLimpo)}?subject=${encodeURIComponent('Re: ' + assuntoLimpo)}`;

  const linha = (rotulo, valor) => `<tr>
<td valign="top" style="padding:0 12px 10px 0;font-family:${FONT};font-size:12px;color:${COR_MUTED};white-space:nowrap;">${escapeHtml(rotulo)}</td>
<td valign="top" style="padding:0 0 10px 0;font-family:${FONT};font-size:13px;color:#ffffff;word-break:break-word;">${escapeHtml(valor)}</td>
</tr>`;

  const conteudo = `
<p class="titulo" style="margin:0 0 8px 0;font-family:${FONT};font-size:22px;font-weight:bold;color:#ffffff;">Nova mensagem pelo formulário de contato</p>
<p style="margin:0 0 20px 0;font-family:${FONT};font-size:14px;color:${COR_TEXTO};">Recebemos uma mensagem pelo site do DespachanteWebrex.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px 0;">
${linha('Nome', nomeLimpo)}
${linha('E-mail', emailLimpo)}
${linha('Assunto', assuntoLimpo)}
${linha('Data e hora', dataHora)}
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COR_CARTAO};border:1px solid ${COR_BORDA};border-left:3px solid ${COR_AZUL};border-radius:10px;">
<tr>
<td style="padding:16px;font-family:${FONT};font-size:13px;line-height:1.7;color:${COR_TEXTO};white-space:pre-wrap;word-break:break-word;">${escapeHtml(mensagem)}</td>
</tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;">
<tr><td>${botaoEmail('Responder por e-mail', mailto)}</td></tr>
</table>`;

  return templateEmailWebrex(conteudo, { titulo: 'Nova mensagem pelo formulário de contato', preheader: assuntoLimpo });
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

/** E-mail de convite de acesso antecipado. */
export function emailConviteBeta({ nome, conviteLink }) {
  const conteudo = `
<p class="titulo" style="margin:0 0 18px 0;font-family:${FONT};font-size:20px;font-weight:bold;color:#ffffff;">Seu acesso Premium de 7 dias grátis está liberado</p>
<p style="margin:0 0 14px 0;">Olá${nome ? ', ' + escapeHtml(limparLinha(nome)) : ''}!</p>
<p style="margin:0 0 24px 0;">Sua inscrição no acesso antecipado foi aprovada. Ao aceitar o convite, você ganha <strong style="color:#ffffff;">7 dias grátis</strong> do plano Premium, sem cartão de crédito. Crie sua conta pelo botão abaixo e comece agora.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COR_CARTAO};border:1px solid ${COR_BORDA};border-radius:10px;">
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
].map((t) => `<p style="margin:0 0 6px 0;font-family:${FONT};font-size:13px;line-height:1.6;color:${COR_TEXTO};">&bull; ${t}</p>`).join('')}
</td>
</tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">
<tr><td>${botaoEmail('Acessar meu convite', conviteLink)}</td></tr>
</table>
<p style="margin:18px 0 0 0;font-family:${FONT};font-size:12px;color:${COR_MUTED};">Se o botão não funcionar, copie e cole este link no navegador:<br /><span style="word-break:break-all;color:${COR_AZUL_CLARO};">${escapeHtml(conviteLink)}</span></p>`;
  return templateEmailWebrex(conteudo, { titulo: 'Seu acesso Premium de 7 dias grátis está liberado' });
}

/** E-mail de notificação administrativa (inscrição nova, falha de envio, pagamento etc.). */
export function emailNotificacaoAdmin({ titulo, intro, campos = [], linkTexto, linkUrl }) {
  const linhas = campos
    .map(([label, valor]) => `<tr>
<td valign="top" style="padding:0 12px 8px 0;font-family:${FONT};font-size:12px;color:${COR_MUTED};white-space:nowrap;">${escapeHtml(label)}</td>
<td valign="top" style="padding:0 0 8px 0;font-family:${FONT};font-size:13px;color:#ffffff;word-break:break-word;">${escapeHtml(valor)}</td>
</tr>`)
    .join('');
  const introHtml = intro ? `<p style="margin:0 0 18px 0;">${escapeHtml(intro)}</p>` : '';
  const camposHtml = linhas ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px 0;">${linhas}</table>` : '';
  const linkHtml = linkUrl
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;"><tr><td>${botaoEmail(linkTexto || 'Acessar a plataforma', linkUrl)}</td></tr></table>`
    : '';
  return templateEmailWebrex(`
<p class="titulo" style="margin:0 0 18px 0;font-family:${FONT};font-size:20px;font-weight:bold;color:#ffffff;">${escapeHtml(titulo)}</p>
${introHtml}
${camposHtml}
${linkHtml}`, { titulo });
}