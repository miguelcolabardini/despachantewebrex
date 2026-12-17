import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { resolverClientePortal, registrarAcessoPortal } from '../../shared/portalAuth.ts';
import { erroInterno } from '../../shared/seguranca.ts';

const TIPOS_VALIDOS = ['reuniao', 'entrega', 'vistoria', 'prazo', 'outro'];

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { portal_token, cpf, action } = body || {};

    const sdk = base44.asServiceRole;
    const { cliente, token, error, status } = await resolverClientePortal(sdk, portal_token, cpf);
    if (error) {
      return Response.json({ error }, { status });
    }

    // Listar agendamentos do cliente
    if (!action || action === 'listar') {
      const agendamentos = await sdk.entities.Agendamento.filter({ cliente_id: cliente.id }, '-data_hora', 100).catch(() => []);
      await registrarAcessoPortal(sdk, req, { cliente, token, acao: 'consulta_agendamentos' });
      return Response.json({
        sucesso: true,
        agendamentos: (agendamentos || []).map(a => ({
          id: a.id,
          titulo: a.titulo || '',
          descricao: a.descricao || '',
          tipo: a.tipo || 'outro',
          data_hora: a.data_hora,
          concluido: a.concluido || false,
          origem: a.origem || 'interno',
        })),
      });
    }

    // Criar novo agendamento via portal
    if (action === 'criar') {
      const { titulo, tipo, data_hora, descricao } = body || {};
      if (!titulo || !data_hora) {
        return Response.json({ error: 'Título e data/hora são obrigatórios.' }, { status: 400 });
      }
      const data = new Date(data_hora);
      if (isNaN(data.getTime())) {
        return Response.json({ error: 'Data/hora inválida.' }, { status: 400 });
      }

      // Agendamento sem empresa não pode ser gravado (ficaria inacessível à empresa).
      if (!cliente.empresa_id) {
        return Response.json({
          error: 'Não é possível agendar: o cadastro deste cliente não está vinculado a uma empresa. Fale com o despachante.',
        }, { status: 400 });
      }

      const novo = await sdk.entities.Agendamento.create({
        empresa_id: cliente.empresa_id,
        cliente_id: cliente.id,
        titulo: String(titulo).slice(0, 120),
        descricao: descricao ? String(descricao).slice(0, 300) : '',
        tipo: TIPOS_VALIDOS.includes(tipo) ? tipo : 'outro',
        data_hora: data.toISOString(),
        concluido: false,
        origem: 'portal',
      });

      await registrarAcessoPortal(sdk, req, { cliente, token, acao: 'agendamento_criado' });
      return Response.json({ sucesso: true, agendamento: { id: novo.id } });
    }

    // Remarcar agendamento existente via portal
    if (action === 'remarcar') {
      const { agendamento_id, nova_data_hora } = body || {};
      if (!agendamento_id || !nova_data_hora) {
        return Response.json({ error: 'Agendamento e nova data/hora são obrigatórios.' }, { status: 400 });
      }

      const ag = await sdk.entities.Agendamento.get(agendamento_id).catch(() => null);
      if (!ag || ag.cliente_id !== cliente.id) {
        return Response.json({ error: 'Agendamento não encontrado.' }, { status: 404 });
      }
      if (ag.concluido) {
        return Response.json({ error: 'Este agendamento já foi concluído e não pode ser remarcado.' }, { status: 400 });
      }

      const data = new Date(nova_data_hora);
      if (isNaN(data.getTime())) {
        return Response.json({ error: 'Nova data/hora inválida.' }, { status: 400 });
      }

      await sdk.entities.Agendamento.update(agendamento_id, { data_hora: data.toISOString() });
      await registrarAcessoPortal(sdk, req, { cliente, token, acao: 'agendamento_remarcado' });
      return Response.json({ sucesso: true });
    }

    return Response.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    return erroInterno('portalAgendamentos', error);
  }
}