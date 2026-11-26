import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { emailNotificacaoAdmin } from '../../shared/emailTemplateWebrex.ts';
import { erroInterno, ipDaRequisicao, validarEmail, validarCPF, validarCNPJ } from '../../shared/seguranca.ts';
import { verificarBloqueio, registrarTentativa } from '../../shared/limiteTentativas.ts';

export const VERSAO_TERMOS = '2026-11-26';
const HORA_MS = 60 * 60 * 1000;
const MSG_DUPLICADA = 'Já existe uma inscrição ativa para estes dados. Aguarde nosso retorno por e-mail.';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const {
      nome_completo, nome_empresa, email, telefone,
      tipo_documento, documento, instagram_usuario, confirmou_seguir_instagram,
      aceitou_termos, website,
    } = body || {};

    // Campo invisível (honeypot): robôs preenchem, pessoas não. Responde sucesso sem gravar.
    if (website) return Response.json({ success: true });

    const nome = String(nome_completo || '').trim();
    const empresa = String(nome_empresa || '').trim();
    const emailLimpo = String(email || '').trim().toLowerCase();
    const tel = String(telefone || '').trim();
    const docLimpo = String(documento || '').replace(/\D/g, '');
    const insta = String(instagram_usuario || '').trim().slice(0, 60);

    if (!nome || !empresa || !emailLimpo || !tel || !tipo_documento || !docLimpo) {
      return Response.json({ error: 'Preencha todos os campos obrigatórios.' }, { status: 400 });
    }
    if (nome.length > 120 || empresa.length > 120 || tel.length > 20) {
      return Response.json({ error: 'Nome e empresa aceitam até 120 caracteres; telefone, até 20.' }, { status: 400 });
    }
    if (!validarEmail(emailLimpo)) {
      return Response.json({ error: 'Informe um e-mail válido.' }, { status: 400 });
    }
    const telDigitos = tel.replace(/\D/g, '');
    if (telDigitos.length < 10 || telDigitos.length > 13) {
      return Response.json({ error: 'Informe um telefone válido com DDD.' }, { status: 400 });
    }
    if (!['cpf', 'cnpj'].includes(tipo_documento)) {
      return Response.json({ error: 'Tipo de documento inválido.' }, { status: 400 });
    }
    const docValido = tipo_documento === 'cpf' ? validarCPF(docLimpo) : validarCNPJ(docLimpo);
    if (!docValido) {
      return Response.json({ error: tipo_documento === 'cpf' ? 'CPF inválido.' : 'CNPJ inválido.' }, { status: 400 });
    }
    if (confirmou_seguir_instagram !== true) {
      return Response.json({ error: 'Confirme que segue nosso Instagram para participar.' }, { status: 400 });
    }
    if (aceitou_termos !== true) {
      return Response.json({ error: 'É necessário aceitar os Termos de Uso e a Política de Privacidade.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;

    // Limite: 5 envios por IP por hora
    const ctxIp = await verificarBloqueio(sdk, 'inscricao_ip', ipDaRequisicao(req));
    if (ctxIp.bloqueado) {
      return Response.json({ error: 'Muitas tentativas. Tente novamente em uma hora.' }, { status: 429 });
    }
    await registrarTentativa(sdk, ctxIp, 5, HORA_MS, HORA_MS);

    // Duplicidade: documento já convidado, ou inscrição ativa com o mesmo documento ou e-mail
    const [convites, porDocumento, porEmail] = await Promise.all([
      sdk.entities.ConviteBeta.filter({ documento: docLimpo }),
      sdk.entities.InscricaoBeta.filter({ documento: docLimpo }),
      sdk.entities.InscricaoBeta.filter({ email: emailLimpo }),
    ]);
    const ativa = (lista) => (lista || []).some(i => i.status && i.status !== 'rejeitado');
    if ((convites && convites.length > 0) || ativa(porDocumento) || ativa(porEmail)) {
      return Response.json({ error: MSG_DUPLICADA }, { status: 400 });
    }

    const agora = new Date().toISOString();
    await sdk.entities.InscricaoBeta.create({
      nome_completo: nome,
      nome_empresa: empresa,
      email: emailLimpo,
      telefone: tel,
      tipo_documento,
      documento: docLimpo,
      instagram_usuario: insta,
      confirmou_seguir_instagram: true,
      aceitou_termos: true,
      aceitou_termos_em: agora,
      versao_termos: VERSAO_TERMOS,
      status: 'pendente',
      criado_em: agora,
    });

    const ownerEmail = Deno.env.get('OWNER_EMAIL');
    if (ownerEmail) {
      try {
        await sdk.integrations.Core.SendEmail({
          to: ownerEmail,
          subject: `Nova inscrição Beta — ${empresa}`,
          html: emailNotificacaoAdmin({
            titulo: 'Nova inscrição Beta recebida',
            intro: 'Uma nova inscrição no programa Beta chegou pela landing page. Analise e aprove na Plataforma.',
            campos: [
              ['Nome', nome],
              ['Empresa', empresa],
              ['E-mail', emailLimpo],
              ['Telefone', tel],
              [`Documento (${tipo_documento.toUpperCase()})`, docLimpo],
            ],
            linkTexto: 'Acessar a Plataforma',
            linkUrl: `${req.headers.get('x-base44-app-url') || 'https://despacha-flow-pro.base44.app'}/platform/inscricoes`,
          }),
        });
      } catch (e) {
        console.error('[inscreverBeta] e-mail ao dono da plataforma', e);
      }
    }

    return Response.json({ success: true });
  } catch (error) {
    return erroInterno('inscreverBeta', error);
  }
}