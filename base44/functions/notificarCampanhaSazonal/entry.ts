import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { templateEmailWebrex, textoParaHtml } from '../../shared/emailTemplateWebrex.ts';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    if (user.role !== 'admin' && user.role !== 'super_admin') {
      return Response.json({ error: 'Acesso restrito a administradores.' }, { status: 403 });
    }
    const sdk = base44.asServiceRole;

    const empresaId = user.empresa_id || user.id;
    const tenantFilter = {
      $or: [
        { empresa_id: empresaId },
        { created_by_id: empresaId },
      ],
    };

    const users = await sdk.entities.User.list();
    const admins = users.filter(u => (u.role === 'admin' || u.role === 'super_admin') && u.email);

    if (admins.length === 0) {
      return Response.json({ message: 'Nenhum administrador com e-mail encontrado.' });
    }

    const hoje = new Date().toISOString().slice(0, 10);

    const [campanhas, clientes, veiculos] = await Promise.all([
      sdk.entities.CampanhaSazonal.filter(tenantFilter).catch(() => []),
      sdk.entities.Cliente.filter(tenantFilter).catch(() => []),
      sdk.entities.Veiculo.filter(tenantFilter).catch(() => []),
    ]);

    // Apenas campanhas ativas e dentro do período
    const campanhasAtivas = (campanhas || []).filter(c =>
      c.ativa !== false &&
      c.data_inicio && c.data_fim &&
      c.data_inicio <= hoje && hoje <= c.data_fim
    );

    if (campanhasAtivas.length === 0) {
      return Response.json({ sucesso: true, message: 'Nenhuma campanha ativa no período.' });
    }

    const resultados = [];

    for (const campanha of campanhasAtivas) {
      // Determinar clientes elegíveis
      let elegiveis = [];
      if (campanha.criterio_filtro === 'veiculo_com_ipva_no_mes' && campanha.mes_referencia) {
        const mes = Number(campanha.mes_referencia);
        // Veículos cujo fim da placa (dígito) corresponda ao mês do IPVA (regra Detran)
        const clientesComVeiculoNoMes = new Set();
        (veiculos || []).forEach(v => {
          if (!v.placa) return;
          const ultimo = v.placa.replace(/\D/g, '').slice(-1);
          if (Number(ultimo) === mes) {
            clientesComVeiculoNoMes.add(v.cliente_id);
          }
        });
        elegiveis = (clientes || []).filter(c => clientesComVeiculoNoMes.has(c.id));
      } else {
        elegiveis = clientes || [];
      }

      // Agrupar por despachante (empresa_id da campanha)
      const eid = campanha.empresa_id || campanha.created_by_id || empresaId;
      const admin = admins.find(a => a.id === eid || a.empresa_id === eid);
      if (!admin || !admin.email) continue;

      let body = `Olá,\n\n`;
      body += `A campanha "${campanha.nome}" está ativa e você tem ${elegiveis.length} cliente(s) elegível(eis) para disparo.\n\n`;
      body += `📅 Período: ${campanha.data_inicio} a ${campanha.data_fim}\n`;
      body += `🎯 Critério: ${campanha.criterio_filtro === 'veiculo_com_ipva_no_mes' ? 'Veículos com IPVA no mês' : 'Todos os clientes'}\n\n`;
      body += `Acesse a Transmissão no WhatsApp para disparar as mensagens manualmente:\n`;
      body += `https://despachantewebrex.app/app/transmissao-whatsapp\n\n`;
      body += `Modelo sugerido:\n"${campanha.mensagem_template.slice(0, 200)}${campanha.mensagem_template.length > 200 ? '...' : ''}"\n\n`;
      body += `— DespachanteWebrex 🚗`;

      const subject = `📣 Campanha "${campanha.nome}": ${elegiveis.length} cliente(s) elegível(eis)`;

      try {
        await sdk.integrations.Core.SendEmail({
          to: admin.email,
          subject,
          html: templateEmailWebrex(textoParaHtml(body)),
          from_name: 'DespachanteWebrex',
        });

        // Atualiza último aviso (deduplica disparos repetidos na mesma semana — opcional)
        try {
          await sdk.entities.CampanhaSazonal.update(campanha.id, { ultimo_aviso: new Date().toISOString() });
        } catch { /* não bloqueia o fluxo */ }

        resultados.push({ campanha: campanha.nome, admin: admin.email, enviado: true, elegiveis: elegiveis.length });
      } catch (e) {
        resultados.push({ campanha: campanha.nome, admin: admin.email, enviado: false, erro: e.message });
      }
    }

    return Response.json({
      sucesso: true,
      campanhasAtivas: campanhasAtivas.length,
      notificacoesEnviadas: resultados,
    });
  } catch (error) {
    return Response.json({ error: 'Erro: ' + error.message }, { status: 500 });
  }
}