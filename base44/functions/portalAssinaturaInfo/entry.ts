import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { resolverClientePortal, processoDoCliente, registrarAcessoPortal } from '../../shared/portalAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { portal_token, cpf, assinatura_id } = body || {};

    if (!assinatura_id) {
      return Response.json({ error: 'Assinatura não informada.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;
    const auth = await resolverClientePortal(sdk, portal_token, cpf);
    if (auth.error) return Response.json({ error: auth.error }, { status: auth.status });
    const cliente = auth.cliente;

    const assinaturas = await sdk.entities.AssinaturaDocumento.filter({ id: assinatura_id });
    const assinatura = assinaturas && assinaturas[0];
    const processo = assinatura ? await processoDoCliente(sdk, cliente, assinatura.processo_id) : null;
    if (!assinatura || !processo) {
      return Response.json({ error: 'Assinatura não encontrada.' }, { status: 404 });
    }

    const docs = assinatura.documento_id
      ? await sdk.entities.Documento.filter({ id: assinatura.documento_id })
      : [];
    const doc = docs && docs[0];

    // Arquivo privado: devolve URL assinada de curta duração para o cliente do portal
    let fileUrl = doc?.file_url || '';
    if (fileUrl && !/^https?:\/\//i.test(fileUrl)) {
      try {
        const { signed_url } = await sdk.integrations.Core.CreateFileSignedUrl({ file_uri: fileUrl, expires_in: 3600 });
        if (signed_url) fileUrl = signed_url;
      } catch (e) {
        console.error('[portalAssinaturaInfo] link assinado', e);
      }
    }

    await registrarAcessoPortal(sdk, req, { cliente, processoId: assinatura.processo_id, token: auth.token, acao: 'acesso_assinatura' });

    return Response.json({
      sucesso: true,
      assinatura: {
        id: assinatura.id,
        processo_id: assinatura.processo_id,
        documento_nome: doc?.nome || 'Documento',
        file_url: fileUrl,
        status: assinatura.status,
        assinado_em: assinatura.assinado_em,
        nome_assinante: assinatura.nome_assinante || '',
      },
      cliente: { nome: cliente.nome },
    });
  } catch (error) {
    return erroInterno('portalAssinaturaInfo', error);
  }
}