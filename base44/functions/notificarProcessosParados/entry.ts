import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { templateEmailWebrex, textoParaHtml } from '../../shared/emailTemplateWebrex.ts';

// Dias sem atualização para considerar um processo "parado". Ajuste fácil.
const DIAS_PARADO = 7;

const STATUS_LABELS = {
  aguardando_docs: 'Aguardando Documentos',
  em_andamento: 'Em Andamento',
  aguardando_taxas: 'Aguardando Taxas',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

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

    const [processos, clientes] = await Promise.all([
      sdk.entities.Processo.filter(tenantFilter, '-updated_date', 1000).catch(() => []),
      sdk.entities.Cliente.filter(tenantFilter).catch(() => []),
    ]);

    const clienteMap = Object.fromEntries((clientes || []).map(c => [c.id, c.nome]));
    const agora = Date.now();
    const limiteMs = DIAS_PARADO * 24 * 60 * 60 * 1000;

    const parados = (processos || []).filter(p =>
      p.status !== 'finalizado' &&
      p.status !== 'cancelado' &&
      p.updated_date &&
      (agora - new Date(p.updated_date).getTime()) >= limiteMs
    );

    if (parados.length === 0) {
      return Response.json({ sucesso: true, message: 'Nenhum processo parado no momento.' });
    }

    const porEmpresa = {};
    parados.forEach(p => {
      const eid = p.empresa_id || p.created_by_id || 'sem_empresa';
      if (!porEmpresa[eid]) porEmpresa[eid] = [];
      porEmpresa[eid].push(p);
    });

    const resultados = [];

    for (const [empresaIdKey, procsEmpresa] of Object.entries(porEmpresa)) {
      const admin = admins.find(a => a.id === empresaIdKey || a.empresa_id === empresaIdKey);
      if (!admin || !admin.email) continue;

      let body = `Olá,\n\n`;
      body += `Você possui ${procsEmpresa.length} processo(s) sem movimentação há mais de ${DIAS_PARADO} dia(s) no sistema DespachanteWebrex.\n\n`;
      body += `📋 DETALHES:\n\n`;

      procsEmpresa.slice(0, 30).forEach(p => {
        const dias = Math.floor((agora - new Date(p.updated_date).getTime()) / (24 * 60 * 60 * 1000));
        body += `• Nº ${p.numero || (p.id || '').slice(-6).toUpperCase()} — ${clienteMap[p.cliente_id] || p.nome_cliente || '—'}\n`;
        body += `  Status: ${STATUS_LABELS[p.status] || p.status} | Sem atualização há ${dias} dia(s)\n\n`;
      });

      if (procsEmpresa.length > 30) {
        body += `... e mais ${procsEmpresa.length - 30} processo(s).\n\n`;
      }

      body += `Acesse o sistema para dar andamento:\n`;
      body += `https://despachantewebrex.app/app/processos\n\n`;
      body += `— DespachanteWebrex 🚗`;

      const subject = `⏰ ${procsEmpresa.length} Processo(s) Parado(s) há mais de ${DIAS_PARADO} dia(s)`;

      try {
        await sdk.integrations.Core.SendEmail({
          to: admin.email,
          subject,
          html: templateEmailWebrex(textoParaHtml(body)),
          from_name: 'DespachanteWebrex',
        });
        resultados.push({ admin: admin.email, empresa: empresaIdKey, enviado: true, total: procsEmpresa.length });
      } catch (e) {
        resultados.push({ admin: admin.email, empresa: empresaIdKey, enviado: false, erro: e.message });
      }
    }

    return Response.json({
      sucesso: true,
      totalParados: parados.length,
      empresasNotificadas: resultados.filter(r => r.enviado).length,
      notificacoesEnviadas: resultados,
    });
  } catch (error) {
    return Response.json({ error: 'Erro: ' + error.message }, { status: 500 });
  }
}