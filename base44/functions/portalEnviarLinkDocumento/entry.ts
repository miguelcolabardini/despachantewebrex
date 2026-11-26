import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { resolverClientePortal, processoDoCliente, registrarAcessoPortal } from '../../shared/portalAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

const DOMINIOS_PERMITIDOS = [
  'drive.google.com', 'docs.google.com',
  'dropbox.com', 'dropboxusercontent.com',
  'onedrive.live.com', '1drv.ms', 'sharepoint.com',
];

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    const body = await req.json().catch(() => ({}));
    const { documento_id, processo_id, link_url, portal_token, cpf } = body || {};

    if (!documento_id || !processo_id || !link_url) {
      return Response.json({ error: 'Informe o documento e o link.' }, { status: 400 });
    }

    const link = String(link_url).trim();
    let host = '';
    try {
      const u = new URL(link);
      if (u.protocol !== 'https:') throw new Error('protocolo inválido');
      host = u.hostname.toLowerCase();
    } catch {
      return Response.json({ error: 'Link inválido. Cole um endereço completo (ex: https://drive.google.com/...).' }, { status: 400 });
    }
    // Apenas serviços de armazenamento conhecidos (evita links de phishing exibidos à equipe)
    const permitido = DOMINIOS_PERMITIDOS.some(d => host === d || host.endsWith('.' + d));
    if (!permitido) {
      return Response.json({ error: 'Envie um link do Google Drive, Dropbox ou OneDrive.' }, { status: 400 });
    }
    if (link.length > 2000) {
      return Response.json({ error: 'Link muito longo (máx 2000 caracteres).' }, { status: 400 });
    }

    const auth = await resolverClientePortal(sdk, portal_token, cpf);
    if (auth.error) return Response.json({ error: auth.error }, { status: auth.status });
    const cliente = auth.cliente;

    const processo = await processoDoCliente(sdk, cliente, processo_id);
    const docs = processo ? await sdk.entities.Documento.filter({ id: documento_id, processo_id }) : [];
    const doc = docs && docs[0];
    if (!processo || !doc) {
      return Response.json({ error: 'Documento não encontrado.' }, { status: 404 });
    }
    if (!['pendente', 'rejeitado'].includes(doc.status)) {
      return Response.json({ error: 'Documento não está pendente ou rejeitado.' }, { status: 400 });
    }

    await sdk.entities.Documento.update(documento_id, {
      status: 'enviado',
      file_url: link,
      enviado_em: new Date().toISOString(),
    });

    await registrarAcessoPortal(sdk, req, { cliente, processoId: processo_id, token: auth.token, acao: 'upload_documento' });

    try {
      await sdk.entities.HistoricoNotificacao.create({
        processo_id,
        cliente_id: cliente.id,
        empresa_id: processo.empresa_id || '',
        status_processo: 'documento_enviado',
        mensagem_enviada: `Documento "${doc.nome}" enviado pelo cliente via link externo no portal.`,
        modo_envio: 'assisted',
        status_envio: 'enviado',
        data_envio: new Date().toISOString(),
        enviado_por: 'Cliente (Portal)',
      });
    } catch (e) {
      console.error('[portalEnviarLinkDocumento] notificação', e);
    }

    return Response.json({ sucesso: true, file_url: link, mensagem: 'Link enviado com sucesso!' });
  } catch (error) {
    return erroInterno('portalEnviarLinkDocumento', error);
  }
}