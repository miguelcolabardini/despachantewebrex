import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const sdk = base44.asServiceRole;

    // Buscar administradores
    const users = await sdk.entities.User.list();
    const admins = users.filter(u => u.role === 'admin' && u.email);

    if (admins.length === 0) {
      return Response.json({ message: 'Nenhum administrador com e-mail encontrado.' });
    }

    // Buscar cobranças e clientes
    const [cobrancas, clientes] = await Promise.all([
      sdk.entities.Cobranca.list('-created_date', 500).catch(() => []),
      sdk.entities.Cliente.list().catch(() => []),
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

    const totalPendente = pendentes.reduce((acc, c) => acc + (c.valor || 0), 0);
    const vencidas = pendentes.filter(c => (c.vencimento || '') < hoje);
    const totalVencido = vencidas.reduce((acc, c) => acc + (c.valor || 0), 0);

    // Montar corpo do e-mail
    let body = `Olá,\n\n`;
    body += `Você possui ${pendentes.length} cobrança(s) pendente(s) no sistema DespachanteWebrex.\n\n`;
    body += `📊 RESUMO:\n`;
    body += `• Total pendente: R$ ${totalPendente.toFixed(2)}\n`;
    if (vencidas.length > 0) {
      body += `• Vencidas: ${vencidas.length} cobrança(s) — R$ ${totalVencido.toFixed(2)}\n`;
    }
    body += `\n📋 DETALHES:\n\n`;

    pendentes.slice(0, 30).forEach(c => {
      const vencido = (c.vencimento || '') < hoje ? ' ⚠️ VENCIDA' : '';
      body += `• Cliente: ${clienteMap[c.cliente_id] || '—'}\n`;
      body += `  Valor: R$ ${(c.valor || 0).toFixed(2)} | Vencimento: ${c.vencimento || '—'} | Status: ${c.status}${vencido}\n\n`;
    });

    if (pendentes.length > 30) {
      body += `... e mais ${pendentes.length - 30} cobrança(s).\n\n`;
    }

    body += `Acesse o sistema para gerenciar as cobranças:\n`;
    body += `https://despachantewebrex.app/app/financeiro\n\n`;
    body += `— DespachanteWebrex 🚗`;

    const subject = `⚠️ ${pendentes.length} Cobrança(s) Pendente(s) — R$ ${totalPendente.toFixed(2)}`;

    // Enviar e-mail para cada administrador
    const resultados = [];
    for (const admin of admins) {
      try {
        await sdk.integrations.Core.SendEmail({
          to: admin.email,
          subject,
          body,
          from_name: 'DespachanteWebrex',
        });
        resultados.push({ admin: admin.email, enviado: true });
      } catch (e) {
        resultados.push({ admin: admin.email, enviado: false, erro: e.message });
      }
    }

    return Response.json({
      sucesso: true,
      totalPendentes: pendentes.length,
      totalValor: totalPendente,
      totalVencidas: vencidas.length,
      notificacoesEnviadas: resultados,
    });
  } catch (error) {
    return Response.json({ error: 'Erro: ' + error.message }, { status: 500 });
  }
});