import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { erroInterno, ehAdministradorDaEmpresa } from '../../shared/seguranca.ts';
import { templateEmailWebrex, textoParaHtml } from '../../shared/emailTemplateWebrex.ts';
import { verificarBloqueio, registrarTentativa } from '../../shared/limiteTentativas.ts';

const HORA_MS = 60 * 60 * 1000;

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });
    if (!ehAdministradorDaEmpresa(user)) {
      return Response.json({ error: 'Acesso restrito ao administrador da empresa.' }, { status: 403 });
    }

    const empresaId = user.empresa_id || user.id;
    const sdk = base44.asServiceRole;

    const ctx = await verificarBloqueio(sdk, 'backup_empresa', empresaId);
    if (ctx.bloqueado) {
      return Response.json({ error: 'Já houve uma solicitação de backup nesta hora. Tente novamente mais tarde.' }, { status: 429 });
    }

    const ownerEmail = Deno.env.get("OWNER_EMAIL");
    if (!ownerEmail) {
      return Response.json({ error: 'Destinatário de backup não configurado.' }, { status: 500 });
    }

    const tenantFilter = {
      $or: [
        { empresa_id: empresaId },
        { created_by_id: empresaId },
      ],
    };

    const [clientes, veiculos, processos, cobrancas, documentos, orcamentos, agendamentos, leads] = await Promise.all([
      sdk.entities.Cliente.filter(tenantFilter).catch(() => []),
      sdk.entities.Veiculo.filter(tenantFilter).catch(() => []),
      sdk.entities.Processo.filter(tenantFilter, '-created_date', 500).catch(() => []),
      sdk.entities.Cobranca.filter(tenantFilter, '-created_date', 500).catch(() => []),
      sdk.entities.Documento.filter(tenantFilter).catch(() => []),
      sdk.entities.Orcamento.filter(tenantFilter).catch(() => []),
      sdk.entities.Agendamento.filter(tenantFilter).catch(() => []),
      sdk.entities.Lead.filter(tenantFilter).catch(() => []),
    ]);

    const total = clientes.length + veiculos.length + processos.length + cobrancas.length +
      documentos.length + orcamentos.length + agendamentos.length + leads.length;

    if (total === 0) {
      return Response.json({ sucesso: false, message: 'Não há dados para backup.' });
    }

    await registrarTentativa(sdk, ctx, 1, HORA_MS, HORA_MS);

    let body = `SOLICITAÇÃO DE BACKUP DE DADOS\n`;
    body += `================================\n\n`;
    body += `Empresa/Usuário: ${user.full_name || 'Sem nome'}\n`;
    body += `E-mail: ${user.email}\n`;
    body += `ID: ${user.id}\n`;
    body += `Empresa ID: ${empresaId}\n`;
    body += `Data da solicitação: ${new Date().toLocaleString('pt-BR')}\n`;
    body += `Total de registros: ${total}\n\n`;

    body += `RESUMO DE DADOS\n`;
    body += `----------------\n`;
    body += `• Clientes: ${clientes.length}\n`;
    body += `• Veículos: ${veiculos.length}\n`;
    body += `• Processos: ${processos.length}\n`;
    body += `• Cobranças: ${cobrancas.length}\n`;
    body += `• Documentos: ${documentos.length}\n`;
    body += `• Orçamentos: ${orcamentos.length}\n`;
    body += `• Agendamentos: ${agendamentos.length}\n`;
    body += `• Leads: ${leads.length}\n\n`;



    const subject = `Backup de Dados — ${user.full_name || user.email}`;

    await sdk.integrations.Core.SendEmail({
      to: ownerEmail,
      subject,
      html: templateEmailWebrex(textoParaHtml(body)),
      from_name: 'DespachanteWebrex',
    });

    await sdk.entities.LogAuditoria.create({
      categoria: 'lgpd',
      acao: 'backup_solicitado',
      descricao: 'Solicitação de backup enviada ao administrador da plataforma.',
      ator_id: user.id,
      ator_email: user.email,
      empresa_id: empresaId,
      data_hora: new Date().toISOString(),
    });

    return Response.json({
      sucesso: true,
      message: 'Backup solicitado e enviado para o administrador da plataforma.',
      total_registros: total,
    });
  } catch (error) {
    return erroInterno('solicitarBackup', error);
  }
}