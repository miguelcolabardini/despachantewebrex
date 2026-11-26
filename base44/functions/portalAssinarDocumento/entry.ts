import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { resolverClientePortal, processoDoCliente, registrarAcessoPortal } from '../../shared/portalAuth.ts';
import { erroInterno, ipDaRequisicao, sha256 } from '../../shared/seguranca.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    const body = await req.json().catch(() => ({}));
    const { assinatura_id, processo_id, nome, cpf, portal_token } = body || {};

    const nomeLimpo = String(nome || '').trim();
    if (!assinatura_id || !processo_id || !nomeLimpo) {
      return Response.json({ error: 'Informe seu nome completo para assinar.' }, { status: 400 });
    }
    if (nomeLimpo.length > 120) {
      return Response.json({ error: 'Nome muito longo (máximo 120 caracteres).' }, { status: 400 });
    }

    const auth = await resolverClientePortal(sdk, portal_token, cpf);
    if (auth.error) return Response.json({ error: auth.error }, { status: auth.status });
    const cliente = auth.cliente;

    const processo = await processoDoCliente(sdk, cliente, processo_id);
    const assinaturas = processo
      ? await sdk.entities.AssinaturaDocumento.filter({ id: assinatura_id, processo_id })
      : [];
    const assinatura = assinaturas && assinaturas[0];
    if (!processo || !assinatura) {
      return Response.json({ error: 'Solicitação de assinatura não encontrada.' }, { status: 404 });
    }

    if (assinatura.status !== 'pendente' && assinatura.status !== 'visualizado') {
      return Response.json({ error: 'Esta assinatura não está mais pendente.' }, { status: 400 });
    }

    const cpfLimpo = String(cpf).replace(/\D/g, '');
    const agora = new Date().toISOString();
    const ip = ipDaRequisicao(req);
    const userAgent = req.headers.get('user-agent') || 'desconhecido';

    const hashHex = await sha256(`${nomeLimpo}|${cpfLimpo}|${agora}|${ip}|${userAgent}|${assinatura_id}`);
    const evidencia = JSON.stringify({
      nome: nomeLimpo, cpf: cpfLimpo,
      data_hora: agora, ip, navegador: userAgent,
      hash_documento: hashHex,
    });

    await sdk.entities.AssinaturaDocumento.update(assinatura_id, {
      status: 'assinado',
      assinado_em: agora,
      ip_assinatura: ip,
      nome_assinante: nomeLimpo,
      cpf_assinante: cpfLimpo,
      evidencia,
    });

    await registrarAcessoPortal(sdk, req, { cliente, processoId: processo_id, token: auth.token, acao: 'assinatura_realizada' });

    try {
      await sdk.entities.HistoricoNotificacao.create({
        processo_id,
        cliente_id: cliente.id,
        empresa_id: processo.empresa_id || '',
        status_processo: 'assinatura_concluida',
        mensagem_enviada: `Assinatura do documento concluída por ${nomeLimpo} (CPF: ${cpfLimpo.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2')}).`,
        modo_envio: 'assisted',
        status_envio: 'enviado',
        data_envio: agora,
        enviado_por: 'Cliente (Portal)',
      });
    } catch (e) {
      console.error('[portalAssinarDocumento] notificação', e);
    }

    return Response.json({ sucesso: true, mensagem: 'Documento assinado com sucesso!' });
  } catch (error) {
    return erroInterno('portalAssinarDocumento', error);
  }
}