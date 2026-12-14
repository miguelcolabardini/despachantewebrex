import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { emailCobrancasPendentes, formatarMoedaBR } from '../../shared/emailTemplateWebrex.ts';
import { hojeISO, ordenarPorAtraso, resumoCobrancas } from '../../shared/cobrancas.ts';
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
    const hoje = hojeISO();

    // Pendentes = status pendente ou vencido. A situação (vencida / a vencer /
    // sem vencimento) vem da regra única em shared/cobrancas.ts.
    const pendentes = (cobrancas || []).filter(c =>
      c.status === 'pendente' || c.status === 'vencido'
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

    // Interruptor "Lembrete de cobranças vencidas" definido pela própria empresa
    const configs = await sdk.entities.ConfiguracaoEmpresa
      .filter(global ? {} : tenantFilter, '-created_date', 500)
      .catch(() => []);
    const configPorEmpresa = Object.fromEntries(
      (configs || []).filter(c => c.empresa_id).map(c => [c.empresa_id, c])
    );

    for (const [empresaId, cobsEmpresa] of Object.entries(porEmpresa)) {
      // Destinatário: somente o administrador/dono desta empresa.
      const admin = donos.get(empresaId);
      if (!admin?.email) continue;

      if (configPorEmpresa[empresaId]?.automacao_cobrancas_ativa === false) {
        resultados.push({ empresa: empresaId, enviado: false, motivo: 'Automação desativada pela empresa' });
        continue;
      }

      // Apenas as cobranças desta empresa entram no e-mail dela.
      const resumo = resumoCobrancas(cobsEmpresa, hoje);
      const itens = ordenarPorAtraso(resumo.itens).map(c => ({
        cliente: clienteMap[c.cliente_id] || c.nome_cliente || '—',
        valor: Number(c.valor) || 0,
        vencimento: c.vencimento || '',
        situacao: c.situacao,
      }));

      const { html, text } = emailCobrancasPendentes({ nome: admin.full_name, resumo, cobrancas: itens });
      const subject = `Resumo de cobranças: ${resumo.itens.length} pendentes (${formatarMoedaBR(resumo.totalPendente)})`;

      try {
        await sdk.integrations.Core.SendEmail({
          to: admin.email,
          subject,
          html,
          text,
          category: 'transactional',
          from_name: 'DespachanteWebrex',
        });
        resultados.push({
          admin: admin.email,
          empresa: empresaId,
          enviado: true,
          total: resumo.itens.length,
          vencidas: resumo.vencidas.length,
          aVencer: resumo.aVencer.length,
          semVencimento: resumo.semVencimento.length,
        });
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