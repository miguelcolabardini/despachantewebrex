import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { erroInterno } from '../../shared/seguranca.ts';
import { formatarMoedaBR, templateEmailWebrex, textoParaHtml } from '../../shared/emailTemplateWebrex.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    const empresaId = user.empresa_id || user.id;
    const sdk = base44.asServiceRole;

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

    body += `DETALHES — CLIENTES\n`;
    body += `-------------------\n`;
    clientes.forEach((c, i) => {
      body += `${i + 1}. ${c.nome || '—'} | CPF/CNPJ: ${c.cpf_cnpj || '—'} | Tel: ${c.telefone || '—'} | Email: ${c.email || '—'} | Ativo: ${c.ativo ? 'Sim' : 'Não'}\n`;
    });
    body += `\n`;

    body += `DETALHES — VEÍCULOS\n`;
    body += `-------------------\n`;
    veiculos.forEach((v, i) => {
      body += `${i + 1}. ${v.marca || ''} ${v.modelo || ''} ${v.ano || ''} | Placa: ${v.placa || '—'} | RENAVAM: ${v.renavam || '—'} | Chassi: ${v.chassi || '—'}\n`;
    });
    body += `\n`;

    body += `DETALHES — PROCESSOS\n`;
    body += `--------------------\n`;
    processos.forEach((p, i) => {
      body += `${i + 1}. Nº ${p.numero || '—'} | Status: ${p.status || '—'} | Valor: ${formatarMoedaBR(p.valor_cobrado)} | Prazo: ${p.prazo_estimado || '—'}\n`;
    });
    body += `\n`;

    body += `DETALHES — COBRANÇAS\n`;
    body += `--------------------\n`;
    cobrancas.forEach((c, i) => {
      body += `${i + 1}. ${c.descricao || '—'} | Valor: ${formatarMoedaBR(c.valor)} | Venc: ${c.vencimento || '—'} | Status: ${c.status || '—'}\n`;
    });
    body += `\n`;

    body += `DETALHES — ORÇAMENTOS\n`;
    body += `---------------------\n`;
    orcamentos.forEach((o, i) => {
      body += `${i + 1}. Nº ${o.numero_orcamento || '—'} | Cliente: ${o.nome_cliente || '—'} | Placa: ${o.placa || '—'} | Total: ${formatarMoedaBR(o.total)}\n`;
    });
    body += `\n`;

    body += `DETALHES — AGENDAMENTOS\n`;
    body += `-----------------------\n`;
    agendamentos.forEach((a, i) => {
      body += `${i + 1}. ${a.titulo || '—'} | Data: ${a.data_hora || '—'} | Tipo: ${a.tipo || '—'} | Concluído: ${a.concluido ? 'Sim' : 'Não'}\n`;
    });
    body += `\n`;

    body += `DETALHES — LEADS\n`;
    body += `----------------\n`;
    leads.forEach((l, i) => {
      body += `${i + 1}. ${l.nome || '—'} | Tel: ${l.telefone || '—'} | Status: ${l.status || '—'} | Origem: ${l.origem || '—'}\n`;
    });

    const subject = `Backup de Dados — ${user.full_name || user.email}`;

    await sdk.integrations.Core.SendEmail({
      to: ownerEmail,
      subject,
      html: templateEmailWebrex(textoParaHtml(body)),
      from_name: 'DespachanteWebrex',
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