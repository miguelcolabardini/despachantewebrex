import { exigirSuperAdmin, registrarAuditoria } from '../../shared/plataformaAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

const PRAZO_DIAS = 15;

function protocolo() {
  const agora = new Date();
  const stamp = `${agora.getFullYear()}${String(agora.getMonth() + 1).padStart(2, '0')}${String(agora.getDate()).padStart(2, '0')}`;
  const aleatorio = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `LGPD-${stamp}-${aleatorio}`;
}

export default async function (req: Request) {
  try {
    const auth: any = await exigirSuperAdmin(req);
    if (auth.erro) return auth.erro;
    const sdk = auth.sdk;
    const user = auth.user;

    const body = await req.json().catch(() => ({}));
    const acao = String(body.acao || '');

    if (acao === 'criar_solicitacao') {
      const tipo = String(body.tipo || '');
      const titularNome = String(body.titular_nome || '').trim();
      if (!['acesso', 'correcao', 'exclusao', 'portabilidade'].includes(tipo)) {
        return Response.json({ error: 'Tipo de solicitação inválido.' }, { status: 400 });
      }
      if (!titularNome) return Response.json({ error: 'Informe o nome do titular.' }, { status: 400 });

      const dataSolicitacao = body.data_solicitacao || new Date().toISOString().slice(0, 10);
      const prazo = new Date(`${dataSolicitacao}T12:00:00`);
      prazo.setDate(prazo.getDate() + PRAZO_DIAS);

      const registro = await sdk.entities.SolicitacaoLGPD.create({
        protocolo: protocolo(),
        tipo,
        titular_nome: titularNome,
        titular_email: String(body.titular_email || '').trim(),
        empresa_id: String(body.empresa_id || '').trim(),
        empresa_nome: String(body.empresa_nome || '').trim(),
        descricao: String(body.descricao || '').trim(),
        status: 'recebida',
        data_solicitacao: dataSolicitacao,
        prazo: prazo.toISOString().slice(0, 10),
      });

      await registrarAuditoria(sdk, {
        categoria: 'lgpd',
        acao: 'solicitacao_criada',
        descricao: `Solicitação ${registro.protocolo} (${tipo}) registrada`,
        ator_id: user.id,
        ator_email: user.email,
        empresa_id: registro.empresa_id,
        empresa_nome: registro.empresa_nome,
      });

      return Response.json({ solicitacao: registro });
    }

    if (acao === 'atualizar_solicitacao') {
      const id = String(body.id || '');
      if (!id) return Response.json({ error: 'Registro não informado.' }, { status: 400 });
      const status = String(body.status || '');
      if (!['recebida', 'em_analise', 'concluida', 'recusada'].includes(status)) {
        return Response.json({ error: 'Status inválido.' }, { status: 400 });
      }
      const dados: any = { status, resposta: String(body.resposta || '').trim() };
      if (status === 'concluida' || status === 'recusada') dados.concluida_em = new Date().toISOString();
      const atualizado = await sdk.entities.SolicitacaoLGPD.update(id, dados);

      await registrarAuditoria(sdk, {
        categoria: 'lgpd',
        acao: 'solicitacao_atualizada',
        descricao: `Solicitação ${atualizado?.protocolo || id} marcada como ${status}`,
        ator_id: user.id,
        ator_email: user.email,
        empresa_id: atualizado?.empresa_id,
        empresa_nome: atualizado?.empresa_nome,
      });

      return Response.json({ solicitacao: atualizado });
    }

    if (acao === 'criar_incidente') {
      const descricao = String(body.descricao || '').trim();
      if (descricao.length < 10) {
        return Response.json({ error: 'Descreva o incidente com pelo menos 10 caracteres.' }, { status: 400 });
      }
      const registro = await sdk.entities.IncidenteLGPD.create({
        data_ocorrencia: body.data_ocorrencia || new Date().toISOString().slice(0, 10),
        descricao,
        dados_afetados: String(body.dados_afetados || '').trim(),
        medidas: String(body.medidas || '').trim(),
        status: 'aberto',
        notificado_anpd: body.notificado_anpd === true,
        registrado_por: user.email,
      });

      await registrarAuditoria(sdk, {
        categoria: 'lgpd',
        acao: 'incidente_registrado',
        descricao: 'Incidente de segurança registrado',
        ator_id: user.id,
        ator_email: user.email,
      });

      return Response.json({ incidente: registro });
    }

    if (acao === 'atualizar_incidente') {
      const id = String(body.id || '');
      const status = String(body.status || '');
      if (!id || !['aberto', 'contido', 'encerrado'].includes(status)) {
        return Response.json({ error: 'Dados inválidos.' }, { status: 400 });
      }
      const dados: any = { status };
      if (body.medidas !== undefined) dados.medidas = String(body.medidas || '').trim();
      if (body.notificado_anpd !== undefined) dados.notificado_anpd = body.notificado_anpd === true;
      const atualizado = await sdk.entities.IncidenteLGPD.update(id, dados);

      await registrarAuditoria(sdk, {
        categoria: 'lgpd',
        acao: 'incidente_atualizado',
        descricao: `Incidente marcado como ${status}`,
        ator_id: user.id,
        ator_email: user.email,
      });

      return Response.json({ incidente: atualizado });
    }

    return Response.json({ error: 'Ação não reconhecida.' }, { status: 400 });
  } catch (error) {
    return erroInterno('gerenciarLGPD', error);
  }
}