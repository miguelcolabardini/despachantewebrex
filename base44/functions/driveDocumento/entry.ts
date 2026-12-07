import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { erroInterno, empresaDoUsuario } from '../../shared/seguranca.ts';
import { criarContexto, carregarDocumento, compartilhar, revogar, vincular, excluir, listarLinks, listarTodos } from '../../shared/driveFluxos.ts';
import { enviarArquivo } from './upload.ts';

const CONNECTOR_ID = '6a6aa9d2226f2241245f80d7';
const LIMITE_CORPO = 14_200_000; // 10 MB em base64 + margem do JSON

async function tokenDrive(sdk) {
  try {
    const { accessToken } = await sdk.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
    return accessToken;
  } catch (e) {
    console.error('[driveDocumento] conexão', e?.message || e);
    return null;
  }
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    const sdk = base44.asServiceRole;
    const empresaId = empresaDoUsuario(user);
    const ctx = criarContexto({ sdk, user, empresaId, fetchFn: fetch, obterToken: () => tokenDrive(sdk) });

    // Recusa corpos grandes antes de ler o arquivo para a memória.
    if (Number(req.headers.get('content-length') || 0) > LIMITE_CORPO) {
      await ctx.log({ acao: 'upload_recusado_tamanho', status: 'erro', resultado: 'recusado', motivo: 'corpo_acima_limite' });
      return Response.json({ error: 'Arquivo excede o limite de 10 MB.', auditoria_ok: ctx.log.ok() }, { status: 413 });
    }

    const body = await req.json().catch(() => ({}));
    const responder = (r) => {
      const { http = 200, ...resto } = r;
      return Response.json({ ...resto, auditoria_ok: ctx.log.ok() }, { status: http });
    };
    const comDocumento = async (fn) => {
      const doc = await carregarDocumento(ctx, body.documento_id);
      if (!doc) return Response.json({ error: 'Documento não encontrado.' }, { status: body.documento_id ? 404 : 400 });
      return responder(await fn(doc));
    };

    switch (body.acao) {
      case 'status': {
        const t = await ctx.token();
        return Response.json({ conectado: !!t, email: t ? await ctx.conta() : '' });
      }
      case 'upload':
        return responder(await enviarArquivo(ctx, body));
      case 'vincular':
        return comDocumento((doc) => vincular(ctx, doc, body.drive_file_id));
      case 'compartilhar':
        return comDocumento((doc) => compartilhar(ctx, doc));
      case 'revogar':
        return comDocumento((doc) => revogar(ctx, doc));
      case 'listar_links':
        return responder({ sucesso: true, links: await listarLinks(ctx) });
      case 'excluir': {
        const ids = Array.isArray(body.documento_ids) ? body.documento_ids.filter(Boolean).slice(0, 100) : [];
        if (!ids.length) return Response.json({ error: 'Nenhum documento informado.' }, { status: 400 });
        const docs = await sdk.entities.Documento.filter({ id: { $in: ids } });
        return responder(await excluir(ctx, docs));
      }
      case 'excluir_todos':
        return responder(await excluir(ctx, await listarTodos(sdk.entities.Documento, { empresa_id: empresaId })));
      case 'excluir_por_processo': {
        if (!body.processo_id) return Response.json({ error: 'Processo não informado.' }, { status: 400 });
        const query = user.role === 'super_admin' ? { processo_id: body.processo_id } : { empresa_id: empresaId, processo_id: body.processo_id };
        return responder(await excluir(ctx, await listarTodos(sdk.entities.Documento, query)));
      }
      default:
        return Response.json({ error: 'Ação inválida.' }, { status: 400 });
    }
  } catch (error) {
    return erroInterno('driveDocumento', error);
  }
}