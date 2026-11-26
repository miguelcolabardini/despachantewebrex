import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { erroInterno } from '../../shared/seguranca.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Não autorizado.' }, { status: 401 });

    const body = await req.json();
    const { pergunta } = body || {};

    if (!pergunta) return Response.json({ error: 'Pergunta é obrigatória.' }, { status: 400 });

    const sdk = base44.asServiceRole;

    // Filtro multi-tenant
    const empresaId = user.empresa_id || user.id;
    const tenantFilter = {
      $or: [
        { empresa_id: empresaId },
        { created_by_id: empresaId },
      ],
    };

    const [processos, clientes, cobrancas, documentos, notificacoes, assinaturas, tiposServico] = await Promise.all([
      sdk.entities.Processo.filter(tenantFilter, '-created_date', 500).catch(() => []),
      sdk.entities.Cliente.filter(tenantFilter).catch(() => []),
      sdk.entities.Cobranca.filter(tenantFilter, '-created_date', 500).catch(() => []),
      sdk.entities.Documento.filter(tenantFilter, '-created_date', 500).catch(() => []),
      sdk.entities.HistoricoNotificacao.filter(tenantFilter, '-created_date', 500).catch(() => []),
      sdk.entities.AssinaturaDocumento.filter(tenantFilter, '-created_date', 500).catch(() => []),
      sdk.entities.TipoServico.filter(tenantFilter).catch(() => []),
    ]);

    const processoIds = new Set((processos || []).map(p => p.id));
    const acessosPortal = processoIds.size > 0
      ? await sdk.entities.PortalAcesso.filter({ processo_id: { $in: [...processoIds] } }, '-created_date', 500).catch(() => [])
      : [];
    const acessosFiltrados = acessosPortal || [];

    const hoje = new Date();
    const hojeStr = hoje.toISOString().slice(0, 10);
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10);

    const servicoMap = Object.fromEntries((tiposServico || []).map(t => [t.id, t.nome]));
    const clienteMap = Object.fromEntries((clientes || []).map(c => [c.id, c.nome]));

    const procs = processos || [];
    const cli = clientes || [];
    const cobs = cobrancas || [];
    const docs = documentos || [];
    const ass = assinaturas || [];
    const acs = acessosFiltrados;

    const fmtMoeda = (v) => `R$ ${(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const procLabel = (p) => `#${p.numero || p.id.slice(-6).toUpperCase()} — ${clienteMap[p.cliente_id] || p.nome_cliente || 'Sem cliente'}`;

    const acoes = (lista) => lista.length > 0 ? lista : [];

    // Intent matching local (sem IA, sem créditos)
    const q = (pergunta || '').toLowerCase().trim();

    function responder() {
      // ATRASADOS
      if (/(atras|vencid|prazo).*processo|(processo).*(atras|vencid)|prazo.*vencid/.test(q) || /\batrasad/.test(q)) {
        const atrasados = procs.filter(p => p.prazo_estimado && !['finalizado', 'cancelado'].includes(p.status) && p.prazo_estimado < hojeStr);
        if (atrasados.length === 0) return { resposta: '✅ Nenhum processo está com prazo vencido. Tudo em dia!', acoes: [{ texto: 'Ver processos', icone: '📋', link: '/app/processos' }] };
        let txt = `⚠️ **${atrasados.length} processo(s) com prazo vencido:**\n\n`;
        atrasados.slice(0, 10).forEach(p => {
          txt += `- ${procLabel(p)} | Serviço: ${servicoMap[p.tipo_servico_id] || '—'} | Prazo: ${p.prazo_estimado}\n`;
        });
        if (atrasados.length > 10) txt += `\n_...e mais ${atrasados.length - 10} processo(s)._`;
        return { resposta: txt, acoes: [{ texto: 'Abrir processos', icone: '📋', link: '/app/processos' }] };
      }

      // RECEITA / RECEBIDO
      if (/(receb|receita|fatur|ganhei|entrou|quanto).*mes|mês.*(receb|receita|fatur)/.test(q) || /\breceb/.test(q)) {
        const recebidoMes = cobs.filter(c => c.status === 'pago' && (c.data_pagamento || '') >= inicioMes).reduce((acc, c) => acc + (c.valor || 0), 0);
        const pendente = cobs.filter(c => c.status === 'pendente').reduce((acc, c) => acc + (c.valor || 0), 0);
        const vencido = cobs.filter(c => c.status === 'vencido' || (c.status === 'pendente' && (c.vencimento || '') < hojeStr)).reduce((acc, c) => acc + (c.valor || 0), 0);
        let txt = `💰 **Resumo financeiro deste mês:**\n\n- Recebido: **${fmtMoeda(recebidoMes)}**\n- A receber (pendente): ${fmtMoeda(pendente)}\n- Vencido: ${fmtMoeda(vencido)}\n\nTotal cobranças: ${cobs.length}`;
        return { resposta: txt, acoes: [{ texto: 'Abrir financeiro', icone: '💰', link: '/app/financeiro' }] };
      }

      // DOCUMENTOS APROVAÇÃO
      if (/documento.*aprova|aprova.*documento|aprovar.*doc|aguard.*aprova/.test(q)) {
        const pendentes = docs.filter(d => d.status === 'enviado');
        if (pendentes.length === 0) return { resposta: '✅ Nenhum documento aguardando aprovação.', acoes: [{ texto: 'Ver documentos', icone: '📁', link: '/app/documentos' }] };
        let txt = `📁 **${pendentes.length} documento(s) aguardando aprovação:**\n\n`;
        pendentes.slice(0, 10).forEach(d => {
          txt += `- ${d.nome} | Cliente: ${clienteMap[d.cliente_id] || '—'} | Processo: #${(d.processo_id || '').slice(-6).toUpperCase()}\n`;
        });
        return { resposta: txt, acoes: [{ texto: 'Abrir documentos', icone: '📁', link: '/app/documentos' }] };
      }

      // ASSINATURAS PENDENTES
      if (/assinatura.*pendente|pendente.*assinatura|assin.*pend/.test(q)) {
        const pendentes = ass.filter(a => a.status === 'pendente' || a.status === 'visualizado');
        if (pendentes.length === 0) return { resposta: '✅ Nenhuma assinatura pendente.', acoes: [{ texto: 'Ver assinaturas', icone: '✍️', link: '/app/documentos' }] };
        let txt = `✍️ **${pendentes.length} assinatura(s) pendente(s):**\n\n`;
        pendentes.slice(0, 10).forEach(a => {
          const doc = docs.find(d => d.id === a.documento_id);
          txt += `- ${doc?.nome || 'Documento'} | Cliente: ${clienteMap[a.cliente_id] || '—'} | Status: ${a.status}\n`;
        });
        return { resposta: txt, acoes: [{ texto: 'Abrir assinaturas', icone: '✍️', link: '/app/documentos' }] };
      }

      // PORTAL / ACESSOS HOJE
      if (/portal|acess.*hoje|quem.*acess/.test(q)) {
        const hojeAcessos = acs.filter(a => (a.data_acesso || '').startsWith(hojeStr));
        const clientesUnicos = new Set(hojeAcessos.filter(a => a.cliente_id).map(a => a.cliente_id));
        let txt = `🌐 **Portal do Cliente — hoje:**\n\n- Acessos hoje: **${hojeAcessos.length}**\n- Clientes distintos: ${clientesUnicos.size}\n- Total acumulado: ${acs.length}\n`;
        const uploads = acs.filter(a => a.acao === 'upload_documento' && (a.data_acesso || '').startsWith(hojeStr));
        if (uploads.length > 0) {
          txt += `\n**Uploads hoje (${uploads.length}):**\n`;
          uploads.slice(0, 5).forEach(a => { txt += `- ${clienteMap[a.cliente_id] || '—'}\n`; });
        }
        const assinaturasHoje = acs.filter(a => a.acao === 'assinatura_realizada' && (a.data_acesso || '').startsWith(hojeStr));
        if (assinaturasHoje.length > 0) {
          txt += `\n**Assinaturas realizadas hoje (${assinaturasHoje.length}):**\n`;
          assinaturasHoje.slice(0, 5).forEach(a => { txt += `- ${clienteMap[a.cliente_id] || '—'}\n`; });
        }
        if (hojeAcessos.length === 0) txt += `\n_Nenhum acesso ao portal ainda hoje._`;
        return { resposta: txt, acoes: [{ texto: 'Abrir portal', icone: '🌐', link: '/app/portal' }] };
      }

      // COBRANÇAS VENCIDAS
      if (/cobran.*vencid|vencid.*cobran|contas.*vencid|boleto.*vencid/.test(q)) {
        const vencidas = cobs.filter(c => c.status === 'vencido' || (c.status === 'pendente' && (c.vencimento || '') < hojeStr));
        if (vencidas.length === 0) return { resposta: '✅ Nenhuma cobrança vencida.', acoes: [{ texto: 'Abrir financeiro', icone: '💰', link: '/app/financeiro' }] };
        let txt = `⚠️ **${vencidas.length} cobrança(s) vencida(s):**\n\n`;
        vencidas.slice(0, 10).forEach(c => {
          txt += `- ${clienteMap[c.cliente_id] || '—'} | ${fmtMoeda(c.valor)} | Venc.: ${c.vencimento || '—'}\n`;
        });
        return { resposta: txt, acoes: [{ texto: 'Abrir financeiro', icone: '💰', link: '/app/financeiro' }] };
      }

      // CLIENTES
      if (/cliente/.test(q)) {
        const ativos = cli.filter(c => c.ativo !== false).length;
        const procCount = {};
        procs.forEach(p => { if (p.cliente_id) procCount[p.cliente_id] = (procCount[p.cliente_id] || 0) + 1; });
        const top = Object.entries(procCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
        let txt = `👥 **Clientes:** ${cli.length} cadastrados, ${ativos} ativos.\n\n`;
        if (top.length > 0) {
          txt += `**Top clientes por processos:**\n`;
          top.forEach(([cid, count]) => { txt += `- ${clienteMap[cid] || '—'}: ${count} processos\n`; });
        }
        return { resposta: txt, acoes: [{ texto: 'Abrir clientes', icone: '👥', link: '/app/clientes' }] };
      }

      // RESUMO GERAL / DEFAULT
      {
        const ativos = procs.filter(p => !['finalizado', 'cancelado'].includes(p.status)).length;
        const recebidoMes = cobs.filter(c => c.status === 'pago' && (c.data_pagamento || '') >= inicioMes).reduce((acc, c) => acc + (c.valor || 0), 0);
        const docsAprovar = docs.filter(d => d.status === 'enviado').length;
        const assinaturasPend = ass.filter(a => a.status === 'pendente' || a.status === 'visualizado').length;
        const cobrancasVenc = cobs.filter(c => c.status === 'vencido' || (c.status === 'pendente' && (c.vencimento || '') < hojeStr)).length;
        let txt = `📊 **Resumo do escritório:**\n\n- Processos ativos: **${ativos}**\n- Clientes: ${cli.length}\n- Recebido no mês: ${fmtMoeda(recebidoMes)}\n- Docs aguardando aprovação: ${docsAprovar}\n- Assinaturas pendentes: ${assinaturasPend}\n- Cobranças vencidas: ${cobrancasVenc}\n\n_Pergunte sobre processos atrasados, receita, documentos, assinaturas ou acesso ao portal._`;
        const acoesLista = [];
        if (docsAprovar > 0) acoesLista.push({ texto: 'Aprovar documentos', icone: '📁', link: '/app/documentos' });
        if (cobrancasVenc > 0) acoesLista.push({ texto: 'Ver cobranças', icone: '💰', link: '/app/financeiro' });
        if (assinaturasPend > 0) acoesLista.push({ texto: 'Assinaturas pendentes', icone: '✍️', link: '/app/documentos' });
        acoesLista.push({ texto: 'Ver processos', icone: '📋', link: '/app/processos' });
        return { resposta: txt, acoes: acoesLista };
      }
    }

    const { resposta, acoes: acoesSugeridas } = responder();

    // NÃO registra consumo de IA — respostas 100% locais, zero créditos
    return Response.json({
      sucesso: true,
      resposta,
      acoes_sugeridas: acoes(acoesSugeridas || []),
      sem_credito: true,
    });
  } catch (error) {
    return erroInterno('aiAssistente', error);
  }
});