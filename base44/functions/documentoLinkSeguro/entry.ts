import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { resolverClientePortal, processoDoCliente } from '../../shared/portalAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

const EXPIRA_SEGUNDOS = 300;

function ehPrivado(valor: string) {
  return !!valor && !/^https?:\/\//i.test(String(valor));
}

// Devolve uma URL assinada de curta duração para o arquivo do documento.
// Só responde a usuário autenticado da mesma empresa (RLS da entidade) ou
// a cliente do portal com token/CPF válido e vinculado ao processo.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { documento_id, portal_token, cpf } = body || {};

    if (!documento_id) {
      return Response.json({ error: 'Documento não informado.' }, { status: 400 });
    }

    const sdk = base44.asServiceRole;
    let doc = null;

    if (portal_token || cpf) {
      const auth = await resolverClientePortal(sdk, portal_token, cpf);
      if (auth.error) return Response.json({ error: auth.error }, { status: auth.status });

      const docs = await sdk.entities.Documento.filter({ id: documento_id });
      doc = docs && docs[0];
      const processo = doc ? await processoDoCliente(sdk, auth.cliente, doc.processo_id) : null;
      if (!doc || !processo) {
        return Response.json({ error: 'Documento não encontrado.' }, { status: 404 });
      }
    } else {
      const user = await base44.auth.me().catch(() => null);
      if (!user) {
        return Response.json({ error: 'Faça login para abrir o arquivo.' }, { status: 401 });
      }
      // Leitura com o token do usuário: o RLS limita aos documentos da empresa dele
      const docs = await base44.entities.Documento.filter({ id: documento_id });
      doc = docs && docs[0];
      if (!doc) {
        return Response.json({ error: 'Documento não encontrado.' }, { status: 404 });
      }
    }

    const valor = doc.file_url;
    if (!valor) {
      return Response.json({ error: 'Documento sem arquivo.' }, { status: 404 });
    }
    if (!ehPrivado(valor)) {
      return Response.json({ url: valor });
    }

    const { signed_url } = await sdk.integrations.Core.CreateFileSignedUrl({
      file_uri: valor,
      expires_in: EXPIRA_SEGUNDOS,
    });
    if (!signed_url) {
      return Response.json({ error: 'Não foi possível abrir o arquivo.' }, { status: 500 });
    }
    return Response.json({ url: signed_url });
  } catch (error) {
    return erroInterno('documentoLinkSeguro', error);
  }
}