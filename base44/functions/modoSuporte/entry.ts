import { exigirSuperAdmin, registrarAuditoria } from '../../shared/plataformaAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

const MINUTOS = 30;

export default async function (req: Request) {
  try {
    const auth: any = await exigirSuperAdmin(req);
    if (auth.erro) return auth.erro;
    const sdk = auth.sdk;
    const user = auth.user;

    const body = await req.json().catch(() => ({}));
    const acao = String(body.acao || 'atual');

    if (acao === 'iniciar') {
      const empresaId = String(body.empresa_id || '').trim();
      const motivo = String(body.motivo || '').trim();

      if (!empresaId) return Response.json({ error: 'Selecione a empresa.' }, { status: 400 });
      if (motivo.length < 10) {
        return Response.json({ error: 'Descreva o motivo com pelo menos 10 caracteres.' }, { status: 400 });
      }

      const agora = new Date();
      const expira = new Date(agora.getTime() + MINUTOS * 60000);

      // Encerra acessos anteriores ainda abertos deste administrador
      const anteriores = await sdk.entities.AcessoSuporte.filter({ super_admin_id: user.id, ativo: true });
      for (const anterior of anteriores || []) {
        await sdk.entities.AcessoSuporte.update(anterior.id, {
          ativo: false,
          encerrado_em: agora.toISOString(),
        });
      }

      const acesso = await sdk.entities.AcessoSuporte.create({
        empresa_id: empresaId,
        empresa_nome: String(body.empresa_nome || '').trim(),
        motivo,
        super_admin_id: user.id,
        super_admin_email: user.email,
        iniciado_em: agora.toISOString(),
        expira_em: expira.toISOString(),
        ativo: true,
        consultas: [],
      });

      await registrarAuditoria(sdk, {
        categoria: 'suporte',
        acao: 'acesso_suporte_iniciado',
        descricao: `Modo suporte ativado por 30 minutos`,
        ator_id: user.id,
        ator_email: user.email,
        empresa_id: empresaId,
        empresa_nome: acesso.empresa_nome,
        motivo,
      });

      return Response.json({ acesso });
    }

    if (acao === 'encerrar') {
      const id = String(body.id || '');
      if (!id) return Response.json({ error: 'Sessão não informada.' }, { status: 400 });

      const acesso = await sdk.entities.AcessoSuporte.update(id, {
        ativo: false,
        encerrado_em: new Date().toISOString(),
      });

      await registrarAuditoria(sdk, {
        categoria: 'suporte',
        acao: 'acesso_suporte_encerrado',
        descricao: 'Modo suporte encerrado manualmente',
        ator_id: user.id,
        ator_email: user.email,
        empresa_id: acesso?.empresa_id,
        empresa_nome: acesso?.empresa_nome,
      });

      return Response.json({ acesso });
    }

    if (acao === 'registrar_consulta') {
      const id = String(body.id || '');
      if (!id) return Response.json({ error: 'Sessão não informada.' }, { status: 400 });
      const atual = await sdk.entities.AcessoSuporte.get(id);
      if (!atual || !atual.ativo || new Date(atual.expira_em) < new Date()) {
        return Response.json({ error: 'Sessão de suporte expirada.' }, { status: 403 });
      }
      const consultas = [...(atual.consultas || []), { em: new Date().toISOString(), recurso: String(body.recurso || 'consulta') }];
      const acesso = await sdk.entities.AcessoSuporte.update(id, { consultas });
      return Response.json({ acesso });
    }

    // Estado atual do modo suporte para este administrador
    const abertos = await sdk.entities.AcessoSuporte.filter({ super_admin_id: user.id, ativo: true });
    const agoraMs = Date.now();
    const validos: any[] = [];
    for (const item of abertos || []) {
      if (new Date(item.expira_em).getTime() > agoraMs) validos.push(item);
      else await sdk.entities.AcessoSuporte.update(item.id, { ativo: false, encerrado_em: new Date().toISOString() });
    }

    return Response.json({ acessos: validos });
  } catch (error) {
    return erroInterno('modoSuporte', error);
  }
}