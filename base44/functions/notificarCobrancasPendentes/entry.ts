import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { templateEmailWebrex, textoParaHtml } from '../../shared/emailTemplateWebrex.ts';
import { erroInterno, empresaDoUsuario, ehAdministradorDaEmpresa, resolverDonos } from '../../shared/seguranca.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Acesso restrito ao administrador da empresa.' }, { status: 403 });
    }
    const sdk = base44.asServiceRole;

    // super_admin (rotina agendada) percorre todas as empresas; os demais, só a própria.
    const global = user.role === 'super_admin';
    const empresaId = empresaDoUsuario(user);
    const tenantFilter = global ? {} : {
      $or: [
        { empresa_id: empresaId },
        { created_by_id: empresaId },
      ],
    };

    // Buscar cobranças e clientes — filtrado pelo tenant do chamador
    const [cobrancas, clientes] = await Promise.all([
      sdk.entities.Cobranca.filter(tenantFilter, '-created_date', 1000).catch(() => []),
      sdk.entities.Cliente.filter(tenantFilter).catch(() => []),
    ]);

    const clienteMap = Object.fromEntries((clientes || []).map(c => [c.id, c.nome]));
    const hoje = new Date().toISOString().slice(0, 10);

    // Filtrar cobranças pendentes e vencidas
    const pendentes = (cobrancas || []).filter(c =>
      c.status === 'pendente' || c.status === 'vencido' ||
      (c.status === 'pendente' && (c.vencimento || '') < hoje)
    );

    if (pendentes.length === 0) {
      return Response.json({ sucesso: true, message: 'Nenhuma cobrança pendente no momento.' });
    }

    // Agrupar cobranças por empresa_id (fallback: created_by_id)
    const porEmpresa = {};
    pendentes.forEach(c => {
      const eid = c.empresa_id || c.created_by_id || 'sem_empresa';
      if (!porEmpresa[eid]) porEmpresa[eid] = [];
      porEmpresa[eid].push(c);
    });

    const resultados = [];
    // Destinatário: somente o dono de cada empresa (sobe do funcionário para o dono em registros antigos)
    const donos = await resolverDonos(sdk, Object.keys(porEmpresa));

    for (const [empresaId, cobsEmpresa] of Object.entries(porEmpresa)) {
      const admin = donos.get(empresaId);
      if (!admin) continue;

      const totalPendente = cobsEmpresa.reduce((acc, c) => acc + (c.valor || 0), 0);
      const vencidas = cobsEmpresa.filter(c => (c.vencimento || '') < hoje);
      const totalVencido = vencidas.reduce((acc, c) => acc + (c.valor || 0), 0);

      let body = `Olá,\n\n`;
      body += `Você possui ${cobsEmpresa.length} cobrança(s) pendente(s) no sistema DespachanteWebrex.\n\n`;
      body += `📊 RESUMO:\n`;
      body += `• Total pendente: R$ ${totalPendente.toFixed(2)}\n`;
      if (vencidas.length > 0) {
        body += `• Vencidas: ${vencidas.length} cobrança(s) — R$ ${totalVencido.toFixed(2)}\n`;
      }
      body += `\n📋 DETALHES:\n\n`;

      cobsEmpresa.slice(0, 30).forEach(c => {
        const vencido = (c.vencimento || '') < hoje ? ' ⚠️ VENCIDA' : '';
        body += `• Cliente: ${clienteMap[c.cliente_id] || '—'}\n`;
        body += `  Valor: R$ ${(c.valor || 0).toFixed(2)} | Vencimento: ${c.vencimento || '—'} | Status: ${c.status}${vencido}\n\n`;
      });

      if (cobsEmpresa.length > 30) {
        body += `... e mais ${cobsEmpresa.length - 30} cobrança(s).\n\n`;
      }

      body += `Acesse o sistema para gerenciar as cobranças:\n`;
      body += `https://despachantewebrex.app/app/financeiro\n\n`;
      body += `— DespachanteWebrex 🚗`;

      const subject = `⚠️ ${cobsEmpresa.length} Cobrança(s) Pendente(s) — R$ ${totalPendente.toFixed(2)}`;

      try {
        await sdk.integrations.Core.SendEmail({
          to: admin.email,
          subject,
          html: templateEmailWebrex(textoParaHtml(body)),
          from_name: 'DespachanteWebrex',
        });
        resultados.push({ admin: admin.email, empresa: empresaId, enviado: true, total: cobsEmpresa.length });
      } catch (e) {
        resultados.push({ admin: admin.email, empresa: empresaId, enviado: false, erro: e.message });
      }
    }

    return Response.json({
      sucesso: true,
      totalPendentes: pendentes.length,
      empresasNotificadas: resultados.filter(r => r.enviado).length,
      notificacoesEnviadas: resultados,
    });
  } catch (error) {
    return erroInterno('notificarCobrancasPendentes', error);
  }
}